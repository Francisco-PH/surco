import {
  addMonths,
  dayToCivil,
  endOfMonth,
  endOfYear,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
} from './dates'
import type { Range } from './analytics'
import type { DayNum } from './types'

export const CALENDAR_VIEWS = ['day', 'week', 'month', 'quarter', 'semester', 'year', 'history'] as const
export type CalendarView = (typeof CALENDAR_VIEWS)[number]

/** Rango natural que muestra cada vista alrededor de un día. */
export function viewRange(view: CalendarView, day: DayNum, weekStart: 1 | 7): Range {
  switch (view) {
    case 'day':
      return { from: day, to: day }
    case 'week': {
      const from = startOfWeek(day, weekStart)
      return { from, to: from + 6 }
    }
    case 'month':
      return { from: startOfMonth(day), to: endOfMonth(day) }
    case 'quarter': {
      const from = startOfQuarter(day)
      return { from, to: endOfMonth(addMonths(from, 2)) }
    }
    case 'semester': {
      // Seis meses que terminan en el mes elegido.
      const from = startOfMonth(addMonths(startOfMonth(day), -5))
      return { from, to: endOfMonth(day) }
    }
    case 'year':
    case 'history':
      return { from: startOfYear(day), to: endOfYear(day) }
  }
}

export function shiftView(view: CalendarView, day: DayNum, dir: -1 | 1): DayNum {
  switch (view) {
    case 'day':
      return day + dir
    case 'week':
      return day + 7 * dir
    case 'month':
      return addMonths(startOfMonth(day), dir)
    case 'quarter':
      return addMonths(startOfQuarter(day), 3 * dir)
    case 'semester':
      return addMonths(startOfMonth(day), 6 * dir)
    case 'year':
    case 'history':
      return addMonths(startOfYear(day), 12 * dir)
  }
}

/** Cuadrícula mensual en semanas completas; null fuera del mes. */
export function monthGrid(day: DayNum, weekStart: 1 | 7): (DayNum | null)[][] {
  const from = startOfMonth(day)
  const to = endOfMonth(day)
  const rows: (DayNum | null)[][] = []
  for (let w = startOfWeek(from, weekStart); w <= to; w += 7)
    rows.push(Array.from({ length: 7 }, (_, i) => (w + i >= from && w + i <= to ? w + i : null)))
  return rows
}

/** Columnas semanales para heatmaps de cualquier rango. */
export function weekColumns(r: Range, weekStart: 1 | 7): (DayNum | null)[][] {
  const cols: (DayNum | null)[][] = []
  for (let w = startOfWeek(r.from, weekStart); w <= r.to; w += 7)
    cols.push(Array.from({ length: 7 }, (_, i) => (w + i >= r.from && w + i <= r.to ? w + i : null)))
  return cols
}

export function monthsIn(r: Range): Range[] {
  const out: Range[] = []
  for (let d = startOfMonth(r.from); d <= r.to; d = addMonths(d, 1))
    out.push({ from: Math.max(d, r.from), to: Math.min(endOfMonth(d), r.to) })
  return out
}
export const yearOf = (d: DayNum) => dayToCivil(d).y
