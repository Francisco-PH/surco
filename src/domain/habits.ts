import { isISODate, parseTime, toDay, toISO } from './dates'
import { isPeriod, periodOf } from './scheduling'
import type {
  ColorKey,
  DayNum,
  Goal,
  Habit,
  HabitBundle,
  HabitKind,
  HabitPause,
  HabitVersion,
  Instant,
  Moment,
  Schedule,
} from './types'

/** Orden comprobado para distinguirse también con daltonismo (docs/design/design-system.md). */
export const COLORS: ColorKey[] = ['anil', 'barro', 'petroleo', 'maiz', 'jamaica', 'nopal', 'bugambilia', 'grana']

/** Lo que edita el formulario. */
export interface HabitDraft {
  name: string
  description: string
  motivation: string
  cue: string
  icon: string
  color: ColorKey
  categoryId: string | null
  kind: HabitKind
  startDate: string
  endDate: string | null
  moment: Moment
  preferredTime: string | null
  priority: 1 | 2 | 3
  difficulty: 1 | 2 | 3 | null
  schedule: Schedule
  goal: Goal
}

export function emptyDraft(today: DayNum): HabitDraft {
  return {
    name: '',
    description: '',
    motivation: '',
    cue: '',
    icon: 'sprout',
    color: 'petroleo',
    categoryId: null,
    kind: 'check',
    startDate: toISO(today),
    endDate: null,
    moment: 'any',
    preferredTime: null,
    priority: 2,
    difficulty: null,
    schedule: { type: 'daily' },
    goal: { target: 1, unit: '', taper: null },
  }
}

export type DraftError =
  | 'name-required'
  | 'name-long'
  | 'target-invalid'
  | 'times-invalid'
  | 'days-required'
  | 'every-invalid'
  | 'dates-order'
  | 'date-invalid'
  | 'time-invalid'
  | 'limit-period'
  | 'taper-invalid'

/** Valida el borrador. Devuelve errores por campo para mostrarlos junto a él. */
export function validateDraft(d: HabitDraft): Partial<Record<keyof HabitDraft, DraftError>> {
  const e: Partial<Record<keyof HabitDraft, DraftError>> = {}
  if (!d.name.trim()) e.name = 'name-required'
  else if (d.name.trim().length > 60) e.name = 'name-long'
  if (!isISODate(d.startDate)) e.startDate = 'date-invalid'
  if (d.endDate !== null) {
    if (!isISODate(d.endDate)) e.endDate = 'date-invalid'
    else if (d.endDate < d.startDate) e.endDate = 'dates-order'
  }
  if (d.preferredTime !== null && parseTime(d.preferredTime) === null) e.preferredTime = 'time-invalid'
  const min = d.kind === 'limit' ? 0 : 0.01
  if (!Number.isFinite(d.goal.target) || d.goal.target < min || d.goal.target > 1e7) e.goal = 'target-invalid'
  const tp = d.goal.taper
  if (tp && !(tp.step > 0 && tp.everyDays >= 1 && tp.floor >= 0 && tp.floor < d.goal.target)) e.goal = 'taper-invalid'
  const s = d.schedule
  if ((s.type === 'weekdays' || s.type === 'monthdays') && !s.days.length) e.schedule = 'days-required'
  if (s.type === 'interval' && !(Number.isInteger(s.every) && s.every >= 1 && s.every <= 365))
    e.schedule = 'every-invalid'
  if (isPeriod(s)) {
    if (d.kind === 'limit') e.schedule = 'limit-period'
    const max = s.type === 'weekly' ? 7 : 28
    if (s.measure === 'days' && !(Number.isInteger(s.times) && s.times >= 1 && s.times <= max))
      e.schedule = 'times-invalid'
  }
  return e
}

/** Ajusta detalles que dependen del tipo para que no queden combinaciones sin sentido. */
export function normalizeDraft(d: HabitDraft): HabitDraft {
  const goal: Goal = { ...d.goal }
  if (d.kind === 'check') goal.target = Math.max(1, Math.round(goal.target))
  if (d.kind === 'duration') goal.unit = 'min'
  if (d.kind !== 'limit') goal.taper = null
  let schedule = d.schedule
  if (isPeriod(schedule) && schedule.measure === 'total' && d.kind === 'check')
    schedule = { ...schedule, measure: 'days' }
  if (schedule.type === 'weekdays' || schedule.type === 'monthdays')
    schedule = { ...schedule, days: [...new Set(schedule.days)].sort((a, b) => a - b) } as Schedule
  return {
    ...d,
    name: d.name.trim(),
    description: d.description.trim(),
    motivation: d.motivation.trim(),
    cue: d.cue.trim(),
    goal,
    schedule,
  }
}

export interface Stamp {
  id: () => string
  now: Instant
}

const fields = (d: HabitDraft) => ({
  name: d.name,
  description: d.description,
  motivation: d.motivation,
  cue: d.cue,
  icon: d.icon,
  color: d.color,
  categoryId: d.categoryId,
  kind: d.kind,
  startDate: d.startDate,
  endDate: d.endDate,
  moment: d.moment,
  preferredTime: d.preferredTime,
  priority: d.priority,
  difficulty: d.difficulty,
})

export function createHabit(draft: HabitDraft, order: number, s: Stamp): { habit: Habit; version: HabitVersion } {
  const d = normalizeDraft(draft)
  const id = s.id()
  return {
    habit: { id, ...fields(d), order, archivedOn: null, createdAt: s.now, updatedAt: s.now },
    version: { id: s.id(), habitId: id, from: d.startDate, schedule: d.schedule, goal: d.goal, updatedAt: s.now },
  }
}

export const draftOf = (b: HabitBundle): HabitDraft => {
  const v = b.versions.at(-1)!
  return { ...fields(b.habit as unknown as HabitDraft), schedule: v.schedule, goal: v.goal }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Edita un hábito sin reescribir su pasado: si cambian la programación o la meta,
 * nace una versión que rige desde hoy (o desde el inicio del periodo en curso si
 * la cuota sigue siendo del mismo tipo). Lo anterior se evalúa con su versión.
 */
export function editHabit(
  b: HabitBundle,
  draft: HabitDraft,
  today: DayNum,
  s: Stamp,
): { habit: Habit; versions: HabitVersion[]; removed: string[] } {
  const d = normalizeDraft(draft)
  const habit: Habit = { ...b.habit, ...fields(d), kind: b.habit.kind, updatedAt: s.now }
  const last = b.versions.at(-1)!
  const versions: HabitVersion[] = []
  const removed: string[] = []

  // Si se adelanta o retrasa el inicio, la primera versión lo acompaña.
  const first = b.versions[0]!
  const firstMoves = first.from !== d.startDate && b.versions.length === 1
  const changed = !same(last.schedule, d.schedule) || !same(last.goal, d.goal)

  if (!changed) {
    if (firstMoves) versions.push({ ...first, from: d.startDate, updatedAt: s.now })
    return { habit, versions, removed }
  }
  let from = Math.max(today, toDay(d.startDate))
  if (isPeriod(d.schedule) && last.schedule.type === d.schedule.type)
    from = Math.max(toDay(d.startDate), periodOf(d.schedule, from).start)
  const replaced = b.versions.filter((v) => toDay(v.from) >= from)
  const keep = b.versions.length - replaced.length
  // Sin historia previa que proteger, se ajusta la versión existente.
  const base = keep === 0 ? { ...first, from: d.startDate } : { id: s.id(), habitId: habit.id, from: toISO(from) }
  for (const v of replaced) if (v.id !== base.id) removed.push(v.id)
  versions.push({ ...base, schedule: d.schedule, goal: d.goal, updatedAt: s.now })
  return { habit, versions, removed }
}

export function duplicateDraft(b: HabitBundle, today: DayNum, suffix: string): HabitDraft {
  const d = draftOf(b)
  const start = toISO(today)
  const schedule = 'anchor' in d.schedule ? { ...d.schedule, anchor: start } : d.schedule
  return { ...d, name: `${d.name} ${suffix}`.slice(0, 60), startDate: start, endDate: null, schedule }
}

export const activePause = (b: HabitBundle, today: DayNum): HabitPause | null =>
  b.pauses.find((p) => toDay(p.from) <= today && (p.to === null || toDay(p.to) >= today)) ?? null

/** Al restaurar, el tiempo archivado queda como pausa: no genera incumplimientos. */
export function restoreHabit(b: HabitBundle, today: DayNum, s: Stamp): { habit: Habit; pause: HabitPause | null } {
  const from = b.habit.archivedOn
  const habit = { ...b.habit, archivedOn: null, updatedAt: s.now }
  const gap = from !== null && toDay(from) < today
  return {
    habit,
    pause: gap
      ? { id: s.id(), habitId: b.habit.id, from, to: toISO(today - 1), reason: 'archive', updatedAt: s.now }
      : null,
  }
}

/** Reanudar: la pausa termina ayer; si empezó hoy, desaparece. */
export function resumePause(p: HabitPause, today: DayNum, now: Instant): HabitPause | null {
  return toDay(p.from) >= today ? null : { ...p, to: toISO(today - 1), updatedAt: now }
}
