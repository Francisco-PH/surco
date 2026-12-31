import { describe, expect, it } from 'vitest'
import { achievementsOf } from '@/domain/achievements'
import { dataset } from '@/domain/analytics'
import { toISO } from '@/domain/dates'
import { estimate, goalProgress, thresholdAt, tracksOf, volumeScale } from '@/domain/milestones'
import { timelineOf } from '@/domain/timeline'
import type { CustomGoal } from '@/domain/types'
import { bundle, D, span, type Opts } from '../helpers'

const T = (o: Opts, today: string) => timelineOf(bundle(o), D(today))
const track = (o: Opts, today: string, id: string) => tracksOf(T(o, today)).find((t) => t.id === id)!
const goal = (g: Partial<CustomGoal>): CustomGoal => ({
  id: 'g',
  habitId: 'h1',
  name: '',
  description: '',
  metric: 'done',
  target: 1,
  windowDays: null,
  from: null,
  createdAt: 0,
  updatedAt: 0,
  ...g,
})

describe('hitos automáticos', () => {
  it('siete días cumplidos desbloquean el hito de 7 en su fecha', () => {
    const o: Opts = { start: '2026-01-01', log: span('2026-01-01', '2026-01-07') }
    for (const id of ['done', 'streak']) {
      const m = track(o, '2026-01-07', id).milestones.find((x) => x.threshold === 7)!
      expect(m.reachedOn && toISO(m.reachedOn)).toBe('2026-01-07')
    }
    expect(track({ ...o, log: span('2026-01-01', '2026-01-06') }, '2026-01-07', 'done').next.threshold).toBe(7)
  })
  it('distingue cumplidos de seguidos: fallar no resta lo acumulado', () => {
    const o: Opts = {
      start: '2026-01-01',
      log: [...span('2026-01-01', '2026-01-05'), ...span('2026-01-08', '2026-01-10')],
    }
    expect(track(o, '2026-01-10', 'done').value).toBe(8)
    expect(track(o, '2026-01-10', 'streak').value).toBe(3)
  })
  it('el hito de racha se conserva aunque la racha se rompa', () => {
    const o: Opts = { start: '2026-01-01', log: span('2026-01-01', '2026-01-08') }
    const t = track(o, '2026-02-01', 'streak')
    expect(t.value).toBe(0)
    expect(t.milestones.find((m) => m.threshold === 7)!.reachedOn).not.toBeNull()
  })
  it('usa los umbrales pedidos y sigue generando después de 1,000', () => {
    const t = track({ start: '2020-01-01', log: span('2020-01-01', '2023-12-31') }, '2023-12-31', 'done')
    expect(t.value).toBe(1461)
    expect(t.milestones.map((m) => m.threshold)).toEqual([
      1, 3, 7, 14, 21, 30, 45, 60, 90, 100, 180, 270, 365, 500, 730, 1000, 1250, 1500, 1750, 2000, 2250,
    ])
    expect(t.next.threshold).toBe(1500)
    expect(thresholdAt({ base: [1, 2], step: 5 }, 4)).toBe(17)
  })
  it('adapta la unidad en cuotas y añade sesiones', () => {
    const o: Opts = {
      start: '2026-01-05',
      schedule: { type: 'weekly', measure: 'days', times: 2, weekStart: 1 },
      log: ['2026-01-05', '2026-01-06', '2026-01-08', '2026-01-12', '2026-01-13'],
    }
    expect(track(o, '2026-01-13', 'done')).toMatchObject({ unit: 'week', value: 2 })
    expect(track(o, '2026-01-13', 'sessions').value).toBe(5)
  })
  it('acumula cantidades con parciales y escala según la meta', () => {
    const o: Opts = {
      start: '2026-01-01',
      kind: 'quantity',
      goal: { target: 20, unit: 'páginas' },
      log: [
        ['2026-01-01', 30],
        ['2026-01-02', 5],
        ['2026-01-03', 70],
      ],
    }
    const t = track(o, '2026-01-03', 'volume')
    expect(t.value).toBe(105)
    expect(t.milestones[0]).toMatchObject({ threshold: 100, reachedOn: D('2026-01-03') })
    expect(volumeScale(8000).base.slice(0, 3)).toEqual([50000, 100000, 250000])
    expect(volumeScale(0.5).base[0]).toBeGreaterThan(0)
  })
  it('los días de un límite sin registrar no suman', () => {
    expect(
      track(
        {
          start: '2026-01-01',
          kind: 'limit',
          goal: { target: 0 },
          log: [
            ['2026-01-01', 0],
            ['2026-01-04', 0],
          ],
        },
        '2026-01-05',
        'done',
      ).value,
    ).toBe(2)
  })
})

describe('metas propias', () => {
  const o: Opts = {
    start: '2026-01-01',
    kind: 'duration',
    goal: { target: 30, unit: 'min' },
    log: span('2026-01-01', '2026-01-10').map((d) => [d, 60] as [string, number]),
  }
  it('cantidad, cumplimientos y racha', () => {
    const t = T(o, '2026-01-10')
    expect(goalProgress(t, goal({ metric: 'amount', target: 300 }))).toMatchObject({
      current: 600,
      progress: 1,
      reachedOn: D('2026-01-05'),
    })
    expect(goalProgress(t, goal({ metric: 'done', target: 20 }))).toMatchObject({
      current: 10,
      progress: 0.5,
      remaining: 10,
      reachedOn: null,
    })
    expect(goalProgress(t, goal({ metric: 'done', target: 3, from: '2026-01-06' })).reachedOn).toBe(D('2026-01-08'))
    expect(goalProgress(t, goal({ metric: 'streak', target: 5 })).reachedOn).toBe(D('2026-01-05'))
  })
  it('la constancia exige cubrir la ventana completa', () => {
    const g = goal({ metric: 'consistency', target: 90, windowDays: 30 })
    const all = span('2026-01-01', '2026-03-31')
    expect(goalProgress(T({ start: '2026-01-01', log: all }, '2026-01-20'), g)).toMatchObject({
      current: 100,
      reachedOn: null,
    })
    expect(goalProgress(T({ start: '2026-01-01', log: all }, '2026-03-31'), g).reachedOn).toBe(D('2026-01-30'))
    const bad = all.filter((_, i) => i % 5 !== 0)
    expect(goalProgress(T({ start: '2026-01-01', log: bad }, '2026-03-31'), g).reachedOn).toBeNull()
  })
  it('solo estima con datos suficientes', () => {
    expect(
      estimate(T({ start: '2026-01-01', log: span('2026-01-01', '2026-01-05') }, '2026-01-05'), 'done', 10),
    ).toBeNull()
    expect(estimate(T({ start: '2026-01-01', log: span('2026-01-01', '2026-01-28') }, '2026-01-28'), 'done', 7)).toBe(
      D('2026-02-04'),
    )
    expect(estimate(T({ start: '2026-01-01' }, '2026-02-28'), 'done', 7)).toBeNull()
  })
})

describe('logros generales', () => {
  it('se derivan de los registros y no se inventan', () => {
    const empty = achievementsOf(dataset([], D('2026-01-01')), [], 1)
    expect(empty.every((a) => a.reachedOn === null)).toBe(true)
    const b = bundle({
      start: '2026-01-05',
      log: [...span('2026-01-05', '2026-01-12'), ...span('2026-01-15', '2026-01-24')],
    })
    const got = Object.fromEntries(
      achievementsOf(dataset([b], D('2026-01-24')), [], 1).map((a) => [a.id, a.reachedOn && toISO(a.reachedOn)]),
    )
    expect(got).toMatchObject({
      'first-habit': '2026-01-05',
      'first-perfect-day': '2026-01-05',
      'week-streak': '2026-01-11',
      'perfect-week': '2026-01-11',
      comeback: '2026-01-15',
      'first-record': '2026-01-23',
      'entries-100': null,
    })
  })
})
