import { memo } from 'react'
import { fmtCompact } from '@/i18n/format'
import { pattern } from '../art/pixels'

/** Tamaño de letra para que el número quepa en la etiqueta del cartucho. */
export const labelSize = (text: string) => Math.min(38, Math.floor(62 / (0.44 * Math.max(1, text.length))))

/** Cartucho de un hito. Su dibujo sale del número: siempre el mismo. Vacío si todavía no se alcanza. */
export const Seal = memo(function Seal({
  n,
  weight,
  reached,
  size = 64,
  label,
  animate,
}: {
  n: number
  weight: 1 | 2 | 3
  reached: boolean
  size?: number
  /** Texto de la etiqueta; por defecto, el umbral. */
  label?: string
  animate?: boolean
}) {
  const text = label ?? fmtCompact(n)
  return (
    <svg
      className={`seal w${weight}${reached ? ' on' : ''}${animate ? ' animate' : ''}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      shapeRendering="crispEdges"
      aria-hidden
    >
      <path className="cart" d="M8 6h3v-3h78v3h3v80h-10v11h-64v-11h-10z" />
      <path className="cart-label" d="M17 12h66v64h-66z" />
      {reached &&
        pattern(n).map(([x, y]) => (
          <rect key={`${x}-${y}`} className="cart-art" x={17 + x * 6} y={14 + y * 6} width="6" height="6" />
        ))}
      <text className="seal-text" x="50" y={reached ? 71 : 57} textAnchor="middle" fontSize={labelSize(text)}>
        {text}
      </text>
    </svg>
  )
})
