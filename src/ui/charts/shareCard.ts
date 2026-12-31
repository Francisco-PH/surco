import { t } from '@/i18n'
import { deliver, type Delivery } from '@/platform/files'
import { toast } from '@/state/store'
import { rowOf, type Look } from '../art/cast'
import sheet from '../art/personajes.png'
import { LAND, pattern, RIDGES, STARS } from '../art/pixels'
import { labelSize } from './Seal'

export interface CardData {
  habit: string
  title: string
  date: string
  n: number
  weight: 1 | 2 | 3
  label: string
  /** Hábito cuyo personaje sale en la tarjeta. Sin él, sale Brío. */
  look?: Look
}
const INK = '#1b1836'
const LABEL = { 1: ['#dfe6ff', '#2743d9'], 2: ['#ffe3cc', '#c24600'], 3: ['#fff0b8', '#8a5a00'] } as const

/** Ajusta el texto en líneas dentro del ancho disponible. */
function lines(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = []
  let line = ''
  for (const w of text.split(' ')) {
    const next = line ? `${line} ${w}` : w
    if (ctx.measureText(next).width > max && line) {
      out.push(line)
      line = w
    } else line = next
  }
  out.push(line)
  return out.slice(0, 3)
}
const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image()
    img.onload = () => done(img)
    img.onerror = () => done(null)
    img.src = src
  })

/** Dibuja en el dispositivo una tarjeta de 1080 × 1350. No se envía nada a ningún servidor. */
async function draw(c: CardData): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  await document.fonts?.ready
  const hero = await load(sheet)
  ctx.imageSmoothingEnabled = false
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  box(0, 0, 1080, 1350, '#221e55')
  // Paisaje nocturno: el mismo de la app, a 9 pixeles por punto.
  const S = 9
  for (const [x, y] of STARS) box(((x * 37) % 120) * S, (4 + ((y * 5) % 74)) * S, S, S, '#fff6cf')
  ctx.save()
  ctx.translate(540 - (LAND.w / 2) * S, 1350 - (LAND.h + 14) * S)
  ctx.scale(S, S)
  for (const [d, color] of [
    [RIDGES.far, '#352f78'],
    [RIDGES.mid, '#463c8c'],
    [RIDGES.cacti, '#1d3a52'],
    [RIDGES.near, '#6a5bb0'],
  ] as const) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(d))
  }
  ctx.restore()
  box(0, 1350 - 15 * S, 1080, 15 * S, '#6a5bb0')
  // Cartucho del logro.
  const [paper, tone] = LABEL[c.weight]
  ctx.save()
  ctx.translate(330, 90)
  ctx.scale(4.2, 4.2)
  ctx.fillStyle = '#a7a4c6'
  ctx.fill(new Path2D('M8 6h3v-3h78v3h3v80h-10v11h-64v-11h-10z'))
  box(17, 12, 66, 64, paper)
  for (const [x, y] of pattern(c.n)) box(17 + x * 6, 14 + y * 6, 6, 6, tone)
  ctx.fillStyle = INK
  ctx.textAlign = 'center'
  ctx.font = `400 ${labelSize(c.label)}px "Jersey 10", sans-serif`
  ctx.fillText(c.label, 50, 71)
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.font = '400 116px "Jersey 10", sans-serif'
  let y = 640
  for (const l of lines(ctx, c.title, 960)) {
    ctx.fillText(l, 540, y)
    y += 98
  }
  ctx.fillStyle = '#cfcbf2'
  ctx.font = '500 38px "Rubik Variable", sans-serif'
  ctx.fillText(lines(ctx, `${c.habit} · ${c.date}`, 960)[0]!, 540, y - 24)
  // Personaje festejando: cuadro 7 de su fila.
  if (hero) ctx.drawImage(hero, 6 * 24, (c.look ? rowOf(c.look) : 0) * 29, 24, 29, 396, 1350 - 13 * S - 348, 288, 348)
  ctx.fillStyle = INK
  ctx.font = '400 64px "Jersey 10", sans-serif'
  ctx.fillText('Surco', 540, 1318)
  return new Promise((r) => canvas.toBlob(r, 'image/png'))
}

/** Crea la tarjeta, la comparte o descarga, y cuenta qué pasó. */
export async function shareCard(c: CardData): Promise<void> {
  let result: Delivery | 'failed' = 'failed'
  try {
    const blob = await draw(c)
    if (blob) result = await deliver(blob, 'surco-logro.png')
  } catch {
    /* se avisa abajo */
  }
  if (result === 'downloaded') toast(t('Tarjeta guardada en tus descargas'))
  if (result === 'failed') toast(t('No se pudo crear la tarjeta en este navegador'), { tone: 'error' })
}
