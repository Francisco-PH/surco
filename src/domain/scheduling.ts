import {
  dayToCivil,
  endOfMonth,
  startOfMonth,
  startOfWeek,
  toDay,
  weekday,
} from './dates'
import type { DayNum, Goal, HabitBundle, HabitPause, HabitVersion, Schedule } from './types'

export type PeriodSchedule = Extract<Schedule, { type: 'weekly' | 'monthly' }>
export type DaySchedule = Exclude<Schedule, PeriodSchedule>
export type Unit = 'day' | 'week' | 'month'

export const isPeriod = (s: Schedule): s is PeriodSchedule =>
  s.type === 'weekly' || s.type === 'monthly'
export const unitOf = (s: Schedule): Unit =>
  s.type === 'weekly' ? 'week' : s.type === 'monthly' ? 'month' : 'day'

/** ¿La programación diaria incluye este día? */
export function matchesDay(s: DaySchedule, day: DayNum): boolean {
  switch (s.type) {
    case 'daily':
      return true
    case 'weekdays': {
      if (!s.days.includes(weekday(day))) return false
      if (s.everyWeeks <= 1) return true
      const weeks = (startOfWeek(day, 1) - startOfWeek(toDay(s.anchor), 1)) / 7
      return ((weeks % s.everyWeeks) + s.everyWeeks) % s.everyWeeks === 0
    }
    case 'monthdays': {
      const dom = dayToCivil(day).d
      if (s.days.includes(dom)) return true
      // Fin de mes: el -1 y los días que este mes no tiene (29, 30, 31) caen en el último.
      return day === endOfMonth(day) && s.days.some((d) => d === -1 || d > dom)
    }
    case 'interval': {
      const diff = day - toDay(s.anchor)
      return diff >= 0 && diff % s.every === 0
    }
  }
}

export interface Period {
  start: DayNum
  end: DayNum
}
/** Periodo de cuota (semana o mes) que contiene el día. */
export function periodOf(s: PeriodSchedule, day: DayNum): Period {
  if (s.type === 'weekly') {
    const start = startOfWeek(day, s.weekStart)
    return { start, end: start + 6 }
  }
  return { start: startOfMonth(day), end: endOfMonth(day) }
}

/** Versión vigente ese día. Antes de la primera versión rige la primera. */
export function versionOn(versions: HabitVersion[], day: DayNum): HabitVersion {
  let v = versions[0]!
  for (const x of versions) {
    if (toDay(x.from) <= day) v = x
    else break
  }
  return v
}

export interface Segment extends Period {
  version: HabitVersion
}
/** Tramos [inicio, fin] de cada versión dentro de la vida del hábito. */
export function segments(b: HabitBundle, until: DayNum): Segment[] {
  const life = lifespan(b)
  const last = Math.min(until, life.end)
  const out: Segment[] = []
  b.versions.forEach((version, i) => {
    const next = b.versions[i + 1]
    const start = i === 0 ? life.start : Math.max(life.start, toDay(version.from))
    const end = Math.min(last, next ? toDay(next.from) - 1 : last)
    if (start <= end) out.push({ version, start, end })
  })
  return out
}

/** Primer y último día en que el hábito existe (fin inclusivo). */
export function lifespan(b: HabitBundle): Period {
  const { startDate, endDate, archivedOn } = b.habit
  let end = endDate ? toDay(endDate) : Number.MAX_SAFE_INTEGER
  if (archivedOn) end = Math.min(end, toDay(archivedOn) - 1)
  return { start: toDay(startDate), end }
}

const pauseCovers = (p: HabitPause, day: DayNum) =>
  toDay(p.from) <= day && (p.to === null || day <= toDay(p.to))
export const pausedOn = (b: HabitBundle, day: DayNum): boolean =>
  b.pauses.length > 0 && b.pauses.some((p) => pauseCovers(p, day))

/** Meta vigente ese día (aplica la reducción gradual en hábitos de límite). */
export function targetOn(goal: Goal, from: DayNum, day: DayNum): number {
  const t = goal.taper
  if (!t || t.everyDays <= 0) return goal.target
  const steps = Math.max(0, Math.floor((day - from) / t.everyDays))
  const next = goal.target - steps * t.step
  return Math.max(Math.min(t.floor, goal.target), Math.round(next * 100) / 100)
}

/** ¿Toca este día? Para cuotas, cualquier día activo es válido ('flex'). */
export function scheduledOn(b: HabitBundle, day: DayNum): 'yes' | 'no' | 'flex' {
  const life = lifespan(b)
  if (day < life.start || day > life.end || pausedOn(b, day)) return 'no'
  const v = versionOn(b.versions, day)
  if (isPeriod(v.schedule)) return 'flex'
  return matchesDay(v.schedule, day) ? 'yes' : 'no'
}
