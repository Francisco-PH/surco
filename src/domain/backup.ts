import { isISODate, parseTime } from './dates'
import { COLORS } from './habits'
import { TABLE_NAMES, type Snapshot, type TableName } from './types'

export const BACKUP_FORMAT = 'surco-backup'
export const BACKUP_VERSION = 1

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  app: string
  exportedAt: string
  counts: Record<string, number>
  data: Snapshot
}

export const emptySnapshot = (): Snapshot => Object.fromEntries(TABLE_NAMES.map((t) => [t, []])) as unknown as Snapshot

const LOCAL_META = new Set(['timer', 'backup'])
export function createBackup(data: Snapshot, app: string, now: Date): BackupFile {
  // El temporizador y los datos de respaldo pertenecen al dispositivo, no a la copia.
  const clean: Snapshot = { ...data, meta: data.meta.filter((m) => !LOCAL_META.has(m.id)) }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app,
    exportedAt: now.toISOString(),
    counts: Object.fromEntries(TABLE_NAMES.map((t) => [t, clean[t].length])),
    data: clean,
  }
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (max: number) => (v: unknown) => typeof v === 'string' && v.length <= max
const num = (a: number, b: number) => (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b
const one =
  (...o: unknown[]) =>
  (v: unknown) =>
    o.includes(v)
const nul = (f: (v: unknown) => boolean) => (v: unknown) => v === null || f(v)
const bool = (v: unknown) => typeof v === 'boolean'
const time = (v: unknown) => typeof v === 'string' && parseTime(v) !== null
const list = (f: (v: unknown) => boolean, max: number) => (v: unknown) =>
  Array.isArray(v) && v.length <= max && v.every(f)
const shape = (s: Record<string, (v: unknown) => boolean>) => (v: unknown) =>
  isObj(v) && Object.entries(s).every(([k, f]) => f(v[k]))

const id = str(200)
const stamp = num(0, 1e14)
const day = num(1, 7)
const color = one(...COLORS)
const schedule = (v: unknown): boolean => {
  if (!isObj(v)) return false
  switch (v.type) {
    case 'daily':
      return true
    case 'weekdays':
      return list(day, 7)(v.days) && (v.days as []).length > 0 && num(1, 52)(v.everyWeeks) && isISODate(v.anchor)
    case 'monthdays':
      return list(num(-1, 31), 32)(v.days) && (v.days as []).length > 0
    case 'interval':
      return num(1, 365)(v.every) && Number.isInteger(v.every) && isISODate(v.anchor)
    case 'weekly':
      return one('days', 'total')(v.measure) && num(1, 7)(v.times) && one(1, 7)(v.weekStart)
    case 'monthly':
      return one('days', 'total')(v.measure) && num(1, 31)(v.times)
    default:
      return false
  }
}
const goal = shape({
  target: num(0, 1e7),
  unit: str(40),
  taper: nul(shape({ step: num(0, 1e7), everyDays: num(1, 3650), floor: num(0, 1e7) })),
})

const VALIDATORS: Record<TableName, (v: unknown) => boolean> = {
  habits: shape({
    id,
    updatedAt: stamp,
    createdAt: stamp,
    name: (v) => str(60)(v) && (v as string).trim() !== '',
    description: str(2000),
    motivation: str(2000),
    cue: str(500),
    icon: str(40),
    color,
    categoryId: nul(id),
    kind: one('check', 'quantity', 'duration', 'limit'),
    startDate: isISODate,
    endDate: nul(isISODate),
    moment: one('any', 'morning', 'afternoon', 'evening'),
    preferredTime: nul(time),
    priority: one(1, 2, 3),
    difficulty: nul(one(1, 2, 3)),
    order: num(-1e9, 1e9),
    archivedOn: nul(isISODate),
  }),
  versions: shape({ id, updatedAt: stamp, habitId: id, from: isISODate, schedule, goal }),
  pauses: shape({
    id,
    updatedAt: stamp,
    habitId: id,
    from: isISODate,
    to: nul(isISODate),
    reason: one('pause', 'vacation', 'archive'),
  }),
  entries: shape({
    id,
    updatedAt: stamp,
    habitId: id,
    date: isISODate,
    value: num(0, 1e9),
    rest: bool,
    confirmed: bool,
    tz: str(80),
    log: list(shape({ at: stamp, value: num(0, 1e9), source: one('tap', 'manual', 'timer', 'retro') }), 100),
  }),
  notes: shape({
    id,
    updatedAt: stamp,
    createdAt: stamp,
    kind: one('day', 'habit', 'entry', 'achievement', 'break', 'review'),
    habitId: nul(id),
    date: isISODate,
    ref: nul(str(300)),
    text: str(10000),
  }),
  categories: shape({ id, updatedAt: stamp, name: str(60), color, icon: str(40), order: num(-1e9, 1e9) }),
  reminders: shape({ id, updatedAt: stamp, habitId: id, time, days: list(day, 7), enabled: bool }),
  goals: shape({
    id,
    updatedAt: stamp,
    createdAt: stamp,
    habitId: id,
    name: str(80),
    description: str(500),
    metric: one('done', 'sessions', 'amount', 'streak', 'consistency'),
    target: num(0.01, 1e9),
    windowDays: nul(num(7, 3650)),
    from: nul(isISODate),
  }),
  unlocks: shape({ id, updatedAt: stamp, reachedOn: isISODate, celebratedAt: stamp }),
  meta: (v) => {
    if (!isObj(v)) return false
    if (v.id === 'profile') return shape({ name: str(60), onboardedAt: nul(stamp), tips: list(str(60), 100) })(v)
    if (v.id !== 'settings') return false
    return shape({
      theme: one('system', 'light', 'dark'),
      locale: one('es-MX'),
      weekStart: one(1, 7),
      dateFormat: one('long', 'dmy', 'iso'),
      hour12: bool,
      timeZone: str(80),
      dayStartHour: num(0, 5),
      motion: one('system', 'reduced', 'full'),
      haptics: bool,
      notifications: bool,
      quietFrom: time,
      quietTo: time,
      quietEnabled: bool,
      badge: bool,
      homeWeek: bool,
      homeNext: bool,
      homeInsight: bool,
    })(v)
  },
}

export type BackupError =
  | { code: 'not-json' }
  | { code: 'not-surco' }
  | { code: 'newer-version'; version: number }
  | { code: 'invalid-record'; table: TableName; index: number }
  | { code: 'missing-table'; table: TableName }
  | { code: 'duplicate-id'; table: TableName }
  | { code: 'orphan'; table: TableName }

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; error: BackupError }

/** Valida por completo antes de tocar nada: un registro inválido rechaza el archivo. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: { code: 'not-json' } }
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT || !isObj(raw.data) || typeof raw.version !== 'number')
    return { ok: false, error: { code: 'not-surco' } }
  if (raw.version > BACKUP_VERSION) return { ok: false, error: { code: 'newer-version', version: raw.version } }
  const data = raw.data
  for (const table of TABLE_NAMES) {
    const rows = data[table]
    if (!Array.isArray(rows)) return { ok: false, error: { code: 'missing-table', table } }
    const index = rows.findIndex((r) => !VALIDATORS[table](r))
    if (index >= 0) return { ok: false, error: { code: 'invalid-record', table, index } }
    if (new Set(rows.map((r: Obj) => r.id)).size !== rows.length)
      return { ok: false, error: { code: 'duplicate-id', table } }
  }
  const snap = data as unknown as Snapshot
  const habits = new Set(snap.habits.map((h) => h.id))
  const versioned = new Set(snap.versions.map((v) => v.habitId))
  for (const h of habits) if (!versioned.has(h)) return { ok: false, error: { code: 'orphan', table: 'versions' } }
  for (const table of ['versions', 'pauses', 'entries', 'reminders', 'goals'] as const)
    if ((snap[table] as { habitId: string }[]).some((r) => !habits.has(r.habitId)))
      return { ok: false, error: { code: 'orphan', table } }
  if (snap.entries.some((e) => e.id !== `${e.habitId}:${e.date}`))
    return { ok: false, error: { code: 'duplicate-id', table: 'entries' } }
  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT,
      version: raw.version,
      app: String(raw.app ?? ''),
      exportedAt: String(raw.exportedAt ?? ''),
      counts: Object.fromEntries(TABLE_NAMES.map((t) => [t, snap[t].length])),
      data: snap,
    },
  }
}

export interface MergePlan {
  result: Snapshot
  added: Record<TableName, number>
  updated: Record<TableName, number>
  unchanged: number
}
/** Combina por id: gana el registro modificado más recientemente. No borra ni duplica. */
export function mergeSnapshots(current: Snapshot, incoming: Snapshot): MergePlan {
  const result = emptySnapshot()
  const zero = () => Object.fromEntries(TABLE_NAMES.map((t) => [t, 0])) as Record<TableName, number>
  const added = zero()
  const updated = zero()
  let unchanged = 0
  for (const table of TABLE_NAMES) {
    const map = new Map<string, { id: string; updatedAt: number }>(current[table].map((d) => [d.id, d]))
    for (const doc of incoming[table]) {
      const mine = map.get(doc.id)
      if (!mine) added[table]++
      else if (doc.updatedAt > mine.updatedAt) updated[table]++
      else {
        unchanged++
        continue
      }
      map.set(doc.id, doc)
    }
    ;(result as unknown as Record<string, unknown[]>)[table] = [...map.values()]
  }
  return { result, added, updated, unchanged }
}

/** Neutraliza fórmulas para que Excel no las ejecute al abrir el CSV. */
const cell = (v: string | number) => {
  let s = String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
export const toCSV = (rows: (string | number)[][]) => `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`
