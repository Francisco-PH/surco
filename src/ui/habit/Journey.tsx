import { useState } from 'react'
import { toISO } from '@/domain/dates'
import { estimate, tracksOf, type Milestone, type Track, type TrackId } from '@/domain/milestones'
import { streaksOf } from '@/domain/streaks'
import type { Timeline } from '@/domain/timeline'
import { t, tn } from '@/i18n'
import { fmtDate, unitCount } from '@/i18n/format'
import { milestoneTitle, sealLabel, trackAmount, trackHelp, trackName } from '@/i18n/progress'
import { shareCard } from '../charts/shareCard'
import { saveNote } from '@/state/actions'
import { useApp } from '@/state/store'
import { step } from '../art/pixels'
import { Sprite } from '../art/Sprite'
import { Seal } from '../charts/Seal'
import { lastVersion } from '../hooks'
import { Segmented, Sheet } from '../kit'
import { ChevronDown, Share } from '../pixel'

const W = 320
const ROW = 118
const TILES = 9
const LEFT = 62
const RIGHT = W - 62
const xOf = (i: number) => (i % 2 ? RIGHT : LEFT)

/**
 * Mapa de niveles: un camino de casillas que cruza de lado a lado, hito a hito. Lo andado queda
 * pintado y el personaje del hábito está parado donde vas hoy.
 */
export function Journey({ tl, initial }: { tl: Timeline; initial?: TrackId }) {
  const tracks = tracksOf(tl)
  const { habit } = tl.bundle
  const unit = lastVersion(tl.bundle).goal.unit
  const [id, setId] = useState<TrackId>(initial ?? 'done')
  const [full, setFull] = useState(false)
  const [open, setOpen] = useState<Milestone | null>(null)
  const tr = tracks.find((x) => x.id === id) ?? tracks[0]!
  const reached = tr.milestones.filter((m) => m.reachedOn !== null).length
  const hidden = full ? 0 : Math.max(0, reached - 3)
  const list = tr.milestones.slice(hidden)
  const nextAt = list.indexOf(tr.next)
  const height = list.length * ROW + 20
  const yOf = (i: number) => i * ROW + 52
  const at = (i: number, k: number) => step(xOf(i + hidden), yOf(i), xOf(i + 1 + hidden), yOf(i + 1), k)
  // Entre el último hito alcanzado y el siguiente. Antes del primero todavía no hay camino andado.
  const me = nextAt > 0 ? at(nextAt - 1, 0.38 + tr.toNext * 0.24) : null
  const left = Math.max(0, Math.round((tr.next.threshold - tr.value) * 100) / 100)
  const est = estimate(tl, tr.id, left)

  return (
    <div className="journey" data-color={habit.color}>
      <Segmented<TrackId>
        label={t('Recorrido')}
        value={tr.id}
        onChange={setId}
        options={tracks.map((x) => ({ value: x.id, label: trackName(habit, x, unit) }))}
      />
      <div className="journey-head">
        <p className="display num">{trackAmount(tr, tr.value, unit)}</p>
        <p className="muted small">
          {tr.id === 'streak' && tr.value === 0
            ? t('Tu próxima racha empieza con el siguiente cumplimiento.')
            : t('Faltan {x} para {m}', {
                x: trackAmount(tr, left, unit),
                m: milestoneTitle(tr, tr.next.threshold, unit).toLowerCase(),
              })}
          {est !== null && ` · ${t('a tu ritmo de las últimas 4 semanas, hacia el {d}', { d: fmtDate(est) })}`}
        </p>
        <p className="hint">{trackHelp(tr.id, habit)}</p>
      </div>
      {hidden > 0 && (
        <button type="button" className="btn quiet sm" onClick={() => setFull(true)}>
          <ChevronDown size={16} aria-hidden /> {tn(hidden, 'Ver {n} hito anterior', 'Ver {n} hitos anteriores')}
        </button>
      )}
      <div className="path" style={{ height }}>
        <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} fill="none" aria-hidden>
          {list.slice(1).flatMap((m, i) => {
            const p = i + 1 < nextAt ? 1 : i + 1 === nextAt ? tr.toNext : 0
            return Array.from({ length: TILES }, (_, k) => {
              const [x, y] = at(i, (k + 0.5) / TILES)
              return (
                <rect
                  key={`${m.key}${k}`}
                  className={k < Math.round(p * TILES) ? 'tile on' : 'tile'}
                  x={x - 4}
                  y={y - 4}
                  width="8"
                  height="8"
                />
              )
            })
          })}
        </svg>
        <ol>
          {list.map((m, i) => {
            const right = xOf(i + hidden) === RIGHT
            const isNext = m === tr.next
            return (
              <li
                key={m.key}
                className={`node${right ? ' right' : ''}${m.reachedOn !== null ? ' on' : ''}${isNext ? ' next' : ''}`}
                style={{ top: yOf(i) - 42 }}
              >
                <button type="button" onClick={() => setOpen(m)}>
                  <Seal
                    n={m.threshold}
                    weight={m.weight}
                    reached={m.reachedOn !== null}
                    size={84}
                    label={sealLabel(tr, m.threshold)}
                  />
                  <span>
                    <b>{milestoneTitle(tr, m.threshold, unit)}</b>
                    <span className="hint">
                      {m.reachedOn !== null
                        ? fmtDate(m.reachedOn)
                        : isNext
                          ? t('Siguiente: faltan {x}', { x: trackAmount(tr, left, unit) })
                          : t('Por alcanzar')}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        {me && (
          <span className="path-me" style={{ left: me[0] - 24, top: me[1] - 34 }}>
            <Sprite look={habit} pose="camina" />
          </span>
        )}
      </div>
      {open && <MilestoneSheet tl={tl} track={tr} m={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

export function MilestoneSheet({
  tl,
  track,
  m,
  onClose,
}: {
  tl: Timeline
  track: Track
  m: Milestone
  onClose: () => void
}) {
  const notes = useApp((s) => s.memory.notes)
  const { habit } = tl.bundle
  const unit = lastVersion(tl.bundle).goal.unit
  const note = [...notes.values()].find((n) => n.ref === m.key)
  const [text, setText] = useState(note?.text ?? '')
  const reached = m.reachedOn !== null
  const left = Math.max(0, Math.round((m.threshold - track.value) * 100) / 100)
  const est = reached ? null : estimate(tl, track.id, left)
  const title = milestoneTitle(track, m.threshold, unit)
  const save = () => {
    if (reached && text.trim() !== (note?.text ?? ''))
      saveNote({
        ...(note && { id: note.id }),
        kind: 'achievement',
        habitId: habit.id,
        date: toISO(m.reachedOn!),
        ref: m.key,
        text,
      })
  }
  const close = () => {
    save()
    onClose()
  }
  return (
    <Sheet
      title={title}
      onClose={close}
      footer={
        reached ? (
          <button
            type="button"
            className="btn primary"
            onClick={() => void share(tl, title, m, sealLabel(track, m.threshold))}
          >
            <Share size={18} aria-hidden /> {t('Compartir tarjeta')}
          </button>
        ) : undefined
      }
    >
      <div className="milestone-sheet">
        <Seal n={m.threshold} weight={m.weight} reached={reached} size={148} label={sealLabel(track, m.threshold)} />
        <p className="muted">{habit.name}</p>
        {reached ? (
          <p>{effortSentence(tl, m)}</p>
        ) : (
          <>
            <p>
              {t('Llevas {a}. Faltan {b}.', {
                a: trackAmount(track, track.value, unit),
                b: trackAmount(track, left, unit),
              })}
            </p>
            <p className="hint">
              {est !== null
                ? t('Al ritmo de las últimas cuatro semanas llegarías hacia el {d}.', { d: fmtDate(est) })
                : t('Aún no hay datos suficientes para estimar una fecha.')}
            </p>
          </>
        )}
      </div>
      {reached && (
        <div className="field">
          <label htmlFor="ms-note">{t('¿Qué te ayudó a llegar?')}</label>
          <textarea
            id="ms-note"
            className="input"
            value={text}
            maxLength={1000}
            onChange={(e) => setText(e.target.value)}
            onBlur={save}
          />
        </div>
      )}
    </Sheet>
  )
}

/** Resumen del esfuerzo hasta la fecha del hito, solo con datos registrados. */
export function effortSentence(tl: Timeline, m: Milestone): string {
  const on = m.reachedOn!
  const first = tl.obligations[0]?.start ?? on
  const done = tl.successDays.filter((d) => d <= on).length
  const breaks = streaksOf(tl).runs.filter((r) => r.brokenOn !== null && r.brokenOn <= on).length
  const span = unitCount('day', on - first + 1)
  const base = t('Lo alcanzaste el {d}: {n} en {s}.', {
    d: fmtDate(on),
    n: tn(done, '{n} registro cumplido', '{n} registros cumplidos'),
    s: span,
  })
  return breaks > 0
    ? `${base} ${tn(breaks, 'Hubo {n} interrupción en el camino y volviste.', 'Hubo {n} interrupciones en el camino y siempre volviste.')}`
    : base
}

export async function share(tl: Timeline, title: string, m: Milestone, label: string) {
  await shareCard({
    habit: tl.bundle.habit.name,
    title,
    date: fmtDate(m.reachedOn!),
    n: m.threshold,
    weight: m.weight,
    label,
    look: tl.bundle.habit,
  })
}
