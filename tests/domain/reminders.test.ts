import { describe, expect, it } from 'vitest'
import { buildICS, dueReminders, isQuiet, rrule } from '@/domain/reminders'
import { timelineOf } from '@/domain/timeline'
import type { Reminder } from '@/domain/types'
import { bundle, D, type Opts } from '../helpers'

const reminder = (p: Partial<Reminder> = {}): Reminder => ({
  id: 'r1',
  habitId: 'h1',
  time: '08:00',
  days: [1, 2, 3, 4, 5, 6, 7],
  enabled: true,
  updatedAt: 0,
  ...p,
})
const due = (o: Opts, r: Reminder, minutes: number, today = '2026-03-10') =>
  dueReminders([timelineOf(bundle(o), D(today))], [r], D(today), minutes).length

describe('horas de silencio', () => {
  const s = { quietEnabled: true, quietFrom: '22:00', quietTo: '07:00' }
  it('admite rangos que cruzan medianoche', () => {
    expect([21 * 60 + 59, 22 * 60, 0, 6 * 60 + 59, 7 * 60].map((m) => isQuiet(m, s))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ])
    expect(isQuiet(60, { ...s, quietEnabled: false })).toBe(false)
    expect(isQuiet(13 * 60, { ...s, quietFrom: '12:00', quietTo: '14:00' })).toBe(true)
  })
})

describe('recordatorios pendientes', () => {
  it('avisa a la hora si el hábito sigue abierto', () => {
    const o: Opts = { start: '2026-03-01' }
    expect(due(o, reminder(), 8 * 60 - 1)).toBe(0)
    expect(due(o, reminder(), 8 * 60)).toBe(1)
    expect(due({ ...o, log: ['2026-03-10'] }, reminder(), 9 * 60)).toBe(0)
    expect(due({ ...o, pauses: [['2026-03-09', null]] }, reminder(), 9 * 60)).toBe(0)
    expect(due(o, reminder({ enabled: false }), 9 * 60)).toBe(0)
    expect(due(o, reminder({ days: [1] }), 9 * 60)).toBe(0) // 10 de marzo de 2026 es martes
  })
  it('una cuota semanal ya cumplida no insiste', () => {
    const schedule = { type: 'weekly', measure: 'days', times: 1, weekStart: 1 } as const
    expect(due({ start: '2026-03-02', schedule }, reminder(), 600)).toBe(1)
    expect(due({ start: '2026-03-02', schedule, log: ['2026-03-09'] }, reminder(), 600)).toBe(0)
  })
})

describe('calendario .ics', () => {
  const text = () => ({ title: 'Leer; con calma, hoy', body: 'Después del café\nPorque sí' })
  const ics = (o: Opts, r = reminder(), today = '2026-03-10') =>
    buildICS([{ bundle: bundle(o), reminder: r }], D(today), '20260310T000000Z', text)

  it('la regla coincide con la programación', () => {
    const r = (o: Partial<Opts>, x = reminder()) => rrule(bundle({ start: '2026-03-01', ...o }), x, D('2026-03-10'))
    expect(r({})).toBe('FREQ=DAILY')
    expect(r({}, reminder({ days: [1, 3] }))).toBe('FREQ=WEEKLY;BYDAY=MO,WE')
    expect(r({ schedule: { type: 'weekdays', days: [1, 3, 5], everyWeeks: 2, anchor: '2026-03-02' } })).toBe(
      'FREQ=WEEKLY;INTERVAL=2;WKST=MO;BYDAY=MO,WE,FR',
    )
    expect(r({ schedule: { type: 'monthdays', days: [15, 31] } })).toBe('FREQ=MONTHLY;BYMONTHDAY=15,-1')
    expect(r({ schedule: { type: 'interval', every: 3, anchor: '2026-03-01' } })).toBe('FREQ=DAILY;INTERVAL=3')
    expect(r({ end: '2026-12-31' })).toBe('FREQ=DAILY;UNTIL=20261231T235959')
  })
  it('empieza en el primer día que toca, con alarma y texto escapado', () => {
    const s = ics({ start: '2026-03-01', schedule: { type: 'interval', every: 3, anchor: '2026-03-01' } })
    expect(s).toContain('DTSTART:20260310T080000')
    expect(ics({ start: '2026-03-20' })).toContain('DTSTART:20260320T080000')
    expect(s).toContain('SUMMARY:Leer\\; con calma\\, hoy')
    expect(s).toContain('Porque sí')
    expect(s).toMatch(/BEGIN:VALARM\r\nACTION:DISPLAY[\s\S]*TRIGGER:PT0M/)
  })
  it('respeta el máximo de 75 octetos por línea y CRLF', () => {
    const s = buildICS(
      [{ bundle: bundle({ start: '2026-03-01' }), reminder: reminder() }],
      D('2026-03-10'),
      'X',
      () => ({
        title: 'ñandú '.repeat(40),
        body: '',
      }),
    )
    for (const l of s.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    expect(s.replaceAll('\r\n ', '')).toContain('ñandú '.repeat(40))
    expect(s.replaceAll('\r\n', '')).not.toContain('\n')
  })
})
