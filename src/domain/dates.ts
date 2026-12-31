import type { DayNum, Instant, ISODate } from './types'

/**
 * Aritmética de calendario civil (gregoriano proléptico) sin objetos Date:
 * el horario de verano y la zona del dispositivo no pueden desplazar un día.
 */
const pad = (n: number, w = 2) => String(n).padStart(w, '0')

export function civilToDay(y: number, m: number, d: number): DayNum {
  const yy = m <= 2 ? y - 1 : y
  const era = Math.floor(yy / 400)
  const yoe = yy - era * 400
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146097 + doe - 719468
}

export interface Civil {
  y: number
  m: number
  d: number
}
export function dayToCivil(n: DayNum): Civil {
  const z = n + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  )
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1
  const m = mp < 10 ? mp + 3 : mp - 9
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d }
}

const isoCache = new Map<DayNum, ISODate>()
export function toISO(n: DayNum): ISODate {
  let s = isoCache.get(n)
  if (s === undefined) {
    const c = dayToCivil(n)
    s = `${pad(c.y, 4)}-${pad(c.m)}-${pad(c.d)}`
    if (isoCache.size > 60000) isoCache.clear()
    isoCache.set(n, s)
  }
  return s
}
export const toDay = (iso: ISODate): DayNum =>
  civilToDay(+iso.slice(0, 4), +iso.slice(5, 7), +iso.slice(8, 10))

export function isISODate(s: unknown): s is ISODate {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const m = +s.slice(5, 7)
  return m >= 1 && m <= 12 && toISO(toDay(s)) === s
}

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
export const daysInMonth = (y: number, m: number) =>
  [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]!
export const daysInYear = (y: number) => (isLeap(y) ? 366 : 365)

/** ISO: 1 = lunes … 7 = domingo. */
export const weekday = (n: DayNum): number => ((((n + 3) % 7) + 7) % 7) + 1

export const startOfWeek = (n: DayNum, weekStart: 1 | 7): DayNum =>
  n - ((weekday(n) - weekStart + 7) % 7)
export const startOfMonth = (n: DayNum): DayNum => n - dayToCivil(n).d + 1
export function endOfMonth(n: DayNum): DayNum {
  const c = dayToCivil(n)
  return n - c.d + daysInMonth(c.y, c.m)
}
export const startOfYear = (n: DayNum): DayNum => civilToDay(dayToCivil(n).y, 1, 1)
export const endOfYear = (n: DayNum): DayNum => civilToDay(dayToCivil(n).y, 12, 31)

/** Suma meses; si el día no existe, cae en el último del mes. */
export function addMonths(n: DayNum, k: number): DayNum {
  const c = dayToCivil(n)
  const total = c.y * 12 + (c.m - 1) + k
  const y = Math.floor(total / 12)
  const m = total - y * 12 + 1
  return civilToDay(y, m, Math.min(c.d, daysInMonth(y, m)))
}
export const startOfQuarter = (n: DayNum): DayNum => {
  const c = dayToCivil(n)
  return civilToDay(c.y, Math.floor((c.m - 1) / 3) * 3 + 1, 1)
}

const fmtCache = new Map<string, Intl.DateTimeFormat>()
function zoneFmt(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    })
    fmtCache.set(tz, f)
  }
  return f
}
export const deviceTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
export const resolveZone = (tz: string): string =>
  tz === 'auto' || !isTimeZone(tz) ? deviceTimeZone() : tz
export function isTimeZone(tz: string): boolean {
  try {
    zoneFmt(tz)
    return true
  } catch {
    return false
  }
}

export interface LocalTime {
  day: DayNum
  minutes: number
}
/** Fecha y minuto locales de un instante en una zona. */
export function localTime(at: Instant, tz: string): LocalTime {
  const p: Record<string, number> = {}
  for (const part of zoneFmt(tz).formatToParts(at)) {
    if (part.type !== 'literal') p[part.type] = +part.value
  }
  return { day: civilToDay(p.year!, p.month!, p.day!), minutes: p.hour! * 60 + p.minute! }
}

/** Día de hábitos vigente: antes de `dayStartHour` sigue contando el día anterior. */
export function habitDay(at: Instant, tz: string, dayStartHour = 0): DayNum {
  const t = localTime(at, tz)
  return t.minutes < dayStartHour * 60 ? t.day - 1 : t.day
}

export const parseTime = (s: string): number | null => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s)
  return m ? +m[1]! * 60 + +m[2]! : null
}
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
