import { memo } from 'react'
import { fmtCompact } from '@/i18n/format'
import { rosette, sealLayers } from './geometry'

/** Sello grabado de un hito. Vacío si todavía no se alcanza. */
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
  /** Texto central; por defecto, el umbral. */
  label?: string
  animate?: boolean
}) {
  const text = label ?? fmtCompact(n)
  const fs = text.length > 5 ? 12 : text.length > 4 ? 14 : text.length > 3 ? 18 : text.length > 2 ? 22 : 28
  return (
    <svg
      className={`seal${reached ? ' on' : ''}${animate ? ' animate' : ''}`}
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      aria-hidden
    >
      <circle r="47" className="seal-disc" />
      {reached && (
        <g className="seal-lines">
          {Array.from({ length: sealLayers(weight) }, (_, i) => (
            <path key={i} d={rosette(n, i, 47)} />
          ))}
        </g>
      )}
      <circle r="21" className="seal-core" />
      <text className="seal-text" textAnchor="middle" y={fs * 0.35} fontSize={fs}>
        {text}
      </text>
    </svg>
  )
})
