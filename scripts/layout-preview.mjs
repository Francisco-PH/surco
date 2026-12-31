/**
 * Imágenes aproximadas de las pantallas, sin navegador (happy-dom + WeasyPrint).
 * Requiere Python con weasyprint y pdftoppm (poppler). Ejemplo:
 *   npm run layout -- hoy,calendario/mes 390x844,1280x800 varios-anos dark
 * Resultado: .layout/<pantalla>-<ancho>.png. No sustituye a npm run e2e.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, unlinkSync } from 'node:fs'

const [routes = 'hoy', sizes = '390x844', scenario = 'varios-anos', theme = 'light', height = '5000'] =
  process.argv.slice(2)
const shell = process.platform === 'win32'
const run = (cmd, args, env = {}) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell, env: { ...process.env, ...env } })
  if (r.status) process.exit(r.status ?? 1)
}
mkdirSync('.layout', { recursive: true })
for (const f of readdirSync('.layout')) if (/\.(html|png|pdf)$/.test(f)) unlinkSync(`.layout/${f}`)
run('npx', ['vite', 'build', '--logLevel', 'error'])
run('npx', ['vitest', 'run', '--config', 'tools/layout/vitest.config.ts', '--reporter', 'dot'], {
  SHOTS: JSON.stringify(
    routes.split(',').map((route) => ({ name: route.replaceAll('/', '_'), route, scenario, theme })),
  ),
  SIZES: JSON.stringify(sizes.split(',').map((s) => s.split('x').map(Number))),
})
run(shell ? 'python' : 'python3', ['tools/layout/layout.py', height])
