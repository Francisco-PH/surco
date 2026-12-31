import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { t } from '@/i18n'
import { fmtPct } from '@/i18n/format'
import type { Tally } from '@/domain/analytics'
import { useWidth } from './useWidth'

/** Tabla equivalente a la gráfica: alternativa textual completa. */
export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="data-table">
      <summary>{t('Ver datos en tabla')}</summary>
      <div className="scroll-x">
        <table>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, k) =>
                  k === 0 ? (
                    <th key={k} scope="row">
                      {c}
                    </th>
                  ) : (
                    <td key={k}>{c}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

export interface LinePoint {
  label: string
  value: number | null
  average?: number | null
}
const H = 190
const PAD = { l: 38, r: 10, t: 12, b: 26 }

/** Punto cuadrado: el mismo pixel que el resto de la interfaz. */
const Dot = ({ x, y, r, className }: { x: number; y: number; r: number; className: string }) => (
  <rect x={x - r} y={y - r} width={r * 2} height={r * 2} className={className} />
)

/** Evolución 0–100 % (o valores absolutos con `format`). Línea fina = dato; gruesa = media móvil. */
export function LineChart({
  points,
  label,
  format = fmtPct,
  max: fixedMax = 1,
  valueName = t('Cumplimiento'),
  averageName,
  area,
}: {
  points: LinePoint[]
  label: string
  format?: (v: number | null) => string
  max?: number
  valueName?: string
  averageName?: string
  area?: boolean
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [at, setAt] = useState<number | null>(null)
  const max = fixedMax || 1
  const iw = Math.max(40, width - PAD.l - PAD.r)
  const ih = H - PAD.t - PAD.b
  const x = (i: number) => PAD.l + (points.length < 2 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  const path = (pick: (p: LinePoint) => number | null | undefined) => {
    let d = ''
    let pen = false
    points.forEach((p, i) => {
      const v = pick(p)
      if (v === null || v === undefined) {
        pen = false
        return
      }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`
      pen = true
    })
    return d
  }
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * width
    setAt(Math.min(points.length - 1, Math.max(0, Math.round(((px - PAD.l) / iw) * (points.length - 1)))))
  }
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    setAt((a) => Math.min(points.length - 1, Math.max(0, (a ?? (d > 0 ? -1 : points.length)) + d)))
  }
  const main = averageName ? path((p) => p.average) : path((p) => p.value)
  const ticks = labelTicks(points.length, Math.max(2, Math.floor(iw / 74)))
  const cur = at === null ? null : points[at]
  const lone = points.filter((p) => p.value !== null).length === 1
  return (
    <figure className="chart">
      <div ref={ref} className="chart-box">
        {}
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          aria-label={label}
          tabIndex={0}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setAt(null)}
          onKeyDown={key}
          onBlur={() => setAt(null)}
        >
          {[0, 0.5, 1].map((g) => (
            <g key={g}>
              <line x1={PAD.l} x2={width - PAD.r} y1={y(g * max)} y2={y(g * max)} className="grid" />
              <text x={PAD.l - 7} y={y(g * max) + 4} textAnchor="end" className="axis">
                {format(g * max).replace(/\s/, '')}
              </text>
            </g>
          ))}
          {area && main && points.length > 1 && (
            <path
              d={`${main}L${x(points.length - 1)} ${y(0)}L${x(points.findIndex((p) => p.value !== null))} ${y(0)}Z`}
              className="area"
            />
          )}
          {averageName && <path d={path((p) => p.value)} className="line-raw" />}
          <path d={main} className="line-main" />
          {(lone || points.length <= 14) &&
            points.map((p, i) =>
              p.value === null ? null : (
                <Dot
                  key={i}
                  x={x(i)}
                  y={y(p.value)}
                  r={averageName ? 2 : 4}
                  className={averageName ? 'dot-raw' : 'dot'}
                />
              ),
            )}
          {ticks.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={H - 6}
              textAnchor={points.length < 2 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
              className="axis"
            >
              {points[i]!.label}
            </text>
          ))}
          {at !== null && cur && (
            <>
              <line x1={x(at)} x2={x(at)} y1={PAD.t} y2={PAD.t + ih} className="cross" />
              {cur.value !== null && <Dot x={x(at)} y={y(cur.value)} r={5} className="dot" />}
            </>
          )}
        </svg>
        {cur && at !== null && (
          <div className="tip" role="status" style={{ left: `${Math.min(86, Math.max(14, (x(at) / width) * 100))}%` }}>
            <b>{cur.label}</b>
            <span>
              {valueName}: {format(cur.value)}
            </span>
            {averageName && (
              <span>
                {averageName}: {format(cur.average ?? null)}
              </span>
            )}
          </div>
        )}
      </div>
      {averageName && (
        <figcaption className="legend">
          <span>
            <i className="key-line raw" /> {valueName}
          </span>
          <span>
            <i className="key-line" /> {averageName}
          </span>
        </figcaption>
      )}
      <DataTable
        head={[t('Periodo'), valueName, ...(averageName ? [averageName] : [])]}
        rows={points.map((p) => [p.label, format(p.value), ...(averageName ? [format(p.average ?? null)] : [])])}
      />
    </figure>
  )
}
export function labelTicks(n: number, max: number): number[] {
  if (n <= max) return Array.from({ length: n }, (_, i) => i)
  return Array.from({ length: max }, (_, i) => Math.round((i * (n - 1)) / (max - 1)))
}

export interface BarItem {
  key: string
  label: string
  value: number | null
  note?: string
  highlight?: boolean
}
/** Columnas comparables con su valor escrito encima. */
export function Columns({
  items,
  label,
  format = fmtPct,
  max = 1,
}: {
  items: BarItem[]
  label: string
  format?: (v: number | null) => string
  max?: number
}) {
  return (
    <ul
      className="columns"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((b) => (
        <li key={b.key} className={b.highlight ? 'hi' : undefined}>
          <span className="val num">{b.value === null ? '–' : format(b.value).replace(/\s%/, '')}</span>
          <span className="track" aria-hidden>
            <span className="fill" style={{ height: `${Math.min(100, ((b.value ?? 0) / (max || 1)) * 100)}%` }} />
          </span>
          <span className="lab">{b.label}</span>
          {b.note && <span className="sr">{b.note}</span>}
        </li>
      ))}
    </ul>
  )
}

const PARTS = ['done', 'partial', 'missed', 'norecord'] as const
export const partName = (p: (typeof PARTS)[number]) =>
  ({ done: t('Cumplido'), partial: t('Parcial'), missed: t('No cumplido'), norecord: t('Sin registro') })[p]
/** Distribución de resultados por periodo, apilada al 100 %. */
export function Stacked({ items, label }: { items: { key: string; label: string; tally: Tally }[]; label: string }) {
  const used = PARTS.filter((p) => items.some((i) => i.tally[p] > 0))
  const step = Math.max(1, Math.ceil(items.length / 8))
  return (
    <figure className="chart">
      <ul
        className="stacked"
        aria-label={label}
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((it, i) => (
          <li key={it.key}>
            <span className="col" aria-hidden>
              {it.tally.eligible > 0 &&
                PARTS.map((p) =>
                  it.tally[p] ? <span key={p} className={`part ${p}`} style={{ flexGrow: it.tally[p] }} /> : null,
                )}
            </span>
            <span className="lab" aria-hidden>
              {i % step === 0 ? it.label : ''}
            </span>
            <span className="sr">
              {it.label}:{' '}
              {it.tally.eligible ? PARTS.map((p) => `${partName(p)} ${it.tally[p]}`).join(', ') : t('sin obligaciones')}
            </span>
          </li>
        ))}
      </ul>
      <figcaption className="legend">
        {used.map((p) => (
          <span key={p}>
            <i className={`key ${p}`} /> {partName(p)}
          </span>
        ))}
      </figcaption>
      <DataTable
        head={[t('Periodo'), ...PARTS.map(partName)]}
        rows={items.map((i) => [i.label, ...PARTS.map((p) => i.tally[p])])}
      />
    </figure>
  )
}

/** Comparación horizontal entre hábitos, categorías o periodos. */
export function Rows({
  items,
}: {
  items: {
    key: string
    label: ReactNode
    name: string
    value: number | null
    end: ReactNode
    color?: string
    onClick?: () => void
  }[]
}) {
  return (
    <ul className="hbars">
      {items.map((r) => {
        const inner = (
          <>
            <span className="hb-label">{r.label}</span>
            <span className="hb-end num">{r.end}</span>
            <span className="hb-track" aria-hidden>
              <span style={{ width: `${(r.value ?? 0) * 100}%` }} />
            </span>
          </>
        )
        return (
          <li key={r.key} data-color={r.color}>
            {r.onClick ? (
              <button type="button" onClick={r.onClick}>
                {inner}
              </button>
            ) : (
              <div>{inner}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
