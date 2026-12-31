import type { Unit } from './scheduling'
import type { Obligation, Timeline } from './timeline'
import type { DayNum } from './types'

export type StreakEnd = 'ongoing' | 'missed' | 'partial' | 'norecord' | 'change'
export interface StreakRun {
  unit: Unit
  length: number
  /** Primer día de la racha y último cumplimiento. */
  start: DayNum
  end: DayNum
  reason: StreakEnd
  /** Día en que se interrumpió. */
  brokenOn: DayNum | null
}

export interface Streaks {
  unit: Unit
  current: number
  currentStart: DayNum | null
  best: number
  bestRun: StreakRun | null
  /** Todas las rachas en orden cronológico; la vigente, si hay, es la última. */
  runs: StreakRun[]
  lastDone: DayNum | null
  /** Cumplimientos seguidos que faltan para superar el récord. */
  toRecord: number
  /** Días que tardó en promedio en volver tras una interrupción. */
  avgRecoveryDays: number | null
}

/**
 * Racha = obligaciones consecutivas cumplidas en la unidad del hábito.
 * - Los días no programados, pausas y descansos no generan obligación o son neutrales.
 * - Una obligación abierta no rompe ni suma.
 * - Un parcial vencido, un incumplimiento o un límite sin registro cierran la racha.
 * - Al cambiar de unidad (día → semana) la racha se cierra sin contarse como interrupción.
 */
export function computeRuns(obligations: Obligation[]): StreakRun[] {
  const runs: StreakRun[] = []
  let run: StreakRun | null = null
  const close = (reason: StreakEnd, on: DayNum | null) => {
    if (run) runs.push({ ...run, reason, brokenOn: on })
    run = null
  }
  for (const o of obligations) {
    if (o.status === 'open' || o.status === 'excused') continue
    if (run && (run as StreakRun).unit !== o.unit) close('change', null)
    if (o.status === 'done') {
      const day = o.doneOn ?? o.end
      const start = o.unit === 'day' ? day : o.start
      const prev: StreakRun = run ?? { unit: o.unit, length: 0, start, end: day, reason: 'ongoing', brokenOn: null }
      run = { ...prev, length: prev.length + 1, end: day }
    } else close(o.status, o.end)
  }
  close('ongoing', null)
  return runs
}

const cache = new WeakMap<Timeline, Streaks>()
export function streaksOf(t: Timeline): Streaks {
  const hit = cache.get(t)
  if (hit) return hit
  const runs = computeRuns(t.obligations)
  const unit = t.obligations.at(-1)?.unit ?? 'day'
  const last = runs.at(-1)
  if (last?.reason === 'ongoing' && last.unit !== unit) last.reason = 'change'
  const live = last?.reason === 'ongoing' ? last : null
  const same = runs.filter((r) => r.unit === unit)
  const bestRun = same.reduce<StreakRun | null>((a, r) => (!a || r.length >= a.length ? r : a), null)
  const best = bestRun?.length ?? 0
  const gaps: number[] = []
  for (let i = 1; i < runs.length; i++) {
    if (runs[i - 1]!.brokenOn !== null) gaps.push(runs[i]!.start - runs[i - 1]!.end)
  }
  const s: Streaks = {
    unit,
    current: live?.length ?? 0,
    currentStart: live?.start ?? null,
    best,
    bestRun,
    runs,
    lastDone: t.successDays.at(-1) ?? null,
    toRecord: best - (live?.length ?? 0) + 1,
    avgRecoveryDays: gaps.length ? gaps.reduce((a, g) => a + g, 0) / gaps.length : null,
  }
  cache.set(t, s)
  return s
}
