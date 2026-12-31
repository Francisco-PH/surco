/** Contraste WCAG 2.2 de los pares de color que usa la interfaz, en claro y oscuro. */
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/ui/styles/tokens.css', import.meta.url), 'utf8')
const block = (sel) => {
  const at = css.indexOf(`${sel} {`)
  return Object.fromEntries(
    [...css.slice(at, css.indexOf('}', at)).matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]),
  )
}
const light = block(':root')
const themes = { claro: light, oscuro: { ...light, ...block(":root[data-theme='dark']") } }
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
const TEXT = 4.5
const GRAPHIC = 3
const COLORS = ['anil', 'barro', 'petroleo', 'maiz', 'jamaica', 'nopal', 'bugambilia', 'grana']
/** [primer plano, fondo, mínimo] */
const PAIRS = [
  ...['bg', 'surface', 'sunken'].flatMap((b) => ['ink', 'ink-2', 'ink-3'].map((f) => [f, b, TEXT])),
  ...['bg', 'surface', 'brand-soft'].map((b) => ['brand', b, TEXT]),
  ['brand-ink', 'brand', TEXT],
  ['field-ink', 'field', TEXT],
  ['field-ink', 'field-2', TEXT],
  ['field-ink-2', 'field', TEXT],
  ['furrow-on', 'field', TEXT],
  ['gold', 'surface', TEXT],
  ['gold', 'gold-soft', TEXT],
  ['bad', 'surface', TEXT],
  ['bad', 'bad-soft', TEXT],
  ['line-strong', 'surface', GRAPHIC],
  ['i-ink-low', 'i0', TEXT],
  ['i-ink-low', 'i1', TEXT],
  ['i-ink-low', 'i2', TEXT],
  ['i-ink-high', 'i3', TEXT],
  ['i-ink-high', 'i4', TEXT],
  ...COLORS.flatMap((c) => [
    [`c-${c}`, 'surface', GRAPHIC],
    [`c-${c}`, `s-${c}`, GRAPHIC],
    ['on-color', `c-${c}`, GRAPHIC],
    ['ink', `s-${c}`, TEXT],
  ]),
]
let bad = 0
let lowest = { r: 99 }
for (const [theme, v] of Object.entries(themes))
  for (const [f, b, min] of PAIRS) {
    const r = ratio(v[f], v[b])
    if (r / min < lowest.r)
      lowest = { r: r / min, text: `${f} sobre ${b} (${theme}) ${r.toFixed(2)}:1, mínimo ${min.toFixed(1)}` }
    if (r < min) {
      bad++
      console.error(`${theme}: ${f} sobre ${b} = ${r.toFixed(2)}:1 (mínimo ${min})`)
    }
  }
if (bad) process.exit(1)
console.log(`Contraste correcto: ${PAIRS.length * 2} pares. El más justo: ${lowest.text}.`)
