import { CalendarRange, Lightbulb } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  bucketFor,
  buckets,
  byWeekday,
  emptyTally,
  habitStats,
  MIN_SAMPLE,
  previousRange,
  rate,
  resolveRange,
  series,
  summarize,
  tallyHabit,
  RANGE_PRESETS,
  type Dataset,
  type Range,
  type RangePreset,
} from '@/domain/analytics'
import { toISO, isISODate } from '@/domain/dates'
import { insightsOf } from '@/domain/insights'
import { tracksOf } from '@/domain/milestones'
import { streaksOf } from '@/domain/streaks'
import { t, tn } from '@/i18n'
import {
  cap,
  fmtDate,
  fmtMinutes,
  fmtNumber,
  fmtPct,
  fmtPoints,
  fmtRange,
  monthShort,
  unitCount,
  WEEKDAY_SHORT,
  WEEKDAYS,
} from '@/i18n/format'
import { insightText } from '@/i18n/progress'
import { useApp } from '@/state/store'
import { Columns, LineChart, Rows, Stacked } from '../charts'
import { useCells, HeatStrip } from '../charts/calendar'
import { useDatasets, useSettings, useToday } from '../hooks'
import { HabitIcon } from '../icons'
import { Chip, Empty, Field, Section, Sheet, Stat } from '../kit'
import { go } from '../router'
import { applyFilter, DaySheet, Delta, FilterButton, FilterSheet, type Filter } from './Calendar'

export const presetName = (p: RangePreset) =>
  ({
    today: t('Hoy'),
    last7: t('Últimos 7 días'),
    last14: t('Últimos 14 días'),
    last30: t('Últimos 30 días'),
    last90: t('Últimos 90 días'),
    week: t('Semana actual'),
    prevWeek: t('Semana anterior'),
    month: t('Mes actual'),
    prevMonth: t('Mes anterior'),
    last6m: t('Últimos 6 meses'),
    year: t('Año actual'),
    last12m: t('Últimos 12 meses'),
    all: t('Todo el historial'),
    custom: t('Rango personalizado'),
  })[p]

const STORE = 'surco:estadisticas'
type Saved = { preset: RangePreset; from: string; to: string }
const load = (today: number): Saved => {
  const base: Saved = { preset: 'last30', from: toISO(today - 29), to: toISO(today) }
  try {
    const x = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Saved | null
    return x && RANGE_PRESETS.includes(x.preset) && isISODate(x.from) && isISODate(x.to) ? x : base
  } catch {
    return base
  }
}

export function Stats() {
  const today = useToday()
  const { weekStart } = useSettings()
  const { all } = useDatasets()
  const memory = useApp((s) => s.memory)
  const [sel, setSel] = useState<Saved>(() => load(today))
  const [filter, setFilter] = useState<Filter>({ habitId: null, categoryId: null })
  const [sheet, setSheet] = useState<'range' | 'filter' | null>(null)
  const [day, setDay] = useState<number | null>(null)
  const ds = useMemo(() => applyFilter(all, filter), [all, filter])
  const range = useMemo(() => resolveRange(sel.preset, ds, weekStart, sel), [sel, ds, weekStart])
  const prev = useMemo(() => previousRange(sel.preset, range), [sel.preset, range])
  const s = useMemo(() => summarize(ds, range, prev), [ds, range, prev])
  const insights = useMemo(() => insightsOf(ds), [ds])
  const choose = (x: Saved) => {
    setSel(x)
    try {
      localStorage.setItem(STORE, JSON.stringify(x))
    } catch {
      /* preferencia no esencial */
    }
  }
  const name = (id: string) => memory.habits.get(id)?.name ?? ''

  if (!all.timelines.some((tl) => tl.bundle.entries.size))
    return (
      <div className="screen">
        <header className="topbar">
          <h1>{t('Estadísticas')}</h1>
        </header>
        <Empty
          title={t('Todavía no hay qué medir')}
          body={t('Con unos días de registro aquí verás tendencias, tus mejores días y qué hábito pide atención.')}
        >
          <button type="button" className="btn primary" onClick={() => go('hoy')}>
            {t('Ir a Hoy')}
          </button>
        </Empty>
      </div>
    )

  const single = ds.timelines.length === 1 ? ds.timelines[0]! : null
  const statement =
    s.rate === null
      ? t('No había objetivos vencidos en este periodo.')
      : t('Cumpliste {a} de {b} objetivos.', { a: fmtNumber(s.tally.done), b: fmtNumber(s.tally.eligible) })
  return (
    <div className="screen">
      <header className="topbar">
        <h1>{t('Estadísticas')}</h1>
      </header>
      <div className="filter-row">
        <button type="button" className="btn sm" onClick={() => setSheet('range')}>
          <CalendarRange size={17} aria-hidden /> {presetName(sel.preset)}
        </button>
        <FilterButton filter={filter} onOpen={() => setSheet('filter')} />
      </div>
      <section className="lead" data-color={single?.bundle.habit.color}>
        <div>
          <p className="lead-pct display num">{fmtPct(s.rate)}</p>
          <p>
            {statement} {s.delta !== null && <Delta x={s.delta} />}
          </p>
          <p className="hint">
            {fmtRange(range.from, range.to)}
            {s.delta !== null && prev && ` · ${t('comparado con {r}', { r: fmtRange(prev.from, prev.to) })}`}
          </p>
        </div>
        <SplitBar ds={ds} range={range} />
      </section>
      <dl className="stats panel">
        <Stat label={t('Hábitos activos')} value={ds.timelines.filter((tl) => !tl.bundle.habit.archivedOn).length} />
        <Stat label={t('Registros')} value={fmtNumber(s.entries)} />
        <Stat label={t('Días completos')} value={s.perfectDays} />
        <Stat
          label={t('Racha vigente más larga')}
          value={s.currentStreak ? unitCount(streaksOf(s.currentStreak.timeline).unit, s.currentStreak.length) : '—'}
          note={!single && s.currentStreak?.timeline.bundle.habit.name}
        />
        <Stat
          label={t('Mejor racha histórica')}
          value={s.bestStreak ? unitCount(streaksOf(s.bestStreak.timeline).unit, s.bestStreak.length) : '—'}
          note={!single && s.bestStreak?.timeline.bundle.habit.name}
        />
        {s.minutes > 0 && <Stat label={t('Tiempo invertido')} value={fmtMinutes(s.minutes)} />}
        <Stat label={t('Cumplimientos por día')} value={fmtNumber(s.perDay, 1)} />
        <Stat label={t('Por semana')} value={fmtNumber(s.perWeek, 1)} />
        <Stat label={t('Por mes')} value={fmtNumber(s.perMonth, 0)} />
        <Stat label={t('Hitos del periodo')} value={milestonesIn(ds, range)} />
      </dl>

      {insights.length > 0 && (
        <Section title={t('Lo que muestran tus datos')}>
          <ul className="insights">
            {insights.slice(0, 6).map((i, k) => (
              <li key={k} className={i.tone}>
                <Lightbulb size={18} aria-hidden />
                <span>{insightText(i, name)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="split">
        <Evolution ds={ds} range={range} />
        <Weekdays ds={ds} range={range} />
        <Distribution ds={ds} range={range} />
        {!single && <Habits ds={ds} range={range} prev={prev} />}
        {!single && !filter.categoryId && <Categories ds={ds} range={range} />}
        {!single && <Highlights s={s} />}
        <Streaks ds={ds} range={range} />
        <Activity ds={ds} range={range} onPick={setDay} />
      </div>
      {sheet === 'range' && <RangeSheet value={sel} onChange={choose} onClose={() => setSheet(null)} />}
      {sheet === 'filter' && <FilterSheet filter={filter} onChange={setFilter} onClose={() => setSheet(null)} />}
      {day !== null && <DaySheet ds={ds} day={day} onClose={() => setDay(null)} />}
    </div>
  )
}

const milestonesIn = (ds: Dataset, r: Range) =>
  ds.timelines.reduce(
    (n, tl) =>
      n +
      tracksOf(tl).reduce(
        (k, tr) =>
          k + tr.milestones.filter((m) => m.reachedOn !== null && m.reachedOn >= r.from && m.reachedOn <= r.to).length,
        0,
      ),
    0,
  )

function SplitBar({ ds, range }: { ds: Dataset; range: Range }) {
  const sum = emptyTally()
  for (const tl of ds.timelines) {
    const x = tallyHabit(tl, range)
    for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += x[k]
  }
  if (!sum.eligible) return null
  const parts = (['done', 'partial', 'missed', 'norecord'] as const).filter((p) => sum[p])
  const names = {
    done: t('cumplidos'),
    partial: t('parciales'),
    missed: t('no cumplidos'),
    norecord: t('sin registro'),
  }
  return (
    <div className="split-bar">
      <div className="strip" aria-hidden>
        {parts.map((p) => (
          <span key={p} className={`part ${p}`} style={{ flexGrow: sum[p] }} />
        ))}
      </div>
      <ul className="legend">
        {parts.map((p) => (
          <li key={p}>
            <span className="inline-key">
              <i className={`key ${p}`} /> {fmtNumber(sum[p])} {names[p]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const pointLabel = (b: 'day' | 'week' | 'month', d: number) =>
  b === 'month' ? `${monthShort(d)} ${toISO(d).slice(2, 4)}` : fmtDate(d, 'short')

function Evolution({ ds, range }: { ds: Dataset; range: Range }) {
  const { weekStart } = useSettings()
  const b = bucketFor(range)
  const pts = useMemo(() => series(ds, range, b, weekStart), [ds, range, b, weekStart])
  const name = { day: t('Promedio de 7 días'), week: t('Promedio de 4 semanas'), month: t('Promedio de 3 meses') }[b]
  return (
    <Section title={t('¿Cómo evoluciona tu constancia?')}>
      <div className="panel" data-color={ds.timelines.length === 1 ? ds.timelines[0]!.bundle.habit.color : undefined}>
        <LineChart
          label={t('Cumplimiento a lo largo del periodo')}
          averageName={name}
          points={pts.map((p) => ({ label: pointLabel(b, p.from), value: p.rate, average: p.average }))}
        />
      </div>
    </Section>
  )
}
function Weekdays({ ds, range }: { ds: Dataset; range: Range }) {
  const wd = useMemo(() => byWeekday(ds, range), [ds, range])
  if (!wd.some((x) => x.eligible)) return null
  const best = Math.max(...wd.map((x) => (x.eligible >= MIN_SAMPLE ? rate(x)! : -1)))
  return (
    <Section title={t('¿Qué días cumples más?')}>
      <div className="panel">
        <Columns
          label={t('Cumplimiento por día de la semana')}
          items={wd.map((x, i) => ({
            key: String(i),
            label: cap(WEEKDAY_SHORT[i]!),
            value: rate(x),
            highlight: rate(x) === best,
            note: t('{a} de {b}', { a: x.done, b: x.eligible }),
          }))}
        />
      </div>
    </Section>
  )
}
function Distribution({ ds, range }: { ds: Dataset; range: Range }) {
  const { weekStart } = useSettings()
  const b = range.to - range.from < 14 ? 'day' : range.to - range.from < 190 ? 'week' : 'month'
  const pts = useMemo(() => series(ds, range, b, weekStart), [ds, range, b, weekStart])
  return (
    <Section title={t('¿Cómo terminan tus objetivos?')}>
      <div className="panel">
        <Stacked
          label={t('Resultados por periodo')}
          items={pts.map((p) => ({
            key: String(p.from),
            label: b === 'month' ? monthShort(p.from) : fmtDate(p.from, 'short'),
            tally: p.tally,
          }))}
        />
      </div>
    </Section>
  )
}
function Habits({ ds, range, prev }: { ds: Dataset; range: Range; prev: Range | null }) {
  const list = useMemo(() => habitStats(ds, range, prev).filter((h) => h.rate !== null), [ds, range, prev])
  const [all, setAll] = useState(false)
  if (!list.length) return null
  return (
    <Section title={t('¿Qué hábito va mejor?')}>
      <div className="panel">
        <Rows
          items={(all ? list : list.slice(0, 7)).map((h) => {
            const x = h.timeline.bundle.habit
            return {
              key: x.id,
              name: x.name,
              color: x.color,
              value: h.rate,
              label: (
                <>
                  <HabitIcon name={x.icon} size={17} />
                  <span className="clip">{x.name}</span>
                </>
              ),
              end: (
                <>
                  {h.delta !== null && <Delta x={h.delta} />}
                  <b>{fmtPct(h.rate)}</b>
                </>
              ),
              onClick: () => go(`habito/${x.id}`),
            }
          })}
        />
        {list.length > 7 && (
          <button type="button" className="btn quiet sm" onClick={() => setAll(!all)}>
            {all ? t('Ver menos') : t('Ver los {n}', { n: list.length })}
          </button>
        )}
      </div>
    </Section>
  )
}
function Categories({ ds, range }: { ds: Dataset; range: Range }) {
  const cats = useApp((s) => s.memory.categories)
  const rows = useMemo(() => {
    const m = new Map<string, ReturnType<typeof emptyTally>>()
    for (const tl of ds.timelines) {
      const id = tl.bundle.habit.categoryId ?? ''
      const sum = m.get(id) ?? emptyTally()
      const x = tallyHabit(tl, range)
      for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += x[k]
      m.set(id, sum)
    }
    return [...m].filter(([, x]) => x.eligible).sort((a, b) => b[1].eligible - a[1].eligible)
  }, [ds, range])
  if (rows.length < 2) return null
  const total = rows.reduce((a, [, x]) => a + x.done, 0)
  return (
    <Section title={t('¿A qué le dedicas tu constancia?')}>
      <div className="panel">
        <Rows
          items={rows.map(([id, x]) => {
            const c = cats.get(id)
            const name = c?.name ?? t('Sin categoría')
            return {
              key: id || 'none',
              name,
              label: name,
              value: total ? x.done / total : 0,
              end: (
                <>
                  <span className="muted xs">{t('{p} de cumplimiento', { p: fmtPct(rate(x)) })}</span>
                  <b>{fmtPct(total ? x.done / total : null)}</b>
                </>
              ),
              ...(c && { color: c.color }),
            }
          })}
        />
        <p className="hint">{t('Barra: parte de todos tus cumplimientos que corresponde a cada categoría.')}</p>
      </div>
    </Section>
  )
}
function Highlights({ s }: { s: ReturnType<typeof summarize> }) {
  const rows: [string, string, string, string?][] = []
  const push = (l: string, h: typeof s.best, v: string) =>
    h && rows.push([l, h.timeline.bundle.habit.name, v, h.timeline.bundle.habit.id])
  push(t('Más constante'), s.best, fmtPct(s.best?.rate ?? null))
  push(t('Mayor mejora'), s.improved, s.improved ? fmtPoints(s.improved.delta!) : '')
  push(t('Pide atención'), s.lowest, fmtPct(s.lowest?.rate ?? null))
  if (s.bestWeekday) rows.push([t('Mejor día'), cap(WEEKDAYS[s.bestWeekday - 1]!), ''])
  if (s.worstWeekday) rows.push([t('Día más difícil'), cap(WEEKDAYS[s.worstWeekday - 1]!), ''])
  if (!rows.length) return null
  return (
    <Section title={t('Destacados del periodo')}>
      <ul className="list">
        {rows.map(([l, n, v, id]) => (
          <li key={l} className="row-setting">
            <span className="grow">
              <span className="hint">{l}</span>
              {id ? (
                <button type="button" className="text-link" onClick={() => go(`habito/${id}`)}>
                  {n}
                </button>
              ) : (
                <b>{n}</b>
              )}
            </span>
            <span className="num">{v}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
function Streaks({ ds, range }: { ds: Dataset; range: Range }) {
  // Suma de rachas diarias vigentes al cierre de cada tramo: muestra el impulso acumulado.
  const { weekStart } = useSettings()
  const b = bucketFor(range)
  const pts = useMemo(() => {
    const runs = ds.timelines.flatMap((tl) => streaksOf(tl).runs.filter((r) => r.unit === 'day'))
    return buckets(range, b, weekStart).map((p) => ({
      from: p.from,
      value: runs.reduce(
        (m, r) =>
          r.start <= p.to && (r.brokenOn === null || r.brokenOn > p.to)
            ? Math.max(m, Math.min(r.length, p.to - r.start + 1))
            : m,
        0,
      ),
    }))
  }, [ds, range, b, weekStart])
  const max = Math.max(...pts.map((p) => p.value))
  if (max < 2 || pts.length < 3) return null
  return (
    <Section title={t('¿Cómo crecieron tus rachas?')}>
      <div className="panel">
        <LineChart
          area
          label={t('Racha diaria más larga vigente en cada momento')}
          valueName={t('Racha más larga')}
          max={max}
          format={(x) => (x === null ? '—' : fmtNumber(x, 0))}
          points={pts.map((p) => ({ label: pointLabel(b, p.from), value: p.value }))}
        />
        <p className="hint">{t('Días de la racha diaria más larga que seguía viva en cada momento.')}</p>
      </div>
    </Section>
  )
}
function Activity({ ds, range, onPick }: { ds: Dataset; range: Range; onPick: (d: number) => void }) {
  const { weekStart } = useSettings()
  const cells = useCells(ds)
  if (range.to - range.from < 27) return null
  const from = Math.max(range.from, range.to - 370)
  return (
    <Section title={t('Actividad día a día')}>
      <div className="panel" data-color={ds.timelines.length === 1 ? ds.timelines[0]!.bundle.habit.color : undefined}>
        <HeatStrip
          range={{ from, to: range.to }}
          cells={cells}
          weekStart={weekStart}
          onPick={onPick}
          label={t('Mapa de actividad: {n}', { n: tn(range.to - from + 1, '{n} día', '{n} días') })}
        />
      </div>
    </Section>
  )
}

function RangeSheet({ value, onChange, onClose }: { value: Saved; onChange: (x: Saved) => void; onClose: () => void }) {
  const [custom, setCustom] = useState({ from: value.from, to: value.to })
  const today = useToday()
  const bad = !isISODate(custom.from) || !isISODate(custom.to) || custom.from > custom.to
  return (
    <Sheet title={t('Periodo')} onClose={onClose}>
      <div className="chips wrap">
        {RANGE_PRESETS.filter((p) => p !== 'custom').map((p) => (
          <Chip
            key={p}
            on={value.preset === p}
            onClick={() => {
              onChange({ ...value, preset: p })
              onClose()
            }}
          >
            {presetName(p)}
          </Chip>
        ))}
      </div>
      <Section title={presetName('custom')}>
        <div className="pair">
          <Field label={t('Desde')}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                max={toISO(today)}
                value={custom.from}
                onChange={(e) => setCustom({ ...custom, from: e.target.value })}
              />
            )}
          </Field>
          <Field label={t('Hasta')} error={bad ? t('Revisa las fechas.') : null}>
            {(p) => (
              <input
                {...p}
                type="date"
                className="input"
                max={toISO(today)}
                value={custom.to}
                onChange={(e) => setCustom({ ...custom, to: e.target.value })}
              />
            )}
          </Field>
        </div>
        <button
          type="button"
          className="btn primary"
          disabled={bad}
          onClick={() => {
            onChange({ preset: 'custom', ...custom })
            onClose()
          }}
        >
          {t('Aplicar rango')}
        </button>
      </Section>
    </Sheet>
  )
}
