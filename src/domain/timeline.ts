import { toDay, toISO } from './dates'
import {
  isPeriod,
  lifespan,
  matchesDay,
  pausedOn,
  periodOf,
  segments,
  targetOn,
  unitOf,
  versionOn,
  type Unit,
} from './scheduling'
import type { DayNum, HabitBundle, HabitEntry, HabitKind } from './types'

/**
 * Obligación: lo que el hábito pedía en un día, semana o mes.
 * Es la única fuente de verdad para rachas, calendario y estadísticas.
 */
export type ObligationStatus =
  | 'done'
  | 'partial'
  | 'missed'
  /** Límite sin registro: no se asume éxito, pero se distingue de un incumplimiento. */
  | 'norecord'
  /** Todavía hay tiempo: no cuenta como incumplida. */
  | 'open'
  /** Descanso, o periodo incompleto que no se alcanzó: neutral. */
  | 'excused'

export interface Obligation {
  unit: Unit
  start: DayNum
  end: DayNum
  status: ObligationStatus
  /** Avance 0–1 respecto a la meta. */
  progress: number
  value: number
  target: number
  /** Día en que se cumplió. */
  doneOn: DayNum | null
  /** Día al que se atribuye en estadísticas: cuando se cumplió o, si no, cuando venció. */
  on: DayNum
}

export interface Timeline {
  bundle: HabitBundle
  today: DayNum
  obligations: Obligation[]
  /** Obligación diaria por día (solo programaciones por día). */
  byDay: Map<DayNum, Obligation>
  /** Días con la meta del día alcanzada, programados o extra, en orden. */
  successDays: DayNum[]
  /** Días con cantidad registrada, en orden. */
  amounts: { day: DayNum; value: number }[]
}

export interface Evaluation {
  status: ObligationStatus
  progress: number
}

/** Evalúa el registro de un día frente a su meta. */
export function evaluateDay(
  kind: HabitKind,
  entry: HabitEntry | undefined,
  target: number,
  isOpen: boolean,
): Evaluation {
  if (entry?.rest) return { status: 'excused', progress: 0 }
  if (kind === 'limit') {
    if (!entry) return { status: isOpen ? 'open' : 'norecord', progress: 0 }
    if (entry.value > target) return { status: 'missed', progress: 0 }
    if (isOpen && !entry.confirmed) return { status: 'open', progress: 0 }
    return { status: 'done', progress: 1 }
  }
  const value = entry?.value ?? 0
  if (value >= target) return { status: 'done', progress: 1 }
  const progress = target > 0 ? Math.max(0, value / target) : 0
  if (isOpen) return { status: 'open', progress }
  return { status: value > 0 ? 'partial' : 'missed', progress }
}

/** Un registro que solo guarda descanso no aporta cantidad. */
const amountOf = (e: HabitEntry | undefined) => (e && !e.rest ? e.value : 0)

function build(b: HabitBundle, today: DayNum): Timeline {
  const kind = b.habit.kind
  const obligations: Obligation[] = []
  const byDay = new Map<DayNum, Obligation>()

  for (const seg of segments(b, today)) {
    const { schedule, goal } = seg.version
    const from = toDay(seg.version.from)
    if (!isPeriod(schedule)) {
      for (let day = seg.start; day <= seg.end; day++) {
        if (!matchesDay(schedule, day) || pausedOn(b, day)) continue
        const entry = b.entries.get(toISO(day))
        const target = targetOn(goal, from, day)
        const ev = evaluateDay(kind, entry, target, day === today)
        const ob: Obligation = {
          unit: 'day',
          start: day,
          end: day,
          ...ev,
          value: amountOf(entry),
          target,
          doneOn: ev.status === 'done' ? day : null,
          on: day,
        }
        obligations.push(ob)
        byDay.set(day, ob)
      }
      continue
    }

    // Cuotas: periodos completos o recortados por inicio, fin, pausa o cambio de versión.
    const life = lifespan(b)
    const next = b.versions[b.versions.indexOf(seg.version) + 1]
    const hardEnd = Math.min(life.end, next ? toDay(next.from) - 1 : Number.MAX_SAFE_INTEGER)
    for (let p = periodOf(schedule, seg.start); p.start <= seg.end; p = periodOf(schedule, p.end + 1)) {
      const start = Math.max(p.start, seg.start)
      const end = Math.min(p.end, hardEnd)
      const target = schedule.measure === 'days' ? schedule.times : goal.target
      let count = 0
      let available = 0
      let doneOn: DayNum | null = null
      for (let day = start; day <= end; day++) {
        if (!pausedOn(b, day)) available++
        if (day > today) continue
        const v = amountOf(b.entries.get(toISO(day)))
        if (schedule.measure === 'days') count += v > 0 && v >= goal.target ? 1 : 0
        else count += v
        if (doneOn === null && count >= target) doneOn = day
      }
      const full = available === p.end - p.start + 1
      let status: ObligationStatus
      if (doneOn !== null) status = 'done'
      else if (end >= today) status = 'open'
      else if (!full) status = 'excused'
      else status = count > 0 ? 'partial' : 'missed'
      // Un periodo totalmente en pausa no pide nada.
      if (available === 0 && doneOn === null) continue
      obligations.push({
        unit: unitOf(schedule),
        start,
        end,
        status,
        progress: target > 0 ? Math.min(1, count / target) : 0,
        value: count,
        target,
        doneOn,
        on: doneOn ?? end,
      })
    }
  }

  const successDays: DayNum[] = []
  const amounts: { day: DayNum; value: number }[] = []
  const days = [...b.entries.values()].map((e) => ({ e, day: toDay(e.date) }))
  days.sort((a, c) => a.day - c.day)
  for (const { e, day } of days) {
    if (day > today) continue
    const value = amountOf(e)
    if (value > 0) amounts.push({ day, value })
    const ob = byDay.get(day)
    if (ob) {
      if (ob.status === 'done') successDays.push(day)
    } else if (!e.rest && meetsDailyGoal(b, e, day, today)) successDays.push(day)
  }
  return { bundle: b, today, obligations, byDay, successDays, amounts }
}

/** Meta del día alcanzada fuera de una obligación diaria (sesión de cuota o día extra). */
function meetsDailyGoal(b: HabitBundle, e: HabitEntry, day: DayNum, today: DayNum): boolean {
  const v = versionOn(b.versions, day)
  if (isPeriod(v.schedule) && v.schedule.measure === 'total') return e.value > 0
  const target = targetOn(v.goal, toDay(v.from), day)
  const s = evaluateDay(b.habit.kind, e, target, day === today).status
  return s === 'done'
}

const cache = new WeakMap<HabitBundle, Timeline>()
/** Cálculo con memoria: solo se rehace el hábito cuyo contenido cambió. */
export function timelineOf(b: HabitBundle, today: DayNum): Timeline {
  const hit = cache.get(b)
  if (hit && hit.today === today) return hit
  const t = build(b, today)
  cache.set(b, t)
  return t
}

export type DayState =
  | 'done'
  | 'partial'
  | 'missed'
  | 'norecord'
  | 'pending'
  /** Cuota semanal o mensual: día libre sin sesión. */
  | 'flex'
  /** Cumplido en un día que no tocaba. */
  | 'extra'
  | 'unscheduled'
  | 'paused'
  | 'rest'
  | 'future'
  /** Antes del inicio, después del fin o archivado. */
  | 'outside'

export interface DayInfo {
  state: DayState
  value: number
  target: number
  progress: number
  scheduled: boolean
  /** En 'limit', se pasó del máximo (se distingue de no haber registrado). */
  exceeded: boolean
}

/** Estado de un hábito en un día. Lo usan Hoy, los calendarios y el detalle. */
export function dayInfo(t: Timeline, day: DayNum): DayInfo {
  const b = t.bundle
  const life = lifespan(b)
  const entry = b.entries.get(toISO(day))
  const value = amountOf(entry)
  const v = versionOn(b.versions, day)
  const target = targetOn(v.goal, toDay(v.from), day)
  const info = (state: DayState, progress = 0, scheduled = false): DayInfo => ({
    state,
    value,
    target,
    progress,
    scheduled,
    exceeded: b.habit.kind === 'limit' && value > target,
  })

  if (day < life.start || day > life.end) return info(value > 0 && day <= t.today ? 'extra' : 'outside')
  const period = isPeriod(v.schedule)
  const paused = pausedOn(b, day)
  const matches = !period && matchesDay(v.schedule as never, day)
  if (day > t.today) {
    if (paused) return info('paused')
    if (entry?.rest) return info('rest', 0, matches)
    return info(period || matches ? 'future' : 'unscheduled', 0, matches)
  }
  if (entry?.rest) return info('rest', 0, matches)
  const ob = t.byDay.get(day)
  if (ob) {
    const state: DayState = ob.status === 'open' ? 'pending' : (ob.status as DayState)
    return info(state, ob.progress, true)
  }
  const daily = period && v.schedule.type !== 'daily' && 'measure' in v.schedule ? v.schedule : null
  const hit = entry ? meetsDailyGoal(b, entry, day, t.today) : false
  if (daily && !paused) {
    if (hit) return info('done', 1)
    if (value > 0) return info('partial', target > 0 ? Math.min(1, value / target) : 0)
    return info('flex')
  }
  if (hit) return info('extra', 1)
  if (value > 0) return info('partial', target > 0 ? Math.min(1, value / target) : 0)
  return info(paused ? 'paused' : 'unscheduled')
}

/** Cuota en curso (semana o mes que contiene el día), si el hábito usa cuotas. */
export const quotaOn = (t: Timeline, day: DayNum): Obligation | null =>
  t.obligations.find((o) => o.unit !== 'day' && o.start <= day && day <= o.end) ?? null
