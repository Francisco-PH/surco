/** Documentación: archivos obligatorios, enlaces internos válidos y sin restos de plantilla. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const errors = []
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))
const files = [
  ...['AGENTS.md', 'memory.md', 'README.md', 'CHANGELOG.md', 'CLAUDE.md'].map((f) => join(root, f)),
  ...walk(join(root, 'docs')).filter((f) => f.endsWith('.md')),
]
for (const f of files) {
  const name = relative(root, f)
  if (!existsSync(f)) {
    errors.push(`falta ${name}`)
    continue
  }
  const text = readFileSync(f, 'utf8')
  if (text.trim().length < 80) errors.push(`${name} está casi vacío`)
  if (/\b(TODO|TBD|FIXME|LOREM IPSUM)\b/.test(text)) errors.push(`${name} tiene texto pendiente`)
  for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(link)) continue
    if (!existsSync(resolve(dirname(f), link.split('#')[0]))) errors.push(`${name}: enlace roto a ${link}`)
  }
}
const scripts = Object.keys(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts)
for (const f of files.filter(existsSync))
  for (const [, s] of readFileSync(f, 'utf8').matchAll(/npm run ([\w:]+)/g))
    if (!scripts.includes(s)) errors.push(`${relative(root, f)}: no existe el comando npm run ${s}`)

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Documentación correcta: ${files.length} archivos, enlaces y comandos válidos.`)
