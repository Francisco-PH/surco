import { TABLE_NAMES } from '@/domain/types'
import type { Op, Repository } from '@/data/repository'

/**
 * IndexedDB guarda unos milisegundos después del toque. Si la app se cierra justo ahí, el cambio
 * se perdería. Aquí queda anotado de forma síncrona hasta que la base confirma, y al abrir de
 * nuevo se aplica. Repetir un cambio es inofensivo: todo se escribe por id.
 */
const PREFIX = 'surco:pendiente:'
/** Un cambio enorme llenaría localStorage; esos van solo por la base. */
const MAX = 200_000
const key = PREFIX + crypto.randomUUID()
const waiting = new Map<number, Op[]>()
let next = 0

function write() {
  try {
    const text = waiting.size ? JSON.stringify([...waiting.values()].flat()) : ''
    if (text && text.length < MAX) localStorage.setItem(key, text)
    else localStorage.removeItem(key)
  } catch {
    /* sin localStorage se guarda igual en la base */
  }
}

/** Anota un cambio y devuelve la función que lo da por guardado. */
export function note(ops: Op[]): () => void {
  const id = next++
  waiting.set(id, ops)
  write()
  return () => {
    waiting.delete(id)
    write()
  }
}

const valid = (x: unknown): x is Op[] =>
  Array.isArray(x) && x.every((o) => (TABLE_NAMES as readonly string[]).includes((o as Op | null)?.table ?? ''))

/** Aplica lo que quedó a medias en un cierre anterior. Nunca impide abrir la app. */
export async function recover(repo: Repository): Promise<void> {
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX))
    for (const k of keys) {
      try {
        const ops: unknown = JSON.parse(localStorage.getItem(k) ?? 'null')
        if (valid(ops)) await repo.apply(ops)
      } catch (e) {
        console.error('No se pudo recuperar un cambio pendiente', e)
      }
      localStorage.removeItem(k)
    }
  } catch {
    /* sin localStorage no hay nada que recuperar */
  }
}
