import { clamp } from '@/domain/dates'

export interface Cubic {
  d: string
  length: number
}
type P = [number, number]

const bez = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}
const r1 = (n: number) => Math.round(n * 10) / 10

function cubic(p: [P, P, P, P]): Cubic {
  let length = 0
  let px = p[0][0]
  let py = p[0][1]
  for (let i = 1; i <= 24; i++) {
    const x = bez(p[0][0], p[1][0], p[2][0], p[3][0], i / 24)
    const y = bez(p[0][1], p[1][1], p[2][1], p[3][1], i / 24)
    length += Math.hypot(x - px, y - py)
    px = x
    py = y
  }
  const s = p.map((q) => `${r1(q[0])} ${r1(q[1])}`)
  return { d: `M${s[0]}C${s[1]} ${s[2]} ${s[3]}`, length }
}

/** Surco i de n: líneas que se abren hacia el frente, como un campo en perspectiva. */
export function furrow(i: number, n: number, w = 400, h = 150): Cubic {
  const t = n < 2 ? 0.55 : i / (n - 1)
  const y = 24 + (h - 46) * t ** 1.12
  const swell = 20 - 7 * t
  return cubic([
    [-8, y + 9],
    [w * 0.27, y - swell],
    [w * 0.6, y + swell],
    [w + 8, y - 9],
  ])
}
/** Grosor del surco: crece con la racha (profundidad), sin pasar de 9. */
export const furrowDepth = (streak: number) => 3 + clamp(Math.log2(Math.max(0, streak) + 1), 0, 6)

/** Curva en S entre dos hitos del recorrido. */
export const wind = (x1: number, y1: number, x2: number, y2: number): Cubic => {
  const m = (y1 + y2) / 2
  return cubic([
    [x1, y1],
    [x1, m],
    [x2, m],
    [x2, y2],
  ])
}

const seals = new Map<string, string>()
/**
 * Sello del hito: roseta tipo guilloché determinada por el umbral. Cuanto mayor el
 * hito, más pétalos y vueltas. El mismo número produce siempre el mismo dibujo.
 */
export function rosette(n: number, layer: number, radius: number): string {
  const key = `${n}:${layer}:${radius}`
  const hit = seals.get(key)
  if (hit) return hit
  const level = Math.floor(Math.log2(n + 1))
  const petals = 5 + ((n * 7 + layer * 3) % 5) + Math.min(9, level)
  const inner = 0.66 - layer * 0.07
  const wave = 0.13 + ((n >> layer) % 3) * 0.02
  const steps = Math.min(180, petals * 12)
  let d = ''
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2 + layer * 0.35
    const r = radius * (inner + wave * Math.cos(petals * a) + 0.05 * Math.sin((petals + 3 + layer) * a))
    d += `${i ? 'L' : 'M'}${r1(Math.cos(a) * r)} ${r1(Math.sin(a) * r)}`
  }
  d += 'Z'
  seals.set(key, d)
  return d
}
export const sealLayers = (weight: number) => 1 + weight
