import { create } from 'zustand'
import { achievementsOf } from '@/domain/achievements'
import { dataset, daysOf, type Dataset } from '@/domain/analytics'
import { habitDay, localTime, resolveZone, toDay, toISO } from '@/domain/dates'
import { note, recover } from './journal'
import { defaultCategories, defaultProfile, defaultSettings } from '@/domain/defaults'
import { goalProgress, tracksOf } from '@/domain/milestones'
import { timelineOf } from '@/domain/timeline'
import type {
  BackupMetadata,
  DayNum,
  HabitBundle,
  Snapshot,
  TimerState,
  Unlock,
  UserProfile,
  UserSettings,
} from '@/domain/types'
import { MemoryRepository } from '@/data/memoryRepository'
import type { Op, Repository } from '@/data/repository'
import { emptySnapshot } from '@/domain/backup'
import { activateCatalog, t } from '@/i18n'
import { setFormatPrefs } from '@/i18n/format'
import { fromSnapshot, reduce, toSnapshot, type Memory } from './memory'

export interface Toast {
  id: number
  text: string
  tone: 'info' | 'error'
  action?: { label: string; run: () => void }
  /** El aviso ofrece revertir el último cambio. */
  undo?: boolean
}

/** Hito o logro recién desbloqueado, pendiente de celebrar. */
export interface Celebration {
  key: string
  weight: 1 | 2 | 3
  reachedOn: DayNum
  /** Otros desbloqueados con la misma acción. */
  more: number
}

export interface AppState {
  status: 'loading' | 'ready' | 'failed'
  failure: string | null
  memory: Memory
  today: DayNum
  minutes: number
  persistence: Repository['kind']
  toasts: Toast[]
  celebration: Celebration | null
  /** Día que se acaba de completar, para la celebración de Hoy. */
  completedDay: DayNum | null
  /** Rotación de versiones del service worker lista para aplicarse. */
  update: (() => void) | null
}

const NOW = Date.now()
const boot = (): AppState => ({
  status: 'loading',
  failure: null,
  memory: fromSnapshot(emptySnapshot()),
  today: habitDay(NOW, resolveZone('auto')),
  minutes: 0,
  persistence: 'memory',
  toasts: [],
  celebration: null,
  completedDay: null,
  update: null,
})

export const useApp = create<AppState>()(boot)
const get = useApp.getState
const set = useApp.setState

let repo: Repository = new MemoryRepository()
let queue: Promise<unknown> = Promise.resolve()
let channel: BroadcastChannel | null = null
/** Reloj inyectable: las pruebas y la vista previa fijan la fecha. */
let clock: () => number = Date.now
export const now = () => clock()
export const setClock = (f: () => number) => {
  clock = f
}
export const getRepository = () => repo
export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`

// ---------- Lecturas ----------
// Constantes: un valor nuevo en cada lectura haría que React repintara sin fin.
const NO_SETTINGS = defaultSettings(0)
const NO_PROFILE = defaultProfile(0)
export const settingsOf = (m: Memory): UserSettings =>
  (m.meta.get('settings') as UserSettings | undefined) ?? NO_SETTINGS
export const profileOf = (m: Memory): UserProfile => (m.meta.get('profile') as UserProfile | undefined) ?? NO_PROFILE
export const timerOf = (m: Memory) => m.meta.get('timer') as TimerState | undefined
export const backupMetaOf = (m: Memory) => m.meta.get('backup') as BackupMetadata | undefined

const sortBundles = (a: HabitBundle, b: HabitBundle) =>
  a.habit.order - b.habit.order || a.habit.createdAt - b.habit.createdAt

let dsMemo: { bundles: Memory['bundles']; today: DayNum; all: Dataset; active: Dataset } | null = null
/** Conjuntos de datos compartidos por todas las pantallas (misma fuente de verdad). */
export function datasets(s: Pick<AppState, 'memory' | 'today'>): { all: Dataset; active: Dataset } {
  const { bundles } = s.memory
  if (dsMemo && dsMemo.bundles === bundles && dsMemo.today === s.today) return dsMemo
  const list = [...bundles.values()].sort(sortBundles)
  dsMemo = {
    bundles,
    today: s.today,
    all: dataset(list, s.today),
    active: dataset(
      list.filter((b) => !b.habit.archivedOn),
      s.today,
    ),
  }
  return dsMemo
}

// ---------- Avisos ----------
let toastId = 0
export function toast(text: string, opts: Partial<Omit<Toast, 'id' | 'text'>> = {}) {
  const item: Toast = { id: ++toastId, text, tone: 'info', ...opts }
  // Solo hay un "Deshacer" a la vista y siempre es el del último cambio: revertir uno
  // anterior pisaría lo que se hizo después.
  set((s) => ({
    toasts: [...s.toasts.filter((x) => x.text !== text && !(x.undo && item.undo)).slice(-1), item],
  }))
  return item.id
}
export const dismissToast = (id: number) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }))

// ---------- Escritura ----------
export interface CommitOptions {
  /** Texto del aviso con "Deshacer". */
  undo?: string
  /** 'show' celebra; 'silent' solo marca lo alcanzado (importaciones, carga). */
  milestones?: 'show' | 'silent' | 'skip'
}

/**
 * Única puerta de escritura. Actualiza la memoria al instante y persiste en orden;
 * si el guardado falla, avisa y vuelve a leer lo que sí quedó guardado.
 */
export function commit(ops: Op[], opts: CommitOptions = {}): Promise<void> {
  const real = ops.filter((o) => (o.put?.length ?? 0) + (o.del?.length ?? 0) > 0)
  if (!real.length) return Promise.resolve()
  const before = get()
  const { memory, inverse, touched } = reduce(before.memory, real)
  set({ memory })
  if (real.some((o) => o.table === 'meta')) applyPreferences(memory)
  for (const o of real) if (o.table === 'goals') o.put?.forEach((g) => touched.add(g.habitId))
  const unlockOps = opts.milestones === 'skip' ? [] : unlock(touched, opts.milestones ?? 'show')
  if (opts.undo) {
    const back = [...unlockOps.map((o) => ({ table: 'unlocks', del: o.put!.map((u) => u.id) }) as Op), ...inverse]
    toast(opts.undo, {
      undo: true,
      action: {
        label: t('Deshacer'),
        run: () => {
          set({ celebration: null, completedDay: null })
          void commit(back, { milestones: 'skip' })
        },
      },
    })
  }
  return persist([...real, ...unlockOps])
}

function persist(ops: Op[]): Promise<void> {
  const saved = repo.kind === 'indexeddb' ? note(ops) : () => undefined
  const task = queue.then(() => repo.apply(ops)).finally(saved)
  queue = task.catch(() => undefined)
  return task.then(
    () => channel?.postMessage('changed'),
    async (e: unknown) => {
      console.error('No se pudo guardar', e)
      toast(t('No se pudo guardar el cambio. Revisa el espacio disponible.'), { tone: 'error' })
      try {
        set({ memory: fromSnapshot(await repo.load()) })
      } catch {
        /* se conserva la memoria actual */
      }
    },
  )
}
/** Espera a que todo lo pendiente esté en disco. */
export const flush = () => queue.then(() => undefined)

// ---------- Hitos ----------
/** Hitos alcanzados por un hábito: recorridos automáticos y metas propias. */
export function reachedKeys(m: Memory, habitId: string, today: DayNum) {
  const b = m.bundles.get(habitId)
  if (!b) return []
  const tl = timelineOf(b, today)
  const out: { key: string; on: DayNum; weight: 1 | 2 | 3; rank: number }[] = []
  for (const tr of tracksOf(tl))
    for (const x of tr.milestones)
      if (x.reachedOn !== null)
        out.push({ key: x.key, on: x.reachedOn, weight: x.weight, rank: x.threshold + (tr.id === 'done' ? 0.5 : 0) })
  for (const g of m.goals.values()) {
    if (g.habitId !== habitId) continue
    const p = goalProgress(tl, g)
    if (p.reachedOn !== null) out.push({ key: `goal:${g.id}`, on: p.reachedOn, weight: 2, rank: 1e6 })
  }
  return out
}

function unlock(touched: Set<string>, mode: 'show' | 'silent'): Extract<Op, { table: 'unlocks' }>[] {
  const s = get()
  const seen = s.memory.unlocks
  const found = [...touched].flatMap((id) => reachedKeys(s.memory, id, s.today))
  const { all } = datasets(s)
  for (const a of achievementsOf(all, [...s.memory.notes.values()], settingsOf(s.memory).weekStart))
    if (a.reachedOn !== null) found.push({ key: a.key, on: a.reachedOn, weight: a.weight, rank: 0 })
  const fresh = found.filter((f) => !seen.has(f.key))
  if (!fresh.length) return []
  const at = now()
  const put: Unlock[] = fresh.map((f) => ({ id: f.key, reachedOn: toISO(f.on), celebratedAt: at, updatedAt: at }))
  const op = { table: 'unlocks' as const, put }
  const { memory } = reduce(get().memory, [op])
  const top = [...fresh].sort((a, b) => b.weight - a.weight || b.rank - a.rank)[0]!
  set({
    memory,
    ...(mode === 'show' && {
      celebration: { key: top.key, weight: top.weight, reachedOn: top.on, more: fresh.length - 1 },
    }),
  })
  return [op]
}
export const closeCelebration = () => set({ celebration: null })

const FULL_DAY = 'surco:ultimo-dia-completo'
/** Celebra una sola vez el día en que se cumple todo. */
export function checkFullDay() {
  const s = get()
  const d = daysOf(datasets(s).active).get(s.today)
  if (!d || d.pending > 0 || d.dailyDone < d.daily || d.done === 0) return
  const key = toISO(s.today)
  try {
    if (localStorage.getItem(FULL_DAY) === key) return
    localStorage.setItem(FULL_DAY, key)
  } catch {
    /* sin localStorage se celebra igual */
  }
  // Un solo festejo a la vez: un hito notable vale por el día; uno pequeño se muestra dentro del día completo.
  if ((get().celebration?.weight ?? 0) < 2) set({ completedDay: s.today })
}

// ---------- Preferencias y reloj ----------
function applyPreferences(m: Memory) {
  const s = settingsOf(m)
  activateCatalog(s.locale)
  setFormatPrefs({ dateFormat: s.dateFormat, hour12: s.hour12, tz: resolveZone(s.timeZone) })
  tick()
}
export function tick() {
  const s = settingsOf(get().memory)
  const tz = resolveZone(s.timeZone)
  const at = now()
  const today = habitDay(at, tz, s.dayStartHour)
  const { minutes } = localTime(at, tz)
  if (today !== get().today || minutes !== get().minutes) set({ today, minutes })
}

// ---------- Arranque ----------
export async function start(repository: Repository): Promise<void> {
  repo = repository
  queue = Promise.resolve()
  dsMemo = null
  set({ ...boot(), persistence: repository.kind })
  try {
    if (repository.kind === 'indexeddb') await recover(repository)
    const snap = await repository.load()
    if (!snap.meta.some((m) => m.id === 'settings')) await seed(snap)
    const memory = fromSnapshot(snap)
    set({ memory })
    applyPreferences(memory)
    // Lo que ya estaba alcanzado no se vuelve a celebrar.
    const pending = unlock(new Set(memory.habits.keys()), 'silent')
    if (pending.length) void persist(pending)
    set({ status: 'ready' })
  } catch (e) {
    set({ status: 'failed', failure: e instanceof Error ? e.message : String(e) })
    return
  }
  if (repository.kind === 'indexeddb' && typeof BroadcastChannel !== 'undefined') {
    channel?.close()
    channel = new BroadcastChannel('surco')
    channel.onmessage = () => void reload()
  }
}

/** Primer uso: ajustes, perfil y categorías sugeridas. Ningún hábito ni registro. */
async function seed(snap: Snapshot) {
  const at = now()
  const settings = defaultSettings(at)
  snap.meta.push(settings, defaultProfile(at))
  if (!snap.categories.length) snap.categories.push(...defaultCategories(at))
  await repo.apply([
    { table: 'meta', put: [...snap.meta] },
    { table: 'categories', put: snap.categories },
  ])
}

/** Relee desde disco (otra pestaña cambió algo). */
export async function reload() {
  await flush()
  const memory = fromSnapshot(await repo.load())
  set({ memory })
  applyPreferences(memory)
}

/** Sustituye todos los datos de forma atómica. */
export async function replaceData(data: Snapshot) {
  await flush()
  await repo.replaceAll(data)
  const fresh = await repo.load()
  if (!fresh.meta.some((m) => m.id === 'settings')) await seed(fresh)
  const memory = fromSnapshot(fresh)
  set({ memory, celebration: null, completedDay: null })
  applyPreferences(memory)
  const ops = unlock(new Set(memory.habits.keys()), 'silent')
  if (ops.length) await persist(ops)
  channel?.postMessage('changed')
}
export const snapshotNow = () => toSnapshot(get().memory)
export const isoToday = () => toISO(get().today)
export { toDay }
