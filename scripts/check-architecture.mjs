/** Comprueba los límites entre capas descritos en docs/architecture/overview.md. */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const src = join(root, 'src')
const posix = (p) => p.split(sep).join('/')
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))

/** Qué capas puede importar cada capa (además de sí misma). */
const LAYERS = {
  domain: [],
  data: ['domain'],
  i18n: ['domain'],
  state: ['domain', 'data', 'i18n', 'platform'],
  platform: ['domain', 'i18n', 'state'],
  ui: ['domain', 'i18n', 'state', 'platform', 'data'],
  demo: ['domain', 'data', 'state', 'platform', 'ui'],
  sw: [],
}
/** Patrones que solo pueden aparecer en ciertos lugares. */
const ONLY_IN = [
  [/\bindexedDB\b|from 'dexie'/, /^(data\/|main\.tsx$)/, 'IndexedDB y Dexie viven en src/data'],
  [
    /\b(document|window|navigator|localStorage)\b\s*[.?[]/,
    /^(?!domain\/|i18n\/|data\/)/,
    'el dominio, los textos y los datos no tocan el navegador',
  ],
  [/dangerouslySetInnerHTML|\beval\(|new Function\(/, /^$/, 'no se inyecta HTML ni código'],
  [/https?:\/\/(?!www\.w3\.org)/, /^$/, 'la app no llama a servicios externos'],
]

const errors = []
const graph = new Map()
const files = walk(src).filter((f) => /\.(ts|tsx|js)$/.test(f))
const find = (base) =>
  ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
    .map((x) => base + x)
    .find((p) => {
      try {
        return statSync(p).isFile()
      } catch {
        return false
      }
    })

for (const file of files) {
  const name = posix(relative(src, file))
  const layer = name.includes('/') ? name.split('/')[0] : null
  const code = readFileSync(file, 'utf8')
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
  const deps = []
  for (const m of bare.matchAll(/(import\s+type\s[^'"]*?from|from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const [, kind, spec] = m
    if (!spec.startsWith('.') && !spec.startsWith('@/')) {
      if (layer === 'domain') errors.push(`${name}: el dominio no usa paquetes (${spec})`)
      continue
    }
    const target = find(spec.startsWith('@/') ? join(src, spec.slice(2)) : resolve(dirname(file), spec))
    if (!target || !/\.(ts|tsx)$/.test(target)) continue
    const to = posix(relative(src, target))
    if (!kind.startsWith('import type')) deps.push(to)
    const other = to.includes('/') ? to.split('/')[0] : null
    if (layer && other && other !== layer && !LAYERS[layer]?.includes(other))
      errors.push(`${name}: la capa "${layer}" no puede importar de "${other}" (${spec})`)
    if (layer === null && other === 'demo') errors.push(`${name}: producción no importa datos de demostración`)
  }
  graph.set(name, deps)
  for (const [re, where, why] of ONLY_IN) if (re.test(bare) && !where.test(name)) errors.push(`${name}: ${why}`)
}

// Ciclos de importación.
const state = new Map()
const visit = (n, path) => {
  if (state.get(n) === 2) return
  if (state.get(n) === 1) {
    errors.push(`ciclo: ${[...path.slice(path.indexOf(n)), n].join(' > ')}`)
    return
  }
  state.set(n, 1)
  for (const d of graph.get(n) ?? []) visit(d, [...path, n])
  state.set(n, 2)
}
for (const n of graph.keys()) visit(n, [])

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Arquitectura correcta: ${files.length} archivos, sin ciclos ni cruces de capas.`)
