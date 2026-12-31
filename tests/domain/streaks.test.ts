import { describe, expect, it } from 'vitest'
import { toISO } from '@/domain/dates'
import { streaksOf } from '@/domain/streaks'
import { timelineOf } from '@/domain/timeline'
import type { Schedule } from '@/domain/types'
import { bundle, D, span, type Opts } from '../helpers'

const S = (o: Opts, today: string) => streaksOf(timelineOf(bundle(o), D(today)))
const LMV: Schedule = { type: 'weekdays', days: [1, 3, 5], everyWeeks: 1, anchor: '2026-01-01' }
const weekly = (times: number): Schedule => ({ type: 'weekly', measure: 'days', times, weekStart: 1 })

describe('rachas diarias', () => {
  it('el día en curso no rompe la racha ni suma hasta cumplirse', () => {
    const log = span('2026-03-01', '2026-03-05')
    expect(S({ start: '2026-03-01', log }, '2026-03-06').current).toBe(5)
    expect(S({ start: '2026-03-01', log: [...log, '2026-03-06'] }, '2026-03-06').current).toBe(6)
    expect(S({ start: '2026-03-01', log }, '2026-03-07').current).toBe(0)
  })
  it('lunes, miércoles y viernes: los días no programados mantienen la racha', () => {
    const log = ['2026-01-05', '2026-01-07', '2026-01-09', '2026-01-12']
    for (const d of ['2026-01-12', '2026-01-13', '2026-01-14'])
      expect(S({ start: '2026-01-05', schedule: LMV, log }, d).current).toBe(4)
    expect(S({ start: '2026-01-05', schedule: LMV, log }, '2026-01-15').current).toBe(0)
  })
  it('pausas y descansos son neutrales', () => {
    const o: Opts = {
      start: '2026-05-01',
      log: [...span('2026-05-01', '2026-05-05'), ...span('2026-05-16', '2026-05-18')],
    }
    expect(S(o, '2026-05-18')).toMatchObject({ current: 3, best: 5 })
    expect(S({ ...o, pauses: [['2026-05-06', '2026-05-15']] }, '2026-05-18')).toMatchObject({ current: 8, best: 8 })
    expect(
      S({ start: '2026-05-01', log: ['2026-05-01', '2026-05-03'], rest: ['2026-05-02'] }, '2026-05-03').current,
    ).toBe(2)
  })
  it('un avance parcial vencido cierra la racha; hoy sigue abierto', () => {
    const o: Opts = {
      start: '2026-02-01',
      kind: 'quantity',
      goal: { target: 8, unit: 'vasos' },
      log: [
        ['2026-02-01', 8],
        ['2026-02-02', 9],
        ['2026-02-03', 4],
      ],
    }
    expect(S(o, '2026-02-03').current).toBe(2)
    const s = S(o, '2026-02-04')
    expect(s.current).toBe(0)
    expect(s.runs[0]).toMatchObject({ length: 2, reason: 'partial' })
  })
  it('cruza fin de año y 29 de febrero', () => {
    expect(S({ start: '2027-12-25', log: span('2027-12-25', '2028-03-02') }, '2028-03-02').current).toBe(69)
  })
  it('un registro retroactivo une dos rachas', () => {
    const log = [...span('2026-04-01', '2026-04-05'), ...span('2026-04-07', '2026-04-10')]
    expect(S({ start: '2026-04-01', log }, '2026-04-10')).toMatchObject({
      current: 4,
      best: 5,
      toRecord: 2,
      avgRecoveryDays: 2,
    })
    expect(S({ start: '2026-04-01', log: [...log, '2026-04-06'] }, '2026-04-10')).toMatchObject({
      current: 10,
      best: 10,
    })
  })
  it('un hábito finalizado conserva su última racha', () => {
    expect(
      S({ start: '2026-01-01', end: '2026-01-10', log: span('2026-01-01', '2026-01-10') }, '2026-06-01').current,
    ).toBe(10)
  })
  it('sin datos no falla', () => {
    expect(S({ start: '2026-01-01' }, '2026-01-01')).toMatchObject({
      current: 0,
      best: 0,
      bestRun: null,
      lastDone: null,
      runs: [],
    })
    expect(S({ start: '2027-01-01' }, '2026-01-01').runs).toEqual([])
  })
})

describe('cuotas', () => {
  it('tres por semana se completa al tercer registro y cuenta semanas', () => {
    const log = ['2026-01-05', '2026-01-07', '2026-01-10', '2026-01-12', '2026-01-13', '2026-01-18']
    const tl = timelineOf(bundle({ start: '2026-01-05', schedule: weekly(3), log }), D('2026-01-19'))
    expect(tl.obligations.map((o) => [o.status, o.value, o.doneOn === null ? null : toISO(o.doneOn)])).toEqual([
      ['done', 3, '2026-01-10'],
      ['done', 3, '2026-01-18'],
      ['open', 0, null],
    ])
    expect(streaksOf(tl)).toMatchObject({ unit: 'week', current: 2 })
  })
  it('no se rompe mientras quede semana; se rompe al cerrarla sin llegar', () => {
    const o: Opts = { start: '2026-01-05', schedule: weekly(2), log: ['2026-01-05', '2026-01-06', '2026-01-12'] }
    expect(S(o, '2026-01-18').current).toBe(1)
    expect(S(o, '2026-01-19').current).toBe(0)
  })
  it('una semana incompleta por inicio o pausa es neutral si no se alcanza y suma si se alcanza', () => {
    const base: Opts = {
      start: '2026-01-09',
      schedule: weekly(3),
      log: ['2026-01-10', '2026-01-12', '2026-01-13', '2026-01-14'],
    }
    expect(S(base, '2026-01-19')).toMatchObject({ current: 1, runs: [{ length: 1 }] })
    expect(S({ ...base, log: [...span('2026-01-09', '2026-01-14')] }, '2026-01-19').current).toBe(2)
  })
  it('meta mensual por cantidad acumulada', () => {
    const o: Opts = {
      start: '2026-01-01',
      kind: 'quantity',
      schedule: { type: 'monthly', measure: 'total', times: 1 },
      goal: { target: 100, unit: 'km' },
      log: [
        ['2026-01-10', 60],
        ['2026-01-20', 45],
        ['2026-02-11', 99],
      ],
    }
    const tl = timelineOf(bundle(o), D('2026-03-05'))
    expect(tl.obligations.map((x) => x.status)).toEqual(['done', 'partial', 'open'])
    expect(streaksOf(tl)).toMatchObject({ unit: 'month', best: 1, current: 0 })
  })
})

describe('cambios de frecuencia', () => {
  it('el pasado se evalúa con su propia programación', () => {
    const o: Opts = {
      start: '2026-01-05',
      versions: [
        { from: '2026-01-05', schedule: LMV },
        { from: '2026-01-19', schedule: { type: 'daily' } },
      ],
      log: [
        '2026-01-05',
        '2026-01-07',
        '2026-01-09',
        '2026-01-12',
        '2026-01-14',
        '2026-01-16',
        ...span('2026-01-19', '2026-01-21'),
      ],
    }
    const tl = timelineOf(bundle(o), D('2026-01-21'))
    expect(tl.obligations.every((x) => x.status === 'done')).toBe(true)
    expect(streaksOf(tl).current).toBe(9)
  })
  it('pasar de días a semanas cierra la racha sin contarla como interrupción', () => {
    const o: Opts = {
      start: '2026-01-01',
      versions: [
        { from: '2026-01-01', schedule: { type: 'daily' } },
        { from: '2026-01-12', schedule: weekly(2) },
      ],
      log: [...span('2026-01-01', '2026-01-11'), '2026-01-12', '2026-01-13'],
    }
    const s = S(o, '2026-01-14')
    expect(s).toMatchObject({ unit: 'week', current: 1, avgRecoveryDays: null })
    expect(s.runs[0]).toMatchObject({ unit: 'day', length: 11, reason: 'change', brokenOn: null })
  })
})

describe('límites y abandono', () => {
  const o: Opts = {
    start: '2026-01-01',
    kind: 'limit',
    goal: { target: 2 },
    log: [
      ['2026-01-01', 0],
      ['2026-01-02', 2],
      ['2026-01-03', 3],
      ['2026-01-05', 1],
    ],
  }
  it('sin registro no es éxito; pasarse sí es incumplimiento', () => {
    const tl = timelineOf(bundle(o), D('2026-01-06'))
    expect(tl.obligations.map((x) => x.status)).toEqual(['done', 'done', 'missed', 'norecord', 'done', 'open'])
  })
  it('hoy solo cuenta cuando se cierra el día, pero pasarse es inmediato', () => {
    const at = (v: number, confirmed?: string[]) =>
      timelineOf(bundle({ ...o, log: [['2026-01-01', v]], ...(confirmed && { confirmed }) }), D('2026-01-01'))
        .obligations[0]!.status
    expect(at(1)).toBe('open')
    expect(at(1, ['2026-01-01'])).toBe('done')
    expect(at(3)).toBe('missed')
  })
})

/** Oráculo independiente: recorre hacia atrás día por día, sin usar el motor. */
function naive(done: Set<string>, off: Set<string>, start: string, today: string): number {
  let n = 0
  for (const d of span(start, today).reverse()) {
    if (off.has(d)) continue
    if (done.has(d)) n++
    else if (d !== today) break
  }
  return n
}
describe('contra un cálculo independiente', () => {
  it('coincide en 400 historias aleatorias con días libres, pausas y descansos', () => {
    let seed = 7
    const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    for (let k = 0; k < 400; k++) {
      const days = span('2026-02-01', '2026-04-15')
      const today = days.at(-1)!
      const p = 0.6 + r() * 0.39
      const active = [1, 2, 3, 4, 5, 6, 7].filter(() => r() < 0.7)
      if (!active.length) active.push(3)
      const log = days.filter(() => r() < p)
      const a = Math.floor(r() * 60)
      const pause: [string, string] = [days[a]!, days[a + 5]!]
      const rest = days.filter((d) => !log.includes(d) && r() < 0.1)
      const off = new Set([...rest, ...span(...pause), ...days.filter((d) => !active.includes(((D(d) + 3) % 7) + 1))])
      const s = S(
        {
          start: days[0]!,
          schedule: { type: 'weekdays', days: active, everyWeeks: 1, anchor: days[0]! },
          log,
          rest,
          pauses: [pause],
        },
        today,
      )
      expect(s.current).toBe(naive(new Set(log), off, days[0]!, today))
      expect(s.best).toBeGreaterThanOrEqual(s.current)
    }
  })
})
