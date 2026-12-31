import { useApp } from '@/state/store'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()
export const installAvailable = () => deferred !== null
export const onInstallChange = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  listeners.forEach((f) => f())
  return outcome === 'accepted'
}
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    listeners.forEach((f) => f())
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    listeners.forEach((f) => f())
  })
}

/**
 * Registra el service worker. Una versión nueva espera hasta que la persona acepta
 * actualizar: nunca se recarga a media captura.
 */
export async function registerServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  try {
    const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
      scope: import.meta.env.BASE_URL,
    })
    const offer = (sw: ServiceWorker) =>
      useApp.setState({
        update: () => {
          navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
          sw.postMessage('activar')
        },
      })
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting)
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing
      sw?.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller) offer(sw)
      })
    })
    const check = () =>
      document.visibilityState === 'visible' && navigator.onLine && void reg.update().catch(() => undefined)
    document.addEventListener('visibilitychange', check)
    navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
      const d = e.data as { tipo?: string; ruta?: string } | null
      if (d?.tipo === 'abrir' && d.ruta) location.hash = d.ruta
    })
  } catch (e) {
    console.warn('Service worker no disponible', e)
  }
}

export interface StorageInfo {
  usage: number | null
  quota: number | null
  persisted: boolean | null
}
export async function storageInfo(): Promise<StorageInfo> {
  const s = navigator.storage
  const est = (await s?.estimate?.().catch(() => null)) ?? null
  const persisted = (await s?.persisted?.().catch(() => null)) ?? null
  return { usage: est?.usage ?? null, quota: est?.quota ?? null, persisted }
}
/** Pide que el navegador no borre los datos por falta de espacio. */
export const requestPersistence = async (): Promise<boolean> =>
  (await navigator.storage?.persist?.().catch(() => false)) ?? false
