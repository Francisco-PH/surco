import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

/** Ejecuta el service worker real con cachés y red simuladas. */
const ORIGIN = 'https://ejemplo.test'
const key = (r: Request | string, base = ORIGIN) => new URL(typeof r === 'string' ? r : r.url, base).href

class FakeCache {
  store = new Map<string, Response>()
  constructor(private net: (url: string) => Promise<Response>) {}
  async addAll(list: Request[]) {
    const got = await Promise.all(list.map(async (r) => [key(r), await this.net(key(r))] as const))
    if (got.some(([, r]) => !r.ok)) throw new TypeError('addAll')
    for (const [k, r] of got) this.store.set(k, r)
  }
  async match(r: Request | string, o?: { ignoreSearch?: boolean; ignoreVary?: boolean }) {
    // Como el navegador: una respuesta con Vary: Origin no coincide si el pedido lleva otro origen.
    if (!o?.ignoreVary && typeof r !== 'string' && r.mode === 'cors') return undefined
    const u = new URL(key(r))
    if (o?.ignoreSearch) u.search = ''
    return this.store.get(u.href)?.clone()
  }
}
function boot(
  version: string,
  files: string[],
  scope: string,
  shared: Map<string, FakeCache>,
  online: { on: boolean },
) {
  const net = async (url: string) => {
    if (!online.on) throw new TypeError('sin red')
    return new Response(`${version}:${new URL(url).pathname}`)
  }
  const handlers: Record<string, (e: unknown) => void> = {}
  const self = {
    registration: { scope: ORIGIN + scope },
    clients: { claim: vi.fn(), matchAll: vi.fn().mockResolvedValue([]), openWindow: vi.fn() },
    skipWaiting: vi.fn(),
    addEventListener: (n: string, f: (e: unknown) => void) => (handlers[n] = f),
  }
  const caches = {
    open: async (n: string) => {
      if (!shared.has(n)) shared.set(n, new FakeCache(net))
      return shared.get(n)!
    },
    keys: async () => [...shared.keys()],
    delete: async (n: string) => shared.delete(n),
  }
  const code = readFileSync('src/sw/sw.js', 'utf8')
    .replace("= '__VERSION__'", `= '${version}'`)
    .replace('= __FILES__', `= ${JSON.stringify(files)}`)
  runInNewContext(code, { self, caches, URL, Request, Promise, fetch: (r: Request) => net(r.url), encodeURIComponent })
  const wait = async (name: string, extra: object = {}) => {
    let p: Promise<unknown> = Promise.resolve()
    handlers[name]!({ waitUntil: (x: Promise<unknown>) => (p = x), ...extra })
    await p
  }
  const get = async (path: string, mode = 'cors', method = 'GET', origin = ORIGIN) => {
    let res: Promise<Response> | undefined
    const request = { url: origin + path, mode, method }
    handlers.fetch!({ request, respondWith: (x: Promise<Response>) => (res = x) })
    return res && (await res).text()
  }
  return { self, wait, get, handlers }
}

const FILES = ['index.html', 'assets/a.js', 'icons/icon.svg']
let shared: Map<string, FakeCache>
let online: { on: boolean }
beforeEach(() => {
  shared = new Map()
  online = { on: true }
})

describe('service worker', () => {
  it('guarda todo al instalar y abre sin conexión, en cualquier ruta', async () => {
    const sw = boot('v1', FILES, '/surco/', shared, online)
    await sw.wait('install')
    await sw.wait('activate')
    online.on = false
    expect(await sw.get('/surco/', 'navigate')).toBe('v1:/surco/index.html')
    expect(await sw.get('/surco/?origen=pwa', 'navigate')).toBe('v1:/surco/index.html')
    expect(await sw.get('/surco/assets/a.js')).toBe('v1:/surco/assets/a.js')
  })
  it('si falta un archivo, la instalación falla completa', async () => {
    const sw = boot('v1', FILES, '/surco/', shared, online)
    online.on = false
    await expect(sw.wait('install')).rejects.toThrow()
  })
  it('la versión nueva espera a que la persona la acepte', async () => {
    const sw = boot('v2', FILES, '/surco/', shared, online)
    await sw.wait('install')
    expect(sw.self.skipWaiting).not.toHaveBeenCalled()
    sw.handlers.message!({ data: 'otra cosa' })
    expect(sw.self.skipWaiting).not.toHaveBeenCalled()
    sw.handlers.message!({ data: 'activar' })
    expect(sw.self.skipWaiting).toHaveBeenCalledOnce()
  })
  it('al activarse solo borra sus versiones viejas, no las cachés de otras apps del mismo dominio', async () => {
    await boot('v1', FILES, '/surco/', shared, online).wait('install')
    await boot('v1', FILES, '/otra-ruta/', shared, online).wait('install')
    shared.set('caudal-v7', new FakeCache(async () => new Response('')))
    const v2 = boot('v2', FILES, '/surco/', shared, online)
    await v2.wait('install')
    await v2.wait('activate')
    expect([...shared.keys()].sort()).toEqual(['caudal-v7', 'surco:/otra-ruta/:v1', 'surco:/surco/:v2'])
    online.on = false
    expect(await v2.get('/surco/', 'navigate')).toBe('v2:/surco/index.html')
  })
  it('no toca lo que no es suyo: otras rutas, otros dominios ni otros métodos', async () => {
    const sw = boot('v1', FILES, '/surco/', shared, online)
    await sw.wait('install')
    expect(await sw.get('/caudal/', 'navigate')).toBeUndefined()
    expect(await sw.get('/surco/x', 'cors', 'POST')).toBeUndefined()
    expect(await sw.get('/surco/x', 'cors', 'GET', 'https://otro.test')).toBeUndefined()
  })
  it('un toque en la notificación abre el hábito', async () => {
    const sw = boot('v1', FILES, '/surco/', shared, online)
    await sw.wait('notificationclick', { notification: { close: vi.fn(), data: { habitId: 'a b' } } })
    expect(sw.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/surco/#/habito/a%20b`)
  })
})
