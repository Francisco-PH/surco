import { toDay } from './dates'
import { streaksOf } from './streaks'
import type { Timeline } from './timeline'
import type { Unit } from './scheduling'
import type { CustomGoal, DayNum, GoalMetric } from './types'

/**
 * Recorridos automáticos de un hábito. Cada uno mide algo distinto:
 *  done     días, semanas o meses efectivamente cumplidos (nunca baja por fallar)
 *  streak   cumplimientos consecutivos (mejor racha alcanzada)
 *  sessions días con sesión en hábitos de cuota semanal o mensual
 *  volume   cantidad o tiempo acumulado
 */
export type TrackId = 'done' | 'streak' | 'sessions' | 'volume'

const DAYS = [1, 3, 7, 14, 21, 30, 45, 60, 90, 100, 180, 270, 365, 500, 730, 1000]
const WEEKS = [1, 2, 4, 8, 12, 16, 26, 39, 52, 78, 104, 156]
const MONTHS = [1, 2, 3, 6, 9, 12, 18, 24, 36]
const STREAK_DAYS = [3, 7, 14, 21, 30, 45, 60, 90, 100, 180, 270, 365, 500, 730, 1000]
const STREAK_WEEKS = WEEKS.slice(1)
const STREAK_MONTHS = MONTHS.slice(1)
const SESSIONS = [1, 10, 25, 50, 75, 100, 150, 200, 250, 365, 500, 750, 1000]
const HOURS = [1, 5, 10, 25, 50, 100, 150, 200, 250, 365, 500, 750, 1000]

/** Escala base + paso fijo para seguir generando hitos sin límite. */
interface Scale {
  base: number[]
  step: number
}
const byUnit = (u: Unit, d: Scale, w: Scale, m: Scale) => (u === 'day' ? d : u === 'week' ? w : m)

/** Escala 1–2.5–5 a partir de la meta diaria, para páginas, pasos, litros… */
export function volumeScale(target: number): Scale {
  const unit = target > 0 ? target : 1
  const pow = 10 ** Math.floor(Math.log10(unit * 5))
  const start = [1, 2.5, 5, 10].map((k) => k * pow).find((k) => k >= unit * 5) ?? unit * 5
  const base: number[] = []
  const mult = start / 10 ** Math.floor(Math.log10(start))
  const seq = [1, 2.5, 5]
  let i = Math.max(
    0,
    seq.findIndex((k) => Math.abs(k - mult) < 1e-9),
  )
  let p = 10 ** Math.floor(Math.log10(start))
  while (base.length < 12) {
    base.push(Math.round(seq[i]! * p * 100) / 100)
    if (++i === seq.length) {
      i = 0
      p *= 10
    }
  }
  return { base, step: base.at(-1)! }
}

export function thresholdAt(s: Scale, i: number): number {
  return i < s.base.length ? s.base[i]! : s.base.at(-1)! + (i - s.base.length + 1) * s.step
}

export interface Milestone {
  /** Clave estable para no repetir celebraciones. */
  key: string
  threshold: number
  reachedOn: DayNum | null
  /** 1 discreto, 2 notable, 3 mayor. */
  weight: 1 | 2 | 3
}
export interface Track {
  id: TrackId
  unit: Unit | 'minutes' | 'amount' | 'session'
  value: number
  milestones: Milestone[]
  next: Milestone
  /** Umbral del último hito alcanzado (0 si ninguno). */
  prev: number
  /** Avance 0–1 entre el último hito y el siguiente. */
  toNext: number
}

function weightOf(id: TrackId, unit: Track['unit'], n: number): 1 | 2 | 3 {
  if (id === 'volume') {
    if (unit === 'minutes') return n >= 6000 ? 3 : n >= 1500 ? 2 : 1
    return 1
  }
  const days = unit === 'week' ? n * 7 : unit === 'month' ? n * 30 : n
  return days >= 365 ? 3 : days >= 30 ? 2 : 1
}

/** Construye el recorrido a partir de una serie acumulada creciente. */
function track(
  habitId: string,
  id: TrackId,
  unit: Track['unit'],
  scale: Scale,
  series: { day: DayNum; total: number }[],
  value: number,
  ahead: number,
): Track {
  const milestones: Milestone[] = []
  let i = 0
  let pos = 0
  let future = 0
  while (future < ahead) {
    const threshold = thresholdAt(scale, i++)
    while (pos < series.length && series[pos]!.total < threshold) pos++
    const reachedOn = pos < series.length ? series[pos]!.day : null
    if (reachedOn === null) future++
    milestones.push({
      key: `${habitId}:${id}:${unit}:${threshold}`,
      threshold,
      reachedOn,
      weight: weightOf(id, unit, threshold),
    })
  }
  const next = milestones.find((m) => m.reachedOn === null)!
  const prev = milestones[milestones.indexOf(next) - 1]?.threshold ?? 0
  const span = next.threshold - prev
  return {
    id,
    unit,
    value,
    milestones,
    next,
    prev,
    toNext: span > 0 ? Math.min(1, Math.max(0, (value - prev) / span)) : 0,
  }
}

const cache = new WeakMap<Timeline, Track[]>()
export function tracksOf(t: Timeline): Track[] {
  const hit = cache.get(t)
  if (hit) return hit
  const { habit, versions } = t.bundle
  const s = streaksOf(t)
  const unit = s.unit
  const out: Track[] = []

  // Cumplidos: en hábitos por día incluye los días extra; en cuotas, periodos logrados.
  const doneDays =
    unit === 'day'
      ? t.successDays
      : t.obligations.filter((o) => o.unit === unit && o.status === 'done').map((o) => o.doneOn!)
  const doneSeries = doneDays.map((day, i) => ({ day, total: i + 1 }))
  out.push(
    track(
      habit.id,
      'done',
      unit,
      byUnit(unit, { base: DAYS, step: 250 }, { base: WEEKS, step: 52 }, { base: MONTHS, step: 12 }),
      doneSeries,
      doneDays.length,
      4,
    ),
  )

  // Racha: primera vez que alguna racha llegó a cada longitud.
  const streakSeries: { day: DayNum; total: number }[] = []
  let len = 0
  let max = 0
  for (const o of t.obligations) {
    if (o.status === 'open' || o.status === 'excused') continue
    if (o.unit !== unit) {
      len = 0
      continue
    }
    len = o.status === 'done' ? len + 1 : 0
    if (len > max) {
      max = len
      streakSeries.push({ day: o.on, total: len })
    }
  }
  const streak = track(
    habit.id,
    'streak',
    unit,
    byUnit(unit, { base: STREAK_DAYS, step: 250 }, { base: STREAK_WEEKS, step: 52 }, { base: STREAK_MONTHS, step: 12 }),
    streakSeries,
    s.current,
    4,
  )
  // El avance hacia el siguiente hito parte de cero: la racha vigente empieza de nuevo.
  out.push({ ...streak, toNext: Math.min(1, s.current / streak.next.threshold) })

  if (unit !== 'day') {
    const series = t.successDays.map((day, i) => ({ day, total: i + 1 }))
    out.push(track(habit.id, 'sessions', 'session', { base: SESSIONS, step: 250 }, series, series.length, 4))
  }

  if (habit.kind === 'quantity' || habit.kind === 'duration') {
    let total = 0
    const series = t.amounts.map(({ day, value }) => ({ day, total: (total += value) }))
    const scale =
      habit.kind === 'duration'
        ? { base: HOURS.map((h) => h * 60), step: 250 * 60 }
        : volumeScale(versions[0]!.goal.target)
    out.push(
      track(
        habit.id,
        'volume',
        habit.kind === 'duration' ? 'minutes' : 'amount',
        scale,
        series,
        Math.round(total * 100) / 100,
        4,
      ),
    )
  }
  cache.set(t, out)
  return out
}

/** Hito más cercano entre los recorridos principales, para Hoy y el detalle. */
/** Nivel de un hábito: cuántos hitos de cumplimiento lleva. Nunca baja por fallar un día. */
export const levelOf = (t: Timeline): number => tracksOf(t)[0]!.milestones.filter((m) => m.reachedOn !== null).length

export function nearestMilestone(t: Timeline): { track: Track; milestone: Milestone } {
  const tracks = tracksOf(t)
  const best = tracks.reduce((a, b) => (b.toNext > a.toNext ? b : a))
  return { track: best, milestone: best.next }
}

export interface GoalProgress {
  goal: CustomGoal
  current: number
  target: number
  progress: number
  remaining: number
  reachedOn: DayNum | null
}

const inWindow = (goal: CustomGoal) => (goal.from ? toDay(goal.from) : -Infinity)

/** Progreso de un milestone personalizado. */
export function goalProgress(t: Timeline, goal: CustomGoal): GoalProgress {
  const from = inWindow(goal)
  const result = (current: number, reachedOn: DayNum | null, progress?: number): GoalProgress => ({
    goal,
    current: Math.round(current * 100) / 100,
    target: goal.target,
    progress: reachedOn !== null ? 1 : Math.min(1, progress ?? (goal.target > 0 ? current / goal.target : 0)),
    remaining: reachedOn !== null ? 0 : Math.max(0, Math.round((goal.target - current) * 100) / 100),
    reachedOn,
  })
  const nth = (days: DayNum[]) => {
    const list = days.filter((d) => d >= from)
    return result(list.length, list.length >= goal.target ? list[goal.target - 1]! : null)
  }
  switch (goal.metric) {
    case 'done': {
      const unit = streaksOf(t).unit
      return unit === 'day'
        ? nth(t.successDays)
        : nth(t.obligations.filter((o) => o.unit === unit && o.status === 'done').map((o) => o.doneOn!))
    }
    case 'sessions':
      return nth(t.successDays)
    case 'amount': {
      let sum = 0
      let on: DayNum | null = null
      for (const a of t.amounts) {
        if (a.day < from) continue
        sum += a.value
        if (on === null && sum >= goal.target) on = a.day
      }
      return result(sum, on)
    }
    case 'streak': {
      let len = 0
      let on: DayNum | null = null
      for (const o of t.obligations) {
        if (o.status === 'open' || o.status === 'excused' || o.on < from) continue
        len = o.status === 'done' ? len + 1 : 0
        if (on === null && len >= goal.target) on = o.on
      }
      return result(len, on)
    }
    case 'consistency': {
      const window = goal.windowDays ?? 90
      const obs = t.obligations.filter((o) => o.status !== 'open' && o.status !== 'excused' && o.on >= from)
      if (!obs.length) return result(0, null, 0)
      const sorted = [...obs].sort((a, b) => a.on - b.on)
      const origin = Math.max(from, t.obligations[0]!.start)
      let lo = 0
      let done = 0
      let on: DayNum | null = null
      let pct = 0
      let covered = 0
      sorted.forEach((o, i) => {
        if (o.status === 'done') done++
        while (sorted[lo]!.on <= o.on - window) {
          if (sorted[lo]!.status === 'done') done--
          lo++
        }
        pct = (done / (i - lo + 1)) * 100
        covered = Math.min(window, o.on - origin + 1)
        if (on === null && covered >= window && pct >= goal.target) on = o.on
      })
      return result(pct, on, Math.min(1, pct / goal.target) * (covered / window))
    }
  }
}

/**
 * Fecha estimada al ritmo de las últimas 4 semanas.
 * Devuelve null si no hay datos suficientes o faltarían más de cinco años.
 */
export function estimate(t: Timeline, metric: GoalMetric | TrackId, remaining: number): DayNum | null {
  if (remaining <= 0) return null
  const first = t.obligations[0]?.start
  if (first === undefined) return null
  const window = Math.min(28, t.today - first + 1)
  if (window < 14) return null
  const since = t.today - window + 1
  let gained = 0
  let samples = 0
  if (metric === 'amount' || metric === 'volume') {
    for (const a of t.amounts) {
      if (a.day >= since) {
        gained += a.value
        samples++
      }
    }
  } else if (metric === 'sessions' || (metric === 'done' && streaksOf(t).unit === 'day')) {
    samples = gained = t.successDays.filter((d) => d >= since).length
  } else if (metric === 'done') {
    samples = gained = t.obligations.filter((o) => o.doneOn !== null && o.doneOn >= since).length
    samples *= 2 // semanas o meses: con dos basta
  } else return null
  if (samples < 4 || gained <= 0) return null
  const days = Math.ceil(remaining / (gained / window))
  return days <= 365 * 5 ? t.today + days : null
}
