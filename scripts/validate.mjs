/**
 * Validación completa. Funciona igual en Windows, macOS y Linux.
 *   npm run validate            todo lo que no necesita navegador
 *   npm run validate -- --e2e   además, Playwright
 */
import { spawn } from 'node:child_process'

const run = (name, script) =>
  new Promise((done) => {
    const at = Date.now()
    let out = ''
    const p = spawn('npm', ['run', '--silent', ...script.split(' ')], { shell: process.platform === 'win32' })
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (code) => {
      console.log(`${code ? '✗' : '✓'} ${name} (${((Date.now() - at) / 1000).toFixed(1)} s)`)
      if (code) console.log(out)
      else if (script.startsWith('check:') || script === 'test')
        console.log(
          `  ${out
            .trim()
            .split('\n')
            .filter((l) => /correct|Tests|Test Files/.test(l))
            .map((l) => l.trim())
            .join('\n  ')}`,
        )
      done(code === 0)
    })
  })

const results = await Promise.all([
  run('Tipos', 'typecheck'),
  run('Reglas de código y accesibilidad', 'lint'),
  run('Formato', 'format:check'),
  run('Arquitectura', 'check:arch'),
  run('Contraste', 'check:contrast'),
  run('Documentación', 'check:docs'),
])
results.push(await run('Pruebas', 'test'))
const built = await run('Compilación', 'build')
results.push(built)
if (built) results.push(await run('Contenido de la compilación', 'check:build'))
if (process.argv.includes('--e2e')) results.push(await run('Navegador (Playwright)', 'e2e'))
else console.log('· Navegador: no se ejecutó. Usa npm run validate -- --e2e')
const ok = results.every(Boolean)
console.log(ok ? '\nTodo correcto.' : '\nHay errores.')
process.exit(ok ? 0 : 1)
