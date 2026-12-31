import { useState } from 'react'
import { toISO } from '@/domain/dates'
import { goalProgress, type GoalProgress } from '@/domain/milestones'
import { isPeriod } from '@/domain/scheduling'
import type { Timeline } from '@/domain/timeline'
import type { CustomGoal, GoalMetric } from '@/domain/types'
import { t } from '@/i18n'
import { fmtDate } from '@/i18n/format'
import { goalAmount, metricName } from '@/i18n/progress'
import { estimate } from '@/domain/milestones'
import { deleteGoal, saveGoal } from '@/state/actions'
import { lastVersion, useToday } from '../hooks'
import { Bar, Field, Sheet } from '../kit'

/** Crear o editar una meta propia sobre un hábito. */
export function GoalSheet({ tl, goal, onClose }: { tl: Timeline; goal?: CustomGoal | undefined; onClose: () => void }) {
  const today = useToday()
  const { habit } = tl.bundle
  const v = lastVersion(tl.bundle)
  const timed = habit.kind === 'duration'
  const metrics: GoalMetric[] = [
    'done',
    ...(isPeriod(v.schedule) ? (['sessions'] as const) : []),
    ...(habit.kind === 'quantity' || timed ? (['amount'] as const) : []),
    'streak',
    'consistency',
  ]
  const [metric, setMetric] = useState<GoalMetric>(
    goal?.metric ?? (timed || habit.kind === 'quantity' ? 'amount' : 'done'),
  )
  const [target, setTarget] = useState(
    goal ? String(goal.metric === 'amount' && timed ? goal.target / 60 : goal.target) : '',
  )
  const [name, setName] = useState(goal?.name ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [windowDays, setWindow] = useState(goal?.windowDays ?? 90)
  const [fromStart, setFromStart] = useState(goal ? goal.from === null : true)
  const [tried, setTried] = useState(false)
  const n = Number(target.replace(',', '.'))
  const bad =
    !Number.isFinite(n) ||
    n <= 0 ||
    (metric === 'consistency' && n > 100) ||
    (metric !== 'amount' && metric !== 'consistency' && !Number.isInteger(n))
  const label = {
    done: t('¿Cuántos cumplimientos?'),
    sessions: t('¿Cuántas sesiones?'),
    amount: timed ? t('¿Cuántas horas?') : t('¿Cuántos {u}?', { u: v.goal.unit || t('en total') }),
    streak: t('¿Cuántos seguidos?'),
    consistency: t('¿Qué porcentaje?'),
  }[metric]
  const submit = () => {
    setTried(true)
    if (bad) return
    const auto =
      metric === 'amount'
        ? timed
          ? t('{n} horas de {h}', { n, h: habit.name })
          : t('{n} {u}', { n, u: v.goal.unit })
        : metric === 'consistency'
          ? t('{n} % durante {d} días', { n, d: windowDays })
          : t('{n} {m}', { n, m: metricName(metric).toLowerCase() })
    saveGoal({
      ...(goal && { id: goal.id }),
      habitId: habit.id,
      name: name.trim() || auto,
      description: description.trim(),
      metric,
      target: metric === 'amount' && timed ? n * 60 : n,
      windowDays: metric === 'consistency' ? windowDays : null,
      from: fromStart ? null : (goal?.from ?? toISO(today)),
    })
    onClose()
  }
  return (
    <Sheet
      title={goal ? t('Editar meta') : t('Nueva meta')}
      onClose={onClose}
      footer={
        <>
          {goal && (
            <button
              type="button"
              className="btn bad-text"
              onClick={() => {
                deleteGoal(goal.id)
                onClose()
              }}
            >
              {t('Eliminar')}
            </button>
          )}
          <button type="button" className="btn primary" onClick={submit}>
            {t('Guardar meta')}
          </button>
        </>
      }
    >
      <p className="muted">{habit.name}</p>
      <Field label={t('Qué quieres medir')}>
        {(p) => (
          <select {...p} className="input" value={metric} onChange={(e) => setMetric(e.target.value as GoalMetric)}>
            {metrics.map((m) => (
              <option key={m} value={m}>
                {m === 'amount' && timed ? t('Horas acumuladas') : metricName(m)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        label={label}
        error={
          tried && bad
            ? metric === 'consistency'
              ? t('Usa un porcentaje entre 1 y 100.')
              : t('Escribe un número mayor que cero.')
            : null
        }
      >
        {(p) => (
          <input
            {...p}
            className="input"
            inputMode="decimal"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        )}
      </Field>
      {metric === 'consistency' && (
        <Field label={t('Durante')}>
          {(p) => (
            <select {...p} className="input" value={windowDays} onChange={(e) => setWindow(+e.target.value)}>
              {[30, 60, 90, 180, 365].map((d) => (
                <option key={d} value={d}>
                  {t('{n} días', { n: d })}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <Field label={t('Contar desde')}>
        {(p) => (
          <select
            {...p}
            className="input"
            value={fromStart ? 'start' : 'today'}
            onChange={(e) => setFromStart(e.target.value === 'start')}
          >
            <option value="start">{t('El inicio del hábito')}</option>
            <option value="today">{goal?.from ? fmtDate(today) : t('Hoy')}</option>
          </select>
        )}
      </Field>
      <Field label={t('Nombre')} optional={t('(opcional)')}>
        {(p) => (
          <input {...p} className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        )}
      </Field>
      <Field label={t('Descripción')} optional={t('(opcional)')}>
        {(p) => (
          <textarea
            {...p}
            className="input"
            value={description}
            maxLength={400}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
    </Sheet>
  )
}

export function GoalCard({ tl, goal, onOpen }: { tl: Timeline; goal: CustomGoal; onOpen: () => void }) {
  const p: GoalProgress = goalProgress(tl, goal)
  const h = tl.bundle.habit
  const unit = lastVersion(tl.bundle).goal.unit
  const est = p.reachedOn === null ? estimate(tl, goal.metric, p.remaining) : null
  return (
    <button type="button" className="goal-card" data-color={h.color} onClick={onOpen}>
      <span className="goal-head">
        <b>{goal.name}</b>
        <span className="num">{Math.floor(p.progress * 100)} %</span>
      </span>
      {goal.description && <span className="muted small">{goal.description}</span>}
      <Bar value={p.progress} label={t('Avance de {name}', { name: goal.name })} gold={p.reachedOn !== null} />
      <span className="hint">
        {p.reachedOn !== null
          ? t('Alcanzada el {d}', { d: fmtDate(p.reachedOn) })
          : goal.metric === 'consistency'
            ? t('Vas en {a} de {b} durante {d} días', {
                a: goalAmount(goal, h, unit, p.current),
                b: goalAmount(goal, h, unit, p.target),
                d: goal.windowDays ?? 90,
              })
            : t('{a} de {b} · faltan {c}', {
                a: goalAmount(goal, h, unit, p.current),
                b: goalAmount(goal, h, unit, p.target),
                c: goalAmount(goal, h, unit, p.remaining),
              })}
        {est !== null && ` · ${t('hacia el {d}', { d: fmtDate(est, 'short') })}`}
      </span>
    </button>
  )
}
