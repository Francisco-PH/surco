import { memo, type ReactNode } from 'react'
import { rowOf, type Look } from './cast'
import { hourOf, LAND, NARROW, RIDGES, STARS, sunAt } from './pixels'
import { Sprite } from './Sprite'

/** Paisaje del desierto. Cambia con la hora; en modo oscuro siempre es de noche. */
const Land = memo(function Land({ minutes }: { minutes: number }) {
  const [x, y] = sunAt(minutes)
  const mid = LAND.w / 2
  return (
    <svg className="land" viewBox={`0 0 ${LAND.w} ${LAND.h}`} shapeRendering="crispEdges" aria-hidden>
      <g className="stars">
        {STARS.map(([sx, sy], i) => (
          <rect
            key={i}
            x={sx}
            y={sy}
            width="1"
            height="1"
            className={`${i % 3 ? '' : 'tw'}${sx < NARROW ? ' wide' : ''}`}
          />
        ))}
      </g>
      <path className="moon" d={`M${mid + 34} 6h6v1h2v2h1v6h-1v2h-2v1h-6v-1h3v-2h1v-6h-1v-2h-3z`} />
      <path className="sun" d={`M${x - 3} ${y - 6}h6v1h2v2h1v6h-1v2h-2v1h-6v-1h-2v-2h-1v-6h1v-2h2z`} />
      <path
        className="cloud"
        d={`M${mid - 2} 25h4v-2h8v2h5v2h3v2h-24v-2h4zM${mid - 120} 14h5v-2h9v2h6v2h-24v-2zM${mid + 118} 18h7v-2h6v2h8v2h-24v-2z`}
      />
      <path className="l1" d={RIDGES.far} />
      <path className="l2" d={RIDGES.mid} />
      <path className="cac" d={RIDGES.cacti} />
      <path className="l3" d={RIDGES.near} />
    </svg>
  )
})

export function Scene({
  minutes,
  className = '',
  children,
}: {
  minutes: number
  className?: string
  children?: ReactNode
}) {
  // El sol avanza cada diez minutos: evita repintar el paisaje en cada latido del reloj.
  const slow = Math.floor(minutes / 10) * 10
  return (
    <div className={`scene ${className}`} data-hour={hourOf(minutes)}>
      <Land minutes={slow} />
      {children}
    </div>
  )
}

export interface Walker {
  id: string
  look: Look
  on: boolean
}
const MAX = 16

/** El equipo en el camino: quien ya cumplió camina; quien falta deja su lugar marcado. */
export function Party({ items, label, cheer }: { items: Walker[]; label: string; cheer?: boolean }) {
  // Con muchos hábitos caminan primero los cumplidos; la etiqueta siempre dice los números completos.
  const list = items.length > MAX ? [...items].sort((a, b) => Number(b.on) - Number(a.on)).slice(0, MAX) : items
  return (
    <div className="party" role="img" aria-label={label}>
      {list.map((x, i) => (
        <span
          key={x.id}
          className={`slot${i % 2 ? ' up' : ''}`}
          style={{ left: `calc((100% - 48px) * ${(list.length < 2 ? 0.5 : i / (list.length - 1)).toFixed(4)})` }}
        >
          {x.on ? <Sprite row={rowOf(x.look)} pose={cheer ? 'festeja' : 'camina'} /> : <i className="hole" />}
        </span>
      ))}
    </div>
  )
}
