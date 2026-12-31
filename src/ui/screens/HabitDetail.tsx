import { useMemo, useState } from 'react'
import { byWeekday, cumulative, rate, series, summarize, tallyHabit, type Range } from '@/domain/analytics'
import { addMonths, startOfMonth, toDay } from '@/domain/dates'
import { activePause } from '@/domain/habits'
import { levelOf, nearestMilestone } from '@/domain/milestones'
import { streaksOf } from '@/domain/streaks'
import { dayInfo, type Timeline } from '@/domain/timeline'
import type { DayNum, HabitNote } from '@/domain/types'
import { t, tn } from '@/i18n'
import {
  cap,
  describeGoal,
  describeSchedule,
  fmtAmount,
  fmtClock,
  fmtDate,
  fmtMinutes,
  fmtNumber,
  fmtPct,
  fmtRelative,
  monthYear,
  unitCount,
  WEEKDAY_SHORT,
} from '@/i18n/format'
import { milestoneTitle, stateName } from '@/i18n/progress'
import { speak } from '@/i18n/voice'
import { archiveHabit, deleteHabit, resumeHabits, unarchiveHabit } from '@/state/actions'
import { useApp } from '@/state/store'
import { CalendarLegend, HeatStrip, MonthCalendar, useCells } from '../charts/calendar'
import { Columns, LineChart } from '../charts'
import { CAST, whoOf } from '../art/cast'
import { Sprite } from '../art/Sprite'
import { EntrySheet } from '../habit/EntrySheet'
import { GoalCard, GoalSheet } from '../habit/GoalSheet'
import { progressLine } from '../habit/HabitRow'
import { Journey } from '../habit/Journey'
import { LogControl } from '../habit/LogControl'
import { goalOf, lastVersion, useDatasets, useMedia, useSettings, useToday } from '../hooks'
import { Bar, Confirm, Empty, Section, Segmented, Sheet, Stat } from '../kit'
import { back, go } from '../router'
import { VacationSheet } from './Habits'
import { DayNote } from './Today'
import {
  Archive,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  EllipsisVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
} from '../pixel'

type Tab = 'resumen' | 'recorrido' | 'calendario' | 'historial'
const TABS: Tab[] = ['resumen', 'recorrido', 'calendario', 'historial']

export function HabitDetail({ id, tab: raw }: { id: string; tab?: string | undefined }) {
  const { all } = useDatasets()
  const today = useToday()
  const tab = TABS.includes(raw as Tab) ? (raw as Tab) : 'resumen'
  const [entry, setEntry] = useState<DayNum | null>(null)
  const [menu, setMenu] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [pausing, setPausing] = useState(false)
  const tl = all.timelines.find((x) => x.bundle.habit.id === id)
  if (!tl)
    return (
      <div className="screen">
        <Empty title={t('Este hábito ya no existe')} body={t('Quizá lo eliminaste en otra pestaña.')}>
          <button type="button" className="btn primary" onClick={() => go('habitos', { replace: true })}>
            {t('Ir a mis hábitos')}
          </button>
        </Empty>
      </div>
    )
  const { habit } = tl.bundle
  const v = lastVersion(tl.bundle)
  const s = streaksOf(tl)
  const total = rate(tallyHabit(tl, { from: -1e9, to: 1e9 }))
  const pause = activePause(tl.bundle, today)
  const started = toDay(habit.startDate)
  const goal = describeGoal(habit.kind, goalOf(tl.bundle, today))
  const now = dayInfo(tl, today).state
  const doneToday = now === 'done' || now === 'extra'
  const resting = !!habit.archivedOn || !!pause
  const act = (f: () => void) => () => {
    setMenu(false)
    f()
  }
  return (
    <div className="screen detail" data-color={habit.color}>
      <header className="ficha">
        <div className="ficha-stage">
          <div className="ficha-top">
            <button type="button" className="icon-btn" onClick={() => back('habitos')} aria-label={t('Volver')}>
              <ArrowLeft size={21} aria-hidden />
            </button>
            <span className="grow" />
            <button
              type="button"
              className="icon-btn"
              onClick={() => go(`editar/${id}`)}
              aria-label={t('Editar hábito')}
            >
              <Pencil size={19} aria-hidden />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMenu(true)}
              aria-label={t('Más acciones')}
              aria-haspopup="dialog"
            >
              <EllipsisVertical size={20} aria-hidden />
            </button>
          </div>
          <Sprite look={habit} k={6} pose={resting ? 'duerme' : doneToday ? 'festeja' : 'reposo'} />
        </div>
        <h1>{habit.name}</h1>
        <p className="muted small">
          {t('{who}, nivel {n}', { who: t(CAST[whoOf(habit)].name), n: levelOf(tl) })} · {describeSchedule(v.schedule)}
          {goal && ` · ${goal}`}
          {habit.preferredTime && ` · ${fmtClock(habit.preferredTime)}`}
        </p>
        <p className="says">{speak(tl)}</p>
        <dl className="detail-figures">
          <div>
            <dt>{t('Racha actual')}</dt>
            <dd className="display num">{unitCount(s.unit, s.current)}</dd>
          </div>
          <div>
            <dt>{t('Mejor racha')}</dt>
            <dd className="display num">{unitCount(s.unit, s.best)}</dd>
          </div>
          <div>
            <dt>{t('Constancia')}</dt>
            <dd className="display num">{fmtPct(total)}</dd>
          </div>
        </dl>
        <Bar
          gold
          value={s.best ? s.current / s.best : 0}
          label={t('Racha actual frente a tu mejor racha: {a} de {b}', { a: s.current, b: s.best })}
        />
      </header>

      {habit.archivedOn ? (
        <div className="notice">
          <Archive size={18} aria-hidden />
          <span className="grow">
            {t('Archivado desde el {d}. Su historial se conserva.', { d: fmtDate(toDay(habit.archivedOn)) })}
          </span>
          <button type="button" className="btn sm" onClick={() => unarchiveHabit(id)}>
            {t('Restaurar')}
          </button>
        </div>
      ) : pause ? (
        <div className="notice">
          <Pause size={18} aria-hidden />
          <span className="grow">
            {pause.to ? t('En pausa hasta el {d}', { d: fmtDate(toDay(pause.to)) }) : t('En pausa')}
          </span>
          <button type="button" className="btn sm" onClick={() => resumeHabits([id])}>
            {t('Reanudar')}
          </button>
        </div>
      ) : (
        <div className="panel now-row">
          <button type="button" className="grow" onClick={() => setEntry(today)}>
            <span className="hint">{t('Hoy')}</span>
            <b>{progressLine(tl, today) || stateName(dayInfo(tl, today).state)}</b>
          </button>
          <LogControl tl={tl} day={today} onOpen={() => setEntry(today)} />
        </div>
      )}

      <Segmented<Tab>
        label={t('Secciones del hábito')}
        value={tab}
        onChange={(x) => go(`habito/${id}${x === 'resumen' ? '' : `/${x}`}`, { replace: true })}
        options={[
          { value: 'resumen', label: t('Resumen') },
          { value: 'recorrido', label: t('Recorrido') },
          { value: 'calendario', label: t('Calendario') },
          { value: 'historial', label: t('Historial') },
        ]}
      />
      <div className="stack view" key={tab}>
        {tab === 'resumen' && <Overview tl={tl} today={today} started={started} />}
        {tab === 'recorrido' && <Path tl={tl} />}
        {tab === 'calendario' && <OwnCalendar tl={tl} today={today} onPick={setEntry} />}
        {tab === 'historial' && <HistoryTab tl={tl} today={today} onPick={setEntry} />}
      </div>

      {entry !== null && <EntrySheet habitId={id} day={entry} onClose={() => setEntry(null)} link={false} />}
      {menu && (
        <Sheet title={habit.name} onClose={() => setMenu(false)}>
          <div className="list">
            <Action
              icon={<Pencil size={19} aria-hidden />}
              label={t('Editar')}
              onClick={act(() => go(`editar/${id}`))}
            />
            <Action
              icon={<Copy size={19} aria-hidden />}
              label={t('Duplicar')}
              onClick={act(() => go(`duplicar/${id}`))}
            />
            {!habit.archivedOn &&
              (pause ? (
                <Action
                  icon={<Play size={19} aria-hidden />}
                  label={t('Reanudar')}
                  onClick={act(() => resumeHabits([id]))}
                />
              ) : (
                <Action
                  icon={<Pause size={19} aria-hidden />}
                  label={t('Pausar')}
                  note={t('No cuenta como incumplido')}
                  onClick={act(() => setPausing(true))}
                />
              ))}
            {habit.archivedOn ? (
              <Action
                icon={<Upload size={19} aria-hidden />}
                label={t('Restaurar')}
                onClick={act(() => unarchiveHabit(id))}
              />
            ) : (
              <Action
                icon={<Archive size={19} aria-hidden />}
                label={t('Archivar')}
                note={t('Sale de tu día y conserva su historial')}
                onClick={act(() => archiveHabit(id))}
              />
            )}
            <Action
              icon={<Trash2 size={19} aria-hidden />}
              label={t('Eliminar')}
              danger
              onClick={act(() => setConfirm(true))}
            />
          </div>
        </Sheet>
      )}
      {pausing && <VacationSheet ids={[id]} onClose={() => setPausing(false)} />}
      {confirm && (
        <Confirm
          title={t('¿Eliminar {name}?', { name: habit.name })}
          danger
          action={t('Eliminar')}
          onClose={() => setConfirm(false)}
          onConfirm={() => {
            go('habitos', { replace: true })
            deleteHabit(id)
          }}
          body={
            <>
              <p>
                {tn(
                  tl.bundle.entries.size,
                  'Se borrará {n} registro con sus notas, metas y recordatorios.',
                  'Se borrarán {n} registros con sus notas, metas y recordatorios.',
                )}
              </p>
              <p>{t('Si solo quieres dejar de verlo, archívalo: así conservas tu historial.')}</p>
            </>
          }
        />
      )}
    </div>
  )
}
function Action({
  icon,
  label,
  note,
  onClick,
  danger,
}: {
  icon: React.ReactNode
  label: string
  note?: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button type="button" className={`link-row${danger ? ' bad-text' : ''}`} onClick={onClick}>
      {icon}
      <span className="grow">
        <span className="title">{label}</span>
        {note && <span className="hint">{note}</span>}
      </span>
    </button>
  )
}

function Overview({ tl, today, started }: { tl: Timeline; today: DayNum; started: DayNum }) {
  const { weekStart } = useSettings()
  const { habit } = tl.bundle
  const s = streaksOf(tl)
  const ds = useMemo(() => ({ today, timelines: [tl] }), [tl, today])
  const from = tl.obligations[0]?.start ?? today
  const long = today - from > 45
  const range = useMemo<Range>(
    () => ({ from: Math.max(from, long ? addMonths(today, -6) + 1 : today - 29), to: today }),
    [from, long, today],
  )
  const points = useMemo(() => series(ds, range, long ? 'week' : 'day', weekStart), [ds, range, long, weekStart])
  const wd = useMemo(() => byWeekday(ds, { from: -1e9, to: today }), [ds, today])
  const best = Math.max(...wd.map((x) => (x.eligible >= 3 ? rate(x)! : -1)))
  const sum = useMemo(
    () => summarize(ds, { from: today - 29, to: today }, { from: today - 59, to: today - 30 }),
    [ds, today],
  )
  const { milestone, track } = nearestMilestone(tl)
  const unit = lastVersion(tl.bundle).goal.unit
  const total = tl.amounts.reduce((a, x) => a + x.value, 0)
  const volume = habit.kind === 'quantity' || habit.kind === 'duration'
  const cum = useMemo(() => (volume ? thin(cumulative(tl, { from: -1e9, to: today }), 60) : []), [tl, today, volume])
  const dailyKind = wd.some((x) => x.eligible)
  if (!tl.successDays.length && !tl.amounts.length)
    return (
      <>
        {habit.motivation && <blockquote className="motive">{habit.motivation}</blockquote>}
        <Empty
          look={habit}
          title={t('Todo empieza con el primero')}
          body={
            habit.cue ? t('Tu señal: {c}.', { c: habit.cue }) : t('En cuanto registres, aquí verás cómo evoluciona.')
          }
        />
      </>
    )
  return (
    <>
      {habit.motivation && <blockquote className="motive">{habit.motivation}</blockquote>}
      <dl className="stats panel">
        <Stat
          label={t('Últimos 30 días')}
          value={fmtPct(sum.rate)}
          note={sum.tally.eligible ? t('{a} de {b}', { a: sum.tally.done, b: sum.tally.eligible }) : undefined}
        />
        <Stat label={t('Días cumplidos')} value={fmtNumber(tl.successDays.length)} />
        {volume && (
          <Stat
            label={habit.kind === 'duration' ? t('Tiempo invertido') : t('Total acumulado')}
            value={fmtAmount(habit.kind, Math.round(total * 100) / 100, unit)}
          />
        )}
        <Stat
          label={t('Días desde el inicio')}
          value={fmtNumber(Math.max(0, today - started + 1))}
          note={fmtDate(started)}
        />
        <Stat
          label={t('Último cumplimiento')}
          value={s.lastDone === null ? '—' : cap(fmtRelative(s.lastDone, today))}
        />
        <Stat
          label={t('Para tu récord')}
          value={
            s.best === 0 ? '—' : s.current > 0 && s.current === s.best ? t('En récord') : unitCount(s.unit, s.toRecord)
          }
        />
      </dl>
      <button type="button" className="insight" onClick={() => go(`habito/${habit.id}/recorrido`)}>
        <span className="grow">
          <b>{t('Próximo hito: {m}', { m: milestoneTitle(track, milestone.threshold, unit).toLowerCase() })}</b>
          <span className="bar gold" aria-hidden>
            <span style={{ width: `${track.toNext * 100}%` }} />
          </span>
        </span>
        <ChevronRight size={18} aria-hidden />
      </button>
      <div className="split">
        <Section title={long ? t('Evolución en seis meses') : t('Evolución reciente')}>
          <div className="panel">
            <LineChart
              label={t('Cumplimiento de {h}', { h: habit.name })}
              points={points.map((p) => ({ label: fmtDate(p.from, 'short'), value: p.rate, average: p.average }))}
              averageName={long ? t('Promedio de 4 semanas') : t('Promedio de 7 días')}
            />
          </div>
        </Section>
        {dailyKind && best >= 0 && (
          <Section title={t('Por día de la semana')}>
            <div className="panel">
              <Columns
                label={t('Cumplimiento por día de la semana')}
                items={wd.map((x, i) => ({
                  key: String(i),
                  label: cap(WEEKDAY_SHORT[i]!),
                  value: rate(x),
                  highlight: x.eligible >= 3 && rate(x) === best,
                }))}
              />
            </div>
          </Section>
        )}
        {cum.length > 1 && (
          <Section title={habit.kind === 'duration' ? t('Tiempo acumulado') : t('Cantidad acumulada')}>
            <div className="panel">
              <LineChart
                area
                label={t('Acumulado de {h}', { h: habit.name })}
                valueName={t('Acumulado')}
                max={cum.at(-1)!.total}
                format={(x) => (x === null ? '—' : habit.kind === 'duration' ? fmtMinutes(x) : compact(x))}
                points={cum.map((p) => ({ label: fmtDate(p.day, 'short'), value: p.total }))}
              />
            </div>
          </Section>
        )}
        {s.runs.length > 1 && (
          <Section title={t('Tus rachas en el tiempo')}>
            <div className="panel">
              <Columns
                label={t('Longitud de las últimas rachas')}
                max={s.best}
                format={(x) => fmtNumber(x ?? 0)}
                items={s.runs.slice(-10).map((r, i) => ({
                  key: String(i),
                  label: fmtDate(r.start, 'short').replace(' ', '\u00a0'),
                  value: r.length,
                  highlight: r.length === s.best,
                }))}
              />
            </div>
          </Section>
        )}
      </div>
    </>
  )
}
const compact = (x: number) =>
  new Intl.NumberFormat('es-MX', { notation: x >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(x)
function thin<T>(list: T[], max: number): T[] {
  if (list.length <= max) return list
  return Array.from({ length: max }, (_, i) => list[Math.round((i * (list.length - 1)) / (max - 1))]!)
}

function Path({ tl }: { tl: Timeline }) {
  const goals = useApp((s) => s.memory.goals)
  const [edit, setEdit] = useState<string | null>(null)
  const mine = [...goals.values()]
    .filter((g) => g.habitId === tl.bundle.habit.id)
    .sort((a, b) => a.createdAt - b.createdAt)
  return (
    <div className="split wide-first">
      <Journey tl={tl} />
      <Section
        title={t('Tus metas')}
        action={
          <button type="button" className="btn quiet sm" onClick={() => setEdit('new')}>
            <Plus size={16} aria-hidden /> {t('Nueva')}
          </button>
        }
      >
        {mine.length ? (
          <div className="stack-s">
            {mine.map((g) => (
              <GoalCard key={g.id} tl={tl} goal={g} onOpen={() => setEdit(g.id)} />
            ))}
          </div>
        ) : (
          <p className="quiet-line">
            {t('Ponte un objetivo propio: páginas, horas, una racha o un porcentaje de constancia.')}
          </p>
        )}
      </Section>
      {edit && <GoalSheet tl={tl} goal={edit === 'new' ? undefined : goals.get(edit)} onClose={() => setEdit(null)} />}
    </div>
  )
}

function OwnCalendar({ tl, today, onPick }: { tl: Timeline; today: DayNum; onPick: (d: DayNum) => void }) {
  const { weekStart } = useSettings()
  const wide = useMedia('(min-width: 900px)')
  const [month, setMonth] = useState(startOfMonth(today))
  const ds = useMemo(() => ({ today, timelines: [tl] }), [tl, today])
  const cells = useCells(ds)
  const pick = (d: DayNum) => {
    if (dayInfo(tl, d).state !== 'outside') onPick(d)
  }
  return (
    <>
      <div className="split">
        <div className="stack-s">
          <div className="period">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMonth(addMonths(month, -1))}
              aria-label={t('Mes anterior')}
            >
              <ChevronLeft size={21} aria-hidden />
            </button>
            <h2 aria-live="polite">{monthYear(month)}</h2>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setMonth(addMonths(month, 1))}
              aria-label={t('Mes siguiente')}
            >
              <ChevronRight size={21} aria-hidden />
            </button>
          </div>
          <MonthCalendar month={month} cells={cells} today={today} weekStart={weekStart} onPick={pick} showState />
          <CalendarLegend single />
        </div>
        <Section title={wide ? t('Últimos doce meses') : t('Últimos cinco meses')}>
          <div className="panel">
            <HeatStrip
              range={{ from: today - (wide ? 364 : 139), to: today }}
              cells={cells}
              weekStart={weekStart}
              onPick={pick}
              label={t('Mapa de actividad de {h}', { h: tl.bundle.habit.name })}
            />
          </div>
        </Section>
      </div>
    </>
  )
}

function HistoryTab({ tl, today, onPick }: { tl: Timeline; today: DayNum; onPick: (d: DayNum) => void }) {
  const [limit, setLimit] = useState(30)
  const notes = useApp((s) => s.memory.notes)
  const { habit, entries } = tl.bundle
  const s = streaksOf(tl)
  const unit = lastVersion(tl.bundle).goal.unit
  const rows = [...entries.values()].sort((a, b) => (a.date < b.date ? 1 : -1))
  const own = [...notes.values()].filter((n) => n.habitId === habit.id).sort((a, b) => (a.date < b.date ? 1 : -1))
  const byDate = new Map<string, HabitNote>(
    own.filter((n) => n.kind === 'entry' || n.kind === 'break').map((n) => [n.date, n]),
  )
  const general = own.filter((n) => n.kind === 'habit')
  const [writing, setWriting] = useState<HabitNote | 'new' | null>(null)
  const top = [...s.runs].sort((a, b) => b.length - a.length).slice(0, 5)
  const most = tl.amounts.reduce<{ day: DayNum; value: number } | null>(
    (m, a) => (a.value > (m?.value ?? 0) ? a : m),
    null,
  )
  const reason = {
    missed: t('sin cumplir'),
    partial: t('avance parcial'),
    norecord: t('sin registro'),
    change: t('cambio de frecuencia'),
    ongoing: '',
  }
  return (
    <div className="split">
      <Section title={t('Registros')}>
        {rows.length ? (
          <ul className="list">
            {rows.slice(0, limit).map((e) => {
              const d = toDay(e.date)
              const info = dayInfo(tl, d)
              const note = byDate.get(e.date)
              return (
                <li key={e.id}>
                  <button type="button" className="link-row" onClick={() => onPick(d)}>
                    <span className="grow">
                      <span className="title">{cap(fmtRelative(d, today))}</span>
                      <span className="hint">
                        {stateName(info.state, info.exceeded)}
                        {note && ` · ${note.text}`}
                      </span>
                    </span>
                    {!e.rest && (habit.kind !== 'check' || e.value > 1) && (
                      <span className="num">{fmtAmount(habit.kind, e.value, unit)}</span>
                    )}
                    <ChevronRight size={18} className="chev" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="quiet-line">{t('Todavía no hay registros.')}</p>
        )}
        {rows.length > limit && (
          <button type="button" className="btn" onClick={() => setLimit(limit + 60)}>
            {t('Ver más ({n})', { n: fmtNumber(rows.length - limit) })}
          </button>
        )}
      </Section>
      <Section title={t('Récords y rachas')}>
        {top.length ? (
          <ul className="list">
            {most && habit.kind !== 'check' && habit.kind !== 'limit' && (
              <li className="row-setting">
                <span className="grow">
                  {t('Mejor día')}
                  <span className="hint">{fmtDate(most.day)}</span>
                </span>
                <b className="num">{fmtAmount(habit.kind, most.value, unit)}</b>
              </li>
            )}
            {top.map((r, i) => (
              <li key={i} className="row-setting">
                <span className="grow">
                  <b>{unitCount(r.unit, r.length)}</b>
                  <span className="hint">
                    {fmtDate(r.start)} – {r.reason === 'ongoing' ? t('hoy') : fmtDate(r.end)}
                    {reason[r.reason] && ` · ${t('terminó por {x}', { x: reason[r.reason] })}`}
                  </span>
                </span>
                {r === s.bestRun && <span className="tag">{t('Récord')}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="quiet-line">{t('Tu primera racha aparecerá aquí.')}</p>
        )}
        {s.avgRecoveryDays !== null && (
          <p className="hint">
            {t('Después de una interrupción tardas en promedio {n} en volver.', {
              n: unitCount('day', Math.max(1, Math.round(s.avgRecoveryDays))),
            })}
          </p>
        )}
        <h2>{t('Notas del hábito')}</h2>
        {general.length > 0 && (
          <ul className="list">
            {general.map((n) => (
              <li key={n.id}>
                <button type="button" className="link-row" onClick={() => setWriting(n)}>
                  <span className="grow">
                    <span className="title">{n.text}</span>
                    <span className="hint">{fmtDate(toDay(n.date))}</span>
                  </span>
                  <Pencil size={17} className="chev" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="note-line" onClick={() => setWriting('new')}>
          <Plus size={18} aria-hidden />
          <span className="grow muted">{t('Agregar una nota sobre este hábito')}</span>
        </button>
      </Section>
      {writing && (
        <DayNote
          day={writing === 'new' ? today : toDay(writing.date)}
          note={writing === 'new' ? undefined : writing}
          habitId={habit.id}
          onClose={() => setWriting(null)}
        />
      )}
    </div>
  )
}
