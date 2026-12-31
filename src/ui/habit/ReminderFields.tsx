import { Plus, Trash2 } from 'lucide-react'
import type { Reminder } from '@/domain/types'
import { t } from '@/i18n'
import { fmtClock, WEEKDAY_LETTER, WEEKDAYS } from '@/i18n/format'
import { newId } from '@/state/store'

export type ReminderDraft = Omit<Reminder, 'updatedAt' | 'habitId'>

export function ReminderFields({
  list,
  onChange,
  suggested,
}: {
  list: ReminderDraft[]
  onChange: (l: ReminderDraft[]) => void
  suggested: string | null
}) {
  const patch = (id: string, p: Partial<ReminderDraft>) => onChange(list.map((r) => (r.id === id ? { ...r, ...p } : r)))
  return (
    <div className="field">
      <span className="label">{t('Recordatorios')}</span>
      {list.map((r) => (
        <div key={r.id} className="reminder">
          <div className="inline">
            <input
              type="time"
              className="input"
              value={r.time}
              aria-label={t('Hora del recordatorio')}
              onChange={(e) => e.target.value && patch(r.id, { time: e.target.value })}
            />
            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={r.enabled}
              aria-label={t('Recordatorio de las {h}', { h: fmtClock(r.time) })}
              onClick={() => patch(r.id, { enabled: !r.enabled })}
            >
              <span />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onChange(list.filter((x) => x.id !== r.id))}
              aria-label={t('Quitar recordatorio de las {h}', { h: fmtClock(r.time) })}
            >
              <Trash2 size={18} aria-hidden />
            </button>
          </div>
          <div className="chips days" role="group" aria-label={t('Días del recordatorio')}>
            {WEEKDAY_LETTER.map((l, i) => {
              const on = r.days.includes(i + 1)
              return (
                <button
                  key={i}
                  type="button"
                  className="chip day"
                  aria-pressed={on}
                  aria-label={t(WEEKDAYS[i]!)}
                  onClick={() => {
                    const days = on ? r.days.filter((d) => d !== i + 1) : [...r.days, i + 1].sort()
                    if (days.length) patch(r.id, { days })
                  }}
                >
                  {l}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn sm"
        onClick={() =>
          onChange([...list, { id: newId(), time: suggested ?? '09:00', days: [1, 2, 3, 4, 5, 6, 7], enabled: true }])
        }
      >
        <Plus size={17} aria-hidden /> {t('Agregar recordatorio')}
      </button>
      {list.length > 0 && (
        <p className="hint">
          {t(
            'Surco avisa mientras está abierta. Para recibir avisos con la app cerrada, exporta tus recordatorios al calendario en Ajustes.',
          )}
        </p>
      )}
    </div>
  )
}
