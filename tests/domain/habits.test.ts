import { describe, expect, it } from 'vitest'
import { toDay } from '@/domain/dates'
import {
  createHabit,
  draftOf,
  duplicateDraft,
  editHabit,
  emptyDraft,
  resumePause,
  validateDraft,
  type HabitDraft,
} from '@/domain/habits'
import { AIMS, draftFromTemplate, LIBRARY } from '@/domain/library'
import { streaksOf } from '@/domain/streaks'
import { dayInfo, timelineOf } from '@/domain/timeline'
import type { HabitBundle } from '@/domain/types'
import { HABIT_ICONS } from '@/ui/icons'
import { bundle, D, span } from '../helpers'

let n = 0
const stamp = { id: () => `id-${++n}`, now: 5 }
const draft = (p: Partial<HabitDraft> = {}): HabitDraft => ({ ...emptyDraft(D('2026-03-10')), name: 'Leer', ...p })
const errors = (p: Partial<HabitDraft>) => validateDraft(draft(p))
const apply = (b: HabitBundle, e: ReturnType<typeof editHabit>): HabitBundle => ({
  ...b,
  habit: e.habit,
  versions: [
    ...b.versions.filter((v) => !e.removed.includes(v.id) && !e.versions.some((x) => x.id === v.id)),
    ...e.versions,
  ].sort((x, y) => D(x.from) - D(y.from)),
})

describe('validación del formulario', () => {
  it('acepta un borrador correcto y señala el campo exacto que falla', () => {
    expect(errors({})).toEqual({})
    expect(errors({ name: '   ' })).toEqual({ name: 'name-required' })
    expect(errors({ name: 'x'.repeat(61) })).toEqual({ name: 'name-long' })
    expect(errors({ goal: { target: NaN, unit: '', taper: null } })).toEqual({ goal: 'target-invalid' })
    expect(errors({ goal: { target: 0, unit: '', taper: null } })).toEqual({ goal: 'target-invalid' })
    expect(errors({ endDate: '2026-03-09' })).toEqual({ endDate: 'dates-order' })
    expect(errors({ startDate: '2026-02-30' })).toHaveProperty('startDate', 'date-invalid')
    expect(errors({ schedule: { type: 'weekdays', days: [], everyWeeks: 1, anchor: '2026-03-10' } })).toEqual({
      schedule: 'days-required',
    })
    expect(errors({ schedule: { type: 'interval', every: 0, anchor: '2026-03-10' } })).toEqual({
      schedule: 'every-invalid',
    })
    expect(errors({ schedule: { type: 'weekly', measure: 'days', times: 8, weekStart: 1 } })).toEqual({
      schedule: 'times-invalid',
    })
  })
  it('un límite puede ser cero, pero no por periodo', () => {
    expect(errors({ kind: 'limit', goal: { target: 0, unit: '', taper: null } })).toEqual({})
    expect(
      errors({
        kind: 'limit',
        goal: { target: 0, unit: '', taper: null },
        schedule: { type: 'weekly', measure: 'days', times: 3, weekStart: 1 },
      }),
    ).toEqual({ schedule: 'limit-period' })
  })
})

describe('editar no reescribe el pasado', () => {
  const log = span('2026-03-02', '2026-03-09')
  it('cambiar la meta crea una versión desde hoy', () => {
    const b = bundle({ start: '2026-03-02', kind: 'quantity', goal: { target: 10, unit: 'p' }, log })
    const e = editHabit(b, { ...draftOf(b), goal: { target: 30, unit: 'p', taper: null } }, D('2026-03-10'), stamp)
    const after = timelineOf(apply(b, e), D('2026-03-10'))
    expect(e.versions).toHaveLength(1)
    expect(dayInfo(after, D('2026-03-09'))).toMatchObject({ state: 'done', target: 10 })
    expect(dayInfo(after, D('2026-03-10')).target).toBe(30)
    expect(streaksOf(after).current).toBe(8)
  })
  it('cambiar solo el nombre o el color no crea versiones', () => {
    const b = bundle({ start: '2026-03-02', log })
    const e = editHabit(b, { ...draftOf(b), name: 'Otro', color: 'grana' }, D('2026-03-10'), stamp)
    expect(e.versions).toEqual([])
    expect(e.habit).toMatchObject({ name: 'Otro', color: 'grana' })
  })
  it('dos cambios el mismo día dejan una sola versión nueva', () => {
    const b = bundle({ start: '2026-03-02', log })
    const one = apply(
      b,
      editHabit(
        b,
        { ...draftOf(b), schedule: { type: 'interval', every: 2, anchor: '2026-03-10' } },
        D('2026-03-10'),
        stamp,
      ),
    )
    const e = editHabit(one, { ...draftOf(one), schedule: { type: 'monthdays', days: [1] } }, D('2026-03-10'), stamp)
    const two = apply(one, e)
    expect(two.versions.map((v) => v.schedule.type)).toEqual(['daily', 'monthdays'])
  })
  it('ajustar una cuota semanal rige desde el inicio de la semana en curso', () => {
    const b = bundle({
      start: '2026-02-23',
      schedule: { type: 'weekly', measure: 'days', times: 5, weekStart: 1 },
      log,
    })
    const e = editHabit(
      b,
      { ...draftOf(b), schedule: { type: 'weekly', measure: 'days', times: 3, weekStart: 1 } },
      D('2026-03-12'),
      stamp,
    )
    expect(e.versions[0]!.from).toBe('2026-03-09')
  })
  it('adelantar el inicio mueve la primera versión', () => {
    const b = bundle({ start: '2026-03-02', log })
    const e = editHabit(b, { ...draftOf(b), startDate: '2026-02-01' }, D('2026-03-10'), stamp)
    expect(e.versions[0]).toMatchObject({ id: b.versions[0]!.id, from: '2026-02-01' })
  })
})

describe('crear, duplicar y reanudar', () => {
  it('normaliza textos, días repetidos y unidades', () => {
    const { habit, version } = createHabit(
      draft({
        name: '  Correr ',
        kind: 'duration',
        goal: { target: 30, unit: 'x', taper: null },
        schedule: { type: 'weekdays', days: [5, 1, 5], everyWeeks: 1, anchor: '2026-03-10' },
      }),
      1,
      stamp,
    )
    expect(habit.name).toBe('Correr')
    expect(version).toMatchObject({ goal: { unit: 'min' }, schedule: { days: [1, 5] }, habitId: habit.id })
  })
  it('la copia empieza hoy, con ancla nueva y sin fecha final', () => {
    const b = bundle({
      start: '2025-01-01',
      end: '2026-12-31',
      schedule: { type: 'interval', every: 3, anchor: '2025-01-01' },
    })
    expect(duplicateDraft(b, D('2026-03-10'), '(copia)')).toMatchObject({
      name: 'h1 (copia)',
      startDate: '2026-03-10',
      endDate: null,
      schedule: { anchor: '2026-03-10' },
    })
  })
  it('una pausa que empezó hoy desaparece al reanudar', () => {
    const [p] = bundle({ start: '2026-01-01', pauses: [['2026-03-10', null]] }).pauses
    expect(resumePause(p!, D('2026-03-10'), 1)).toBeNull()
    expect(resumePause(p!, D('2026-03-12'), 1)).toMatchObject({ to: '2026-03-11' })
  })
})

describe('biblioteca', () => {
  it('cada plantilla es válida, única y tiene icono', () => {
    expect(new Set(LIBRARY.map((x) => x.id)).size).toBe(LIBRARY.length)
    for (const x of LIBRARY) {
      expect(validateDraft(draftFromTemplate(x, toDay('2026-03-10'), 1)), x.id).toEqual({})
      expect(HABIT_ICONS[x.icon], x.icon).toBeDefined()
    }
    expect(AIMS.length).toBeGreaterThan(5)
  })
})
