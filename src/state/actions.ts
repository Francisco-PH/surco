import { createBackup, emptySnapshot, mergeSnapshots, type BackupFile } from '@/domain/backup'
import { toISO } from '@/domain/dates'
import { addValue, entryId, setRest, setValue, type EntryContext } from '@/domain/entries'
import {
  activePause,
  createHabit,
  editHabit,
  restoreHabit,
  resumePause,
  type HabitDraft,
  type Stamp,
} from '@/domain/habits'
import { dayInfo, timelineOf } from '@/domain/timeline'
import type {
  CustomGoal,
  DayNum,
  EntryLog,
  Habit,
  HabitBundle,
  HabitCategory,
  HabitEntry,
  HabitNote,
  HabitPause,
  Reminder,
  TimerState,
  UserProfile,
  UserSettings,
} from '@/domain/types'
import { resolveZone } from '@/domain/dates'
import type { Op, SafetyCopy } from '@/data/repository'
import { t } from '@/i18n'
import { haptic } from '@/platform/haptics'
import {
  checkFullDay,
  commit,
  flush,
  getRepository,
  newId,
  now,
  profileOf,
  replaceData,
  settingsOf,
  snapshotNow,
  timerOf,
  useApp,
} from './store'

const S = () => useApp.getState()
const stamp = (): Stamp => ({ id: newId, now: now() })
const bundle = (id: string): HabitBundle | undefined => S().memory.bundles.get(id)

// ---------- Registros ----------
function context(habitId: string, day: DayNum, source: EntryLog['source']): EntryContext {
  return {
    habitId,
    date: toISO(day),
    now: now(),
    tz: resolveZone(settingsOf(S().memory).timeZone),
    source: day < S().today ? 'retro' : source,
  }
}
const entryOf = (id: string, day: DayNum) => bundle(id)?.entries.get(toISO(day))

function saveEntry(prev: HabitEntry | undefined, next: HabitEntry | null, undo: string) {
  const op: Op = next ? { table: 'entries', put: [next] } : { table: 'entries', del: prev ? [prev.id] : [] }
  void commit([op], { undo })
  haptic(next ? 'tap' : 'light')
  if (next && next.date === toISO(S().today)) checkFullDay()
}

/** Fija el valor del día. En límites, `confirmed` cierra el día. */
export function logValue(
  habitId: string,
  day: DayNum,
  value: number,
  confirmed = false,
  source: EntryLog['source'] = 'manual',
) {
  const b = bundle(habitId)
  if (!b || day > S().today) return
  const prev = entryOf(habitId, day)
  saveEntry(
    prev,
    setValue(prev, value, context(habitId, day, source), confirmed),
    t('{name}: registrado', { name: b.habit.name }),
  )
}
export function logAdd(habitId: string, day: DayNum, delta: number, source: EntryLog['source'] = 'tap') {
  const b = bundle(habitId)
  if (!b || day > S().today) return
  const prev = entryOf(habitId, day)
  saveEntry(prev, addValue(prev, delta, context(habitId, day, source)), t('{name}: registrado', { name: b.habit.name }))
}
/** Un toque: cumple el hábito; si ya estaba cumplido, quita el registro. */
export function toggleDone(habitId: string, day: DayNum) {
  const b = bundle(habitId)
  if (!b || day > S().today) return
  const prev = entryOf(habitId, day)
  const info = dayInfo(timelineOf(b, S().today), day)
  if (info.state === 'done' || info.state === 'extra') return clearEntry(habitId, day)
  if (b.habit.kind === 'limit') return logValue(habitId, day, prev && !prev.rest ? prev.value : 0, true, 'tap')
  logValue(habitId, day, info.target, false, 'tap')
}
export function clearEntry(habitId: string, day: DayNum) {
  const b = bundle(habitId)
  const prev = entryOf(habitId, day)
  if (b && prev) saveEntry(prev, null, t('{name}: registro quitado', { name: b.habit.name }))
}
export function toggleRest(habitId: string, day: DayNum) {
  const b = bundle(habitId)
  if (!b) return
  const prev = entryOf(habitId, day)
  if (prev?.rest) return clearEntry(habitId, day)
  saveEntry(
    prev,
    setRest(prev, context(habitId, day, 'manual')),
    t('{name}: descanso planificado', { name: b.habit.name }),
  )
}

// ---------- Hábitos ----------
export function addHabit(draft: HabitDraft): string {
  const max = Math.max(0, ...[...S().memory.habits.values()].map((h) => h.order))
  const { habit, version } = createHabit(draft, max + 1, stamp())
  void commit([
    { table: 'habits', put: [habit] },
    { table: 'versions', put: [version] },
  ])
  return habit.id
}
export function updateHabit(id: string, draft: HabitDraft) {
  const b = bundle(id)
  if (!b) return
  const r = editHabit(b, draft, S().today, stamp())
  void commit(
    [
      { table: 'habits', put: [r.habit] },
      { table: 'versions', put: r.versions, del: r.removed },
    ],
    { undo: t('Cambios guardados'), milestones: 'silent' },
  )
}
const touch = <T extends { updatedAt: number }>(d: T): T => ({ ...d, updatedAt: now() })

export function archiveHabit(id: string) {
  const b = bundle(id)
  if (!b) return
  void commit([{ table: 'habits', put: [touch<Habit>({ ...b.habit, archivedOn: toISO(S().today) })] }], {
    undo: t('{name} archivado', { name: b.habit.name }),
    milestones: 'skip',
  })
}
export function unarchiveHabit(id: string) {
  const b = bundle(id)
  if (!b) return
  const r = restoreHabit(b, S().today, stamp())
  void commit(
    [
      { table: 'habits', put: [r.habit] },
      { table: 'pauses', put: r.pause ? [r.pause] : [] },
    ],
    { undo: t('{name} restaurado', { name: b.habit.name }), milestones: 'skip' },
  )
}
export function pauseHabits(ids: string[], from: string, to: string | null, reason: 'pause' | 'vacation' = 'pause') {
  const put = ids.map((habitId) => ({ id: newId(), habitId, from, to, reason, updatedAt: now() }))
  void commit([{ table: 'pauses', put }], {
    undo: ids.length === 1 ? t('Hábito en pausa') : t('Hábitos en pausa'),
    milestones: 'skip',
  })
}
export function resumeHabits(ids: string[]) {
  const put: HabitPause[] = []
  const del: string[] = []
  for (const id of ids) {
    const b = bundle(id)
    const p = b && activePause(b, S().today)
    if (!p) continue
    const next = resumePause(p, S().today, now())
    if (next) put.push(next)
    else del.push(p.id)
  }
  void commit([{ table: 'pauses', put, del }], {
    undo: ids.length === 1 ? t('Hábito reanudado') : t('Hábitos reanudados'),
    milestones: 'skip',
  })
}
/** Elimina el hábito y todo lo que depende de él en una sola operación. */
export function deleteHabit(id: string) {
  const m = S().memory
  const b = m.bundles.get(id)
  if (!b) return
  const of = (rows: Iterable<{ id: string; habitId: string | null }>) =>
    [...rows].filter((r) => r.habitId === id).map((r) => r.id)
  const goals = of(m.goals.values())
  void commit(
    [
      { table: 'entries', del: [...b.entries.values()].map((e) => e.id) },
      { table: 'versions', del: of(m.versions.values()) },
      { table: 'pauses', del: of(m.pauses.values()) },
      { table: 'notes', del: of(m.notes.values()) },
      { table: 'reminders', del: of(m.reminders.values()) },
      { table: 'goals', del: goals },
      {
        table: 'unlocks',
        del: [...m.unlocks.keys()].filter((k) => k.startsWith(`${id}:`) || goals.some((g) => k === `goal:${g}`)),
      },
      { table: 'habits', del: [id] },
    ],
    { undo: t('{name} eliminado', { name: b.habit.name }), milestones: 'skip' },
  )
}
export function moveHabit(ids: string[], id: string, dir: -1 | 1) {
  const i = ids.indexOf(id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= ids.length) return
  const list = [...ids]
  ;[list[i], list[j]] = [list[j]!, list[i]!]
  const m = S().memory.habits
  // Reordena solo dentro de las posiciones que ya ocupaban estos hábitos.
  const slots = ids.map((x) => m.get(x)!.order).sort((a, b) => a - b)
  const uniq = slots.every((s, k) => k === 0 || s > slots[k - 1]!) ? slots : slots.map((_, k) => k)
  void commit([{ table: 'habits', put: list.map((x, k) => touch<Habit>({ ...m.get(x)!, order: uniq[k]! })) }], {
    milestones: 'skip',
  })
}

// ---------- Categorías, notas, metas y recordatorios ----------
export function saveCategory(c: Omit<HabitCategory, 'updatedAt' | 'id' | 'order'> & { id?: string }) {
  const m = S().memory.categories
  const prev = c.id ? m.get(c.id) : undefined
  const id = c.id ?? newId()
  const order = prev?.order ?? Math.max(-1, ...[...m.values()].map((x) => x.order)) + 1
  void commit([{ table: 'categories', put: [{ ...c, id, order, updatedAt: now() }] }], { milestones: 'skip' })
  return id
}
/** Los hábitos se conservan sin categoría. */
export function deleteCategory(id: string) {
  const habits = [...S().memory.habits.values()].filter((h) => h.categoryId === id)
  void commit(
    [
      { table: 'habits', put: habits.map((h) => touch<Habit>({ ...h, categoryId: null })) },
      { table: 'categories', del: [id] },
    ],
    { undo: t('Categoría eliminada'), milestones: 'skip' },
  )
}
export function saveNote(n: Pick<HabitNote, 'kind' | 'habitId' | 'date' | 'ref' | 'text'> & { id?: string }) {
  const text = n.text.trim()
  const prev = n.id ? S().memory.notes.get(n.id) : undefined
  if (!text) {
    if (prev) deleteNote(prev.id)
    return
  }
  const id = n.id ?? newId()
  void commit([{ table: 'notes', put: [{ ...n, text, id, createdAt: prev?.createdAt ?? now(), updatedAt: now() }] }])
}
export const deleteNote = (id: string) =>
  void commit([{ table: 'notes', del: [id] }], { undo: t('Nota eliminada'), milestones: 'skip' })
export function saveGoal(g: Omit<CustomGoal, 'id' | 'updatedAt' | 'createdAt'> & { id?: string }) {
  const prev = g.id ? S().memory.goals.get(g.id) : undefined
  const id = g.id ?? newId()
  const doc: CustomGoal = { ...g, id, createdAt: prev?.createdAt ?? now(), updatedAt: now() }
  void commit([{ table: 'goals', put: [doc] }], { undo: t('Meta guardada'), milestones: 'silent' })
}
export const deleteGoal = (id: string) =>
  void commit(
    [
      { table: 'goals', del: [id] },
      { table: 'unlocks', del: [`goal:${id}`] },
    ],
    { undo: t('Meta eliminada'), milestones: 'skip' },
  )
export function saveReminders(habitId: string, list: Omit<Reminder, 'updatedAt' | 'habitId'>[]) {
  const keep = new Set(list.map((r) => r.id))
  const old = [...S().memory.reminders.values()].filter((r) => r.habitId === habitId)
  void commit(
    [
      {
        table: 'reminders',
        put: list.map((r) => ({ ...r, habitId, updatedAt: now() })),
        del: old.filter((r) => !keep.has(r.id)).map((r) => r.id),
      },
    ],
    { milestones: 'skip' },
  )
}

// ---------- Preferencias ----------
export const saveSettings = (patch: Partial<UserSettings>) =>
  commit([{ table: 'meta', put: [touch({ ...settingsOf(S().memory), ...patch })] }], { milestones: 'skip' })
export const saveProfile = (patch: Partial<UserProfile>) =>
  commit([{ table: 'meta', put: [touch({ ...profileOf(S().memory), ...patch })] }], { milestones: 'skip' })
export const dismissTip = (id: string) => {
  const p = profileOf(S().memory)
  if (!p.tips.includes(id)) void saveProfile({ tips: [...p.tips, id] })
}

// ---------- Temporizador ----------
const saveTimer = (x: Omit<TimerState, 'id' | 'updatedAt'>) =>
  void commit([{ table: 'meta', put: [{ id: 'timer', updatedAt: now(), ...x }] }], { milestones: 'skip' })
export const elapsedMs = (x: TimerState | undefined, at: number) =>
  x ? x.accumulatedMs + (x.startedAt ? Math.max(0, at - x.startedAt) : 0) : 0
export function startTimer(habitId: string) {
  const cur = timerOf(S().memory)
  if (cur?.habitId === habitId && cur.startedAt) return
  if (cur?.habitId === habitId) return saveTimer({ ...cur, startedAt: now() })
  if (cur?.habitId) finishTimer()
  saveTimer({ habitId, date: toISO(S().today), startedAt: now(), accumulatedMs: 0 })
}
export function pauseTimer() {
  const cur = timerOf(S().memory)
  if (cur?.startedAt) saveTimer({ ...cur, startedAt: null, accumulatedMs: elapsedMs(cur, now()) })
}
export const discardTimer = () => void commit([{ table: 'meta', del: ['timer'] }], { milestones: 'skip' })
/** Suma el tiempo al día en que empezó la sesión (en minutos, mínimo uno si pasó de 30 s). */
export function finishTimer(): number {
  const cur = timerOf(S().memory)
  if (!cur?.habitId) return 0
  const minutes = Math.round(elapsedMs(cur, now()) / 60000)
  const { habitId, date } = cur
  discardTimer()
  if (minutes > 0 && bundle(habitId)) {
    const [y, m, d] = date.split('-').map(Number) as [number, number, number]
    logAdd(habitId, Date.UTC(y, m - 1, d) / 864e5, minutes, 'timer')
  }
  return minutes
}

// ---------- Respaldos ----------
export function makeBackup(): BackupFile {
  return createBackup(snapshotNow(), __APP_VERSION__, new Date(now()))
}
export const markExported = () =>
  commit([{ table: 'meta', put: [{ id: 'backup', lastExportAt: now(), lastImportAt: null, updatedAt: now() }] }], {
    milestones: 'skip',
  })

async function safety(reason: SafetyCopy['reason']) {
  await flush()
  await getRepository().saveSafetyCopy({ id: newId(), at: now(), reason, data: snapshotNow() })
}
export const planMerge = (b: BackupFile) => mergeSnapshots(snapshotNow(), b.data)
/** Importa tras guardar una copia automática. Si falla, los datos anteriores siguen intactos. */
export async function importBackup(b: BackupFile, mode: 'merge' | 'replace') {
  await safety('before-import')
  await replaceData(mode === 'merge' ? planMerge(b).result : b.data)
}
export async function restoreSafety(copy: SafetyCopy) {
  await safety('before-restore')
  await replaceData(copy.data)
}
export async function resetAll() {
  await safety('before-reset')
  await replaceData(emptySnapshot())
  try {
    localStorage.removeItem('surco:ultimo-dia-completo')
  } catch {
    /* nada que limpiar */
  }
}
export { entryId }
