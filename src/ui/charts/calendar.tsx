import { memo, useMemo } from 'react'
import { daysOf, intensity, isPerfect, type Dataset, type Range } from '@/domain/analytics'
import { monthGrid, weekColumns } from '@/domain/calendar'
import { dayToCivil, startOfMonth, weekday } from '@/domain/dates'
import { tracksOf } from '@/domain/milestones'
import { dayInfo, type DayState } from '@/domain/timeline'
import type { DayNum } from '@/domain/types'
import { t } from '@/i18n'
import { fmtDate, fmtPct, monthShort, WEEKDAY_LETTER } from '@/i18n/format'
import { stateName } from '@/i18n/progress'

export interface CellModel {
  /** Clase visual: i0–i4 en conjunto, o el estado cuando se ve un solo hábito. */
  cls: string
  label: string
  perfect: boolean
  milestone: boolean
}
export type CellSource = (d: DayNum) => CellModel

const level = (v: number) => (v >= 0.999 ? 4 : v >= 0.67 ? 3 : v >= 0.34 ? 2 : v > 0 ? 1 : 0)

/** Días con algún hito alcanzado. */
export function milestoneDays(ds: Dataset): Set<DayNum> {
  const out = new Set<DayNum>()
  for (const tl of ds.timelines)
    for (const tr of tracksOf(tl)) for (const m of tr.milestones) if (m.reachedOn !== null) out.add(m.reachedOn)
  return out
}

/** Traduce el motor a celdas. Con un solo hábito muestra su estado exacto. */
export function useCells(ds: Dataset): CellSource {
  return useMemo(() => {
    const marks = milestoneDays(ds)
    const single = ds.timelines.length === 1 ? ds.timelines[0]! : null
    const agg = daysOf(ds)
    return (d) => {
      const milestone = marks.has(d)
      const tail = milestone ? `, ${t('hito alcanzado')}` : ''
      if (single) {
        const info = dayInfo(single, d)
        return {
          cls: `st-${info.state}`,
          label: `${fmtDate(d, 'full')}: ${stateName(info.state, info.exceeded)}${tail}`,
          perfect: false,
          milestone,
        }
      }
      if (d > ds.today)
        return { cls: 'st-future', label: `${fmtDate(d, 'full')}: ${t('Próximo')}`, perfect: false, milestone }
      const x = agg.get(d)
      const v = intensity(x)
      if (v === null) {
        const paused =
          ds.timelines.length > 0 &&
          ds.timelines.every((tl) => ['paused', 'outside', 'rest'].includes(dayInfo(tl, d).state)) &&
          ds.timelines.some((tl) => dayInfo(tl, d).state !== 'outside')
        return {
          cls: paused ? 'st-paused' : 'st-unscheduled',
          label: `${fmtDate(d, 'full')}: ${paused ? t('En pausa') : t('Sin actividad programada')}`,
          perfect: false,
          milestone,
        }
      }
      const perfect = isPerfect(x)
      return {
        cls: `i${level(v)}`,
        label: `${fmtDate(d, 'full')}: ${fmtPct(v)}, ${t('{a} de {b}', { a: x!.done, b: x!.due + x!.pending })}${perfect ? `, ${t('día completo')}` : ''}${tail}`,
        perfect,
        milestone,
      }
    }
  }, [ds])
}

/** Símbolo del estado: el color nunca es la única pista. */
export function StateGlyph({ state }: { state: DayState }) {
  const p = {
    width: 14,
    height: 14,
    viewBox: '0 0 14 14',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'square',
    'aria-hidden': true,
  } as const
  switch (state) {
    case 'done':
    case 'extra':
      return (
        <svg {...p}>
          <path d="M3 7.5L6 10.5L11.5 4" />
        </svg>
      )
    case 'partial':
      return (
        <svg {...p}>
          <path d="M3 7H11" />
        </svg>
      )
    case 'missed':
      return (
        <svg {...p}>
          <path d="M4 4L10 10M10 4L4 10" />
        </svg>
      )
    case 'norecord':
      return (
        <svg {...p}>
          <circle cx="7" cy="7" r="1" fill="currentColor" />
          <circle cx="7" cy="7" r="4.4" strokeDasharray="2 2.6" strokeWidth="1.4" />
        </svg>
      )
    case 'paused':
      return (
        <svg {...p}>
          <path d="M5 4V10M9 4V10" />
        </svg>
      )
    case 'rest':
      return (
        <svg {...p}>
          <path d="M9.5 9.8A4 4 0 1 1 7 3.2A3.2 3.2 0 0 0 9.5 9.8Z" strokeWidth="1.6" />
        </svg>
      )
    case 'pending':
      return (
        <svg {...p}>
          <circle cx="7" cy="7" r="4" strokeWidth="1.6" />
        </svg>
      )
    case 'unscheduled':
    case 'flex':
      return (
        <svg {...p}>
          <circle cx="7" cy="7" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      )
    default:
      return null
  }
}

export const MonthCalendar = memo(function MonthCalendar({
  month,
  cells,
  today,
  weekStart,
  selected,
  onPick,
  mini,
  showState,
}: {
  month: DayNum
  cells: CellSource
  today: DayNum
  weekStart: 1 | 7
  selected?: DayNum | undefined
  onPick: (d: DayNum) => void
  mini?: boolean
  showState?: boolean
}) {
  const rows = monthGrid(month, weekStart)
  const order = Array.from({ length: 7 }, (_, i) => ((weekStart - 1 + i) % 7) + 1)
  return (
    <div className={`month${mini ? ' mini' : ''}`}>
      {!mini && (
        <div className="month-head" aria-hidden>
          {order.map((w) => (
            <span key={w}>{WEEKDAY_LETTER[w - 1]}</span>
          ))}
        </div>
      )}
      <div className="month-grid">
        {rows.flat().map((d, i) => {
          if (d === null) return <span key={`e${i}`} className="cell void" />
          const c = cells(d)
          const cls = `cell ${c.cls}${d === today ? ' now' : ''}${d === selected ? ' sel' : ''}`
          // En miniatura, los días se leen en grupo y se abre el mes: evita 365 paradas de tabulador.
          if (mini) return <span key={d} className={cls} title={c.label} />
          return (
            <button
              key={d}
              type="button"
              className={cls}
              aria-label={c.label}
              aria-current={d === today ? 'date' : undefined}
              onClick={() => onPick(d)}
            >
              <span className="num">{dayToCivil(d).d}</span>
              {showState && c.cls.startsWith('st-') && <StateGlyph state={c.cls.slice(3) as DayState} />}
              {c.perfect && <i className="mark-perfect" aria-hidden />}
              {c.milestone && <i className="mark-milestone" aria-hidden />}
            </button>
          )
        })}
      </div>
    </div>
  )
})

/** Tira de calor por semanas. Se lee de izquierda a derecha; cada columna es una semana. */
export function HeatStrip({
  range,
  cells,
  weekStart,
  onPick,
  label,
}: {
  range: Range
  cells: CellSource
  weekStart: 1 | 7
  onPick: (d: DayNum) => void
  label: string
}) {
  const cols = weekColumns(range, weekStart)
  const S = 13
  const G = 3
  const w = cols.length * (S + G)
  return (
    <div className="heat scroll-x">
      {}
      <svg
        width={w}
        height={7 * (S + G) + 18}
        viewBox={`0 0 ${w} ${7 * (S + G) + 18}`}
        role="img"
        aria-label={label}
        onClick={(e) => {
          const d = (e.target as SVGElement).dataset?.d
          if (d) onPick(+d)
        }}
      >
        {cols.map((col, x) => {
          const first = col.find((d) => d !== null)!
          const newMonth = first - startOfMonth(first) < 7
          return (
            <g key={x} transform={`translate(${x * (S + G)} 0)`}>
              {newMonth && x < cols.length - 1 && (
                <text x="0" y="11" className="axis">
                  {monthShort(first)}
                </text>
              )}
              {col.map((d, y) => {
                if (d === null) return null
                const c = cells(d)
                return (
                  <g key={d} className={`hc ${c.cls}`}>
                    <rect data-d={d} y={18 + y * (S + G)} width={S} height={S}>
                      <title>{c.label}</title>
                    </rect>
                    {c.milestone && (
                      <rect
                        x={S / 2 - 2}
                        y={18 + y * (S + G) + S / 2 - 2}
                        width="4"
                        height="4"
                        className="hc-mark"
                        pointerEvents="none"
                      />
                    )}
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function CalendarLegend({ single }: { single: boolean }) {
  const states: DayState[] = [
    'done',
    'partial',
    'missed',
    'norecord',
    'pending',
    'unscheduled',
    'rest',
    'paused',
    'future',
  ]
  return (
    <details className="data-table">
      <summary>{t('Cómo leer el calendario')}</summary>
      <ul className="legend cal-legend">
        {single ? (
          states.map((s) => (
            <li key={s}>
              <span className={`cell key-cell st-${s}`}>
                <StateGlyph state={s} />
              </span>
              {stateName(s)}
            </li>
          ))
        ) : (
          <>
            {[0, 1, 2, 3, 4].map((i) => (
              <li key={i}>
                <span className={`cell key-cell i${i}`} />
                {[t('Nada cumplido'), t('Hasta un tercio'), t('Hasta dos tercios'), t('Casi todo'), t('Todo')][i]}
              </li>
            ))}
            <li>
              <span className="cell key-cell i4">
                <i className="mark-perfect" />
              </span>
              {t('Día completo')}
            </li>
            <li>
              <span className="cell key-cell st-unscheduled" />
              {t('Sin actividad programada')}
            </li>
            <li>
              <span className="cell key-cell st-paused" />
              {t('En pausa')}
            </li>
            <li>
              <span className="cell key-cell st-future" />
              {t('Próximo')}
            </li>
          </>
        )}
        <li>
          <span className="cell key-cell st-unscheduled">
            <i className="mark-milestone" />
          </span>
          {t('Hito alcanzado')}
        </li>
      </ul>
    </details>
  )
}
export const headerDay = (d: DayNum) => ({ letter: WEEKDAY_LETTER[weekday(d) - 1]!, n: dayToCivil(d).d })
