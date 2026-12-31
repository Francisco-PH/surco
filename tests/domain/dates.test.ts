import { describe, expect, it } from 'vitest'
import {
  addMonths,
  daysInYear,
  endOfMonth,
  habitDay,
  isISODate,
  isLeap,
  startOfWeek,
  toDay,
  toISO,
  weekday,
} from '@/domain/dates'
import { monthGrid, viewRange, weekColumns } from '@/domain/calendar'

describe('calendario civil', () => {
  it('coincide con Date.UTC día a día durante 60 años', () => {
    for (let n = 0; n < 22000; n++) {
      const iso = new Date(n * 864e5).toISOString().slice(0, 10)
      expect(toISO(n)).toBe(iso)
      expect(toDay(iso)).toBe(n)
      expect(weekday(n)).toBe(new Date(n * 864e5).getUTCDay() || 7)
    }
  })
  it('reconoce bisiestos, incluidos los seculares', () => {
    expect([2024, 2000, 2100, 2026].map(isLeap)).toEqual([true, true, false, false])
    expect(daysInYear(2028)).toBe(366)
    expect(isISODate('2028-02-29')).toBe(true)
    expect(isISODate('2027-02-29')).toBe(false)
    expect(isISODate('2027-13-01')).toBe(false)
  })
  it('suma meses recortando al último día y cruza años', () => {
    expect(toISO(addMonths(toDay('2027-01-31'), 1))).toBe('2027-02-28')
    expect(toISO(addMonths(toDay('2028-01-31'), 1))).toBe('2028-02-29')
    expect(toISO(addMonths(toDay('2026-12-15'), 1))).toBe('2027-01-15')
    expect(toISO(addMonths(toDay('2026-01-15'), -1))).toBe('2025-12-15')
    expect(toISO(endOfMonth(toDay('2026-02-10')))).toBe('2026-02-28')
  })
  it('la semana puede empezar en lunes o domingo', () => {
    expect(toISO(startOfWeek(toDay('2026-12-31'), 1))).toBe('2026-12-28')
    expect(toISO(startOfWeek(toDay('2026-12-31'), 7))).toBe('2026-12-27')
  })
})

describe('día vigente y zonas horarias', () => {
  const at = Date.UTC(2026, 11, 31, 5, 30) // 31 dic 05:30 UTC
  it('depende de la zona, no del dispositivo', () => {
    expect(toISO(habitDay(at, 'America/Hermosillo'))).toBe('2026-12-30')
    expect(toISO(habitDay(at, 'America/Mexico_City'))).toBe('2026-12-30')
    expect(toISO(habitDay(at, 'Asia/Tokyo'))).toBe('2026-12-31')
  })
  it('respeta la hora de cierre del día', () => {
    const oneAM = Date.UTC(2026, 5, 10, 8, 0) // 01:00 en Hermosillo
    expect(toISO(habitDay(oneAM, 'America/Hermosillo', 0))).toBe('2026-06-10')
    expect(toISO(habitDay(oneAM, 'America/Hermosillo', 3))).toBe('2026-06-09')
  })
  it('no salta ni repite días en los cambios de horario de verano', () => {
    for (const tz of ['America/New_York', 'Europe/Madrid', 'America/Tijuana'])
      for (const [y, m] of [
        [2026, 2],
        [2026, 9],
        [2026, 10],
      ] as const) {
        const seen = new Set<string>()
        for (let h = 0; h < 40 * 24; h++) seen.add(toISO(habitDay(Date.UTC(y, m, 1, h), tz)))
        const list = [...seen].map(toDay)
        expect(list.every((d, i) => i === 0 || d === list[i - 1]! + 1)).toBe(true)
      }
  })
})

describe('cuadrículas', () => {
  it('el año bisiesto tiene 366 celdas y el normal 365', () => {
    for (const [y, n] of [
      [2028, 366],
      [2027, 365],
    ] as const) {
      const r = viewRange('year', toDay(`${y}-06-01`), 1)
      expect(
        weekColumns(r, 1)
          .flat()
          .filter((d) => d !== null),
      ).toHaveLength(n)
    }
  })
  it('cada mes contiene todos sus días una sola vez', () => {
    const feb = monthGrid(toDay('2028-02-10'), 7)
      .flat()
      .filter((d) => d !== null)
    expect(feb).toHaveLength(29)
    expect(new Set(feb).size).toBe(29)
  })
  it('trimestre y semestre abarcan meses completos', () => {
    const q = viewRange('quarter', toDay('2026-11-15'), 1)
    expect([toISO(q.from), toISO(q.to)]).toEqual(['2026-10-01', '2026-12-31'])
    const s = viewRange('semester', toDay('2027-02-15'), 1)
    expect([toISO(s.from), toISO(s.to)]).toEqual(['2026-09-01', '2027-02-28'])
  })
})
