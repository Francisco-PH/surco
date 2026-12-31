import { emptySnapshot } from '@/domain/backup'
import { toDay } from '@/domain/dates'
import type { Op } from '@/data/repository'
import {
  TABLE_NAMES,
  type HabitBundle,
  type HabitEntry,
  type HabitPause,
  type HabitVersion,
  type ISODate,
  type Snapshot,
  type TableName,
  type Tables,
} from '@/domain/types'

type Plain = Exclude<TableName, 'entries'>
/**
 * Estado en memoria. Los registros viven agrupados por hábito, y cada `HabitBundle`
 * solo cambia de identidad cuando cambia algo suyo: así se recalcula lo mínimo.
 */
export type Memory = { [K in Plain]: ReadonlyMap<string, Tables[K]> } & {
  entries: ReadonlyMap<string, ReadonlyMap<ISODate, HabitEntry>>
  bundles: ReadonlyMap<string, HabitBundle>
}

const NO_ENTRIES: ReadonlyMap<ISODate, HabitEntry> = new Map()
const owned = new Set<TableName>(['versions', 'pauses', 'entries'])
const byFrom = (a: { from: string }, b: { from: string }) => toDay(a.from) - toDay(b.from)

function group<T extends { habitId: string }>(rows: Iterable<T>): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const r of rows) {
    const list = m.get(r.habitId)
    if (list) list.push(r)
    else m.set(r.habitId, [r])
  }
  return m
}

export function fromSnapshot(s: Snapshot): Memory {
  const entries = new Map<string, Map<ISODate, HabitEntry>>()
  for (const [h, list] of group(s.entries)) entries.set(h, new Map(list.map((e) => [e.date, e])))
  const plain = Object.fromEntries(
    TABLE_NAMES.filter((t) => t !== 'entries').map((t) => [
      t,
      new Map((s[t] as { id: string }[]).map((d) => [d.id, d])),
    ]),
  ) as unknown as Omit<Memory, 'entries' | 'bundles'>
  const versions = group(s.versions)
  const pauses = group(s.pauses)
  const bundles = new Map<string, HabitBundle>()
  for (const habit of s.habits) {
    const v = versions.get(habit.id)
    if (!v?.length) continue
    bundles.set(habit.id, {
      habit,
      versions: v.sort(byFrom),
      pauses: (pauses.get(habit.id) ?? []).sort(byFrom),
      entries: entries.get(habit.id) ?? NO_ENTRIES,
    })
  }
  return { ...plain, entries, bundles }
}

export function toSnapshot(m: Memory): Snapshot {
  const s = emptySnapshot()
  for (const t of TABLE_NAMES)
    if (t !== 'entries') (s as unknown as Record<string, unknown[]>)[t] = [...m[t].values()]
  s.entries = [...m.entries.values()].flatMap((x) => [...x.values()])
  return s
}

const splitEntryId = (id: string): [string, ISODate] => [id.slice(0, -11), id.slice(-10)]

/** Aplica cambios y devuelve los inversos, que son la base de "Deshacer". */
export function reduce(m: Memory, ops: Op[]): { memory: Memory; inverse: Op[]; touched: Set<string> } {
  const next = { ...m } as { -readonly [K in keyof Memory]: Memory[K] }
  const inverse: Op[] = []
  const touched = new Set<string>()
  for (const op of ops) {
    if (op.table === 'entries') {
      const all = new Map(next.entries)
      const put: HabitEntry[] = []
      const del: string[] = []
      const fresh = new Map<string, Map<ISODate, HabitEntry>>()
      const mine = (h: string) => {
        let x = fresh.get(h)
        if (!x) {
          x = new Map(all.get(h))
          fresh.set(h, x)
          all.set(h, x)
          touched.add(h)
        }
        return x
      }
      const remember = (id: string, old?: HabitEntry) => (old ? put.push(old) : del.push(id))
      for (const id of op.del ?? []) {
        const [h, date] = splitEntryId(id)
        const map = mine(h)
        if (!map.has(date)) continue
        remember(id, map.get(date))
        map.delete(date)
      }
      for (const e of op.put ?? []) {
        const map = mine(e.habitId)
        remember(e.id, map.get(e.date))
        map.set(e.date, e)
      }
      next.entries = all
      inverse.unshift({ table: 'entries', put, del })
      continue
    }
    const table = op.table
    const map = new Map(next[table] as ReadonlyMap<string, { id: string }>)
    const put: { id: string }[] = []
    const del: string[] = []
    const mark = (d: { id: string } | undefined) => {
      if (d && owned.has(table)) touched.add((d as unknown as { habitId: string }).habitId)
    }
    for (const id of op.del ?? []) {
      const old = map.get(id)
      if (!old) continue
      put.push(old)
      mark(old)
      map.delete(id)
      if (table === 'habits') touched.add(id)
    }
    for (const d of op.put ?? []) {
      const old = map.get(d.id)
      if (old) put.push(old)
      else del.push(d.id)
      mark(old)
      mark(d)
      map.set(d.id, d)
      if (table === 'habits') touched.add(d.id)
    }
    ;(next as unknown as Record<string, unknown>)[table] = map
    inverse.unshift({ table, put, del } as unknown as Op)
  }
  if (touched.size) {
    const bundles = new Map(next.bundles)
    const of = <T extends HabitVersion | HabitPause>(rows: ReadonlyMap<string, T>, h: string) =>
      [...rows.values()].filter((r) => r.habitId === h).sort(byFrom)
    for (const id of touched) {
      const habit = next.habits.get(id)
      const versions = of(next.versions, id)
      if (!habit || !versions.length) bundles.delete(id)
      else
        bundles.set(id, {
          habit,
          versions,
          pauses: of(next.pauses, id),
          entries: next.entries.get(id) ?? NO_ENTRIES,
        })
    }
    next.bundles = bundles
  }
  return { memory: next, inverse, touched }
}
