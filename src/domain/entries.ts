import type { EntryLog, HabitEntry, Instant, ISODate } from './types'

export const entryId = (habitId: string, date: ISODate) => `${habitId}:${date}`
const round = (n: number) => Math.round(n * 1000) / 1000
/** Historial de cambios por registro, acotado. */
const MAX_LOG = 40

export interface EntryContext {
  habitId: string
  date: ISODate
  now: Instant
  tz: string
  source: EntryLog['source']
}

function base(prev: HabitEntry | undefined, c: EntryContext): HabitEntry {
  return (
    prev ?? {
      id: entryId(c.habitId, c.date),
      habitId: c.habitId,
      date: c.date,
      value: 0,
      rest: false,
      confirmed: false,
      log: [],
      tz: c.tz,
      updatedAt: c.now,
    }
  )
}

/** Fija el valor del día. Repetir la misma operación no duplica nada. */
export function setValue(
  prev: HabitEntry | undefined,
  value: number,
  c: EntryContext,
  confirmed = false,
): HabitEntry {
  const e = base(prev, c)
  const v = round(Math.max(0, Number.isFinite(value) ? value : 0))
  return {
    ...e,
    value: v,
    rest: false,
    confirmed,
    log: [...e.log, { at: c.now, value: v, source: c.source }].slice(-MAX_LOG),
    updatedAt: c.now,
  }
}
export const addValue = (prev: HabitEntry | undefined, delta: number, c: EntryContext): HabitEntry =>
  setValue(prev, (prev?.rest ? 0 : (prev?.value ?? 0)) + delta, c)

export function setRest(prev: HabitEntry | undefined, c: EntryContext): HabitEntry {
  return { ...base(prev, c), value: 0, rest: true, confirmed: false, updatedAt: c.now }
}
