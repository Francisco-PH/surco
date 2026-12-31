import {
  byWeekday,
  habitStats,

  rate,

  summarize,
  tallyHabit,
  type Dataset,
  type Range,
} from './analytics'
import { startOfMonth, weekday } from './dates'
import { activePause } from './habits'
import { tracksOf } from './milestones'
import { streaksOf } from './streaks'

/**
 * Observaciones deterministas. Cada una exige una muestra mínima y solo describe
 * lo que pasó: nunca causas ni predicciones. La redacción vive en i18n/insights.ts.
 */
export type Insight =
  | { id: 'trend'; tone: 'up' | 'down'; points: number; weeks: number }
  | { id: 'best-weekday'; tone: 'up'; weekday: number; rate: number }
  | { id: 'weekend'; tone: 'down' | 'up'; weekend: number; weekdays: number }
  | { id: 'record'; tone: 'up'; habitId: string; length: number }
  | { id: 'near-record'; tone: 'neutral'; habitId: string; remaining: number }
  | { id: 'near-milestone'; tone: 'neutral'; habitId: string; remaining: number; threshold: number }
  | { id: 'last30'; tone: 'neutral'; done: number; total: number }
  | { id: 'time'; tone: 'neutral'; minutes: number }
  | { id: 'attention'; tone: 'down'; habitId: string; rate: number }
  | { id: 'break-point'; tone: 'neutral'; habitId: string; weekday: number; count: number; total: number }
  | { id: 'recovery'; tone: 'up'; habitId: string; days: number }

export function insightsOf(ds: Dataset): Insight[] {
  const out: Insight[] = []
  const t = ds.today
  const last30: Range = { from: t - 29, to: t }
  const s30 = summarize(ds, last30, null)

  // Lo que mira hacia adelante solo aplica a hábitos vigentes: ni archivados ni en pausa.
  const live = ds.timelines.filter((tl) => !tl.bundle.habit.archivedOn && !activePause(tl.bundle, t))
  const near: Extract<Insight, { id: 'near-milestone' }>[] = []
  const records: Extract<Insight, { id: 'record' }>[] = []
  for (const tl of live) {
    const s = streaksOf(tl)
    const id = tl.bundle.habit.id
    const before = s.runs.slice(0, -1).filter((r) => r.unit === s.unit)
    const prevBest = Math.max(0, ...before.map((r) => r.length))
    if (prevBest >= 3 && s.current > prevBest) records.push({ id: 'record', tone: 'up', habitId: id, length: s.current })
    else if (s.best >= 5 && s.current > 0 && s.toRecord <= 3 && s.current < s.best)
      out.push({ id: 'near-record', tone: 'neutral', habitId: id, remaining: s.toRecord })
    const done = tracksOf(tl)[0]!
    const left = done.next.threshold - done.value
    if (done.value >= 3 && left <= Math.max(2, Math.round(done.next.threshold * 0.1)))
      near.push({ id: 'near-milestone', tone: 'neutral', habitId: id, remaining: left, threshold: done.next.threshold })
  }
  // Uno de cada tipo: el récord más largo y el hito más cercano.
  out.push(...records.sort((a, b) => b.length - a.length).slice(0, 1))
  out.push(...near.sort((a, b) => a.remaining - b.remaining).slice(0, 1))

  // Cuatro semanas contra las cuatro anteriores.
  const now = sum(ds, { from: t - 27, to: t })
  const prior = sum(ds, { from: t - 55, to: t - 28 })
  if (now.eligible >= 12 && prior.eligible >= 12) {
    const points = Math.round((rate(now)! - rate(prior)!) * 100)
    if (Math.abs(points) >= 5) out.push({ id: 'trend', tone: points > 0 ? 'up' : 'down', points, weeks: 4 })
  }

  const wd = byWeekday(ds, { from: t - 89, to: t })
  const rated = wd
    .map((x, i) => ({ weekday: i + 1, n: x.eligible, rate: rate(x) }))
    .filter((x) => x.n >= 6)
  if (rated.length >= 5) {
    const sorted = [...rated].sort((a, b) => b.rate! - a.rate!)
    if (sorted[0]!.rate! - sorted[1]!.rate! >= 0.03)
      out.push({ id: 'best-weekday', tone: 'up', weekday: sorted[0]!.weekday, rate: sorted[0]!.rate! })
    const pool = (days: number[]) => {
      const d = days.map((i) => wd[i - 1]!)
      return { n: d.reduce((a, x) => a + x.eligible, 0), done: d.reduce((a, x) => a + x.done, 0) }
    }
    const we = pool([6, 7])
    const wk = pool([1, 2, 3, 4, 5])
    if (we.n >= 8 && wk.n >= 20) {
      const a = we.done / we.n
      const b = wk.done / wk.n
      if (Math.abs(a - b) >= 0.1) out.push({ id: 'weekend', tone: a < b ? 'down' : 'up', weekend: a, weekdays: b })
    }
  }

  if (s30.tally.eligible >= 20)
    out.push({ id: 'last30', tone: 'neutral', done: s30.tally.done, total: s30.tally.eligible })

  const month = summarize(ds, { from: startOfMonth(t), to: t }, null)
  if (month.minutes >= 60) out.push({ id: 'time', tone: 'neutral', minutes: month.minutes })

  const weak = habitStats({ today: t, timelines: live }, last30, null).filter((h) => h.tally.eligible >= 8)
  const low = weak.at(-1)
  if (low && low.rate !== null && low.rate < 0.5)
    out.push({ id: 'attention', tone: 'down', habitId: low.timeline.bundle.habit.id, rate: low.rate })

  // ¿En qué día suelen interrumpirse las rachas?
  for (const tl of ds.timelines) {
    const breaks = streaksOf(tl).runs.filter((r) => r.unit === 'day' && r.brokenOn !== null)
    if (breaks.length >= 5) {
      const counts = Array<number>(8).fill(0)
      for (const b of breaks) counts[weekday(b.brokenOn!)]!++
      const max = Math.max(...counts)
      if (max >= 3 && max / breaks.length >= 0.4 && counts.filter((c) => c === max).length === 1)
        out.push({
          id: 'break-point',
          tone: 'neutral',
          habitId: tl.bundle.habit.id,
          weekday: counts.indexOf(max),
          count: max,
          total: breaks.length,
        })
    }
    const s = streaksOf(tl)
    if (s.avgRecoveryDays !== null && s.runs.length >= 4 && s.avgRecoveryDays <= 3)
      out.push({ id: 'recovery', tone: 'up', habitId: tl.bundle.habit.id, days: Math.round(s.avgRecoveryDays) })
  }
  const order: Insight['id'][] = [
    'record',
    'near-milestone',
    'near-record',
    'trend',
    'attention',
    'best-weekday',
    'weekend',
    'time',
    'last30',
    'break-point',
    'recovery',
  ]
  return out.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
}

function sum(ds: Dataset, r: Range) {
  let done = 0
  let eligible = 0
  for (const t of ds.timelines) {
    const x = tallyHabit(t, r)
    done += x.done
    eligible += x.eligible
  }
  return { done, eligible, partial: 0, missed: 0, norecord: 0, effort: 0 }
}

