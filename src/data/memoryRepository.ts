import { emptySnapshot } from '@/domain/backup'
import { TABLE_NAMES, type Snapshot } from '@/domain/types'
import { MAX_SAFETY_COPIES, type Op, type Repository, type SafetyCopy } from './repository'

/** Sin persistencia: vista previa con datos ficticios, pruebas y navegadores sin IndexedDB. */
export class MemoryRepository implements Repository {
  readonly kind = 'memory' as const
  private data: Snapshot
  private copies: SafetyCopy[] = []

  constructor(seed?: Snapshot) {
    this.data = seed ?? emptySnapshot()
  }
  async load() {
    return structuredClone(this.data)
  }
  async apply(ops: Op[]) {
    for (const op of ops) {
      const map = new Map((this.data[op.table] as { id: string }[]).map((d) => [d.id, d]))
      op.del?.forEach((id) => map.delete(id))
      op.put?.forEach((d) => map.set(d.id, d))
      ;(this.data as unknown as Record<string, unknown>)[op.table] = [...map.values()]
    }
  }
  async replaceAll(data: Snapshot) {
    this.data = Object.fromEntries(TABLE_NAMES.map((t) => [t, [...data[t]]])) as unknown as Snapshot
  }
  async saveSafetyCopy(copy: SafetyCopy) {
    this.copies = [copy, ...this.copies].slice(0, MAX_SAFETY_COPIES)
  }
  async safetyCopies() {
    return this.copies
  }
  close() {}
}
