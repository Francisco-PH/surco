import {
  ArrowDownUp,
  Bell,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  NotebookPen,
  Play,
  Plus,
  Settings,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { daysOf, intensity, isPerfect } from '@/domain/analytics'
import { startOfWeek, toDay, toISO, weekday } from '@/domain/dates'
import { activePause } from '@/domain/habits'
import { insightsOf } from '@/domain/insights'
import { estimate, nearestMilestone } from '@/domain/milestones'
import { dueReminders } from '@/domain/reminders'
import { streaksOf } from '@/domain/streaks'
import { dayInfo, quotaOn, type Timeline } from '@/domain/timeline'
import type { DayNum, Moment } from '@/domain/types'
import { t, tn } from '@/i18n'
import { cap, fmtClock, fmtDate, fmtNumber, fmtPct, fmtRelative, percent, WEEKDAY_LETTER } from '@/i18n/format'
import { insightText, milestoneTitle, momentName, sealLabel, trackAmount } from '@/i18n/progress'
import { dismissTip, saveNote } from '@/state/actions'
import { profileOf, timerOf, useApp } from '@/state/store'
import { FieldArt } from '../charts/FieldArt'
import { Seal } from '../charts/Seal'
import { EntrySheet } from '../habit/EntrySheet'
import { HabitRow } from '../habit/HabitRow'
import { goalOf, useDatasets, useSettings, useToday } from '../hooks'
import { Chip, Empty, Section, Sheet } from '../kit'
import { go } from '../router'
import { ReorderSheet } from './ReorderSheet'

const MOMENTS: Moment[] = ['morning', 'afternoon', 'evening', 'any']
type Filter = 'all' | 'pending' | Moment | `cat:${string}`

const isDone = (tl: Timeline, d: DayNum) => ['done', 'extra'].includes(dayInfo(tl, d).state)

export function Today({ date }: { date?: string | undefined }) {
  const today = useToday()
  const day = date ? toDay(date) : today
  const { active, all } = useDatasets()
  const settings = useSettings()
  const memory = useApp((s) => s.memory)
  const minutes = useApp((s) => s.minutes)
  const [open, setOpen] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [reorder, setReorder] = useState(false)
  const [noting, setNoting] = useState(false)
  const setDay = (d: DayNum) => go(d === today ? 'hoy' : `hoy/${toISO(d)}`)

  // Lo que toca ese día: obligaciones diarias, cuotas abiertas y lo registrado fuera de programa.
  const { due, quota, resting } = useMemo(() => {
    const due: Timeline[] = []
    const quota: Timeline[] = []
    const resting: Timeline[] = []
    for (const tl of active.timelines) {
      const info = dayInfo(tl, day)
      if (info.state === 'outside') continue
      if (info.state === 'paused' || info.state === 'rest') resting.push(tl)
      else if (goalOf(tl.bundle, day).schedule.type === 'weekly' || goalOf(tl.bundle, day).schedule.type === 'monthly')
        quota.push(tl)
      else if (info.scheduled || info.state === 'extra' || info.state === 'partial') due.push(tl)
    }
    return { due, quota, resting }
  }, [active, day])

  const dayAgg = daysOf(active).get(day)
  const items = [...due, ...quota.filter((tl) => isDone(tl, day))]
  const doneCount = items.filter((tl) => isDone(tl, day)).length
  const total = items.length
  const share = total ? doneCount / total : 0
  const left = due.filter((tl) => dayInfo(tl, day).state === 'pending').length

  const cats = [...memory.categories.values()]
    .sort((a, b) => a.order - b.order)
    .filter((c) => [...due, ...quota].some((tl) => tl.bundle.habit.categoryId === c.id))
  const show = (tl: Timeline) => {
    if (filter === 'all') return true
    if (filter === 'pending') return !isDone(tl, day)
    if (filter.startsWith('cat:')) return tl.bundle.habit.categoryId === filter.slice(4)
    return tl.bundle.habit.moment === filter
  }
  const moments = MOMENTS.filter((m) => due.some((tl) => tl.bundle.habit.moment === m))
  const groups = moments
    .map((m) => ({ m, list: due.filter((tl) => tl.bundle.habit.moment === m && show(tl)) }))
    .filter((g) => g.list.length)
  const quotaShown = quota.filter(show)

  const name = profileOf(memory).name
  const hour = Math.floor(minutes / 60)
  const hello =
    hour < 5 ? t('Buenas noches') : hour < 12 ? t('Buenos días') : hour < 19 ? t('Buenas tardes') : t('Buenas noches')
  const none = active.timelines.length === 0

  const headline = none
    ? t('Tu campo está listo')
    : day > today
      ? tn(due.length, '{n} hábito programado', '{n} hábitos programados')
      : total === 0
        ? t('Nada programado')
        : left === 0 && doneCount === total
          ? t('Día completo')
          : day === today
            ? tn(left, 'Falta {n}', 'Faltan {n}')
            : t('{a} de {b} cumplidos', { a: doneCount, b: total })

  const overdue = day === today ? dueReminders(active.timelines, [...memory.reminders.values()], today, minutes) : []
  const yesterdayOpen =
    day === today ? active.timelines.filter((tl) => dayInfo(tl, today - 1).state === 'norecord') : []
  const running = timerOf(memory)
  const dayNote = [...memory.notes.values()].find((n) => n.kind === 'day' && n.date === toISO(day))

  return (
    <div className="screen today">
      <header className="hero on-field">
        <div className="hero-top">
          <div className="grow">
            <h1>{day === today ? (name ? `${hello}, ${name}` : hello) : cap(fmtRelative(day, today))}</h1>
            <p>{cap(fmtDate(day, 'full'))}</p>
          </div>
          <button
            type="button"
            className="icon-btn only-mobile"
            onClick={() => go('ajustes')}
            aria-label={t('Ajustes')}
          >
            <Settings size={21} aria-hidden />
          </button>
        </div>
        <div className="hero-main">
          <div className="hero-figure">
            {!none && day <= today && total > 0 && (
              <p className="hero-pct display num" aria-label={t('{p} de avance', { p: fmtPct(share) })}>
                {percent(share)}
                <span>%</span>
              </p>
            )}
            <p className="hero-line">
              <strong>{headline}</strong>
              {!none && day <= today && total > 0 && left > 0 && (
                <span>{t('{a} de {b} cumplidos', { a: doneCount, b: total })}</span>
              )}
              {!none && total > 0 && left === 0 && doneCount === total && (
                <span>{tn(total, '{n} hábito cumplido', '{n} hábitos cumplidos')}</span>
              )}
            </p>
          </div>
          <FieldArt
            items={(items.length ? items : [1, 2, 3, 4, 5]).map((tl, i) =>
              typeof tl === 'number'
                ? { id: String(i), progress: 0, streak: 1 }
                : {
                    id: tl.bundle.habit.id,
                    progress: isDone(tl, day) ? 1 : dayInfo(tl, day).progress,
                    streak: streaksOf(tl).current,
                  },
            )}
            label={
              none
                ? t('Campo vacío, listo para tu primer hábito')
                : t('Un surco por hábito: {a} de {b} completos', { a: doneCount, b: total })
            }
          />
        </div>
        {settings.homeWeek && <WeekStrip day={day} today={today} onPick={setDay} weekStart={settings.weekStart} />}
      </header>

      {none ? (
        <Empty
          title={t('Empieza con un solo hábito')}
          body={t('Pequeño y concreto. Podrás sumar más cuando este ya sea parte de tu día.')}
        >
          <button type="button" className="btn primary" onClick={() => go('nuevo')}>
            <Plus size={18} aria-hidden /> {t('Crear hábito')}
          </button>
          <button type="button" className="btn" onClick={() => go('biblioteca')}>
            {t('Ver sugerencias')}
          </button>
        </Empty>
      ) : (
        <div className="today-grid">
          <div className="stack">
            {(moments.length > 1 || cats.length > 1) && (
              <div className="toolbar">
                <div className="chips" role="group" aria-label={t('Filtrar hábitos')}>
                  <Chip on={filter === 'all'} onClick={() => setFilter('all')}>
                    {t('Todos')}
                  </Chip>
                  {day <= today && (
                    <Chip on={filter === 'pending'} onClick={() => setFilter(filter === 'pending' ? 'all' : 'pending')}>
                      {t('Pendientes')}
                    </Chip>
                  )}
                  {moments.length > 1 &&
                    moments.map((m) => (
                      <Chip key={m} on={filter === m} onClick={() => setFilter(filter === m ? 'all' : m)}>
                        {momentName(m)}
                      </Chip>
                    ))}
                  {cats.length > 1 &&
                    cats.map((c) => (
                      <Chip
                        key={c.id}
                        on={filter === `cat:${c.id}`}
                        onClick={() => setFilter(filter === `cat:${c.id}` ? 'all' : `cat:${c.id}`)}
                      >
                        {c.name}
                      </Chip>
                    ))}
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setReorder(true)}
                  aria-label={t('Reordenar hábitos')}
                >
                  <ArrowDownUp size={19} aria-hidden />
                </button>
              </div>
            )}

            {running?.habitId && day === today && (
              <button type="button" className="notice" onClick={() => go(`enfoque/${running.habitId}`)}>
                <Play size={18} aria-hidden />
                <span className="grow">
                  {t('Temporizador en curso: {name}', { name: memory.habits.get(running.habitId)?.name ?? '' })}
                </span>
                <ChevronRight size={18} aria-hidden />
              </button>
            )}
            {overdue.length > 0 && (
              <button type="button" className="notice" onClick={() => setOpen(overdue[0]!.timeline.bundle.habit.id)}>
                <Bell size={18} aria-hidden />
                <span className="grow">
                  {overdue.length === 1
                    ? t('{name} era a las {h}', {
                        name: overdue[0]!.timeline.bundle.habit.name,
                        h: fmtClock(overdue[0]!.reminder.time),
                      })
                    : t('{n} recordatorios de hoy siguen pendientes', { n: overdue.length })}
                </span>
                <ChevronRight size={18} aria-hidden />
              </button>
            )}
            {yesterdayOpen.length > 0 && (
              <button type="button" className="notice" onClick={() => setDay(today - 1)}>
                <NotebookPen size={18} aria-hidden />
                <span className="grow">
                  {tn(
                    yesterdayOpen.length,
                    'Ayer quedó {n} hábito sin registrar',
                    'Ayer quedaron {n} hábitos sin registrar',
                  )}
                </span>
                <ChevronRight size={18} aria-hidden />
              </button>
            )}

            {groups.map(({ m, list }) => (
              <section key={m} className="section" aria-label={momentName(m)}>
                {(groups.length > 1 || quotaShown.length > 0) && (
                  <div className="section-head">
                    <h2>{groups.length > 1 ? momentName(m) : day === today ? t('Hoy') : t('Programados')}</h2>
                    {day === today && m !== 'any' && list.filter((tl) => !isDone(tl, day)).length > 1 && (
                      <button type="button" className="btn quiet sm" onClick={() => go(`enfoque/rutina/${m}`)}>
                        <Play size={15} aria-hidden /> {t('Hacer en secuencia')}
                      </button>
                    )}
                  </div>
                )}
                <ul className="list">
                  {list.map((tl) => (
                    <HabitRow key={tl.bundle.habit.id} tl={tl} day={day} today={today} onOpen={setOpen} />
                  ))}
                </ul>
              </section>
            ))}
            {quotaShown.length > 0 && (
              <section className="section" aria-label={t('A tu ritmo')}>
                <div className="section-head">
                  <h2>{t('A tu ritmo')}</h2>
                  <span className="xs muted">{t('Elige los días')}</span>
                </div>
                <ul className="list">
                  {quotaShown.map((tl) => (
                    <HabitRow key={tl.bundle.habit.id} tl={tl} day={day} today={today} onOpen={setOpen} />
                  ))}
                </ul>
                {day === today && quotaShown.some((tl) => tight(tl, today)) && (
                  <p className="hint pad">
                    {t('Para completar {name} necesitas todos los días que quedan.', {
                      name: quotaShown.find((tl) => tight(tl, today))!.bundle.habit.name,
                    })}
                  </p>
                )}
              </section>
            )}
            {!groups.length && !quotaShown.length && (
              <p className="quiet-line">
                {filter === 'all'
                  ? day > today
                    ? t('No hay hábitos programados para ese día.')
                    : t('Este día no tenía nada programado. Tus rachas siguen intactas.')
                  : filter === 'pending'
                    ? t('No queda nada pendiente.')
                    : t('Ningún hábito coincide con el filtro.')}
              </p>
            )}
            {resting.length > 0 && filter === 'all' && (
              <section className="section" aria-label={t('En descanso')}>
                <div className="section-head">
                  <h2>{t('En descanso')}</h2>
                </div>
                <ul className="list">
                  {resting.map((tl) => (
                    <HabitRow key={tl.bundle.habit.id} tl={tl} day={day} today={today} onOpen={setOpen} />
                  ))}
                </ul>
              </section>
            )}
            {day <= today && (
              <button type="button" className="note-line" onClick={() => setNoting(true)}>
                <NotebookPen size={18} aria-hidden />
                <span className={dayNote ? 'grow' : 'grow muted'}>
                  {dayNote?.text ?? t('Escribe una línea sobre este día')}
                </span>
              </button>
            )}
          </div>

          <aside className="stack">
            {settings.homeNext && <NextMilestones timelines={active.timelines} />}
            {settings.homeInsight && <TodayInsight all={all} />}
            {!profileOf(memory).tips.includes('surco') && (
              <div className="tip-card">
                <p>
                  {t(
                    'Cada línea del campo es un hábito. Se llena de dorado con tu avance de hoy y se hace más gruesa mientras tu racha crece.',
                  )}
                </p>
                <button type="button" className="btn sm" onClick={() => dismissTip('surco')}>
                  {t('Entendido')}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
      <span className="sr" aria-live="polite">
        {dayAgg && isPerfect(dayAgg) ? t('Día completo') : ''}
      </span>
      {open && <EntrySheet habitId={open} day={day} onClose={() => setOpen(null)} />}
      {reorder && <ReorderSheet onClose={() => setReorder(false)} />}
      {noting && <DayNote day={day} note={dayNote} onClose={() => setNoting(false)} />}
    </div>
  )
}

/** ¿La cuota exige todos los días que quedan? */
function tight(tl: Timeline, today: DayNum) {
  const q = quotaOn(tl, today)
  const g = goalOf(tl.bundle, today)
  if (!q || q.status !== 'open' || !('measure' in g.schedule) || g.schedule.measure !== 'days') return false
  const doneToday = isDone(tl, today) ? 1 : 0
  return q.target - q.value >= q.end - today + 1 - doneToday && q.target - q.value > 0 && q.end - today < 4
}

function WeekStrip({
  day,
  today,
  onPick,
  weekStart,
}: {
  day: DayNum
  today: DayNum
  onPick: (d: DayNum) => void
  weekStart: 1 | 7
}) {
  const { active } = useDatasets()
  const days = daysOf(active)
  const from = startOfWeek(day, weekStart)
  return (
    <nav className="week-strip" aria-label={t('Semana')}>
      <button type="button" className="icon-btn" onClick={() => onPick(day - 7)} aria-label={t('Semana anterior')}>
        <ChevronLeft size={20} aria-hidden />
      </button>
      <ol>
        {Array.from({ length: 7 }, (_, i) => {
          const d = from + i
          const v = d <= today ? intensity(days.get(d)) : null
          return (
            <li key={d}>
              <button
                type="button"
                className={`strip-day${d === today ? ' now' : ''}${v === 1 ? ' full' : ''}`}
                aria-current={d === day ? 'date' : undefined}
                aria-label={`${fmtDate(d, 'full')}${v === null ? '' : `, ${fmtPct(v)}`}`}
                onClick={() => onPick(d)}
              >
                <span>{WEEKDAY_LETTER[weekday(d) - 1]}</span>
                <b className="num">{fmtNumber(+toISO(d).slice(8))}</b>
                <i aria-hidden>
                  <span style={{ width: `${(v ?? 0) * 100}%` }} />
                </i>
              </button>
            </li>
          )
        })}
      </ol>
      <button type="button" className="icon-btn" onClick={() => onPick(day + 7)} aria-label={t('Semana siguiente')}>
        <ChevronRight size={20} aria-hidden />
      </button>
    </nav>
  )
}

function NextMilestones({ timelines }: { timelines: Timeline[] }) {
  const list = useMemo(
    () =>
      timelines
        .filter((tl) => !activePause(tl.bundle, tl.today))
        .map((tl) => ({ tl, ...nearestMilestone(tl) }))
        .filter((x) => x.track.value > 0)
        .sort((a, b) => b.track.toNext - a.track.toNext)
        .slice(0, 3),
    [timelines],
  )
  if (!list.length) return null
  return (
    <Section
      title={t('Próximos hitos')}
      action={
        <button type="button" className="btn quiet sm" onClick={() => go('logros')}>
          {t('Ver todos')}
        </button>
      }
    >
      <ul className="next-list">
        {list.map(({ tl, track, milestone }) => {
          const h = tl.bundle.habit
          const unit = tl.bundle.versions.at(-1)!.goal.unit
          const left = Math.max(0, Math.round((milestone.threshold - track.value) * 100) / 100)
          const est = estimate(tl, track.id, left)
          return (
            <li key={h.id}>
              <button type="button" onClick={() => go(`habito/${h.id}/recorrido`)}>
                <Seal
                  n={milestone.threshold}
                  weight={milestone.weight}
                  reached={false}
                  size={54}
                  label={sealLabel(track, milestone.threshold)}
                />
                <span className="grow">
                  <span className="habit-name">{h.name}</span>
                  <span className="hint">
                    {milestoneTitle(track, milestone.threshold, unit)} ·{' '}
                    {t('faltan {x}', { x: trackAmount(track, left, unit) })}
                    {est !== null && `, ${t('hacia el {d}', { d: fmtDate(est, 'short') })}`}
                  </span>
                  <span className="bar gold" aria-hidden>
                    <span style={{ width: `${track.toNext * 100}%` }} />
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

function TodayInsight({ all }: { all: ReturnType<typeof useDatasets>['all'] }) {
  const memory = useApp((s) => s.memory)
  const top = useMemo(() => insightsOf(all)[0], [all])
  if (!top) return null
  return (
    <button type="button" className="insight" onClick={() => go('estadisticas')}>
      <Lightbulb size={20} aria-hidden />
      <span className="grow">{insightText(top, (id) => memory.habits.get(id)?.name ?? '')}</span>
      <ChevronRight size={18} aria-hidden />
    </button>
  )
}

/** Nota de un día o, con `habitId`, una nota general de ese hábito. */
export function DayNote({
  day,
  note,
  habitId = null,
  onClose,
}: {
  day: DayNum
  note: { id: string; text: string } | undefined
  habitId?: string | null
  onClose: () => void
}) {
  const [text, setText] = useState(note?.text ?? '')
  return (
    <Sheet
      title={habitId ? t('Nota del hábito') : t('Nota del día')}
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            saveNote({
              ...(note && { id: note.id }),
              kind: habitId ? 'habit' : 'day',
              habitId,
              date: toISO(day),
              ref: null,
              text,
            })
            onClose()
          }}
        >
          {t('Guardar')}
        </button>
      }
    >
      <div className="field">
        <label htmlFor="day-note">{cap(fmtDate(day, 'full'))}</label>
        <textarea
          id="day-note"
          className="input tall"
          value={text}
          maxLength={5000}
          onChange={(e) => setText(e.target.value)}
          placeholder={habitId ? t('Ideas, ajustes o lo que vas aprendiendo') : t('¿Qué funcionó? ¿Qué cambiarías?')}
        />
      </div>
    </Sheet>
  )
}
