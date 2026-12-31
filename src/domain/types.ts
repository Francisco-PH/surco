/**
 * Modelo de dominio. Sin dependencias de React, IndexedDB ni del navegador.
 * Reglas y fórmulas: docs/domain/.
 */

/** Fecha de calendario local 'AAAA-MM-DD'. Nunca es un instante. */
export type ISODate = string
/** Marca de tiempo absoluta en milisegundos (Date.now()). */
export type Instant = number
/** Día como número entero desde 1970-01-01, para aritmética rápida. */
export type DayNum = number

export type HabitKind = 'check' | 'quantity' | 'duration' | 'limit'
export type Moment = 'any' | 'morning' | 'afternoon' | 'evening'
export type ColorKey =
  'anil' | 'barro' | 'petroleo' | 'maiz' | 'jamaica' | 'nopal' | 'bugambilia' | 'grana'

export interface Doc {
  id: string
  updatedAt: Instant
}

export interface Habit extends Doc {
  name: string
  description: string
  motivation: string
  /** Señal que dispara el hábito: "Después de…" (intención de implementación). */
  cue: string
  icon: string
  color: ColorKey
  categoryId: string | null
  kind: HabitKind
  startDate: ISODate
  endDate: ISODate | null
  moment: Moment
  preferredTime: string | null
  priority: 1 | 2 | 3
  difficulty: 1 | 2 | 3 | null
  order: number
  /** Primer día en el que el hábito dejó de contar por estar archivado. */
  archivedOn: ISODate | null
  createdAt: Instant
}

export type Schedule =
  | { type: 'daily' }
  /** ISO 1 = lunes … 7 = domingo. everyWeeks 2 = semanas alternas desde el ancla. */
  | { type: 'weekdays'; days: number[]; everyWeeks: number; anchor: ISODate }
  /** 1…31; -1 = último día. Un día que no existe en el mes cae en el último. */
  | { type: 'monthdays'; days: number[] }
  | { type: 'interval'; every: number; anchor: ISODate }
  /** Cuota por periodo: días cumplidos ('days') o suma de cantidades ('total'). */
  | { type: 'weekly'; measure: 'days' | 'total'; times: number; weekStart: 1 | 7 }
  | { type: 'monthly'; measure: 'days' | 'total'; times: number }

export interface Goal {
  /** Meta por día (o por periodo si la cuota mide 'total'). En 'limit', máximo permitido. */
  target: number
  unit: string
  /** Solo 'limit': baja el máximo `step` cada `everyDays` hasta `floor`. */
  taper: { step: number; everyDays: number; floor: number } | null
}

/** Versión de programación y meta vigente desde `from`. Preserva el historial. */
export interface HabitVersion extends Doc {
  habitId: string
  from: ISODate
  schedule: Schedule
  goal: Goal
}

export interface HabitPause extends Doc {
  habitId: string
  from: ISODate
  to: ISODate | null
  reason: 'pause' | 'vacation' | 'archive'
}

export interface EntryLog {
  at: Instant
  value: number
  source: 'tap' | 'manual' | 'timer' | 'retro'
}

/** Un registro por hábito y día: id = `${habitId}:${date}`, así no puede duplicarse. */
export interface HabitEntry extends Doc {
  habitId: string
  date: ISODate
  value: number
  /** Descanso planificado: día neutro. */
  rest: boolean
  /** Solo 'limit': la persona dio el día por cerrado. */
  confirmed: boolean
  log: EntryLog[]
  tz: string
}

export type NoteKind = 'day' | 'habit' | 'entry' | 'achievement' | 'break' | 'review'
export interface HabitNote extends Doc {
  kind: NoteKind
  habitId: string | null
  date: ISODate
  /** Clave del logro o del periodo revisado, si aplica. */
  ref: string | null
  text: string
  createdAt: Instant
}

export interface HabitCategory extends Doc {
  name: string
  color: ColorKey
  icon: string
  order: number
}

export interface Reminder extends Doc {
  habitId: string
  time: string
  days: number[]
  enabled: boolean
}

export type GoalMetric = 'done' | 'sessions' | 'amount' | 'streak' | 'consistency'
/** Milestone personalizado. */
export interface CustomGoal extends Doc {
  habitId: string
  name: string
  description: string
  metric: GoalMetric
  target: number
  /** Solo 'consistency': ventana móvil en días. */
  windowDays: number | null
  /** Cuenta desde esta fecha; null = desde el inicio del hábito. */
  from: ISODate | null
  createdAt: Instant
}

/** Hito ya celebrado. Evita repetir celebraciones; la fecha real se recalcula. */
export interface Unlock extends Doc {
  reachedOn: ISODate
  celebratedAt: Instant
}

export type ThemePref = 'system' | 'light' | 'dark'
export interface UserSettings extends Doc {
  id: 'settings'
  theme: ThemePref
  locale: 'es-MX'
  weekStart: 1 | 7
  dateFormat: 'long' | 'dmy' | 'iso'
  hour12: boolean
  /** 'auto' o identificador IANA. */
  timeZone: string
  /** Hora (0–5) en que empieza un nuevo día. */
  dayStartHour: number
  motion: 'system' | 'reduced' | 'full'
  haptics: boolean
  notifications: boolean
  quietFrom: string
  quietTo: string
  quietEnabled: boolean
  badge: boolean
  homeWeek: boolean
  homeNext: boolean
  homeInsight: boolean
}

export interface UserProfile extends Doc {
  id: 'profile'
  name: string
  onboardedAt: Instant | null
  tips: string[]
}

export interface TimerState extends Doc {
  id: 'timer'
  habitId: string | null
  date: ISODate
  startedAt: Instant | null
  accumulatedMs: number
}

export interface BackupMetadata extends Doc {
  id: 'backup'
  lastExportAt: Instant | null
  lastImportAt: Instant | null
}

export type MetaDoc = UserSettings | UserProfile | TimerState | BackupMetadata

export interface Tables {
  habits: Habit
  versions: HabitVersion
  pauses: HabitPause
  entries: HabitEntry
  notes: HabitNote
  categories: HabitCategory
  reminders: Reminder
  goals: CustomGoal
  unlocks: Unlock
  meta: MetaDoc
}
export type TableName = keyof Tables
export const TABLE_NAMES: TableName[] = [
  'habits',
  'versions',
  'pauses',
  'entries',
  'notes',
  'categories',
  'reminders',
  'goals',
  'unlocks',
  'meta',
]
export type Snapshot = { [K in TableName]: Tables[K][] }

/** Todo lo necesario para calcular un hábito. Inmutable: sirve de clave de caché. */
export interface HabitBundle {
  habit: Habit
  versions: HabitVersion[]
  pauses: HabitPause[]
  entries: ReadonlyMap<ISODate, HabitEntry>
}
