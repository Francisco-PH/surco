import { CirclePause, Coffee, Star } from 'lucide-react'
import { memo } from 'react'
import { streaksOf } from '@/domain/streaks'
import { dayInfo, quotaOn, type Timeline } from '@/domain/timeline'
import type { DayNum } from '@/domain/types'
import { t, tn } from '@/i18n'
import { describeGoal, fmtAmount, fmtClock, fmtNumber, unitCount } from '@/i18n/format'
import { stateName } from '@/i18n/progress'
import { goalOf } from '../hooks'
import { Badge } from '../kit'
import { LogControl } from './LogControl'

/** Línea de contexto: avance del día o cuota, según el tipo de hábito. */
export function progressLine(tl: Timeline, day: DayNum): string {
  const { habit } = tl.bundle
  const info = dayInfo(tl, day)
  const g = goalOf(tl.bundle, day)
  if (info.state === 'paused' || info.state === 'rest') return stateName(info.state)
  const q = quotaOn(tl, day)
  if (q) {
    const total = g.schedule.type === 'weekly' ? t('esta semana') : t('este mes')
    const measure = 'measure' in g.schedule ? g.schedule.measure : 'days'
    return measure === 'total'
      ? t('{a} de {b} {p}', { a: fmtNumber(q.value), b: fmtAmount(habit.kind, q.target, g.unit), p: total })
      : t('{a} de {b} {p}', { a: q.value, b: q.target, p: total })
  }
  if (habit.kind === 'limit') {
    if (info.exceeded)
      return t('{a}, tu límite era {b}', { a: fmtAmount('limit', info.value, g.unit), b: fmtNumber(g.target) })
    if (info.state === 'done') return t('Dentro del límite')
    if (info.value > 0)
      return t('Llevas {a} de {b}', { a: fmtNumber(info.value), b: fmtAmount('limit', g.target, g.unit) })
    return info.state === 'norecord' ? stateName('norecord') : describeGoal('limit', g)
  }
  if (g.target > 1 || habit.kind !== 'check')
    return t('{a} de {b}', {
      a: habit.kind === 'duration' && g.target >= 60 ? fmtAmount('duration', info.value, 'min') : fmtNumber(info.value),
      b: fmtAmount(habit.kind, g.target, g.unit),
    })
  if (info.state === 'done' || info.state === 'extra') return stateName(info.state)
  return habit.cue || (habit.preferredTime ? fmtClock(habit.preferredTime) : '')
}

export const HabitRow = memo(function HabitRow({
  tl,
  day,
  today,
  onOpen,
}: {
  tl: Timeline
  day: DayNum
  today: DayNum
  onOpen: (id: string) => void
}) {
  const { habit } = tl.bundle
  const info = dayInfo(tl, day)
  const s = streaksOf(tl)
  const done = info.state === 'done' || info.state === 'extra'
  const line = progressLine(tl, day)
  const open = () => onOpen(habit.id)
  const almost = day === today && !done && s.current >= 3
  return (
    <li className={`habit-row${done ? ' is-done' : ''}`} data-color={habit.color}>
      <button
        type="button"
        className="habit-main"
        onClick={open}
        aria-label={t('Abrir registro de {name}. {line}', { name: habit.name, line })}
      >
        <Badge icon={habit.icon} color={habit.color} />
        <span className="grow">
          <span className="habit-name">
            {habit.name}
            {habit.priority === 1 && <Star size={13} fill="currentColor" aria-label={t('Prioridad alta')} />}
          </span>
          {line && (
            <span className="habit-line">
              {info.state === 'paused' && <CirclePause size={14} aria-hidden />}
              {info.state === 'rest' && <Coffee size={14} aria-hidden />}
              <span className="clip">{line}</span>
            </span>
          )}
        </span>
        {s.current >= 2 && (
          <span className={`streak num${almost ? ' at-stake' : ''}`} title={t('Racha actual')}>
            {s.current}
            <span aria-hidden>{s.unit === 'day' ? ' d' : s.unit === 'week' ? ' sem' : ' mes'}</span>
            <span className="sr">
              {tn(s.current, 'de racha: {x}', 'de racha: {x}', { x: unitCount(s.unit, s.current) })}
            </span>
          </span>
        )}
      </button>
      <LogControl tl={tl} day={day} onOpen={open} />
    </li>
  )
})
