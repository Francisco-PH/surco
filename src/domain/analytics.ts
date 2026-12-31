import {
  addMonths,
  endOfMonth,
  startOfMonth,
  startOfWeek,
  startOfYear,
  toDay,
  weekday,
} from './dates'
import { streaksOf } from './streaks'
import { timelineOf, type Obligation, type Timeline } from './timeline'
import type { DayNum, HabitBundle, ISODate } from './types'

/** Conjunto de hábitos y día vigente sobre el que se calcula todo. */
export interface Dataset {
  today: DayNum
  timelines: Timeline[]
}
export const dataset = (bundles: HabitBundle[], today: DayNum): Dataset => ({
  today,
  timelines: bundles.map((b) => timelineOf(b, today)),
})

export interface Range {
  from: DayNum
  to: DayNum
}
export const RANGE_PRESETS = [
  'today',
  'last7',
  'last14',
  'last30',
  'last90',
  'week',
  'prevWeek',
  'month',
  'prevMonth',
  'last6m',
  'year',
  'last12m',
  'all',
  'custom',
] as const
export type RangePreset = (typeof RANGE_PRESETS)[number]

export function firstDay(ds: Dataset): DayNum {
  return ds.timelines.reduce(
    (m, t) => Math.min(m, t.obligations[0]?.start ?? m, t.successDays[0] ?? m),
    ds.today,
  )
}

export function resolveRange(
  preset: RangePreset,
  ds: Dataset,
  weekStart: 1 | 7,
  custom?: { from: ISODate; to: ISODate },
): Range {
  const t = ds.today
  const last = (n: number) => ({ from: t - n + 1, to: t })
  switch (preset) {
    case 'today':
      return last(1)
    case 'last7':
      return last(7)
    case 'last14':
      return last(14)
    case 'last30':
      return last(30)
    case 'last90':
      return last(90)
    case 'week':
      return { from: startOfWeek(t, weekStart), to: t }
    case 'prevWeek': {
      const s = startOfWeek(t, weekStart)
      return { from: s - 7, to: s - 1 }
    }
    case 'month':
      return { from: startOfMonth(t), to: t }
    case 'prevMonth': {
      const s = startOfMonth(t)
      return { from: startOfMonth(s - 1), to: s - 1 }
    }
    case 'last6m':
      return { from: addMonths(t, -6) + 1, to: t }
    case 'year':
      return { from: startOfYear(t), to: t }
    case 'last12m':
      return { from: addMonths(t, -12) + 1, to: t }
    case 'all':
      return { from: firstDay(ds), to: t }
    case 'custom': {
      if (!custom) return last(30)
      const a = toDay(custom.from)
      const b = toDay(custom.to)
      return { from: Math.min(a, b), to: Math.max(a, b) }
    }
  }
}

/** Periodo previo comparable: mismo tramo del periodo anterior o misma duración. */
export function previousRange(preset: RangePreset, r: Range): Range | null {
  const len = r.to - r.from + 1
  switch (preset) {
    case 'all':
      return null
    case 'week':
      return { from: r.from - 7, to: r.to - 7 }
    case 'month': {
      const from = startOfMonth(r.from - 1)
      return { from, to: Math.min(from + len - 1, endOfMonth(from)) }
    }
    case 'prevMonth': {
      const from = startOfMonth(r.from - 1)
      return { from, to: r.from - 1 }
    }
    case 'year': {
      const from = addMonths(r.from, -12)
      return { from, to: addMonths(r.to, -12) }
    }
    default:
      return { from: r.from - len, to: r.from - 1 }
  }
}

/** Elegible: ya venció o ya se cumplió. Excluye lo abierto, neutral y futuro. */
export const isEligible = (o: Obligation) => o.status !== 'open' && o.status !== 'excused'

export interface Tally {
  eligible: number
  done: number
  partial: number
  missed: number
  norecord: number
  /** Suma de avances 0–1, para mostrar el esfuerzo parcial. */
  effort: number
}
export const emptyTally = (): Tally => ({
  eligible: 0,
  done: 0,
  partial: 0,
  missed: 0,
  norecord: 0,
  effort: 0,
})
function add(t: Tally, o: Obligation) {
  if (!isEligible(o)) return
  t.eligible++
  t.effort += o.progress
  if (o.status === 'done') t.done++
  else if (o.status === 'partial') t.partial++
  else if (o.status === 'norecord') t.norecord++
  else t.missed++
}
/** Cumplimiento = obligaciones cumplidas ÷ elegibles. null si no hay ninguna. */
export const rate = (t: Tally): number | null => (t.eligible ? t.done / t.eligible : null)

export function tallyHabit(t: Timeline, r: Range): Tally {
  const out = emptyTally()
  for (const o of t.obligations) if (o.on >= r.from && o.on <= r.to) add(out, o)
  return out
}

export interface DayAggregate {
  /** Obligaciones del día ya resueltas + sesiones de cuota hechas ese día. */
  due: number
  done: number
  /** Obligaciones diarias que siguen abiertas (solo hoy). */
  pending: number
  partial: number
  /** Suma de avances, incluidas las abiertas. */
  effort: number
  /** Obligaciones estrictamente diarias (excluye sesiones de cuota). */
  daily: number
  dailyDone: number
}
const emptyDay = (): DayAggregate => ({
  due: 0,
  done: 0,
  pending: 0,
  partial: 0,
  effort: 0,
  daily: 0,
  dailyDone: 0,
})

const dayCache = new WeakMap<Dataset, Map<DayNum, DayAggregate>>()
/** Agregado por día de todos los hábitos del conjunto. */
export function daysOf(ds: Dataset): Map<DayNum, DayAggregate> {
  const hit = dayCache.get(ds)
  if (hit) return hit
  const map = new Map<DayNum, DayAggregate>()
  const at = (d: DayNum) => {
    let x = map.get(d)
    if (!x) map.set(d, (x = emptyDay()))
    return x
  }
  for (const t of ds.timelines) {
    for (const o of t.obligations) {
      if (o.unit !== 'day' || o.status === 'excused') continue
      const x = at(o.start)
      x.daily++
      x.effort += o.progress
      if (o.status === 'open') x.pending++
      else x.due++
      if (o.status === 'done') {
        x.done++
        x.dailyDone++
      } else if (o.progress > 0) x.partial++
    }
    // Sesiones de cuota y días extra: suman, nunca restan.
    for (const d of t.successDays) {
      if (t.byDay.has(d)) continue
      const x = at(d)
      x.due++
      x.done++
      x.effort++
    }
  }
  dayCache.set(ds, map)
  return map
}

/** Día perfecto: tenía obligaciones diarias y se cumplieron todas. */
export const isPerfect = (d: DayAggregate | undefined): boolean =>
  !!d && d.daily > 0 && d.dailyDone === d.daily
/** Intensidad 0–1 del día para calendarios; null si no había nada que cumplir. */
export function intensity(d: DayAggregate | undefined): number | null {
  if (!d) return null
  const total = d.due + d.pending
  return total ? d.done / total : null
}

export type Bucket = 'day' | 'week' | 'month'
export interface Point extends Range {
  tally: Tally
  rate: number | null
  /** Media móvil de los últimos puntos con datos. */
  average: number | null
}
export function bucketFor(r: Range): Bucket {
  const len = r.to - r.from + 1
  return len <= 31 ? 'day' : len <= 190 ? 'week' : 'month'
}
export function buckets(r: Range, bucket: Bucket, weekStart: 1 | 7): Range[] {
  const out: Range[] = []
  let d = r.from
  while (d <= r.to) {
    const end =
      bucket === 'day' ? d : bucket === 'week' ? startOfWeek(d, weekStart) + 6 : endOfMonth(d)
    out.push({ from: d, to: Math.min(end, r.to) })
    d = end + 1
  }
  return out
}

export function series(ds: Dataset, r: Range, bucket: Bucket, weekStart: 1 | 7): Point[] {
  const ranges = buckets(r, bucket, weekStart)
  const tallies = ranges.map(emptyTally)
  const index = (d: DayNum) => {
    if (bucket === 'day') return d - r.from
    let lo = 0
    let hi = ranges.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (ranges[mid]!.to < d) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  for (const t of ds.timelines)
    for (const o of t.obligations)
      if (o.on >= r.from && o.on <= r.to) add(tallies[index(o.on)]!, o)
  const span = bucket === 'day' ? 7 : bucket === 'week' ? 4 : 3
  return ranges.map((x, i) => {
    let done = 0
    let eligible = 0
    for (let k = Math.max(0, i - span + 1); k <= i; k++) {
      done += tallies[k]!.done
      eligible += tallies[k]!.eligible
    }
    return {
      ...x,
      tally: tallies[i]!,
      rate: rate(tallies[i]!),
      average: eligible ? done / eligible : null,
    }
  })
}

export interface HabitStat {
  timeline: Timeline
  tally: Tally
  rate: number | null
  previous: number | null
  /** Diferencia en puntos porcentuales (0–1); null sin muestra suficiente. */
  delta: number | null
}
/** Muestra mínima para comparar o destacar un hábito. */
export const MIN_SAMPLE = 4

export function habitStats(ds: Dataset, r: Range, prev: Range | null): HabitStat[] {
  return ds.timelines
    .map((timeline) => {
      const tally = tallyHabit(timeline, r)
      const before = prev ? tallyHabit(timeline, prev) : emptyTally()
      const now = rate(tally)
      const previous = rate(before)
      const enough = tally.eligible >= MIN_SAMPLE && before.eligible >= MIN_SAMPLE
      return {
        timeline,
        tally,
        rate: now,
        previous,
        delta: enough && now !== null && previous !== null ? now - previous : null,
      }
    })
    .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || b.tally.eligible - a.tally.eligible)
}

/** Cumplimiento por día de la semana (índice 0 = lunes). Solo obligaciones diarias. */
export function byWeekday(ds: Dataset, r: Range): Tally[] {
  const out = Array.from({ length: 7 }, emptyTally)
  for (const t of ds.timelines)
    for (const o of t.obligations)
      if (o.unit === 'day' && o.start >= r.from && o.start <= r.to) add(out[weekday(o.start) - 1]!, o)
  return out
}

export interface Summary {
  range: Range
  previous: Range | null
  tally: Tally
  rate: number | null
  previousRate: number | null
  delta: number | null
  /** Días con registro que alcanzó su meta, contando cada hábito por separado. */
  completions: number
  entries: number
  minutes: number
  perfectDays: number
  activeDays: number
  /** Cumplimientos por día, semana y mes del rango. */
  perDay: number
  perWeek: number
  perMonth: number
  habits: HabitStat[]
  best: HabitStat | null
  lowest: HabitStat | null
  improved: HabitStat | null
  bestWeekday: number | null
  worstWeekday: number | null
  currentStreak: { timeline: Timeline; length: number } | null
  bestStreak: { timeline: Timeline; length: number } | null
}

export function summarize(ds: Dataset, r: Range, prev: Range | null): Summary {
  const habits = habitStats(ds, r, prev)
  const tally = emptyTally()
  const before = emptyTally()
  let completions = 0
  let entries = 0
  let minutes = 0
  for (const h of habits) {
    for (const k of Object.keys(tally) as (keyof Tally)[]) tally[k] += h.tally[k]
    if (prev) {
      const b = tallyHabit(h.timeline, prev)
      for (const k of Object.keys(before) as (keyof Tally)[]) before[k] += b[k]
    }
    const inside = (d: DayNum) => d >= r.from && d <= r.to
    completions += h.timeline.successDays.filter(inside).length
    for (const e of h.timeline.bundle.entries.values()) {
      if (!e.rest && inside(toDay(e.date)) && toDay(e.date) <= ds.today) entries++
    }
    if (h.timeline.bundle.habit.kind === 'duration')
      for (const a of h.timeline.amounts) if (inside(a.day)) minutes += a.value
  }
  let perfectDays = 0
  let activeDays = 0
  for (const [d, x] of daysOf(ds)) {
    if (d < r.from || d > r.to) continue
    if (isPerfect(x)) perfectDays++
    if (x.done > 0) activeDays++
  }
  // Los promedios se dividen entre los días en que ya había algún hábito.
  const start = Math.max(r.from, firstDay(ds))
  const length = Math.max(1, Math.min(r.to, ds.today) - start + 1)
  const sampled = habits.filter((h) => h.tally.eligible >= MIN_SAMPLE)
  const rising = sampled
    .filter((h) => h.delta !== null && h.delta > 0)
    .sort((a, b) => b.delta! - a.delta!)
  const wd = byWeekday(ds, r)
    .map((t, i) => ({ i: i + 1, rate: rate(t), n: t.eligible }))
    .filter((x) => x.n >= MIN_SAMPLE)
    .sort((a, b) => b.rate! - a.rate!)
  const spread = wd.length >= 2 && wd[0]!.rate! > wd.at(-1)!.rate!
  const longest = (pick: (t: Timeline) => number) =>
    ds.timelines.reduce<{ timeline: Timeline; length: number } | null>((m, timeline) => {
      const length = pick(timeline)
      return length > (m?.length ?? 0) ? { timeline, length } : m
    }, null)
  const now = rate(tally)
  const previousRate = rate(before)
  return {
    range: r,
    previous: prev,
    tally,
    rate: now,
    previousRate,
    delta:
      now !== null && previousRate !== null && before.eligible >= MIN_SAMPLE && tally.eligible >= MIN_SAMPLE
        ? now - previousRate
        : null,
    completions,
    entries,
    minutes,
    perfectDays,
    activeDays,
    perDay: completions / length,
    perWeek: (completions / length) * 7,
    perMonth: (completions / length) * 30.4375,
    habits,
    best: sampled[0] ?? null,
    lowest: sampled.length > 1 && sampled.at(-1)!.rate! < sampled[0]!.rate! ? sampled.at(-1)! : null,
    improved: rising[0] ?? null,
    bestWeekday: spread ? wd[0]!.i : null,
    worstWeekday: spread ? wd.at(-1)!.i : null,
    currentStreak: longest((t) => streaksOf(t).current),
    bestStreak: longest((t) => streaksOf(t).best),
  }
}

/** Cantidad acumulada de un hábito dentro del rango, un punto por registro. */
export function cumulative(t: Timeline, r: Range): { day: DayNum; total: number }[] {
  let total = 0
  const src =
    t.amounts.length && t.bundle.habit.kind !== 'check' && t.bundle.habit.kind !== 'limit'
      ? t.amounts
      : t.successDays.map((day) => ({ day, value: 1 }))
  return src
    .filter((a) => a.day >= r.from && a.day <= r.to)
    .map((a) => ({ day: a.day, total: (total += a.value) }))
}
