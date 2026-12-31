import { Check, Pause, Play, SkipForward, X } from 'lucide-react'
import { useState } from 'react'
import { dayInfo, type Timeline } from '@/domain/timeline'
import type { Moment } from '@/domain/types'
import { t } from '@/i18n'
import { fmtAmount, fmtMinutes, fmtNumber } from '@/i18n/format'
import { momentName } from '@/i18n/progress'
import { discardTimer, elapsedMs, finishTimer, logAdd, logValue, pauseTimer, startTimer } from '@/state/actions'
import { now, timerOf, toast, useApp } from '@/state/store'
import { goalOf, quickStep, useDatasets, useSecond, useToday } from '../hooks'
import { HabitIcon } from '../icons'
import { Confirm } from '../kit'
import { back } from '../router'
import { furrow } from '../charts/geometry'

const MOMENTS: Moment[] = ['morning', 'afternoon', 'evening', 'any']

/** Concentración en un hábito o en la secuencia de pendientes de un momento del día. */
export function Focus({ id, moment }: { id?: string | undefined; moment?: string | undefined }) {
  const { active } = useDatasets()
  const today = useToday()
  const routine = MOMENTS.includes(moment as Moment)
  // La lista se fija al entrar para que completar uno no mueva los demás.
  const [queue] = useState(() =>
    routine
      ? active.timelines
          .filter((tl) => tl.bundle.habit.moment === moment && dayInfo(tl, today).state === 'pending')
          .map((tl) => tl.bundle.habit.id)
      : id
        ? [id]
        : [],
  )
  const [at, setAt] = useState(0)
  const tl = active.timelines.find((x) => x.bundle.habit.id === queue[at])
  const next = () => setAt((i) => i + 1)
  if (!tl)
    return (
      <div className="focus on-field">
        <div className="focus-center">
          <h1>{queue.length ? t('Secuencia terminada') : t('No hay nada pendiente aquí')}</h1>
          <p>
            {queue.length
              ? t('Buen trabajo. Lo hecho ya está registrado.')
              : t('Vuelve cuando quieras concentrarte en un hábito.')}
          </p>
          <button type="button" className="btn gold" onClick={() => back('hoy')}>
            {t('Volver a Hoy')}
          </button>
        </div>
      </div>
    )
  return (
    <Step
      key={tl.bundle.habit.id}
      tl={tl}
      title={routine ? `${momentName(moment as Moment)} · ${at + 1}/${queue.length}` : t('Concentración')}
      onNext={routine ? next : () => back('hoy')}
      routine={routine}
    />
  )
}

function Step({ tl, title, onNext, routine }: { tl: Timeline; title: string; onNext: () => void; routine: boolean }) {
  const today = useToday()
  const timer = useApp((s) => timerOf(s.memory))
  const { habit } = tl.bundle
  const mine = timer?.habitId === habit.id ? timer : undefined
  const running = !!mine?.startedAt
  const [leaving, setLeaving] = useState(false)
  useSecond(running)
  const info = dayInfo(tl, today)
  const g = goalOf(tl.bundle, today)
  const done = info.state === 'done' || info.state === 'extra'
  const timed = habit.kind === 'duration'
  const ms = elapsedMs(mine, now())
  const goalMs = Math.max(0, g.target - info.value) * 60000
  const share = timed ? Math.min(1, (info.value * 60000 + ms) / (g.target * 60000 || 1)) : info.progress
  const left = Math.max(0, goalMs - ms)
  const clock = (x: number) => {
    const s = Math.round(x / 1000)
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  }
  const finish = () => {
    const m = finishTimer()
    toast(
      m ? t('{x} registrados en {h}', { x: fmtMinutes(m), h: habit.name }) : t('Menos de medio minuto: no se registró'),
    )
    onNext()
  }
  const step = quickStep(g.target)
  const curve = furrow(0, 1)
  return (
    <div className="focus on-field">
      <header className="hero-top">
        <span className="grow">{title}</span>
        <button
          type="button"
          className="icon-btn"
          aria-label={t('Salir')}
          onClick={() => (mine && ms > 30000 ? setLeaving(true) : back('hoy'))}
        >
          <X size={22} aria-hidden />
        </button>
      </header>
      <div className="focus-center">
        <HabitIcon name={habit.icon} size={34} />
        <h1>{habit.name}</h1>
        {habit.cue && <p>{habit.cue}</p>}
        {timed ? (
          <p className="focus-clock display num" role="timer" aria-label={t('Tiempo restante')}>
            {left > 0 ? clock(left) : `+${clock(ms - goalMs)}`}
          </p>
        ) : (
          <p className="focus-clock display num">
            {fmtNumber(info.value)}
            <small>/{fmtAmount(habit.kind, g.target, g.unit)}</small>
          </p>
        )}
        <svg className="field-art" width="400" height="110" viewBox="0 20 400 110" aria-hidden>
          <path d={curve.d} className="furrow" fill="none" strokeWidth="9" />
          {share > 0 && (
            <path
              d={curve.d}
              className="furrow-on"
              fill="none"
              strokeWidth="9"
              strokeDasharray={`${curve.length * share} ${curve.length + 20}`}
            />
          )}
        </svg>
        {timed && (
          <p className="focus-note">
            {left > 0
              ? t('Meta de hoy: {x}', { x: fmtMinutes(g.target) })
              : t('Meta alcanzada. Puedes seguir o terminar.')}
          </p>
        )}
      </div>
      <div className="focus-actions">
        {done && !mine ? (
          <button type="button" className="btn gold" onClick={onNext}>
            <Check size={19} aria-hidden /> {routine ? t('Siguiente') : t('Listo')}
          </button>
        ) : timed ? (
          <>
            <button
              type="button"
              className="btn field-btn"
              onClick={() => (running ? pauseTimer() : startTimer(habit.id))}
            >
              {running ? <Pause size={19} aria-hidden /> : <Play size={19} aria-hidden />}
              {running ? t('Pausar') : mine ? t('Continuar') : t('Empezar')}
            </button>
            {mine && (
              <button type="button" className="btn gold" onClick={finish}>
                <Check size={19} aria-hidden /> {t('Terminar y registrar')}
              </button>
            )}
          </>
        ) : (
          <>
            {(habit.kind === 'quantity' || g.target > 1) && habit.kind !== 'limit' && (
              <button type="button" className="btn field-btn" onClick={() => logAdd(habit.id, today, step)}>
                +{fmtAmount(habit.kind, step, g.unit)}
              </button>
            )}
            <button
              type="button"
              className="btn gold"
              onClick={() => {
                if (habit.kind === 'limit') logValue(habit.id, today, info.value, true)
                else logValue(habit.id, today, g.target)
                onNext()
              }}
            >
              <Check size={19} aria-hidden /> {t('Hecho')}
            </button>
          </>
        )}
        {routine && !done && (
          <button type="button" className="btn field-btn" onClick={onNext}>
            <SkipForward size={18} aria-hidden /> {t('Saltar por ahora')}
          </button>
        )}
      </div>
      {leaving && (
        <Confirm
          title={t('¿Salir del temporizador?')}
          action={t('Descartar tiempo')}
          danger
          onClose={() => setLeaving(false)}
          onConfirm={() => {
            discardTimer()
            back('hoy')
          }}
          body={
            <>
              <p>{t('Si vuelves a Hoy sin descartar, el tiempo sigue contando.')}</p>
              <button type="button" className="btn" onClick={() => back('hoy')}>
                {t('Dejarlo corriendo')}
              </button>
            </>
          }
        />
      )}
    </div>
  )
}
