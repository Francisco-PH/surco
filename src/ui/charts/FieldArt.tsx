import { furrow, furrowDepth } from './geometry'

export interface FurrowItem {
  id: string
  progress: number
  streak: number
}
const MAX = 12

/**
 * Campo del día: un surco por hábito. El tramo dorado es su avance y el grosor,
 * su racha. Con más de 12 hábitos se agrupan para que siga siendo legible.
 */
export function FieldArt({ items, label, stretch }: { items: FurrowItem[]; label: string; stretch?: boolean }) {
  const list = items.length > MAX ? group(items) : items
  return (
    <svg
      className="field-art"
      width="400"
      height="150"
      viewBox="0 0 400 150"
      preserveAspectRatio={stretch ? 'none' : undefined}
      role="img"
      aria-label={label}
    >
      {list.map((it, i) => {
        const c = furrow(i, list.length)
        const w = furrowDepth(it.streak)
        return (
          <g key={it.id} fill="none" strokeWidth={w}>
            <path d={c.d} className="furrow" />
            {it.progress > 0 && (
              <path
                d={c.d}
                className="furrow-on"
                strokeLinecap={it.progress < 1 ? 'round' : undefined}
                strokeDasharray={`${c.length * Math.min(1, it.progress)} ${c.length + 20}`}
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}
function group(items: FurrowItem[]): FurrowItem[] {
  return Array.from({ length: MAX }, (_, k) => {
    const part = items.slice(Math.floor((k * items.length) / MAX), Math.floor(((k + 1) * items.length) / MAX))
    return {
      id: part[0]!.id,
      progress: part.reduce((a, x) => a + x.progress, 0) / part.length,
      streak: Math.max(...part.map((x) => x.streak)),
    }
  })
}
