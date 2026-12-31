import { Check, Pause, Play, Plus } from 'lucide-react'
import { dayInfo, type Timeline } from '@/domain/timeline'
import type { DayNum } from '@/domain/types'
import { t } from '@/i18n'
import { fmtAmount } from '@/i18n/format'
import { logAdd, pauseTimer, startTimer, toggleDone } from '@/state/actions'
import { timerOf, useApp } from '@/state/store'
import { goalOf, quickStep } from '../hooks'
import { Ring } from '../kit'

/** Control principal de un hábito en un día: un toque registra. */
export function LogControl({ tl, day, onOpen }: { tl: Timeline; day: DayNum; onOpen: () => void }) {
  const today = useApp((s) => s.today)
  const timer = useApp((s) => timerOf(s.memory))
  const { habit } = tl.bundle
  const info = dayInfo(tl, day)
  const g = goalOf(tl.bundle, day)
  const done = info.state === 'done' || info.state === 'extra'
  const locked = day > today || info.state === 'paused' || info.state === 'outside'
  const running = timer?.habitId === habit.id && !!timer.startedAt

  if (running)
    return (
      <button
        type="button"
        className="log running"
        aria-label={t('Pausar temporizador de {name}', { name: habit.name })}
        onClick={pauseTimer}
      >
        <Ring value={info.progress} />
        <Pause size={18} aria-hidden />
      </button>
    )
  if (info.state === 'paused')
    return (
      <span className="log off">
        <Pause size={18} aria-hidden />
      </span>
    )
  if (done)
    return (
      <button
        type="button"
        className="log done"
        aria-pressed="true"
        aria-label={t('{name}: cumplido. Quitar registro', { name: habit.name })}
        onClick={() => toggleDone(habit.id, day)}
      >
        <Check size={22} strokeWidth={3} aria-hidden />
      </button>
    )
  if (habit.kind === 'duration' && day === today)
    return (
      <button
        type="button"
        className="log"
        disabled={locked}
        aria-label={t('Iniciar temporizador de {name}', { name: habit.name })}
        onClick={() => startTimer(habit.id)}
      >
        <Ring value={info.progress} />
        <Play size={17} fill="currentColor" aria-hidden />
      </button>
    )
  // Cantidades: suma un paso. Límites con máximo: suma un consumo; cerrar el día está en la hoja.
  const step = quickStep(g.target)
  if (
    habit.kind === 'quantity' ||
    habit.kind === 'duration' ||
    (habit.kind === 'check' && g.target > 1) ||
    (habit.kind === 'limit' && g.target > 0)
  )
    return (
      <button
        type="button"
        className={`log${info.exceeded ? ' over' : ''}`}
        disabled={locked}
        aria-label={t('Sumar {x} a {name}', { x: fmtAmount(habit.kind, step, g.unit), name: habit.name })}
        onClick={() => (habit.kind === 'duration' ? onOpen() : logAdd(habit.id, day, step))}
      >
        <Ring value={habit.kind === 'limit' ? Math.min(1, info.value / g.target) : info.progress} />
        <Plus size={20} strokeWidth={2.4} aria-hidden />
      </button>
    )
  return (
    <button
      type="button"
      className="log"
      disabled={locked}
      aria-pressed="false"
      aria-label={t('Marcar {name} como cumplido', { name: habit.name })}
      onClick={() => toggleDone(habit.id, day)}
    >
      <Ring value={0} />
    </button>
  )
}
