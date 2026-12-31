import { useState } from 'react'
import { localTime, resolveZone, toISO } from '@/domain/dates'
import { dayInfo, timelineOf } from '@/domain/timeline'
import type { DayNum } from '@/domain/types'
import { t } from '@/i18n'
import { fmtAmount, fmtDate, fmtInstant, fmtNumber, fmtRelative, unitName } from '@/i18n/format'
import { stateName } from '@/i18n/progress'
import { clearEntry, logAdd, logValue, saveNote, startTimer, toggleRest } from '@/state/actions'
import { useApp } from '@/state/store'
import { speak } from '@/i18n/voice'
import { Sprite } from '../art/Sprite'
import { goalOf, quickStep } from '../hooks'
import { poseOf } from './HabitRow'
import { Bar, Sheet } from '../kit'
import { go } from '../router'
import { isPeriod } from '@/domain/scheduling'
import { Check, ChevronRight, Minus, Moon, Play, Plus, RotateCcw } from '../pixel'

/** Registro completo de un hábito en un día: cantidad exacta, notas, descanso e historial. */
export function EntrySheet({
  habitId,
  day,
  onClose,
  link = true,
}: {
  habitId: string
  day: DayNum
  onClose: () => void
  link?: boolean
}) {
  const today = useApp((s) => s.today)
  const b = useApp((s) => s.memory.bundles.get(habitId))
  const notes = useApp((s) => s.memory.notes)
  const iso = toISO(day)
  const note = [...notes.values()].find(
    (n) => n.habitId === habitId && n.date === iso && (n.kind === 'entry' || n.kind === 'break'),
  )
  const [text, setText] = useState(note?.text ?? '')
  const [exact, setExact] = useState('')
  if (!b) return null
  const { habit } = b
  const tl = timelineOf(b, today)
  const info = dayInfo(tl, day)
  const g = goalOf(b, day)
  const entry = b.entries.get(iso)
  const done = info.state === 'done' || info.state === 'extra'
  const future = day > today
  const step = quickStep(g.target)
  const counted = habit.kind !== 'check' || g.target > 1
  const limit = habit.kind === 'limit'
  const broken = info.state === 'missed' || info.state === 'partial' || info.state === 'norecord'
  const unit = habit.kind === 'duration' ? 'min' : g.unit
  const saveText = () => {
    if (text.trim() !== (note?.text ?? ''))
      saveNote({ ...(note && { id: note.id }), kind: broken ? 'break' : 'entry', habitId, date: iso, ref: null, text })
  }
  const close = () => {
    saveText()
    onClose()
  }
  const apply = () => {
    const n = Number(exact.replace(',', '.'))
    if (exact.trim() === '' || !Number.isFinite(n) || n < 0) return
    logValue(habitId, day, n)
    setExact('')
  }
  return (
    <Sheet title={habit.name} onClose={close}>
      <div className="entry" data-color={habit.color}>
        <div className="speech">
          <span className="face">
            <Sprite look={habit} pose={done ? 'festeja' : poseOf(tl, day)} />
          </span>
          <p className="says">{future ? t('Aquí te espero.') : speak(tl, day)}</p>
        </div>
        <p className="muted small">
          {fmtDate(day, 'full')} ·{' '}
          {info.state === 'pending' && info.value > 0 ? t('En curso') : stateName(info.state, info.exceeded)}
        </p>
        {counted && (
          <div className="entry-amount">
            <button
              type="button"
              className="icon-btn outlined"
              disabled={future || info.value <= 0}
              onClick={() => logAdd(habitId, day, -Math.min(step, info.value), 'manual')}
              aria-label={t('Restar {x}', { x: fmtNumber(step) })}
            >
              <Minus size={20} aria-hidden />
            </button>
            <p aria-live="polite">
              <span className="display num">{fmtNumber(info.value)}</span>
              <span className="muted">
                {limit
                  ? g.target === 0
                    ? t('{u}, tu meta es cero', { u: unitName(unit, info.value) })
                    : t('de máximo {b}', { b: fmtAmount(habit.kind, g.target, g.unit) })
                  : t('de {b}', { b: fmtAmount(habit.kind, g.target, g.unit) })}
              </span>
            </p>
            <button
              type="button"
              className="icon-btn outlined"
              disabled={future}
              onClick={() => logAdd(habitId, day, step, 'manual')}
              aria-label={t('Sumar {x}', { x: fmtNumber(step) })}
            >
              <Plus size={20} aria-hidden />
            </button>
          </div>
        )}
        {counted && !limit && <Bar value={info.progress} label={t('Avance de {name}', { name: habit.name })} />}
        {counted && (
          <form
            className="inline"
            onSubmit={(e) => {
              e.preventDefault()
              apply()
            }}
          >
            <input
              className="input"
              inputMode="decimal"
              value={exact}
              disabled={future}
              onChange={(e) => setExact(e.target.value)}
              placeholder={t('Cantidad exacta{u}', { u: unit ? ` (${unit})` : '' })}
              aria-label={t('Cantidad exacta{u}', { u: unit ? ` (${unit})` : '' })}
            />
            <button type="submit" className="btn" disabled={future || exact.trim() === ''}>
              {t('Fijar')}
            </button>
          </form>
        )}
        <div className="entry-actions">
          {!done && !future && (
            <button
              type="button"
              className="btn primary"
              disabled={limit && info.exceeded}
              onClick={() => (limit ? logValue(habitId, day, info.value, true) : logValue(habitId, day, g.target))}
            >
              <Check size={18} aria-hidden />
              {limit
                ? g.target === 0
                  ? day === today
                    ? t('Hoy lo logré')
                    : t('Ese día lo logré')
                  : t('Cerrar el día')
                : t('Marcar cumplido')}
            </button>
          )}
          {habit.kind === 'duration' && day === today && !done && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                startTimer(habitId)
                close()
                go(`enfoque/${habitId}`)
              }}
            >
              <Play size={17} aria-hidden /> {t('Temporizador')}
            </button>
          )}
          {entry && !entry.rest && (
            <button type="button" className="btn" onClick={() => clearEntry(habitId, day)}>
              <RotateCcw size={17} aria-hidden /> {t('Quitar registro')}
            </button>
          )}
          {!isPeriod(g.schedule) && !done && info.state !== 'paused' && info.state !== 'outside' && (
            <button type="button" className="btn" aria-pressed={!!entry?.rest} onClick={() => toggleRest(habitId, day)}>
              <Moon size={17} aria-hidden /> {entry?.rest ? t('Quitar descanso') : t('Descanso planificado')}
            </button>
          )}
        </div>
        {limit && !done && !info.exceeded && (
          <p className="hint">{t('Un día sin registro no cuenta como logrado. Ciérralo para que sume a tu racha.')}</p>
        )}
        <div className="field">
          <label htmlFor="entry-note">{broken ? t('¿Qué pasó ese día?') : t('Nota')}</label>
          <textarea
            id="entry-note"
            className="input"
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            onBlur={saveText}
            placeholder={broken ? t('Sin juicio: anotar el motivo ayuda a ajustar.') : t('¿Cómo te fue?')}
          />
        </div>
        {!!entry?.log.length && (
          <details className="data-table">
            <summary>{t('Historial del registro')}</summary>
            <ul className="log-list">
              {[...entry.log].reverse().map((l, i) => (
                <li key={i}>
                  <span className="num">{fmtAmount(habit.kind, l.value, g.unit)}</span>
                  <span className="muted">
                    {
                      { tap: t('un toque'), manual: t('manual'), timer: t('temporizador'), retro: t('corrección') }[
                        l.source
                      ]
                    }{' '}
                    · {fmtRelative(localTime(l.at, resolveZone(entry.tz)).day, today)}, {fmtInstant(l.at)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
        {link && (
          <button
            type="button"
            className="btn quiet"
            onClick={() => {
              close()
              go(`habito/${habitId}`)
            }}
          >
            {t('Ver el recorrido completo')} <ChevronRight size={17} aria-hidden />
          </button>
        )}
      </div>
    </Sheet>
  )
}
