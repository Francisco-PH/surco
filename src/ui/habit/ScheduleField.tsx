import { toISO } from '@/domain/dates'
import type { HabitKind, Schedule } from '@/domain/types'
import { t, tn } from '@/i18n'
import { WEEKDAY_LETTER, WEEKDAYS } from '@/i18n/format'
import { useSettings, useToday } from '../hooks'
import { Chip, Segmented } from '../kit'

type Mode = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'monthdays' | 'interval'

/** Editor de frecuencia. Los límites solo admiten programación por día. */
export function ScheduleField({
  value,
  kind,
  onChange,
  error,
}: {
  value: Schedule
  kind: HabitKind
  onChange: (s: Schedule) => void
  error?: string | null | undefined
}) {
  const today = useToday()
  const { weekStart } = useSettings()
  const anchor = toISO(today)
  const change = (m: Mode) => {
    const next: Record<Mode, Schedule> = {
      daily: { type: 'daily' },
      weekdays: { type: 'weekdays', days: [1, 2, 3, 4, 5], everyWeeks: 1, anchor },
      weekly: { type: 'weekly', measure: 'days', times: 3, weekStart },
      monthly: { type: 'monthly', measure: 'days', times: 8 },
      monthdays: { type: 'monthdays', days: [1, 15] },
      interval: { type: 'interval', every: 2, anchor },
    }
    onChange(next[m])
  }
  const options = [
    { value: 'daily' as const, label: t('Todos los días'), short: t('Diario') },
    { value: 'weekdays' as const, label: t('Días de la semana'), short: t('Días fijos') },
    ...(kind === 'limit'
      ? []
      : [
          { value: 'weekly' as const, label: t('Veces por semana'), short: t('Por semana') },
          { value: 'monthly' as const, label: t('Veces por mes'), short: t('Por mes') },
        ]),
    { value: 'monthdays' as const, label: t('Días del mes'), short: t('Días del mes') },
    { value: 'interval' as const, label: t('Cada cierto número de días'), short: t('Cada N días') },
  ]
  const total = kind === 'quantity' || kind === 'duration'
  const toggle = (list: number[], d: number) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d])
  return (
    <div className="field">
      <span className="label">{t('Frecuencia')}</span>
      <Segmented label={t('Frecuencia')} options={options} value={value.type} onChange={change} scroll />
      {value.type === 'weekdays' && (
        <>
          <div className="chips days" role="group" aria-label={t('Días de la semana')}>
            {WEEKDAY_LETTER.map((l, i) => (
              <button
                key={i}
                type="button"
                className="chip day"
                aria-pressed={value.days.includes(i + 1)}
                aria-label={t(WEEKDAYS[i]!)}
                onClick={() => onChange({ ...value, days: toggle(value.days, i + 1) })}
              >
                {l}
              </button>
            ))}
          </div>
          <label className="row-setting flat">
            <span className="grow">{t('Repetir')}</span>
            <select
              className="input"
              value={value.everyWeeks}
              onChange={(e) => onChange({ ...value, everyWeeks: +e.target.value })}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? t('cada semana') : t('cada {n} semanas', { n })}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {(value.type === 'weekly' || value.type === 'monthly') && (
        <>
          {total && (
            <Segmented
              label={t('Cómo se mide')}
              options={[
                { value: 'days', label: value.type === 'weekly' ? t('Días por semana') : t('Días por mes') },
                { value: 'total', label: value.type === 'weekly' ? t('Total de la semana') : t('Total del mes') },
              ]}
              value={value.measure}
              onChange={(measure) => onChange({ ...value, measure })}
            />
          )}
          {value.measure === 'days' && (
            <Stepper
              value={value.times}
              min={1}
              max={value.type === 'weekly' ? 7 : 28}
              onChange={(times) => onChange({ ...value, times })}
              text={
                value.type === 'weekly'
                  ? tn(value.times, '{n} día por semana', '{n} días por semana')
                  : tn(value.times, '{n} día al mes', '{n} días al mes')
              }
            />
          )}
          <p className="hint">
            {value.measure === 'total'
              ? t('Se cumple cuando la suma del periodo alcanza la meta. Los días los eliges tú.')
              : t('Tú eliges qué días. La racha cuenta periodos completos, no días.')}
          </p>
        </>
      )}
      {value.type === 'monthdays' && (
        <>
          <div className="month-picker" role="group" aria-label={t('Días del mes')}>
            {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={value.days.includes(d)}
                onClick={() => onChange({ ...value, days: toggle(value.days, d) })}
              >
                {d}
              </button>
            ))}
          </div>
          <Chip on={value.days.includes(-1)} onClick={() => onChange({ ...value, days: toggle(value.days, -1) })}>
            {t('Último día del mes')}
          </Chip>
          <p className="hint">{t('Si un mes no tiene ese día, toca el último.')}</p>
        </>
      )}
      {value.type === 'interval' && (
        <Stepper
          value={value.every}
          min={2}
          max={365}
          onChange={(every) => onChange({ ...value, every })}
          text={t('Cada {n} días', { n: value.every })}
        />
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export function Stepper({
  value,
  min,
  max,
  step = 1,
  onChange,
  text,
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (n: number) => void
  text: string
}) {
  return (
    <div className="stepper" role="group" aria-label={text}>
      <button
        type="button"
        className="icon-btn outlined"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        aria-label={t('Menos')}
      >
        −
      </button>
      <output aria-live="polite">{text}</output>
      <button
        type="button"
        className="icon-btn outlined"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        aria-label={t('Más')}
      >
        +
      </button>
    </div>
  )
}
