import { describe, expect, it } from 'vitest'
import { toISO } from '@/domain/dates'
import { matchesDay, scheduledOn, targetOn, type DaySchedule } from '@/domain/scheduling'
import { bundle, D, span } from '../helpers'

const hits = (s: DaySchedule, from: string, to: string) => span(from, to).filter((d) => matchesDay(s, D(d)))

describe('frecuencias', () => {
  it('días de la semana', () => {
    expect(
      hits({ type: 'weekdays', days: [1, 3, 5], everyWeeks: 1, anchor: '2026-12-01' }, '2026-12-28', '2027-01-03'),
    ).toEqual(['2026-12-28', '2026-12-30', '2027-01-01'])
  })
  it('semanas alternas, también al cruzar el año', () => {
    expect(
      hits({ type: 'weekdays', days: [1], everyWeeks: 2, anchor: '2026-12-14' }, '2026-12-14', '2027-01-31'),
    ).toEqual(['2026-12-14', '2026-12-28', '2027-01-11', '2027-01-25'])
  })
  it('el día 31 cae en el último día de los meses cortos, una sola vez', () => {
    expect(hits({ type: 'monthdays', days: [31] }, '2027-01-01', '2027-04-30')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ])
    expect(hits({ type: 'monthdays', days: [28, 30, -1] }, '2027-02-01', '2027-02-28')).toEqual(['2027-02-28'])
    expect(hits({ type: 'monthdays', days: [29] }, '2028-02-01', '2028-02-29')).toEqual(['2028-02-29'])
  })
  it('cada N días desde el ancla', () => {
    expect(hits({ type: 'interval', every: 3, anchor: '2026-12-30' }, '2026-12-28', '2027-01-06')).toEqual([
      '2026-12-30',
      '2027-01-02',
      '2027-01-05',
    ])
  })
  it('respeta inicio, fin y archivado', () => {
    const b = bundle({ start: '2026-01-05', end: '2026-01-10' })
    expect(['2026-01-04', '2026-01-05', '2026-01-10', '2026-01-11'].map((d) => scheduledOn(b, D(d)))).toEqual([
      'no',
      'yes',
      'yes',
      'no',
    ])
    expect(scheduledOn(bundle({ start: '2026-01-01', archivedOn: '2026-01-05' }), D('2026-01-05'))).toBe('no')
  })
  it('la reducción gradual baja por pasos y se detiene en el límite final', () => {
    const g = { target: 10, unit: '', taper: { step: 2, everyDays: 7, floor: 3 } }
    const from = D('2026-01-01')
    expect([0, 6, 7, 14, 21, 28, 90].map((k) => targetOn(g, from, from + k))).toEqual([10, 10, 8, 6, 4, 3, 3])
    expect(toISO(from)).toBe('2026-01-01')
  })
})
