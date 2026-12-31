import { furrow, rosette, sealLayers } from './geometry'
import { t } from '@/i18n'
import { deliver, type Delivery } from '@/platform/files'
import { toast } from '@/state/store'

export interface CardData {
  habit: string
  title: string
  date: string
  n: number
  weight: 1 | 2 | 3
  label: string
}
const INK = '#f4f7f2'
const GOLD = '#f0b93a'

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

/** Dibuja en el dispositivo una tarjeta de 1080 × 1350. No se envía nada a ningún servidor. */
async function draw(c: CardData): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  await document.fonts?.ready
  ctx.fillStyle = '#0b4144'
  ctx.fillRect(0, 0, 1080, 1350)
  ctx.save()
  ctx.translate(0, 930)
  ctx.scale(2.7, 2.7)
  for (let i = 0; i < 9; i++) {
    const p = new Path2D(furrow(i, 9).d)
    ctx.lineWidth = 3 + i * 0.5
    ctx.strokeStyle = i < 5 ? '#2f6d6e' : GOLD
    ctx.stroke(p)
  }
  ctx.restore()
  ctx.save()
  ctx.translate(540, 400)
  ctx.scale(5, 5)
  ctx.fillStyle = '#0f5256'
  ctx.beginPath()
  ctx.arc(0, 0, 48, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = GOLD
  ctx.lineWidth = 0.8
  ctx.stroke()
  for (let i = 0; i < sealLayers(c.weight); i++) ctx.stroke(new Path2D(rosette(c.n, i, 47)))
  ctx.beginPath()
  ctx.arc(0, 0, 21, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = GOLD
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${c.label.length > 3 ? 15 : 22}px "Familjen Grotesk Variable", sans-serif`
  ctx.fillText(c.label, 0, 1)
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.fillStyle = INK
  ctx.font = '600 76px "Familjen Grotesk Variable", sans-serif'
  let y = 770
  for (const l of lines(ctx, c.title, 920)) {
    ctx.fillText(l, 540, y)
    y += 84
  }
  ctx.fillStyle = '#b9d2cd'
  ctx.font = '500 40px "Instrument Sans Variable", sans-serif'
  ctx.fillText(lines(ctx, `${c.habit} · ${c.date}`, 940)[0]!, 540, y + 4)
  ctx.fillStyle = INK
  ctx.font = '600 40px "Familjen Grotesk Variable", sans-serif'
  ctx.fillText('Surco', 540, 1296)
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
