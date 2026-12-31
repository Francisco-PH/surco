import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
const root = import.meta.dirname

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  )

/** Genera sw.js con la lista exacta de archivos y una versión que depende de su contenido. */
function serviceWorker(): Plugin {
  let out = ''
  return {
    name: 'surco-service-worker',
    apply: 'build',
    configResolved(c) {
      out = resolve(c.root, c.build.outDir)
    },
    closeBundle() {
      const files = walk(out).filter((f) => !f.endsWith('sw.js') && !f.endsWith('.map'))
      const hash = createHash('sha256')
      for (const f of files.sort()) hash.update(relative(out, f)).update(readFileSync(f))
      const list = files.map((f) => relative(out, f).split(sep).join('/'))
      const code = readFileSync(join(root, 'src/sw/sw.js'), 'utf8')
        .replace("= '__VERSION__'", () => '= ' + JSON.stringify(`${pkg.version}-${hash.digest('hex').slice(0, 10)}`))
        .replace('= __FILES__', () => `= ${JSON.stringify(list)}`)
      writeFileSync(join(out, 'sw.js'), code)
    },
  }
}

export default defineConfig({
  // Rutas relativas: la misma compilación sirve en la raíz o en cualquier subcarpeta.
  base: process.env.BASE_PATH ?? './',
  resolve: { alias: { '@': join(root, 'src') } },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_ID__: JSON.stringify(process.env.BUILD_ID ?? 'local'),
  },
  plugins: [react(), serviceWorker()],
  build: { target: ['es2022', 'safari16.4'], cssCodeSplit: false, assetsInlineLimit: 0 },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    testTimeout: 30000,
    env: { DEBUG_PRINT_LIMIT: '0' },
    pool: 'forks',
  },
} as Parameters<typeof defineConfig>[0])
