import Dexie, { type Table, type Transaction } from 'dexie'
import { TABLE_NAMES, type Snapshot } from '@/domain/types'
import { MAX_SAFETY_COPIES, type Op, type Repository, type SafetyCopy } from './repository'

export const DB_NAME = 'surco-habitos'

/**
 * Versiones del esquema. Nunca se edita una publicada: se añade otra al final con
 * su `upgrade`. tests/integration/persistence.test.ts comprueba que migrar conserva datos.
 */
export interface SchemaVersion {
  version: number
  stores: Record<string, string | null>
  upgrade?: (tx: Transaction) => PromiseLike<unknown>
}
export const SCHEMAS: SchemaVersion[] = [
  {
    version: 1,
    stores: {
      habits: 'id',
      versions: 'id, habitId',
      pauses: 'id, habitId',
      entries: 'id, habitId, date',
      notes: 'id, habitId, date',
      categories: 'id',
      reminders: 'id, habitId',
      goals: 'id, habitId',
      unlocks: 'id',
      meta: 'id',
      changes: '++seq, at',
      safety: 'id, at',
    },
  },
]

/** Registro de cambios: base para auditoría y futura sincronización. */
export interface ChangeRecord {
  seq?: number
  at: number
  table: string
  ids: string[]
  op: 'put' | 'del'
}
const MAX_CHANGES = 2000

export class DexieRepository implements Repository {
  readonly kind = 'indexeddb' as const
  readonly db: Dexie

  constructor(name = DB_NAME, schemas = SCHEMAS) {
    this.db = new Dexie(name)
    for (const s of schemas) {
      const v = this.db.version(s.version).stores(s.stores)
      if (s.upgrade) v.upgrade(s.upgrade)
    }
  }

  private table(name: string): Table<{ id: string }, string> {
    return this.db.table(name)
  }

  async load(): Promise<Snapshot> {
    const rows = await this.db.transaction('r', TABLE_NAMES, () =>
      Promise.all(TABLE_NAMES.map((t) => this.table(t).toArray())),
    )
    return Object.fromEntries(TABLE_NAMES.map((t, i) => [t, rows[i]])) as unknown as Snapshot
  }

  async apply(ops: Op[]): Promise<void> {
    const tables = [...new Set(ops.map((o) => o.table))]
    await this.db.transaction('rw', [...tables, 'changes'], async () => {
      const log: ChangeRecord[] = []
      const at = Date.now()
      for (const op of ops) {
        if (op.del?.length) {
          await this.table(op.table).bulkDelete(op.del)
          log.push({ at, table: op.table, ids: op.del, op: 'del' })
        }
        if (op.put?.length) {
          await this.table(op.table).bulkPut(op.put)
          log.push({ at, table: op.table, ids: op.put.map((d) => d.id), op: 'put' })
        }
      }
      const changes = this.db.table<ChangeRecord, number>('changes')
      const last = await changes.bulkAdd(log)
      if (typeof last === 'number' && last > MAX_CHANGES && last % 200 < log.length)
        await changes
          .where('seq')
          .below(last - MAX_CHANGES)
          .delete()
    })
  }

  async replaceAll(data: Snapshot): Promise<void> {
    await this.db.transaction('rw', TABLE_NAMES, async () => {
      for (const t of TABLE_NAMES) {
        await this.table(t).clear()
        if (data[t].length) await this.table(t).bulkPut(data[t])
      }
    })
  }

  async saveSafetyCopy(copy: SafetyCopy): Promise<void> {
    await this.db.transaction('rw', 'safety', async () => {
      await this.table('safety').put(copy)
      const keys = await this.db.table('safety').orderBy('at').primaryKeys()
      if (keys.length > MAX_SAFETY_COPIES)
        await this.db.table('safety').bulkDelete(keys.slice(0, keys.length - MAX_SAFETY_COPIES))
    })
  }

  async safetyCopies(): Promise<SafetyCopy[]> {
    return (await this.db.table<SafetyCopy>('safety').orderBy('at').toArray()).reverse()
  }

  close(): void {
    this.db.close()
  }
}
