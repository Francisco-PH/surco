import type { AchievementId } from '@/domain/achievements'
import type { Insight } from '@/domain/insights'
import type { TrackId, Track } from '@/domain/milestones'
import type { DayState } from '@/domain/timeline'
import type { CustomGoal, GoalMetric, Habit, Moment } from '@/domain/types'
import type { BackupError } from '@/domain/backup'
import type { DraftError } from '@/domain/habits'
import type { Aim } from '@/domain/library'
import { t, tn } from '.'
import { fmtCompact, fmtMinutes, fmtNumber, fmtPct, unitCount, unitName, WEEKDAYS } from './format'

export type TrackInfo = Pick<Track, 'id' | 'unit'>

export function trackName(h: Habit, tr: TrackInfo, unit: string): string {
  switch (tr.id) {
    case 'done':
      if (h.kind === 'limit') return t('Días logrados')
      return tr.unit === 'week' ? t('Semanas') : tr.unit === 'month' ? t('Meses') : t('Días')
    case 'streak':
      return t('Racha')
    case 'sessions':
      return t('Sesiones')
    case 'volume':
      return tr.unit === 'minutes' ? t('Tiempo') : unit ? unit.charAt(0).toUpperCase() + unit.slice(1) : t('Cantidad')
  }
}
/** Qué cuenta exactamente cada recorrido. */
export function trackHelp(id: TrackId, h: Habit): string {
  switch (id) {
    case 'done':
      return h.kind === 'limit'
        ? t('Días registrados dentro de tu límite. Fallar un día no resta.')
        : t('Todo lo que has cumplido, seguido o no. Fallar un día no resta.')
    case 'streak':
      return t('Cumplimientos consecutivos. Los días libres, pausas y descansos no la rompen.')
    case 'sessions':
      return t('Cada día con sesión, aunque la semana o el mes no se complete.')
    case 'volume':
      return t('La suma de todo lo registrado, incluidos los avances parciales.')
  }
}
export function trackAmount(tr: TrackInfo, n: number, unit: string): string {
  if (tr.id === 'volume') return tr.unit === 'minutes' ? fmtMinutes(n) : `${fmtNumber(n)} ${unitName(unit, n)}`.trim()
  if (tr.id === 'sessions') return tn(n, '{n} sesión', '{n} sesiones')
  return unitCount(tr.unit as 'day' | 'week' | 'month', n)
}
export function milestoneTitle(tr: TrackInfo, n: number, unit: string): string {
  if (tr.id === 'done' && n === 1) return t('Primer cumplimiento')
  if (tr.id === 'sessions' && n === 1) return t('Primera sesión')
  const amount = trackAmount(tr, n, unit)
  if (tr.id === 'streak') return tr.unit === 'day' ? t('{x} seguidos', { x: amount }) : t('{x} de racha', { x: amount })
  return tr.id === 'done'
    ? t('{x} cumplidos', { x: amount })
        .replace('semanas cumplidos', 'semanas cumplidas')
        .replace('semana cumplidos', 'semana cumplida')
    : amount
}
/** Texto corto dentro del sello. */
export const sealLabel = (tr: TrackInfo, n: number) =>
  tr.unit === 'minutes' ? `${fmtNumber(n / 60, 0)} h` : n >= 10000 ? fmtCompact(n) : fmtNumber(n, 1)

export function metricName(m: GoalMetric): string {
  return {
    done: t('Cumplimientos'),
    sessions: t('Sesiones'),
    amount: t('Cantidad acumulada'),
    streak: t('Racha'),
    consistency: t('Constancia'),
  }[m]
}
export function goalAmount(g: CustomGoal, h: Habit, unit: string, n: number): string {
  if (g.metric === 'consistency') return `${fmtNumber(n, 0)} %`
  if (g.metric === 'amount')
    return h.kind === 'duration' ? fmtMinutes(n) : `${fmtNumber(n)} ${unitName(unit, n)}`.trim()
  return fmtNumber(n)
}

const ACH: Record<AchievementId, [string, string]> = {
  'first-habit': ['Primer surco', 'Creaste tu primer hábito.'],
  'first-entry': ['Primer registro', 'Anotaste tu primer avance.'],
  'first-perfect-day': ['Primer día completo', 'Cumpliste todo lo que tocaba en un día.'],
  'week-streak': ['Siete días presentes', 'Registraste algo siete días seguidos.'],
  'perfect-week': ['Semana perfecta', 'Una semana entera sin dejar nada pendiente.'],
  'active-month': ['Primer mes activo', 'Treinta días distintos con registro.'],
  'entries-100': ['Cien registros', 'Tu historial ya cuenta una historia.'],
  'entries-1000': ['Mil registros', 'Mil decisiones pequeñas a tu favor.'],
  'entries-5000': ['Cinco mil registros', 'Esto ya es parte de quién eres.'],
  'first-record': ['Récord superado', 'Rebasaste tu mejor racha anterior.'],
  comeback: ['De vuelta', 'Retomaste un hábito después de una interrupción.'],
  'perfect-days-30': ['Treinta días completos', 'Treinta días con todo cumplido.'],
  'hours-100': ['Cien horas', 'Cien horas dedicadas a lo que te importa.'],
  'reflections-10': ['Diez reflexiones', 'Te detuviste a pensar diez veces.'],
  'one-year': ['Un año de progreso', 'Doce meses entre tu primer registro y hoy.'],
}
export const achievementText = (id: AchievementId) => ({ title: t(ACH[id][0]), body: t(ACH[id][1]) })

export const momentName = (m: Moment) =>
  ({ any: t('En cualquier momento'), morning: t('Mañana'), afternoon: t('Tarde'), evening: t('Noche') })[m]

export function stateName(s: DayState, exceeded = false): string {
  if (s === 'missed' && exceeded) return t('Límite superado')
  return {
    done: t('Cumplido'),
    partial: t('Parcial'),
    missed: t('No cumplido'),
    norecord: t('Sin registro'),
    pending: t('Pendiente'),
    flex: t('Día libre de cuota'),
    extra: t('Cumplido extra'),
    unscheduled: t('No programado'),
    paused: t('En pausa'),
    rest: t('Descanso'),
    future: t('Próximo'),
    outside: t('Fuera del periodo del hábito'),
  }[s]
}

export const aimName = (a: Aim) =>
  ({
    energia: t('Tener más energía'),
    cuerpo: t('Mover el cuerpo'),
    mente: t('Cuidar la mente'),
    enfoque: t('Enfocarme mejor'),
    dinero: t('Ordenar mi dinero'),
    descanso: t('Descansar bien'),
    vinculos: t('Estar con los míos'),
    dejar: t('Dejar o reducir algo'),
  })[a]

const plural = (i: number) => (i >= 6 ? `${WEEKDAYS[i - 1]}s` : WEEKDAYS[i - 1]!)
/** Redacción de cada observación. Solo describe datos; nunca atribuye causas. */
export function insightText(i: Insight, name: (id: string) => string): string {
  switch (i.id) {
    case 'trend':
      return i.points > 0
        ? t('Tu cumplimiento subió {n} puntos en las últimas cuatro semanas frente a las cuatro anteriores.', {
            n: i.points,
          })
        : t('Tu cumplimiento bajó {n} puntos en las últimas cuatro semanas frente a las cuatro anteriores.', {
            n: -i.points,
          })
    case 'best-weekday':
      return t('Los {day} son tus días de mayor cumplimiento: {p} en los últimos 90 días.', {
        day: t(plural(i.weekday)),
        p: fmtPct(i.rate),
      })
    case 'weekend':
      return i.weekend < i.weekdays
        ? t('Los fines de semana cumples menos que entre semana: {a} frente a {b}.', {
            a: fmtPct(i.weekend),
            b: fmtPct(i.weekdays),
          })
        : t('Los fines de semana cumples más que entre semana: {a} frente a {b}.', {
            a: fmtPct(i.weekend),
            b: fmtPct(i.weekdays),
          })
    case 'record':
      return t('{h}: superaste tu mejor racha y ya vas en {n}.', { h: name(i.habitId), n: i.length })
    case 'near-record':
      return tn(
        i.remaining,
        '{h}: te falta {n} cumplimiento para un nuevo récord.',
        '{h}: te faltan {n} cumplimientos para un nuevo récord.',
        { h: name(i.habitId) },
      )
    case 'near-milestone':
      return tn(
        i.remaining,
        '{h}: estás a {n} cumplimiento del hito de {x}.',
        '{h}: estás a {n} cumplimientos del hito de {x}.',
        { h: name(i.habitId), x: i.threshold },
      )
    case 'last30':
      return t('En los últimos 30 días cumpliste {a} de {b} objetivos.', {
        a: fmtNumber(i.done),
        b: fmtNumber(i.total),
      })
    case 'time':
      return t('Este mes has dedicado {x} a tus hábitos de tiempo.', { x: fmtMinutes(i.minutes) })
    case 'attention':
      return t(
        '{h} necesita atención: {p} de cumplimiento en 30 días. Una meta más pequeña puede ayudarte a retomarlo.',
        { h: name(i.habitId), p: fmtPct(i.rate) },
      )
    case 'break-point':
      return t('{h}: {a} de tus {b} interrupciones fueron en {day}.', {
        h: name(i.habitId),
        a: i.count,
        b: i.total,
        day: t(WEEKDAYS[i.weekday - 1]!),
      })
    case 'recovery':
      return tn(
        i.days,
        '{h}: cuando fallas, sueles volver en {n} día.',
        '{h}: cuando fallas, sueles volver en {n} días.',
        { h: name(i.habitId) },
      )
  }
}

export function draftErrorText(e: DraftError): string {
  return {
    'name-required': t('Escribe un nombre para el hábito.'),
    'name-long': t('Usa 60 caracteres o menos.'),
    'target-invalid': t('La meta debe ser un número mayor que cero.'),
    'times-invalid': t('Elige cuántos días, entre 1 y el total del periodo.'),
    'days-required': t('Elige al menos un día.'),
    'every-invalid': t('Usa un número entero entre 1 y 365.'),
    'dates-order': t('La fecha final debe ser posterior al inicio.'),
    'date-invalid': t('Revisa la fecha.'),
    'time-invalid': t('Revisa la hora.'),
    'limit-period': t('Los límites se registran por día. Elige una frecuencia diaria.'),
    'taper-invalid': t('Revisa la reducción: el paso debe ser mayor que cero y el límite final, menor que el actual.'),
  }[e]
}

export function backupErrorText(e: BackupError): string {
  switch (e.code) {
    case 'not-json':
      return t('El archivo no se puede leer. Elige un respaldo .json de Surco.')
    case 'not-surco':
      return t('Este archivo no es un respaldo de Surco.')
    case 'newer-version':
      return t('El respaldo viene de una versión más nueva de Surco. Actualiza la app e inténtalo otra vez.')
    case 'invalid-record':
      return t('El respaldo tiene un registro dañado ({table}, posición {n}). No se importó nada.', {
        table: e.table,
        n: e.index + 1,
      })
    case 'missing-table':
      return t('Al respaldo le falta una sección ({table}). No se importó nada.', { table: e.table })
    case 'duplicate-id':
      return t('El respaldo tiene registros repetidos ({table}). No se importó nada.', { table: e.table })
    case 'orphan':
      return t('El respaldo tiene registros sin hábito ({table}). No se importó nada.', { table: e.table })
  }
}
