import {
  daysOf,
  habitStats,
  isPerfect,
  summarize,
  type Dataset,
  type HabitStat,
  type Range,
  type Summary,
} from './analytics'
import { addMonths, endOfMonth, endOfYear, startOfMonth, startOfWeek, startOfYear } from './dates'
import { tracksOf, type Milestone, type Track } from './milestones'
import { streaksOf, type StreakRun } from './streaks'
import type { Timeline } from './timeline'
import type { DayNum } from './types'

export type RecapKind = 'week' | 'month' | 'year'
export function recapRange(kind: RecapKind, day: DayNum, weekStart: 1 | 7): Range {
  if (kind === 'week') {
    const from = startOfWeek(day, weekStart)
    return { from, to: from + 6 }
  }
  return kind === 'month'
    ? { from: startOfMonth(day), to: endOfMonth(day) }
    : { from: startOfYear(day), to: endOfYear(day) }
}
export const recapShift = (kind: RecapKind, day: DayNum, dir: -1 | 1): DayNum =>
  kind === 'week' ? day + 7 * dir : addMonths(startOfMonth(day), dir * (kind === 'month' ? 1 : 12))

export interface Recap {
  kind: RecapKind
  range: Range
  summary: Summary
  /** Hitos alcanzados dentro del periodo, los de mayor peso primero. */
  milestones: { timeline: Timeline; track: Track; milestone: Milestone }[]
  /** Racha más larga que tocó el periodo. */
  longest: { timeline: Timeline; run: StreakRun } | null
  bestDay: DayNum | null
  focus: HabitStat | null
  empty: boolean
}

export function recapOf(ds: Dataset, kind: RecapKind, day: DayNum, weekStart: 1 | 7): Recap {
  const full = recapRange(kind, day, weekStart)
  const range = { from: full.from, to: Math.min(full.to, Math.max(ds.today, full.from)) }
  const before = recapRange(kind, recapShift(kind, full.from, -1), weekStart)
  const partial = range.to < full.to
  const prev = partial ? { from: before.from, to: Math.min(before.to, before.from + (range.to - range.from)) } : before
  const summary = summarize(ds, range, prev)
  const milestones: Recap['milestones'] = []
  let longest: Recap['longest'] = null
  for (const timeline of ds.timelines) {
    for (const track of tracksOf(timeline))
      for (const milestone of track.milestones)
        if (milestone.reachedOn !== null && milestone.reachedOn >= range.from && milestone.reachedOn <= range.to)
          milestones.push({ timeline, track, milestone })
    for (const run of streaksOf(timeline).runs)
      if (run.end >= range.from && run.start <= range.to && run.length > (longest?.run.length ?? 1))
        longest = { timeline, run }
  }
  milestones.sort((a, b) => b.milestone.weight - a.milestone.weight || b.milestone.threshold - a.milestone.threshold)
  let bestDay: DayNum | null = null
  let most = 0
  for (const [d, x] of daysOf(ds))
    if (d >= range.from && d <= range.to && isPerfect(x) && x.done > most) {
      most = x.done
      bestDay = d
    }
  const focus =
    habitStats(ds, range, null)
      .filter((h) => h.tally.eligible >= 2 && (h.rate ?? 1) < 0.7)
      .at(-1) ?? null
  return {
    kind,
    range,
    summary,
    milestones,
    longest,
    bestDay,
    focus,
    empty: summary.entries === 0 && summary.tally.eligible === 0,
  }
}
