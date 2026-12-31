import { startOfWeek, toDay } from './dates'
import { daysOf, isPerfect, type Dataset } from './analytics'
import { streaksOf } from './streaks'
import type { DayNum, HabitNote } from './types'

export type AchievementId =
  | 'first-habit'
  | 'first-entry'
  | 'first-perfect-day'
  | 'week-streak'
  | 'perfect-week'
  | 'active-month'
  | 'entries-100'
  | 'entries-1000'
  | 'entries-5000'
  | 'first-record'
  | 'comeback'
  | 'perfect-days-30'
  | 'hours-100'
  | 'reflections-10'
  | 'one-year'

export interface Achievement {
  id: AchievementId
  key: string
  weight: 1 | 2 | 3
  current: number
  target: number
  reachedOn: DayNum | null
}

/** Mejor racha previa mínima para que superarla cuente como récord. */
const MIN_RECORD = 3

/** Logros generales. Se recalculan siempre desde los registros. */
export function achievementsOf(ds: Dataset, notes: HabitNote[], weekStart: 1 | 7): Achievement[] {
  const out: Achievement[] = []
  const push = (id: AchievementId, weight: 1 | 2 | 3, target: number, current: number, reachedOn: DayNum | null) =>
    out.push({ id, key: `global:${id}`, weight, target, current: Math.min(current, target), reachedOn })
  const nth = (id: AchievementId, weight: 1 | 2 | 3, target: number, days: DayNum[]) =>
    push(id, weight, target, days.length, days.length >= target ? days[target - 1]! : null)

  const starts = ds.timelines
    .map((t) => toDay(t.bundle.habit.startDate))
    .filter((d) => d <= ds.today)
    .sort((a, b) => a - b)
  nth('first-habit', 1, 1, starts)

  const records: DayNum[] = []
  for (const t of ds.timelines)
    for (const e of t.bundle.entries.values()) {
      const d = toDay(e.date)
      if (!e.rest && d <= ds.today) records.push(d)
    }
  records.sort((a, b) => a - b)
  nth('first-entry', 1, 1, records)

  const agg = daysOf(ds)
  const perfect = [...agg.keys()].filter((d) => isPerfect(agg.get(d))).sort((a, b) => a - b)
  nth('first-perfect-day', 1, 1, perfect)

  const active = [...new Set(records)]
  let run = 0
  let bestRun = 0
  let on: DayNum | null = null
  active.forEach((d, i) => {
    run = i > 0 && active[i - 1] === d - 1 ? run + 1 : 1
    bestRun = Math.max(bestRun, run)
    if (run === 7 && on === null) on = d
  })
  push('week-streak', 1, 7, bestRun, on)

  // Semana perfecta: semana natural cerrada con obligaciones diarias en ≥3 días, todos perfectos.
  const weeks = new Map<DayNum, { days: number; ok: number }>()
  for (const [d, x] of agg) {
    if (!x.daily) continue
    const w = startOfWeek(d, weekStart)
    const e = weeks.get(w) ?? { days: 0, ok: 0 }
    e.days++
    if (isPerfect(x)) e.ok++
    weeks.set(w, e)
  }
  const goodWeeks = [...weeks]
    .filter(([w, x]) => w + 6 <= ds.today && x.days >= 3 && x.ok === x.days)
    .map(([w]) => w + 6)
    .sort((a, b) => a - b)
  nth('perfect-week', 2, 1, goodWeeks)

  nth('active-month', 2, 30, active)
  nth('entries-100', 2, 100, records)
  nth('entries-1000', 3, 1000, records)
  nth('entries-5000', 3, 5000, records)

  const recordsBeaten: DayNum[] = []
  const comebacks: DayNum[] = []
  for (const t of ds.timelines) {
    const s = streaksOf(t)
    let best = 0
    let len = 0
    let bestBefore = 0
    for (const o of t.obligations) {
      if (o.status === 'open' || o.status === 'excused' || o.unit !== s.unit) continue
      if (o.status === 'done') {
        len++
        if (len > bestBefore && bestBefore >= MIN_RECORD && len === bestBefore + 1) recordsBeaten.push(o.on)
        best = Math.max(best, len)
      } else {
        bestBefore = best
        len = 0
      }
    }
    s.runs.forEach((r, i) => {
      const p = s.runs[i - 1]
      if (p && p.brokenOn !== null && p.length >= MIN_RECORD) comebacks.push(r.start)
    })
  }
  nth(
    'first-record',
    2,
    1,
    recordsBeaten.sort((a, b) => a - b),
  )
  nth(
    'comeback',
    2,
    1,
    comebacks.sort((a, b) => a - b),
  )
  nth('perfect-days-30', 2, 30, perfect)

  const minutes = ds.timelines
    .filter((t) => t.bundle.habit.kind === 'duration')
    .flatMap((t) => t.amounts)
    .sort((a, b) => a.day - b.day)
  let sum = 0
  let hundred: DayNum | null = null
  for (const m of minutes) {
    sum += m.value
    if (hundred === null && sum >= 6000) hundred = m.day
  }
  push('hours-100', 3, 100, Math.floor(sum / 60), hundred)

  nth(
    'reflections-10',
    1,
    10,
    notes.map((n) => toDay(n.date)).sort((a, b) => a - b),
  )

  const first = records[0]
  const year = first === undefined ? undefined : records.find((d) => d >= first + 364)
  push('one-year', 3, 365, first === undefined ? 0 : records.at(-1)! - first + 1, year ?? null)
  return out
}
