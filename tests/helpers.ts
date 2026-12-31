import { toDay, toISO } from '@/domain/dates'
import { entryId } from '@/domain/entries'
import type {
  DayNum,
  Goal,
  Habit,
  HabitBundle,
  HabitEntry,
  HabitKind,
  HabitPause,
  HabitVersion,
  Schedule,
} from '@/domain/types'

export const D = toDay
export interface Opts {
  id?: string
  kind?: HabitKind
  start: string
  end?: string | null
  schedule?: Schedule
  goal?: Partial<Goal>
  versions?: { from: string; schedule: Schedule; goal?: Partial<Goal> }[]
  pauses?: [string, string | null][]
  /** Fechas cumplidas (valor = meta) o pares fecha/valor. */
  log?: (string | [string, number])[]
  rest?: string[]
  confirmed?: string[]
  archivedOn?: string | null
}
const goal = (g?: Partial<Goal>): Goal => ({ target: 1, unit: '', taper: null, ...g })
export function bundle(o: Opts): HabitBundle {
  const id = o.id ?? 'h1'
  const habit: Habit = {
    id,
    name: id,
    description: '',
    motivation: '',
    cue: '',
    icon: 'leaf',
    color: 'petroleo',
    categoryId: null,
    kind: o.kind ?? 'check',
    startDate: o.start,
    endDate: o.end ?? null,
    moment: 'any',
    preferredTime: null,
    priority: 2,
    difficulty: null,
    order: 0,
    archivedOn: o.archivedOn ?? null,
    createdAt: 0,
    updatedAt: 0,
  }
  const versions: HabitVersion[] = (
    o.versions ?? [
      { from: o.start, schedule: o.schedule ?? { type: 'daily' as const }, ...(o.goal && { goal: o.goal }) },
    ]
  ).map((v, i) => ({
    id: `${id}-v${i}`,
    habitId: id,
    from: v.from,
    schedule: v.schedule,
    goal: goal(v.goal),
    updatedAt: 0,
  }))
  const pauses: HabitPause[] = (o.pauses ?? []).map(([from, to], i) => ({
    id: `${id}-p${i}`,
    habitId: id,
    from,
    to,
    reason: 'pause',
    updatedAt: 0,
  }))
  const entries = new Map<string, HabitEntry>()
  const add = (date: string, value: number, rest = false) =>
    entries.set(date, {
      id: entryId(id, date),
      habitId: id,
      date,
      value,
      rest,
      confirmed: o.confirmed?.includes(date) ?? false,
      log: [],
      tz: 'UTC',
      updatedAt: 0,
    })
  for (const l of o.log ?? []) typeof l === 'string' ? add(l, versions[0]!.goal.target) : add(l[0], l[1])
  for (const r of o.rest ?? []) add(r, 0, true)
  return { habit, versions, pauses, entries }
}
/** Lista de fechas consecutivas, ambas incluidas. */
export const span = (from: string, to: string): string[] => {
  const out: string[] = []
  for (let d: DayNum = toDay(from); d <= toDay(to); d++) out.push(toISO(d))
  return out
}
