import { emptySnapshot } from '@/domain/backup'
import { toISO, weekday } from '@/domain/dates'
import { defaultCategories, defaultProfile, defaultSettings } from '@/domain/defaults'
import { entryId } from '@/domain/entries'
import { createHabit, type HabitDraft } from '@/domain/habits'
import { draftFromTemplate, LIBRARY } from '@/domain/library'
import { scheduledOn, targetOn, versionOn } from '@/domain/scheduling'
import type { DayNum, HabitBundle, Snapshot } from '@/domain/types'

/**
 * Datos ficticios y reproducibles para pruebas, revisión visual y vista previa.
 * Nada de src/demo entra en la app de producción (lo comprueba scripts/check-architecture.mjs).
 */
export const SCENARIOS = ['nuevo', 'pocos-dias', 'un-mes', 'varios-anos', 'extremo'] as const
export type Scenario = (typeof SCENARIOS)[number]

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = Math.imul(a ^ (a >>> 15), 1 | a)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

interface Plan {
  tpl: string
  /** Días de historia. */
  days: number
  /** Probabilidad base de cumplir y su mejora hacia el presente. */
  base: number
  trend?: number
  weekend?: number
  /** Tramos sin actividad: [hace cuántos días empezó, duración]. */
  gaps?: [number, number][]
  patch?: Partial<HabitDraft>
  /** Últimos días perfectos, para rachas y metas próximas controladas. */
  streak?: number
  pause?: [number, number | null]
  archived?: number
  /** Estado de hoy: valor relativo a la meta, o null sin registrar. */
  today?: number | null
}

const MONTH: Plan[] = [
  { tpl: 'meditar', days: 34, base: 0.82, streak: 12, today: 1 },
  { tpl: 'agua', days: 34, base: 0.7, trend: 0.15, weekend: -0.15, streak: 4, today: 0.5 },
  {
    tpl: 'leer',
    days: 30,
    base: 0.74,
    streak: 6,
    today: null,
    patch: { motivation: 'Terminar un libro al mes y dormir con la cabeza tranquila.' },
  },
  { tpl: 'ejercicio', days: 34, base: 0.48, today: 1 },
  { tpl: 'planear', days: 28, base: 0.86, today: 1, patch: { priority: 1 } },
  { tpl: 'azucar', days: 21, base: 0.66, today: null },
  { tpl: 'gastos', days: 26, base: 0.62, trend: 0.2, streak: 2, today: null },
]
const YEARS: Plan[] = [
  {
    tpl: 'meditar',
    days: 1130,
    base: 0.72,
    trend: 0.18,
    weekend: -0.1,
    gaps: [
      [820, 18],
      [430, 9],
    ],
    streak: 47,
    today: 1,
    patch: { motivation: 'Empezar el día sin prisa y con la mente despejada.' },
  },
  {
    tpl: 'leer',
    days: 960,
    base: 0.62,
    trend: 0.2,
    gaps: [
      [600, 26],
      [210, 6],
    ],
    streak: 19,
    today: null,
    patch: { motivation: 'Leer más de lo que veo en el teléfono.' },
  },
  { tpl: 'agua', days: 540, base: 0.7, trend: 0.1, weekend: -0.18, streak: 5, today: 0.62 },
  { tpl: 'ejercicio', days: 900, base: 0.44, trend: 0.1, gaps: [[500, 30]], today: 1 },
  { tpl: 'planear', days: 420, base: 0.84, streak: 29, today: 1, patch: { priority: 1 } },
  { tpl: 'estudiar', days: 300, base: 0.68, trend: 0.12, today: 0.4 },
  { tpl: 'ahorro', days: 700, base: 0.9 },
  { tpl: 'azucar', days: 160, base: 0.64, trend: 0.15, today: null },
  { tpl: 'gastos', days: 240, base: 0.34, weekend: -0.12, today: null },
  { tpl: 'correr', days: 380, base: 0.6, pause: [16, null] },
  { tpl: 'diario', days: 610, base: 0.5, archived: 120 },
]

function habitFrom(p: Plan, i: number, today: DayNum, snap: Snapshot, seed: number) {
  const rand = rng(seed + i * 7919)
  const tpl = LIBRARY.find((x) => x.id === p.tpl)!
  const start = today - p.days + 1
  const at = (d: DayNum) => d * 864e5 + 46800000
  let n = 0
  const id = `demo-${i}-${p.tpl}`
  const { habit, version } = createHabit({ ...draftFromTemplate(tpl, start, 1), ...p.patch }, i, {
    id: () => (n++ === 0 ? id : `${id}-v`),
    now: at(start),
  })
  if (p.archived) habit.archivedOn = toISO(today - p.archived)
  snap.habits.push(habit)
  snap.versions.push(version)
  if (p.pause)
    snap.pauses.push({
      id: `${id}-p`,
      habitId: id,
      from: toISO(today - p.pause[0]),
      to: p.pause[1] === null ? null : toISO(today - p.pause[0] + p.pause[1]),
      reason: 'pause',
      updatedAt: at(today),
    })
  const b: HabitBundle = {
    habit,
    versions: [version],
    pauses: snap.pauses.filter((x) => x.habitId === id),
    entries: new Map(),
  }
  const quota = version.schedule.type === 'weekly' ? version.schedule.times / 7 : null
  for (let d = start; d <= today; d++) {
    const when = scheduledOn(b, d)
    if (when === 'no') continue
    if (d === today && p.today === null) continue
    const ago = today - d
    if (p.gaps?.some(([a, len]) => ago <= a && ago > a - len)) continue
    const v = versionOn(b.versions, d)
    const target = targetOn(v.goal, start, d)
    let chance = p.base + (p.trend ?? 0) * (1 - ago / p.days) + (weekday(d) > 5 ? (p.weekend ?? 0) : 0)
    if (quota !== null) chance = Math.min(0.95, quota * (0.72 + chance))
    let hit = rand() < chance
    if (p.streak && ago > 0 && ago <= p.streak) hit = true
    if (p.streak && ago === p.streak + 1) hit = false
    let value: number
    if (habit.kind === 'limit') {
      if (rand() < 0.08 && ago > 0) continue
      value = hit ? Math.floor(rand() * (target + 1)) : target + 1 + Math.floor(rand() * 2)
    } else if (d === today && p.today !== undefined && p.today !== null)
      value = Math.max(1, Math.round(target * p.today))
    else if (hit) value = habit.kind === 'check' ? target : Math.round(target * (1 + rand() * 0.35))
    else if (habit.kind !== 'check' && rand() < 0.45) value = Math.max(1, Math.round(target * (0.3 + rand() * 0.5)))
    else continue
    const t = at(d) + Math.floor(rand() * 2.6e7)
    snap.entries.push({
      id: entryId(id, toISO(d)),
      habitId: id,
      date: toISO(d),
      value,
      rest: false,
      confirmed: habit.kind === 'limit',
      log: [{ at: t, value, source: habit.kind === 'duration' ? 'timer' : 'tap' }],
      tz: 'America/Mexico_City',
      updatedAt: t,
    })
  }
}

export function buildScenario(name: Scenario, today: DayNum, seed = 20260101): Snapshot {
  const snap = emptySnapshot()
  const now = today * 864e5 + 54000000
  if (name === 'nuevo') return snap
  snap.meta.push(defaultSettings(now), { ...defaultProfile(now), name: 'Alex', onboardedAt: now })
  snap.categories.push(...defaultCategories(now))
  const plans =
    name === 'pocos-dias'
      ? MONTH.slice(0, 4).map((p) => ({ ...p, days: 5, streak: 0 }))
      : name === 'un-mes'
        ? MONTH
        : name === 'varios-anos'
          ? YEARS
          : Array.from({ length: 30 }, (_, i) => ({
              tpl: LIBRARY[i % LIBRARY.length]!.id,
              days: 1826,
              base: 0.45 + (i % 6) * 0.08,
              trend: 0.1,
            }))
  plans.forEach((p, i) => habitFrom(p, i, today, snap, seed))
  if (name === 'un-mes' || name === 'varios-anos') {
    const read = snap.habits.find((h) => h.id.endsWith('leer'))!
    const gym = snap.habits.find((h) => h.id.endsWith('ejercicio'))!
    const med = snap.habits.find((h) => h.id.endsWith('meditar'))!
    const g = (
      id: string,
      habitId: string,
      name: string,
      metric: 'amount' | 'sessions' | 'consistency',
      target: number,
      windowDays: number | null,
      description = '',
    ) =>
      snap.goals.push({
        id,
        habitId,
        name,
        description,
        metric,
        target,
        windowDays,
        from: null,
        createdAt: now,
        updatedAt: now,
      })
    const long = name === 'varios-anos'
    g('demo-g1', read.id, long ? 'Leer 20,000 páginas' : 'Leer 1,000 páginas', 'amount', long ? 20000 : 1000, null)
    g(
      'demo-g2',
      gym.id,
      long ? 'Completar 500 entrenamientos' : 'Completar 25 entrenamientos',
      'sessions',
      long ? 500 : 25,
      null,
    )
    g(
      'demo-g3',
      long ? read.id : med.id,
      'Constancia de 90 % por tres meses',
      'consistency',
      90,
      90,
      'Que sea lo normal, no la excepción.',
    )
    const note = (
      id: string,
      ago: number,
      text: string,
      kind: 'day' | 'entry' | 'break' = 'day',
      habitId: string | null = null,
    ) =>
      snap.notes.push({
        id,
        kind,
        habitId,
        date: toISO(today - ago),
        ref: null,
        text,
        createdAt: now - ago * 864e5,
        updatedAt: now,
      })
    note('demo-n1', 1, 'Día tranquilo. Dejar el libro en la almohada funcionó otra vez.')
    note('demo-n2', 4, 'Junta larga por la tarde; moví el entrenamiento a la mañana.', 'entry', gym.id)
    note('demo-n3', 9, 'Me ganó el cansancio. Mañana, solo cinco minutos.', 'break', read.id)
    snap.reminders.push(
      { id: 'demo-r1', habitId: med.id, time: '07:15', days: [1, 2, 3, 4, 5, 6, 7], enabled: true, updatedAt: now },
      { id: 'demo-r2', habitId: read.id, time: '21:30', days: [1, 2, 3, 4, 7], enabled: true, updatedAt: now },
    )
  }
  return snap
}
