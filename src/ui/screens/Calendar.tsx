import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  buckets,
  daysOf,
  firstDay,
  intensity,
  previousRange,
  rate,
  series,
  summarize,
  type Dataset,
  type Range,
  type Summary,
} from '@/domain/analytics'
import { monthsIn, shiftView, viewRange, yearOf, type CalendarView } from '@/domain/calendar'
import { addMonths, civilToDay, isISODate, startOfMonth, toDay, toISO, weekday } from '@/domain/dates'
import { dayInfo, quotaOn } from '@/domain/timeline'
import type { DayNum } from '@/domain/types'
import { t, tn } from '@/i18n'
import {
  cap,
  fmtDate,
  fmtMinutes,
  fmtNumber,
  fmtPct,
  fmtPoints,
  fmtRange,
  monthName,
  monthShort,
  monthYear,
  percent,
  WEEKDAY_LETTER,
  WEEKDAYS,
} from '@/i18n/format'
import { stateName } from '@/i18n/progress'
import { useApp } from '@/state/store'
import { CalendarLegend, MonthCalendar, StateGlyph, useCells } from '../charts/calendar'
import { Columns, LineChart, Stacked } from '../charts'
import { EntrySheet } from '../habit/EntrySheet'
import { HabitRow } from '../habit/HabitRow'
import { useDatasets, useSettings, useToday } from '../hooks'
import { HabitIcon } from '../icons'
import { Chip, Empty, Field, Section, Segmented, Sheet, Stat } from '../kit'
import { go } from '../router'
import { DayNote } from './Today'

export const VIEW_SLUG: Record<CalendarView, string> = {
  day: 'dia',
  week: 'semana',
  month: 'mes',
  quarter: 'trimestre',
  semester: 'semestre',
  year: 'ano',
  history: 'historial',
}
const fromSlug = (s?: string): CalendarView =>
  (Object.entries(VIEW_SLUG).find(([, v]) => v === s)?.[0] as CalendarView) ?? 'month'

export interface Filter {
  habitId: string | null
  categoryId: string | null
}
export function applyFilter(ds: Dataset, f: Filter): Dataset {
  if (!f.habitId && !f.categoryId) return ds
  return {
    today: ds.today,
    timelines: ds.timelines.filter((tl) =>
      f.habitId ? tl.bundle.habit.id === f.habitId : tl.bundle.habit.categoryId === f.categoryId,
    ),
  }
}

export function Calendar({ view: slug, date }: { view?: string | undefined; date?: string | undefined }) {
  const today = useToday()
  const { weekStart } = useSettings()
  const { all } = useDatasets()
  const view = fromSlug(slug)
  const day = date && isISODate(date) ? toDay(date) : today
  const [filter, setFilter] = useState<Filter>({ habitId: null, categoryId: null })
  const [picking, setPicking] = useState(false)
  const [detail, setDetail] = useState<DayNum | null>(null)
  const ds = useMemo(() => applyFilter(all, filter), [all, filter])
  const range = viewRange(view, day, weekStart)
  const nav = (v: CalendarView, d: DayNum) =>
    go(d === today ? `calendario/${VIEW_SLUG[v]}` : `calendario/${VIEW_SLUG[v]}/${toISO(d)}`, { replace: v === view })
  const isNow = today >= range.from && today <= range.to
  const title =
    view === 'day'
      ? cap(fmtDate(day, 'full'))
      : view === 'week'
        ? fmtRange(range.from, range.to)
        : view === 'month'
          ? monthYear(day)
          : view === 'quarter'
            ? t('{a} a {b} {y}', { a: cap(monthShort(range.from)), b: monthShort(range.to), y: yearOf(range.to) })
            : view === 'semester'
              ? fmtSpan(range)
              : String(yearOf(day))
  if (!all.timelines.length)
    return (
      <div className="screen">
        <header className="topbar">
          <h1>{t('Calendario')}</h1>
        </header>
        <Empty
          title={t('Aquí verás tu constancia')}
          body={t('Cada registro pinta un día. Crea un hábito para empezar.')}
        >
          <button type="button" className="btn primary" onClick={() => go('nuevo')}>
            {t('Crear hábito')}
          </button>
        </Empty>
      </div>
    )
  const props: ViewProps = { ds, day, range, today, weekStart, onPick: setDetail, nav }
  return (
    <div className="screen">
      <header className="topbar">
        <h1>{t('Calendario')}</h1>
        <FilterButton filter={filter} onOpen={() => setPicking(true)} />
      </header>
      <Segmented<CalendarView>
        scroll
        label={t('Temporalidad')}
        value={view}
        onChange={(v) => nav(v, day)}
        options={[
          { value: 'day', label: t('Día') },
          { value: 'week', label: t('Semana') },
          { value: 'month', label: t('Mes') },
          { value: 'quarter', label: t('Trimestre') },
          { value: 'semester', label: t('Semestre') },
          { value: 'year', label: t('Año') },
          { value: 'history', label: t('Historial') },
        ]}
      />
      {view !== 'history' && (
        <div className="period">
          <button
            type="button"
            className="icon-btn"
            onClick={() => nav(view, shiftView(view, day, -1))}
            aria-label={t('Periodo anterior')}
          >
            <ChevronLeft size={22} aria-hidden />
          </button>
          <h2 aria-live="polite">{title}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={() => nav(view, shiftView(view, day, 1))}
            aria-label={t('Periodo siguiente')}
          >
            <ChevronRight size={22} aria-hidden />
          </button>
          {!isNow && (
            <button type="button" className="btn sm" onClick={() => nav(view, today)}>
              {t('Hoy')}
            </button>
          )}
        </div>
      )}
      <div className="stack view" key={`${view}${range.from}`}>
        {view === 'day' && <DayView {...props} />}
        {view === 'week' && <WeekView {...props} />}
        {view === 'month' && <MonthView {...props} />}
        {view === 'quarter' && <SpanView {...props} kind="quarter" />}
        {view === 'semester' && <SpanView {...props} kind="semester" />}
        {view === 'year' && <YearView {...props} />}
        {view === 'history' && <HistoryView {...props} />}
      </div>
      {picking && <FilterSheet filter={filter} onChange={setFilter} onClose={() => setPicking(false)} />}
      {detail !== null && <DaySheet ds={ds} day={detail} onClose={() => setDetail(null)} />}
    </div>
  )
}
const fmtSpan = (r: Range) =>
  yearOf(r.from) === yearOf(r.to)
    ? t('{a} a {b} {y}', { a: cap(monthShort(r.from)), b: monthShort(r.to), y: yearOf(r.to) })
    : t('{a} {x} a {b} {y}', { a: cap(monthShort(r.from)), x: yearOf(r.from), b: monthShort(r.to), y: yearOf(r.to) })

interface ViewProps {
  ds: Dataset
  day: DayNum
  range: Range
  today: DayNum
  weekStart: 1 | 7
  onPick: (d: DayNum) => void
  nav: (v: CalendarView, d: DayNum) => void
}

export function FilterButton({ filter, onOpen }: { filter: Filter; onOpen: () => void }) {
  const memory = useApp((s) => s.memory)
  const name = filter.habitId
    ? memory.habits.get(filter.habitId)?.name
    : filter.categoryId
      ? memory.categories.get(filter.categoryId)?.name
      : null
  return (
    <button type="button" className="btn sm filter-btn" onClick={onOpen}>
      <SlidersHorizontal size={16} aria-hidden />
      <span className="clip">{name ?? t('Todos los hábitos')}</span>
    </button>
  )
}
export function FilterSheet({
  filter,
  onChange,
  onClose,
}: {
  filter: Filter
  onChange: (f: Filter) => void
  onClose: () => void
}) {
  const { all } = useDatasets()
  const cats = useApp((s) => s.memory.categories)
  const pick = (f: Filter) => {
    onChange(f)
    onClose()
  }
  const used = [...cats.values()]
    .filter((c) => all.timelines.some((tl) => tl.bundle.habit.categoryId === c.id))
    .sort((a, b) => a.order - b.order)
  return (
    <Sheet title={t('Ver datos de')} onClose={onClose}>
      <div className="chips wrap">
        <Chip on={!filter.habitId && !filter.categoryId} onClick={() => pick({ habitId: null, categoryId: null })}>
          {t('Todos los hábitos')}
        </Chip>
      </div>
      {used.length > 0 && (
        <Section title={t('Categorías')}>
          <div className="chips wrap">
            {used.map((c) => (
              <Chip
                key={c.id}
                on={filter.categoryId === c.id}
                onClick={() => pick({ habitId: null, categoryId: c.id })}
              >
                {c.name}
              </Chip>
            ))}
          </div>
        </Section>
      )}
      <Section title={t('Un hábito')}>
        <div className="chips wrap">
          {all.timelines.map(({ bundle: { habit: h } }) => (
            <Chip
              key={h.id}
              on={filter.habitId === h.id}
              color={h.color}
              onClick={() => pick({ habitId: h.id, categoryId: null })}
            >
              <span className="tint">
                <HabitIcon name={h.icon} size={16} />
              </span>
              {h.name}
              {h.archivedOn && <span className="muted">{t('(archivado)')}</span>}
            </Chip>
          ))}
        </div>
      </Section>
    </Sheet>
  )
}

/** Resumen del periodo: mismas fórmulas que Estadísticas. */
export function PeriodStats({ s }: { s: Summary }) {
  return (
    <dl className="stats panel">
      <Stat label={t('Cumplimiento')} value={fmtPct(s.rate)} note={s.delta !== null && <Delta x={s.delta} />} />
      <Stat
        label={t('Objetivos cumplidos')}
        value={fmtNumber(s.tally.done)}
        note={t('de {n}', { n: fmtNumber(s.tally.eligible) })}
      />
      <Stat label={t('Días completos')} value={s.perfectDays} />
      <Stat label={t('Días con actividad')} value={s.activeDays} />
      {s.minutes > 0 && <Stat label={t('Tiempo invertido')} value={fmtMinutes(s.minutes)} />}
    </dl>
  )
}
export const Delta = ({ x }: { x: number }) => (
  <span className={`delta ${x > 0.004 ? 'up' : x < -0.004 ? 'down' : ''}`}>
    {fmtPoints(x)} <span className="sr">{t('frente al periodo anterior')}</span>
  </span>
)

function DayView({ ds, day, today }: ViewProps) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      <DayList ds={ds} day={day} today={today} onOpen={setOpen} />
      {open && <EntrySheet habitId={open} day={day} onClose={() => setOpen(null)} />}
    </>
  )
}
function DayList({
  ds,
  day,
  today,
  onOpen,
}: {
  ds: Dataset
  day: DayNum
  today: DayNum
  onOpen: (id: string) => void
}) {
  const notes = useApp((s) => s.memory.notes)
  const [noting, setNoting] = useState(false)
  const iso = toISO(day)
  const list = ds.timelines.filter((tl) => !['outside', 'unscheduled'].includes(dayInfo(tl, day).state))
  const off = ds.timelines.filter((tl) => dayInfo(tl, day).state === 'unscheduled')
  const agg = daysOf(ds).get(day)
  const v = day <= today ? intensity(agg) : null
  const texts = [...notes.values()].filter(
    (n) => n.date === iso && (n.kind === 'day' || ds.timelines.some((tl) => tl.bundle.habit.id === n.habitId)),
  )
  const dayNote = texts.find((n) => n.kind === 'day')
  return (
    <>
      {v !== null && agg && (
        <p className="day-sum">
          <span className="display num">{fmtPct(v)}</span>
          <span className="muted">
            {t('{a} de {b} cumplidos', { a: agg.done, b: agg.due + agg.pending })}
            {agg.pending > 0 && ` · ${tn(agg.pending, '{n} pendiente', '{n} pendientes')}`}
          </span>
        </p>
      )}
      {list.length > 0 ? (
        <ul className="list">
          {list.map((tl) => (
            <HabitRow key={tl.bundle.habit.id} tl={tl} day={day} today={today} onOpen={onOpen} />
          ))}
        </ul>
      ) : (
        <p className="quiet-line">{t('Sin hábitos programados este día.')}</p>
      )}
      {off.length > 0 && day <= today && (
        <details className="data-table">
          <summary>{tn(off.length, '{n} hábito no tocaba este día', '{n} hábitos no tocaban este día')}</summary>
          <ul className="list" style={{ marginTop: 8 }}>
            {off.map((tl) => (
              <HabitRow key={tl.bundle.habit.id} tl={tl} day={day} today={today} onOpen={onOpen} />
            ))}
          </ul>
        </details>
      )}
      {texts
        .filter((n) => n.kind !== 'day')
        .map((n) => (
          <p key={n.id} className="note-quote">
            <b>{ds.timelines.find((tl) => tl.bundle.habit.id === n.habitId)?.bundle.habit.name}</b> {n.text}
          </p>
        ))}
      {day <= today && (
        <button type="button" className="note-line" onClick={() => setNoting(true)}>
          <span className={dayNote ? 'grow' : 'grow muted'}>{dayNote?.text ?? t('Agregar nota del día')}</span>
        </button>
      )}
      {noting && <DayNote day={day} note={dayNote} onClose={() => setNoting(false)} />}
    </>
  )
}
export function DaySheet({ ds, day, onClose }: { ds: Dataset; day: DayNum; onClose: () => void }) {
  const today = useToday()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      <Sheet title={cap(fmtDate(day, 'full'))} onClose={onClose}>
        <DayList ds={ds} day={day} today={today} onOpen={setOpen} />
      </Sheet>
      {open && <EntrySheet habitId={open} day={day} onClose={() => setOpen(null)} />}
    </>
  )
}

function WeekView({ ds, range, today, onPick }: ViewProps) {
  const [open, setOpen] = useState<{ id: string; day: DayNum } | null>(null)
  const days = Array.from({ length: 7 }, (_, i) => range.from + i)
  const agg = daysOf(ds)
  const s = useMemo(() => summarize(ds, range, { from: range.from - 7, to: range.to - 7 }), [ds, range])
  const rows = ds.timelines.filter((tl) => days.some((d) => dayInfo(tl, d).state !== 'outside'))
  const quotas = rows
    .map((tl) => ({ tl, q: quotaOn(tl, Math.min(range.to, Math.max(range.from, today))) }))
    .filter((x) => x.q?.unit === 'week')
  return (
    <>
      <div className="panel flush">
        <table className="matrix">
          <caption className="sr">{t('Hábitos por día de la semana')}</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr">{t('Hábito')}</span>
              </th>
              {days.map((d) => (
                <th key={d} scope="col" className={d === today ? 'now-col' : undefined}>
                  {WEEKDAY_LETTER[weekday(d) - 1]}
                  <b className="num">{+toISO(d).slice(8)}</b>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((tl) => {
              const h = tl.bundle.habit
              return (
                <tr key={h.id} data-color={h.color}>
                  <th scope="row">
                    <button type="button" onClick={() => go(`habito/${h.id}`)}>
                      <span className="tint">
                        <HabitIcon name={h.icon} size={17} />
                      </span>
                      <span className="clip">{h.name}</span>
                    </button>
                  </th>
                  {days.map((d) => {
                    const info = dayInfo(tl, d)
                    return (
                      <td key={d}>
                        <button
                          type="button"
                          className={`cell st-${info.state}${d === today ? ' now' : ''}`}
                          disabled={info.state === 'outside'}
                          onClick={() => setOpen({ id: h.id, day: d })}
                          aria-label={`${h.name}, ${fmtDate(d, 'full')}: ${stateName(info.state, info.exceeded)}`}
                        >
                          <StateGlyph state={info.state} />
                        </button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t('% del día')}</th>
              {days.map((d) => {
                const v = d <= today ? intensity(agg.get(d)) : null
                return (
                  <td key={d}>
                    <button
                      type="button"
                      className="num foot-day"
                      onClick={() => onPick(d)}
                      aria-label={t('Ver {d}', { d: fmtDate(d, 'full') })}
                    >
                      {v === null ? '–' : percent(v)}
                    </button>
                  </td>
                )
              })}
            </tr>
          </tfoot>
        </table>
      </div>
      {quotas.length > 0 && (
        <Section title={t('Objetivos de la semana')}>
          <ul className="panel stack-s">
            {quotas.map(({ tl, q }) => (
              <li key={tl.bundle.habit.id} data-color={tl.bundle.habit.color} className="quota">
                <span>{tl.bundle.habit.name}</span>
                <span className="num">{t('{a} de {b}', { a: fmtNumber(q!.value), b: fmtNumber(q!.target) })}</span>
                <span className="bar" aria-hidden>
                  <span style={{ width: `${q!.progress * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section
        title={t('Resumen de la semana')}
        action={
          range.to <= today ? (
            <button type="button" className="btn quiet sm" onClick={() => go(`resumen/semana/${toISO(range.from)}`)}>
              {t('Revisión semanal')}
            </button>
          ) : undefined
        }
      >
        <PeriodStats s={s} />
        <p className="hint">{weekSentence(s, agg, days, today)}</p>
      </Section>
      <CalendarLegend single />
      {open && <EntrySheet habitId={open.id} day={open.day} onClose={() => setOpen(null)} />}
    </>
  )
}
function weekSentence(s: Summary, agg: ReturnType<typeof daysOf>, days: DayNum[], today: DayNum): string {
  const rated = days
    .filter((d) => d <= today)
    .map((d) => ({ d, v: intensity(agg.get(d)) }))
    .filter((x) => x.v !== null)
  if (rated.length < 3) return t('Con más días registrados verás aquí el patrón de tu semana.')
  const best = rated.reduce((a, b) => (b.v! > a.v! ? b : a))
  const low = rated.reduce((a, b) => (b.v! < a.v! ? b : a))
  const prev = s.previousRate === null ? '' : ` ${t('La semana anterior cerró en {p}.', { p: fmtPct(s.previousRate) })}`
  if (best.v === low.v) return t('Mantuviste el mismo ritmo todos los días.') + prev
  return (
    t('Tu mejor día fue el {a} y el más difícil, el {b}.', {
      a: WEEKDAYS[weekday(best.d) - 1]!,
      b: WEEKDAYS[weekday(low.d) - 1]!,
    }) + prev
  )
}

function MonthView({ ds, day, range, today, weekStart, onPick }: ViewProps) {
  const cells = useCells(ds)
  const { from, to } = range
  const s = useMemo(() => {
    const cut = { from, to: Math.min(to, Math.max(today, from)) }
    return summarize(ds, cut, previousRange(today <= to ? 'month' : 'prevMonth', cut))
  }, [ds, from, to, today])
  const single = ds.timelines.length === 1
  return (
    <div className="split">
      <div className="stack-s" data-color={single ? ds.timelines[0]!.bundle.habit.color : undefined}>
        <MonthCalendar
          month={day}
          cells={cells}
          today={today}
          weekStart={weekStart}
          onPick={onPick}
          showState={single}
        />
        <CalendarLegend single={single} />
      </div>
      <Section
        title={t('Resumen de {m}', { m: monthName(day) })}
        action={
          <button type="button" className="btn quiet sm" onClick={() => go(`resumen/mes/${toISO(range.from)}`)}>
            {t('Ver resumen')}
          </button>
        }
      >
        <PeriodStats s={s} />
      </Section>
    </div>
  )
}

function MonthMinis({
  ds,
  months,
  today,
  weekStart,
  nav,
  quarter,
}: {
  ds: Dataset
  months: Range[]
  today: DayNum
  weekStart: 1 | 7
  nav: ViewProps['nav']
  quarter?: boolean
}) {
  const cells = useCells(ds)
  const single = ds.timelines.length === 1 ? ds.timelines[0]!.bundle.habit.color : undefined
  return (
    <div className={`year-grid${quarter ? ' q' : months.length === 6 ? ' s' : ''}`} data-color={single}>
      {months.map((m) => {
        const r = rate(series(ds, m, 'month', weekStart)[0]!.tally)
        return (
          <button
            key={m.from}
            type="button"
            onClick={() => nav('month', m.from)}
            aria-label={t('{m}: {p} de cumplimiento. Abrir mes', { m: monthYear(m.from), p: fmtPct(r) })}
          >
            <h3>
              {cap(quarter ? monthName(m.from) : monthShort(m.from))}{' '}
              <span className="num">{m.from > today ? '' : fmtPct(r)}</span>
            </h3>
            <MonthCalendar
              month={m.from}
              cells={cells}
              today={today}
              weekStart={weekStart}
              onPick={() => undefined}
              mini
            />
          </button>
        )
      })}
    </div>
  )
}

function SpanView({ ds, range, today, weekStart, nav, kind }: ViewProps & { kind: 'quarter' | 'semester' }) {
  const cut = { from: range.from, to: Math.min(range.to, Math.max(range.from, today)) }
  const prev = { from: addMonths(range.from, kind === 'quarter' ? -3 : -6), to: range.from - 1 }
  const months = monthsIn(range)
  const data = useMemo(() => {
    return {
      s: summarize(ds, cut, prev),
      weeks: series(ds, cut, 'week', weekStart),
      byMonth: months.map((m) => ({ m, p: series(ds, m, 'month', weekStart)[0]! })),
    }
  }, [ds, range.from, range.to]) // eslint-disable-line react-hooks/exhaustive-deps
  const rated = data.byMonth.filter((x) => x.p.rate !== null)
  const top = rated.reduce<number | null>((a, x) => (a === null || x.p.rate! > a ? x.p.rate! : a), null)
  const run = bestRun(data.weeks)
  return (
    <>
      <MonthMinis ds={ds} months={months} today={today} weekStart={weekStart} nav={nav} quarter={kind === 'quarter'} />
      <div className="split">
        <Section title={t('Comparación entre meses')}>
          <div className="panel">
            <Columns
              label={t('Cumplimiento por mes')}
              items={data.byMonth.map(({ m, p }) => ({
                key: String(m.from),
                label: cap(monthShort(m.from)),
                value: p.rate,
                highlight: p.rate !== null && p.rate === top,
              }))}
            />
          </div>
        </Section>
        <Section title={t('Constancia por semana')}>
          <div className="panel">
            <LineChart
              label={t('Cumplimiento semanal del periodo')}
              points={data.weeks.map((w) => ({ label: fmtDate(w.from, 'short'), value: w.rate, average: w.average }))}
              averageName={t('Promedio de 4 semanas')}
            />
          </div>
        </Section>
        <Section title={t('Cómo se repartió')}>
          <div className="panel">
            <Stacked
              label={t('Resultados por semana')}
              items={data.weeks.map((w) => ({ key: String(w.from), label: fmtDate(w.from, 'short'), tally: w.tally }))}
            />
          </div>
        </Section>
        <Section title={t('Resumen')}>
          <PeriodStats s={data.s} />
          {run && (
            <p className="hint">
              {t('Tu mejor tramo fue del {a} al {b}, con {p} de cumplimiento.', {
                a: fmtDate(run.from, 'short'),
                b: fmtDate(run.to, 'short'),
                p: fmtPct(run.rate),
              })}
            </p>
          )}
        </Section>
      </div>
    </>
  )
}
/** Mejor tramo de cuatro semanas consecutivas con datos suficientes. */
function bestRun(weeks: ReturnType<typeof series>) {
  let best: { from: DayNum; to: DayNum; rate: number } | null = null
  for (let i = 3; i < weeks.length; i++) {
    const part = weeks.slice(i - 3, i + 1)
    const e = part.reduce((a, w) => a + w.tally.eligible, 0)
    if (e < 8) continue
    const r = part.reduce((a, w) => a + w.tally.done, 0) / e
    if (!best || r > best.rate) best = { from: part[0]!.from, to: part[3]!.to, rate: r }
  }
  return best
}

function YearView({ ds, range, today, weekStart, nav }: ViewProps) {
  const cut = { from: range.from, to: Math.min(range.to, Math.max(range.from, today)) }
  const months = monthsIn(range)
  const { s, points, run } = useMemo(
    () => ({
      s: summarize(ds, cut, previousRange('year', cut)),
      points: months.map((m) => series(ds, m, 'month', weekStart)[0]!),
      run: bestRun(series(ds, cut, 'week', weekStart)),
    }),
    [ds, range.from, today], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const top = points.reduce<number | null>((a, p) => (p.rate !== null && (a === null || p.rate > a) ? p.rate : a), null)
  return (
    <>
      <MonthMinis ds={ds} months={months} today={today} weekStart={weekStart} nav={nav} />
      <CalendarLegend single={ds.timelines.length === 1} />
      <div className="split">
        <Section title={t('Mes a mes')}>
          <div className="panel">
            <Columns
              label={t('Cumplimiento por mes')}
              items={points.map((p, i) => ({
                key: String(i),
                label: cap(monthShort(p.from)).charAt(0),
                value: p.rate,
                highlight: p.rate !== null && p.rate === top,
                note: monthName(p.from),
              }))}
            />
          </div>
        </Section>
        <Section
          title={t('Resumen del año')}
          action={
            <button type="button" className="btn quiet sm" onClick={() => go(`resumen/ano/${toISO(range.from)}`)}>
              {t('Ver resumen')}
            </button>
          }
        >
          <PeriodStats s={s} />
          {run && (
            <p className="hint">
              {t('Tu mejor tramo fue del {a} al {b}, con {p} de cumplimiento.', {
                a: fmtDate(run.from, 'short'),
                b: fmtDate(run.to, 'short'),
                p: fmtPct(run.rate),
              })}
            </p>
          )}
        </Section>
      </div>
    </>
  )
}

function HistoryView({ ds, today, weekStart, nav }: ViewProps) {
  const first = firstDay(ds)
  const [a, setA] = useState({ from: toISO(startOfMonth(startOfMonth(today) - 1)), to: toISO(startOfMonth(today) - 1) })
  const [b, setB] = useState({ from: toISO(startOfMonth(today)), to: toISO(today) })
  const ok = [a, b].every((x) => isISODate(x.from) && isISODate(x.to) && x.from <= x.to)
  const rows = useMemo(
    () =>
      Array.from({ length: yearOf(today) - yearOf(first) + 1 }, (_, i) => yearOf(today) - i).map((y) => ({
        y,
        s: summarize(ds, { from: civilToDay(y, 1, 1), to: Math.min(today, civilToDay(y, 12, 31)) }, null),
      })),
    [ds, first, today],
  )
  const cmp = useMemo(
    () => (ok ? [a, b].map((x) => summarize(ds, { from: toDay(x.from), to: toDay(x.to) }, null)) : null),
    [ds, a, b, ok],
  )
  const allMonths = useMemo(
    () => buckets({ from: first, to: today }, 'month', weekStart).map((m) => series(ds, m, 'month', weekStart)[0]!),
    [ds, first, today, weekStart],
  )
  return (
    <>
      <Section title={t('Por año')}>
        <ul className="list">
          {rows.map(({ y, s }) => (
            <li key={y}>
              <button
                type="button"
                className="link-row"
                onClick={() => nav('year', y === yearOf(today) ? today : civilToDay(y, 1, 1))}
              >
                <span className="grow">
                  <span className="title num">{y}</span>
                  <span className="hint">
                    {tn(s.completions, '{n} cumplimiento', '{n} cumplimientos')} ·{' '}
                    {tn(s.perfectDays, '{n} día completo', '{n} días completos')}
                  </span>
                </span>
                <b className="num">{fmtPct(s.rate)}</b>
                <ChevronRight size={18} className="chev" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t('Toda tu evolución')}>
        <div className="panel">
          <LineChart
            label={t('Cumplimiento mensual desde el inicio')}
            points={withAverage(allMonths).map((p) => ({
              label: `${monthShort(p.from)} ${String(yearOf(p.from)).slice(2)}`,
              value: p.rate,
              average: p.avg,
            }))}
            averageName={t('Promedio de 3 meses')}
          />
        </div>
      </Section>
      <Section title={t('Comparar dos periodos')}>
        <div className="panel stack-s">
          {(
            [
              [t('Periodo A'), a, setA],
              [t('Periodo B'), b, setB],
            ] as const
          ).map(([label, v, set]) => (
            <fieldset key={label}>
              <legend className="label">{label}</legend>
              <div className="pair">
                <Field label={t('Desde')}>
                  {(p) => (
                    <input
                      {...p}
                      type="date"
                      className="input"
                      value={v.from}
                      max={toISO(today)}
                      onChange={(e) => set({ ...v, from: e.target.value })}
                    />
                  )}
                </Field>
                <Field label={t('Hasta')}>
                  {(p) => (
                    <input
                      {...p}
                      type="date"
                      className="input"
                      value={v.to}
                      max={toISO(today)}
                      onChange={(e) => set({ ...v, to: e.target.value })}
                    />
                  )}
                </Field>
              </div>
            </fieldset>
          ))}
          {!cmp ? (
            <p className="error" role="alert">
              {t('Revisa las fechas: el inicio debe ser anterior al final.')}
            </p>
          ) : (
            <Comparison a={cmp[0]!} b={cmp[1]!} />
          )}
        </div>
      </Section>
    </>
  )
}
const withAverage = (list: ReturnType<typeof series>) =>
  list.map((p, i) => {
    const part = list.slice(Math.max(0, i - 2), i + 1)
    const e = part.reduce((x, y) => x + y.tally.eligible, 0)
    return { ...p, avg: e ? part.reduce((x, y) => x + y.tally.done, 0) / e : null }
  })

export function Comparison({ a, b }: { a: Summary; b: Summary }) {
  const rows: [string, string, string][] = [
    [t('Cumplimiento'), fmtPct(a.rate), fmtPct(b.rate)],
    [t('Objetivos cumplidos'), `${a.tally.done}/${a.tally.eligible}`, `${b.tally.done}/${b.tally.eligible}`],
    [t('Cumplimientos por semana'), fmtNumber(a.perWeek, 1), fmtNumber(b.perWeek, 1)],
    [t('Días completos'), String(a.perfectDays), String(b.perfectDays)],
    [t('Tiempo invertido'), fmtMinutes(a.minutes), fmtMinutes(b.minutes)],
  ]
  const enough = a.rate !== null && b.rate !== null && a.tally.eligible >= 4 && b.tally.eligible >= 4
  return (
    <>
      <p aria-live="polite">
        {enough
          ? Math.abs(b.rate! - a.rate!) < 0.005
            ? t('Los dos periodos tienen el mismo cumplimiento.')
            : b.rate! > a.rate!
              ? t('El periodo B está {n} por encima del A.', { n: fmtPoints(b.rate! - a.rate!).replace('+', '') })
              : t('El periodo B está {n} por debajo del A.', { n: fmtPoints(a.rate! - b.rate!).replace('+', '') })
          : t('Falta información en alguno de los periodos para compararlos con justicia.')}
      </p>
      <table className="fit">
        <thead>
          <tr>
            <th scope="col">{t('Medida')}</th>
            <th scope="col">A</th>
            <th scope="col">B</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              <th scope="row">{r[0]}</th>
              <td>{r[1]}</td>
              <td>{r[2]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
