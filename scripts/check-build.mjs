/** Revisa dist/: tamaños, PWA completa y ninguna llamada a otros servidores. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = resolve(import.meta.dirname, '../dist')
const errors = []
const need = (ok, text) => ok || errors.push(text)
if (!existsSync(join(dist, 'index.html'))) {
  console.error('Falta dist/. Ejecuta: npm run build')
  process.exit(1)
}
const read = (f) => readFileSync(join(dist, f))
const kb = (n) => Math.round(n / 102.4) / 10
const gz = (f) => kb(gzipSync(read(f)).length)

const html = read('index.html').toString()
const entry = /src="\.?\/?([^"]*index-[^"]+\.js)"/.exec(html)?.[1]
const css = /href="\.?\/?([^"]*\.css)"/.exec(html)?.[1]
need(entry && css, 'index.html no enlaza el JS o el CSS')
need(html.includes('Content-Security-Policy'), 'index.html perdió la política de contenido')

// Presupuestos (kB con gzip).
const assets = readdirSync(join(dist, 'assets'))
const js = assets.filter((f) => f.endsWith('.js'))
const size = {
  inicial: gz(entry),
  js: js.reduce((a, f) => a + gz(`assets/${f}`), 0),
  css: gz(css),
  fuentes: assets.filter((f) => f.endsWith('.woff2')).reduce((a, f) => a + kb(read(`assets/${f}`).length), 0),
}
const LIMIT = { inicial: 170, js: 260, css: 14, fuentes: 60 }
for (const [k, max] of Object.entries(LIMIT))
  need(size[k] <= max, `${k}: ${size[k]} kB supera el presupuesto de ${max} kB`)

// PWA.
const manifest = JSON.parse(read('manifest.webmanifest'))
for (const i of manifest.icons) {
  need(existsSync(join(dist, i.src)), `falta el icono ${i.src}`)
  if (i.type === 'image/png') {
    const b = read(i.src)
    need(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` === i.sizes, `${i.src} no mide ${i.sizes}`)
  }
}
need(
  manifest.icons.some((i) => i.purpose === 'maskable'),
  'falta un icono maskable',
)
const sw = read('sw.js').toString()
need(!sw.includes('__FILES__') && !sw.includes("'__VERSION__'"), 'sw.js conserva marcadores sin sustituir')
const listed = new Set(JSON.parse(/const FILES = (\[.*?\])/s.exec(sw)?.[1] ?? '[]'))
const walk = (d, p = '') =>
  readdirSync(join(d, p), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(d, `${p}${e.name}/`) : [`${p}${e.name}`],
  )
for (const f of walk(dist)) if (f !== 'sw.js') need(listed.has(f), `sw.js no guarda ${f}`)
for (const f of listed) need(existsSync(join(dist, f)), `sw.js pide un archivo que no existe: ${f}`)

// Privacidad y separación de datos ficticios.
const all = [html, ...js.map((f) => read(`assets/${f}`).toString())].join('\n')
const urls = [...new Set([...all.matchAll(/https?:\/\/[\w.-]+/g)].map((m) => m[0]))]
const known = /^https?:\/\/(www\.w3\.org|react\.dev|reactjs\.org|bit\.ly|dexie\.org|github\.com|tinyurl\.com)/
need(
  urls.every((u) => known.test(u)),
  `direcciones externas inesperadas: ${urls.filter((u) => !known.test(u)).join(', ')}`,
)
need(!/demo-\d-|varios-anos/.test(all), 'la compilación contiene datos de demostración')

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(
  `Compilación correcta. gzip: inicial ${size.inicial} kB, todo el JS ${size.js.toFixed(1)} kB, CSS ${size.css} kB; fuentes ${size.fuentes.toFixed(1)} kB. ${listed.size} archivos sin conexión.`,
)
