import { parseTime, toDay, toISO, weekday } from './dates'
import { scheduledOn, versionOn } from './scheduling'
import { dayInfo, quotaOn, type Timeline } from './timeline'
import type { DayNum, HabitBundle, Reminder, UserSettings } from './types'

/** ¿La hora cae en las horas de silencio? Admite rangos que cruzan medianoche. */
export function isQuiet(minutes: number, s: Pick<UserSettings, 'quietEnabled' | 'quietFrom' | 'quietTo'>) {
  if (!s.quietEnabled) return false
  const a = parseTime(s.quietFrom)
  const b = parseTime(s.quietTo)
  if (a === null || b === null || a === b) return false
  return a < b ? minutes >= a && minutes < b : minutes >= a || minutes < b
}

/** ¿El hábito todavía espera algo hoy? */
export function stillDue(t: Timeline, day: DayNum): boolean {
  const info = dayInfo(t, day)
  if (info.state === 'pending') return true
  if (info.state !== 'flex' && info.state !== 'partial') return false
  return quotaOn(t, day)?.status === 'open'
}

export interface DueReminder {
  reminder: Reminder
  timeline: Timeline
  minutes: number
}
/** Recordatorios de hoy cuya hora ya pasó y cuyo hábito sigue pendiente. */
export function dueReminders(
  timelines: Timeline[],
  reminders: Reminder[],
  day: DayNum,
  minutes: number,
): DueReminder[] {
  const out: DueReminder[] = []
  for (const timeline of timelines) {
    const id = timeline.bundle.habit.id
    for (const reminder of reminders) {
      if (reminder.habitId !== id || !reminder.enabled || !reminder.days.includes(weekday(day))) continue
      const at = parseTime(reminder.time)
      if (at === null || at > minutes || !stillDue(timeline, day)) continue
      out.push({ reminder, timeline, minutes: at })
    }
  }
  return out.sort((a, b) => a.minutes - b.minutes)
}

const DAY_CODE = ['', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
const compact = (iso: string) => iso.replaceAll('-', '')
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n')
/** RFC 5545: líneas de máximo 75 octetos. */
function fold(line: string): string {
  const bytes = new TextEncoder()
  let out = ''
  let len = 0
  for (const ch of line) {
    const n = bytes.encode(ch).length
    if (len + n > 74) {
      out += '\r\n '
      len = 1
    }
    out += ch
    len += n
  }
  return out
}

/** Regla de repetición equivalente a la programación del hábito y los días del recordatorio. */
export function rrule(b: HabitBundle, r: Reminder, today: DayNum): string {
  const s = versionOn(b.versions, today).schedule
  const until = b.habit.endDate ? `;UNTIL=${compact(b.habit.endDate)}T235959` : ''
  const days = (list: number[]) => list.map((d) => DAY_CODE[d]).join(',')
  if (s.type === 'weekdays') {
    const both = s.days.filter((d) => r.days.includes(d))
    return `FREQ=WEEKLY;INTERVAL=${s.everyWeeks};WKST=MO;BYDAY=${days(both.length ? both : s.days)}${until}`
  }
  if (s.type === 'monthdays') {
    const list = [...new Set(s.days.map((d) => (d > 28 ? -1 : d)))]
    return `FREQ=MONTHLY;BYMONTHDAY=${list.join(',')}${until}`
  }
  if (s.type === 'interval') return `FREQ=DAILY;INTERVAL=${s.every}${until}`
  return r.days.length === 7 ? `FREQ=DAILY${until}` : `FREQ=WEEKLY;BYDAY=${days(r.days)}${until}`
}

/** Primer día, desde hoy, en que el recordatorio aplica. */
function firstOccurrence(b: HabitBundle, r: Reminder, today: DayNum): DayNum {
  const start = Math.max(today, toDay(b.habit.startDate))
  for (let d = start; d < start + 400; d++) if (scheduledOn(b, d) !== 'no' && r.days.includes(weekday(d))) return d
  return start
}

/**
 * Calendario .ics con alarmas nativas. Es la vía fiable en iPhone: el calendario
 * del sistema sí avisa con la app cerrada. Las horas son flotantes (hora local).
 */
export function buildICS(
  items: { bundle: HabitBundle; reminder: Reminder }[],
  today: DayNum,
  stamp: string,
  text: (b: HabitBundle) => { title: string; body: string },
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Surco//Habitos//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]
  for (const { bundle, reminder } of items) {
    const at = parseTime(reminder.time)
    if (at === null) continue
    const day = compact(toISO(firstOccurrence(bundle, reminder, today)))
    const hhmm = `${reminder.time.replace(':', '')}00`
    const { title, body } = text(bundle)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${reminder.id}@surco`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${day}T${hhmm}`,
      'DURATION:PT10M',
      `RRULE:${rrule(bundle, reminder, today)}`,
      `SUMMARY:${esc(title)}`,
      `DESCRIPTION:${esc(body)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(title)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return `${lines.map(fold).join('\r\n')}\r\n`
}
