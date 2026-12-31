import { useSyncExternalStore } from 'react'

/**
 * Router mínimo sobre el hash: funciona en cualquier subruta y sin reglas de servidor.
 * En la vista previa incrustada usa memoria porque el visor no admite rutas en el hash.
 */
export interface Route {
  path: string[]
  key: string
}
const parse = (s: string): Route => {
  const key = s.replace(/^#?\/?/, '')
  return { key, path: key.split('/').filter(Boolean).map(safeDecode) }
}
function safeDecode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
let mode: 'hash' | 'memory' = 'hash'
let current: Route = parse(typeof location === 'undefined' ? '' : location.hash)
let stack: string[] = [current.key]
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((f) => f())

export function setupRouter(m: typeof mode, initial?: string) {
  mode = m
  if (m === 'hash') {
    window.addEventListener('hashchange', () => {
      const next = parse(location.hash)
      if (next.key === current.key) return
      if (stack.at(-2) === next.key) stack.pop()
      else stack.push(next.key)
      current = next
      emit()
    })
  }
  current = parse(initial ?? (m === 'hash' ? location.hash : ''))
  stack = [current.key]
  emit()
}
export function go(path: string, opts: { replace?: boolean } = {}) {
  const next = parse(path)
  if (next.key === current.key) return
  if (mode === 'hash') {
    if (opts.replace) {
      history.replaceState(null, '', `#/${next.key}`)
      stack[stack.length - 1] = next.key
      current = next
      emit()
    } else location.hash = `/${next.key}`
    return
  }
  if (opts.replace) stack[stack.length - 1] = next.key
  else stack.push(next.key)
  current = next
  emit()
}
/** Vuelve a la pantalla anterior o, si se entró directo, a la que se indique. */
export function back(fallback = 'hoy') {
  if (stack.length < 2) return go(fallback, { replace: true })
  if (mode === 'hash') return history.back()
  stack.pop()
  current = parse(stack.at(-1)!)
  emit()
}
export const currentRoute = () => current
export const useRoute = (): Route =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => current,
  )
