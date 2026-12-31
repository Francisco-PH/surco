import { useMemo, useState } from 'react'
import { rate, series } from '@/domain/analytics'
import { isISODate, toDay, toISO, weekday } from '@/domain/dates'
import { recapOf, recapShift, type RecapKind } from '@/domain/recap'
import { t, tn } from '@/i18n'
import {
  cap,
  fmtDate,
  fmtMinutes,
  fmtPct,
  fmtRange,
  monthShort,
  monthYear,
  unitCount,
  WEEKDAY_LETTER,
} from '@/i18n/format'
import { milestoneTitle, sealLabel } from '@/i18n/progress'
import { saveNote } from '@/state/actions'
import { toast, useApp } from '@/state/store'
import { Columns } from '../charts'
import { Party, Scene } from '../art/Scene'
import { shareCard } from '../charts/shareCard'
import { Seal } from '../charts/Seal'
import { lastVersion, useDatasets, useSettings, useToday } from '../hooks'
import { Empty, Section, Segmented, Stat } from '../kit'
import { back, go } from '../router'
import { Delta } from './Calendar'
import { ArrowLeft, ChevronLeft, ChevronRight, Share } from '../pixel'

const SLUG: Record<string, RecapKind> = { semana: 'week', mes: 'month', ano: 'year' }
const TO: Record<RecapKind, string> = { week: 'semana', month: 'mes', year: 'ano' }

/** Desde aquí un personaje sale a caminar en el resumen. */
const HALF = 0.5

/** Cierre de semana, mes o año: qué pasó, qué destacó y una reflexión breve. */
export function RecapScreen({ kind: raw, date }: { kind?: string | undefined; date?: string | undefined }) {
  const { all } = useDatasets()
  const today = useToday()
  const { weekStart } = useSettings()
  const notes = useApp((s) => s.memory.notes)
  const minutes = useApp((s) => s.minutes)
  const kind = SLUG[raw ?? ''] ?? 'week'
  const day = date && isISODate(date) ? toDay(date) : today
  const r = useMemo(() => recapOf(all, kind, day, weekStart), [all, kind, day, weekStart])
  const s = r.summary
  const ref = `${kind}:${toISO(r.range.from)}`
  const note = [...notes.values()].find((n) => n.kind === 'review' && n.ref === ref)
  const bars = useMemo(
    () => series(all, r.range, kind === 'week' ? 'day' : kind === 'month' ? 'week' : 'month', weekStart),
    [all, r.range, kind, weekStart],
  )
  const top = Math.max(...bars.map((b) => b.rate ?? -1))
  const rated = s.habits.filter((h) => h.rate !== null)
  const nav = (k: RecapKind, d: number) => go(`resumen/${TO[k]}/${toISO(d)}`, { replace: true })
  const title =
    kind === 'week'
      ? fmtRange(r.range.from, r.range.from + 6)
      : kind === 'month'
        ? monthYear(r.range.from)
        : toISO(r.range.from).slice(0, 4)
  const heading =
    s.rate === null
      ? t('Un periodo sin objetivos vencidos')
      : s.rate >= 0.85
        ? t('Un periodo muy constante')
        : s.rate >= 0.6
          ? t('Avanzaste con buen ritmo')
          : s.rate >= 0.3
            ? t('Hubo avances y también espacio')
            : t('Un tramo difícil, y sigues aquí')
  return (
    <div className="screen">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={() => back('calendario')} aria-label={t('Volver')}>
          <ArrowLeft size={21} aria-hidden />
        </button>
        <h1>{t('Resumen')}</h1>
        {s.rate !== null && (
          <button
            type="button"
            className="icon-btn"
            aria-label={t('Compartir resumen')}
            onClick={() =>
              void shareCard({
                habit: t('{a} de {b} objetivos cumplidos', { a: s.tally.done, b: s.tally.eligible }),
                title: heading,
                date: title,
                n: s.tally.done,
                weight: kind === 'year' ? 3 : kind === 'month' ? 2 : 1,
                label: fmtPct(s.rate),
              })
            }
          >
            <Share size={20} aria-hidden />
          </button>
        )}
      </header>
      <Segmented<RecapKind>
        label={t('Periodo del resumen')}
        value={kind}
        onChange={(k) => nav(k, day)}
        options={[
          { value: 'week', label: t('Semana') },
          { value: 'month', label: t('Mes') },
          { value: 'year', label: t('Año') },
        ]}
      />
      <div className="period">
        <button
          type="button"
          className="icon-btn"
          onClick={() => nav(kind, recapShift(kind, day, -1))}
          aria-label={t('Periodo anterior')}
        >
          <ChevronLeft size={22} aria-hidden />
        </button>
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-btn"
          disabled={r.range.to >= today}
          onClick={() => nav(kind, recapShift(kind, day, 1))}
          aria-label={t('Periodo siguiente')}
        >
          <ChevronRight size={22} aria-hidden />
        </button>
      </div>
      {r.empty ? (
        <Empty title={t('Sin actividad en este periodo')} body={t('No había hábitos activos todavía.')} />
      ) : (
        <div className="stack view" key={ref}>
          <div className="recap-hero">
            <p className="display num recap-pct">{fmtPct(s.rate)}</p>
            <h3>{heading}</h3>
            <p>
              {t('{a} de {b} objetivos cumplidos', { a: s.tally.done, b: s.tally.eligible })}{' '}
              {s.delta !== null && <Delta x={s.delta} />}
            </p>
            <Scene minutes={minutes}>
              <Party
                items={rated.map((h) => ({
                  id: h.timeline.bundle.habit.id,
                  look: h.timeline.bundle.habit,
                  on: h.rate! >= HALF,
                }))}
                label={t(
                  'Personajes que caminan, los de hábitos cumplidos al menos la mitad de las veces: {a} de {b}',
                  {
                    a: rated.filter((h) => h.rate! >= HALF).length,
                    b: rated.length,
                  },
                )}
              />
            </Scene>
          </div>
          <dl className="stats panel">
            <Stat label={t('Días completos')} value={s.perfectDays} />
            <Stat label={t('Días con actividad')} value={s.activeDays} />
            {s.minutes > 0 && <Stat label={t('Tiempo invertido')} value={fmtMinutes(s.minutes)} />}
            {r.longest && (
              <Stat
                label={t('Racha más larga')}
                value={unitCount(r.longest.run.unit, r.longest.run.length)}
                note={r.longest.timeline.bundle.habit.name}
              />
            )}
            {r.bestDay !== null && <Stat label={t('Tu mejor día')} value={fmtDate(r.bestDay, 'short')} />}
          </dl>
          {r.milestones.length > 0 && (
            <Section title={tn(r.milestones.length, '{n} hito alcanzado', '{n} hitos alcanzados')}>
              <ul className="seal-row">
                {r.milestones.slice(0, 10).map(({ timeline, track, milestone: m }) => (
                  <li key={m.key}>
                    <button type="button" onClick={() => go(`habito/${timeline.bundle.habit.id}/recorrido`)}>
                      <Seal n={m.threshold} weight={m.weight} reached size={78} label={sealLabel(track, m.threshold)} />
                      <b className="clip">{timeline.bundle.habit.name}</b>
                      <span className="hint">
                        {milestoneTitle(track, m.threshold, lastVersion(timeline.bundle).goal.unit)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <div className="split">
            <Section
              title={kind === 'week' ? t('Día por día') : kind === 'month' ? t('Semana por semana') : t('Mes por mes')}
            >
              <div className="panel">
                <Columns
                  label={t('Cumplimiento dentro del periodo')}
                  items={bars.map((b) => ({
                    key: String(b.from),
                    label:
                      kind === 'week'
                        ? WEEKDAY_LETTER[weekday(b.from) - 1]!
                        : kind === 'month'
                          ? String(+toISO(b.from).slice(8))
                          : cap(monthShort(b.from)).charAt(0),
                    value: rate(b.tally),
                    highlight: b.rate === top,
                  }))}
                />
              </div>
            </Section>
            <Section title={t('Lo que destacó')}>
              <ul className="list">
                {s.best && (
                  <Line
                    label={t('Más constante')}
                    id={s.best.timeline.bundle.habit.id}
                    name={s.best.timeline.bundle.habit.name}
                    v={fmtPct(s.best.rate)}
                  />
                )}
                {s.improved && (
                  <Line
                    label={t('Mayor mejora')}
                    id={s.improved.timeline.bundle.habit.id}
                    name={s.improved.timeline.bundle.habit.name}
                    v={<Delta x={s.improved.delta!} />}
                  />
                )}
                {r.focus && (
                  <Line
                    label={t('Pide un ajuste')}
                    id={r.focus.timeline.bundle.habit.id}
                    name={r.focus.timeline.bundle.habit.name}
                    v={fmtPct(r.focus.rate)}
                  />
                )}
              </ul>
              {!s.best && !s.improved && !r.focus && (
                <p className="quiet-line">{t('Todavía hay pocos datos para destacar algo.')}</p>
              )}
              {r.focus && (
                <p className="hint">
                  {t('¿Y si pruebas una versión más pequeña de {h}? Puedes cambiar la meta sin perder tu historial.', {
                    h: r.focus.timeline.bundle.habit.name,
                  })}
                </p>
              )}
            </Section>
          </div>
          <Reflection key={ref} refKey={ref} date={toISO(Math.min(today, r.range.to))} note={note} />
        </div>
      )}
    </div>
  )
}
function Line({ label, id, name, v }: { label: string; id: string; name: string; v: React.ReactNode }) {
  return (
    <li className="row-setting">
      <span className="grow">
        <span className="hint">{label}</span>
        <button type="button" className="text-link" onClick={() => go(`habito/${id}`)}>
          {name}
        </button>
      </span>
      <span className="num">{v}</span>
    </li>
  )
}
function Reflection({
  refKey,
  date,
  note,
}: {
  refKey: string
  date: string
  note: { id: string; text: string } | undefined
}) {
  const [text, setText] = useState(note?.text ?? '')
  const dirty = text.trim() !== (note?.text ?? '')
  return (
    <Section title={t('Tu reflexión')}>
      <div className="field">
        <label htmlFor="review">{t('¿Qué funcionó y qué vas a cambiar en el siguiente periodo?')}</label>
        <textarea
          id="review"
          className="input tall"
          value={text}
          maxLength={5000}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <button
        type="button"
        className="btn primary"
        disabled={!dirty}
        onClick={() => {
          saveNote({ ...(note && { id: note.id }), kind: 'review', habitId: null, date, ref: refKey, text })
          if (text.trim()) toast(t('Reflexión guardada'))
        }}
      >
        {t('Guardar reflexión')}
      </button>
    </Section>
  )
}
