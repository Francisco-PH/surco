/*
 * Service worker de Surco. vite.config.ts escribe la versión y la lista de archivos al compilar.
 *  - Instala todos los archivos de la versión en una caché propia (o falla completa).
 *  - Sirve primero desde caché: abre igual con o sin conexión.
 *  - Una versión nueva espera a que la persona pulse "Actualizar".
 *  - Solo borra cachés con su prefijo y su ruta: puede compartir dominio con otras apps.
 */
const VERSION = '__VERSION__'
const FILES = __FILES__
const SCOPE = new URL(self.registration.scope)
const PREFIX = `surco:${SCOPE.pathname}:`
const CACHE = PREFIX + VERSION
const SHELL = new URL('index.html', SCOPE).href

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(new URL(f, SCOPE), { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'activar') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // ignoreVary: algunos servidores envían Vary: Origin y los módulos se piden con ese encabezado.
      const hit = await cache.match(request.mode === 'navigate' ? SHELL : request, {
        ignoreSearch: true,
        ignoreVary: true,
      })
      if (hit) return hit
      try {
        return await fetch(request)
      } catch (error) {
        const shell = request.mode === 'navigate' && (await cache.match(SHELL, { ignoreVary: true }))
        if (shell) return shell
        throw error
      }
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const id = event.notification.data && event.notification.data.habitId
  const route = id ? `#/habito/${encodeURIComponent(id)}` : '#/hoy'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(SCOPE.href))
      if (!open) return self.clients.openWindow(new URL(route, SCOPE).href)
      open.postMessage({ tipo: 'abrir', ruta: route })
      return open.focus()
    }),
  )
})
