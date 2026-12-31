/** Geometría en pixeles: paisaje, cartuchos y caminos. Todo se calcula, nada se descarga. */

/** Ancho del paisaje en pixeles de dibujo. Cada uno se pinta de 4 × 4. */
export const LAND = { w: 400, h: 60, scale: 4 }

/** Silueta escalonada: una columna por pixel, unida mientras no cambie la altura. */
function ridge(height: (x: number) => number): string {
  let d = `M0 ${LAND.h}V${Math.round(height(0))}`
  let last = Math.round(height(0))
  for (let x = 1; x < LAND.w; x++) {
    const y = Math.round(height(x))
    if (y !== last) d += `H${x}V${y}`
    last = y
  }
  return `${d}H${LAND.w}V${LAND.h}Z`
}
const saguaro = (x: number, y: number, h: number) =>
  `M${x} ${y}V${y - h}h1v-1h1v1h1V${y}zM${x - 3} ${y - h + 3}h2v3h1v2h-2v-1h-1zM${x + 4} ${y - h + 6}v-4h2v5h-1v1h-2v-2z`

const M = LAND.w / 2
const near = (x: number) => 50 - 1.4 * Math.sin(x / 15 + 0.7)
export const RIDGES = {
  far: ridge((x) => 41 - 8 * Math.abs(Math.sin((x - M) / 17 + 0.6)) - 2 * Math.abs(Math.sin(x / 6))),
  mid: ridge((x) => 46 - 4 * Math.sin((x - M) / 21 + 2.4) - 1.2 * Math.sin(x / 7)),
  near: ridge(near),
  /** Cerca del centro para que en un teléfono también se vean. */
  cacti: [
    [-46, 13],
    [43, 10],
    [16, 6],
    [-108, 9],
    [92, 13],
    [138, 7],
    [-160, 12],
    [178, 10],
  ]
    .map(([dx = 0, h = 0]) => saguaro(M + dx, Math.round(near(M + dx)), h))
    .join(''),
}
/**
 * Estrellas, medidas desde el centro. Las 30 columnas junto al centro quedan detrás del título en pantallas
 * angostas: solo salen en las anchas. A la izquierda no hay, porque ahí siempre va el texto.
 */
export const NARROW = M + 30
export const STARS = [
  [-19, 7],
  [-11, 22],
  [-3, 13],
  [6, 4],
  [13, 26],
  [22, 16],
  [31, 24],
  [39, 27],
  [47, 21],
  [46, 5],
  [55, 12],
  [61, 27],
  [68, 4],
  [77, 19],
  [83, 9],
  [94, 25],
  [99, 14],
  [109, 6],
  [116, 21],
  [127, 11],
  [139, 24],
  [146, 5],
  [158, 17],
  [171, 9],
  [183, 23],
  [192, 13],
].map(([dx = 0, y = 0]) => [M + dx, y] as const)

export type Hour = 'alba' | 'dia' | 'tarde' | 'noche'
export function hourOf(minutes: number): Hour {
  const h = minutes / 60
  return h < 5.5 || h >= 19.5 ? 'noche' : h < 9 ? 'alba' : h < 17 ? 'dia' : 'tarde'
}
/** Dónde va el sol: sube desde el centro y baja hacia la derecha a lo largo del día. */
export function sunAt(minutes: number): [number, number] {
  const p = Math.min(1, Math.max(0, (minutes / 60 - 5.5) / 14))
  return [M + Math.round(10 + p * 28), Math.round(33 - 17 * Math.sin(p * Math.PI))]
}

/** Dibujo del cartucho: 11 × 4 casillas simétricas decididas por el número. El mismo hito da siempre el mismo. */
export function pattern(n: number): [number, number][] {
  const out: [number, number][] = []
  let seed = (Math.round(n) * 2654435761 + 97) >>> 0
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 6; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      if (seed >>> 31) {
        out.push([x, y])
        if (x < 5) out.push([10 - x, y])
      }
    }
  return out
}

/** Paso k de un tramo del recorrido: baja parejo y cruza de lado a lado con una curva suave. */
export function step(x1: number, y1: number, x2: number, y2: number, k: number): [number, number] {
  const s = k * k * (3 - 2 * k)
  return [Math.round(x1 + (x2 - x1) * s), Math.round(y1 + (y2 - y1) * k)]
}
