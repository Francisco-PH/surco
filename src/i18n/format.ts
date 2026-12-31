import { dayToCivil, toISO, weekday } from '@/domain/dates'
import type { DayNum, Goal, HabitKind, Schedule, UserSettings } from '@/domain/types'
import { t, tn } from '.'

/** Preferencias de formato vigentes. Las fija el estado al cargar o cambiar ajustes. */
let prefs: Pick<UserSettings, 'dateFormat' | 'hour12'> & { tz: string } = {
  dateFormat: 'long',
  hour12: true,
  tz: 'UTC',
}
export const setFormatPrefs = (p: typeof prefs) => {
  prefs = p
}

const LOCALE = 'es-MX'
const nf = new Map<string, Intl.NumberFormat>()
export function fmtNumber(n: number, digits = 2): string {
  let f = nf.get(`${digits}`)
  if (!f) nf.set(`${digits}`, (f = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: digits })))
  return f.format(n)
}
export const fmtCompact = (n: number) =>
  Math.abs(n) >= 10000
    ? new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
    : fmtNumber(n, 1)
/** Redondea hacia abajo cerca de 100: 99.6 % no se muestra como 100 %. */
export function percent(x: number): number {
  const p = x * 100
  return p >= 99.5 && p < 100 ? 99 : p > 0 && p < 1 ? 1 : Math.round(p)
}
export const fmtPct = (x: number | null) => (x === null ? '—' : `${percent(x)}\u00a0%`)
export const fmtPoints = (x: number) => {
  const p = Math.round(x * 100)
  return `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)} pts`
}

export const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
export const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
export const WEEKDAY_SHORT = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']
export const WEEKDAY_LETTER = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
export const cap = (s: string) => s.charAt(0).toLocaleUpperCase(LOCALE) + s.slice(1)

export const monthName = (d: DayNum) => t(MONTHS[dayToCivil(d).m - 1]!)
export const monthShort = (d: DayNum) => monthName(d).slice(0, 3)
export const weekdayName = (d: DayNum) => t(WEEKDAYS[weekday(d) - 1]!)
export const monthYear = (d: DayNum) => `${cap(monthName(d))} ${dayToCivil(d).y}`

/** 'full' = lunes 5 de enero; 'date' respeta el formato elegido; 'short' = 5 ene. */
export function fmtDate(d: DayNum, style: 'full' | 'date' | 'short' = 'date'): string {
  const c = dayToCivil(d)
  if (style === 'full') return t('{weekday} {d} de {month}', { weekday: weekdayName(d), d: c.d, month: monthName(d) })
  if (style === 'short') return `${c.d} ${monthShort(d)}`
  if (prefs.dateFormat === 'iso') return toISO(d)
  if (prefs.dateFormat === 'dmy') return `${String(c.d).padStart(2, '0')}/${String(c.m).padStart(2, '0')}/${c.y}`
  return `${c.d} ${monthShort(d)} ${c.y}`
}
export function fmtRange(from: DayNum, to: DayNum): string {
  if (from === to) return fmtDate(from)
  const a = dayToCivil(from)
  const b = dayToCivil(to)
  if (prefs.dateFormat !== 'long') return `${fmtDate(from)} – ${fmtDate(to)}`
  if (a.y !== b.y) return `${fmtDate(from)} – ${fmtDate(to)}`
  return a.m === b.m
    ? `${a.d} – ${b.d} ${monthShort(to)} ${b.y}`
    : `${fmtDate(from, 'short')} – ${fmtDate(to, 'short')} ${b.y}`
}
/** "hoy", "ayer", "hace 3 días" o la fecha. */
export function fmtRelative(d: DayNum, today: DayNum): string {
  const diff = today - d
  if (diff === 0) return t('hoy')
  if (diff === 1) return t('ayer')
  if (diff === -1) return t('mañana')
  if (diff > 1 && diff < 7) return tn(diff, 'hace {n} día', 'hace {n} días')
  return fmtDate(d)
}

export function fmtClock(hhmm: string): string {
  if (!prefs.hour12) return hhmm
  const h = +hhmm.slice(0, 2)
  return `${h % 12 || 12}:${hhmm.slice(3)} ${h < 12 ? 'a. m.' : 'p. m.'}`
}
export function fmtInstant(at: number): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: prefs.tz,
    hour: 'numeric',
    minute: '2-digit',
    hour12: prefs.hour12,
  }).format(at)
}

export function fmtMinutes(min: number): string {
  if (min < 60) return `${fmtNumber(min, 0)} min`
  const h = Math.floor(min / 60)
  const m = Math.round(min - h * 60)
  return m && h < 100 ? `${fmtNumber(h, 0)} h ${m} min` : `${fmtNumber(h, 0)} h`
}

/** Singulares de las unidades sugeridas; las escritas por la persona se respetan. */
const SINGULAR: Record<string, string> = {
  vasos: 'vaso',
  páginas: 'página',
  pasos: 'paso',
  porciones: 'porción',
  repeticiones: 'repetición',
  horas: 'hora',
  veces: 'vez',
  paseos: 'paseo',
  antojos: 'antojo',
  tazas: 'taza',
  cigarros: 'cigarro',
  compras: 'compra',
  litros: 'litro',
  minutos: 'minuto',
}
export const unitName = (unit: string, n: number) => (n === 1 ? (SINGULAR[unit] ?? unit) : unit)
export function fmtAmount(kind: HabitKind, n: number, unit: string): string {
  if (kind === 'duration' || unit === 'min') return fmtMinutes(n)
  const u = unit || (kind === 'check' ? 'veces' : '')
  return `${fmtNumber(n)} ${unitName(u, n)}`.trim()
}

const joinY = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${t('y')} ${items.at(-1)}`

export function describeSchedule(s: Schedule): string {
  switch (s.type) {
    case 'daily':
      return t('Todos los días')
    case 'weekdays': {
      const key = s.days.join('')
      const base =
        key === '12345'
          ? t('Entre semana')
          : key === '67'
            ? t('Fines de semana')
            : key === '1234567'
              ? t('Todos los días')
              : cap(joinY(s.days.map((d) => t(s.days.length > 2 ? WEEKDAY_SHORT[d - 1]! : WEEKDAYS[d - 1]!))))
      return s.everyWeeks > 1 ? t('{days}, cada {n} semanas', { days: base, n: s.everyWeeks }) : base
    }
    case 'monthdays':
      return t('Día {days} del mes', {
        days: joinY(
          [...s.days].sort((a, b) => (a < 0 ? 1 : b < 0 ? -1 : a - b)).map((d) => (d === -1 ? t('último') : String(d))),
        ),
      })
    case 'interval':
      return s.every === 1 ? t('Todos los días') : t('Cada {n} días', { n: s.every })
    case 'weekly':
      return s.measure === 'total'
        ? t('Meta semanal')
        : s.times === 1
          ? t('Una vez por semana')
          : t('{n} días por semana', { n: s.times })
    case 'monthly':
      return s.measure === 'total'
        ? t('Meta mensual')
        : s.times === 1
          ? t('Una vez al mes')
          : t('{n} días al mes', { n: s.times })
  }
}
export function describeGoal(kind: HabitKind, g: Goal): string {
  if (kind === 'limit')
    return g.target === 0 ? t('Cero al día') : t('Máximo {x}', { x: fmtAmount(kind, g.target, g.unit) })
  if (kind === 'check' && g.target <= 1) return ''
  return fmtAmount(kind, g.target, g.unit)
}
export const unitCount = (unit: 'day' | 'week' | 'month', n: number) =>
  unit === 'day'
    ? tn(n, '{n} día', '{n} días')
    : unit === 'week'
      ? tn(n, '{n} semana', '{n} semanas')
      : tn(n, '{n} mes', '{n} meses')
