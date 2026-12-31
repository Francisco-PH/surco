import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, expect, it } from 'vitest'

/** Compila de verdad y arranca el resultado: detecta fallas que solo aparecen al empaquetar. */
let dir = ''
const build = (config: string) => {
  dir = mkdtempSync(resolve('node_modules/.surco-'))
  const r = spawnSync(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'build', '--config', config, '--outDir', dir, '--logLevel', 'error'],
    { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production' } },
  )
  expect(r.status, r.stderr).toBe(0)
}
const run = (file: string) => import(/* @vite-ignore */ pathToFileURL(file).href)
const until = async (text: string) => {
  for (let i = 0; i < 100 && !document.body.textContent?.includes(text); i++)
    await new Promise((r) => setTimeout(r, 50))
  expect(document.body.textContent).toContain(text)
}
afterEach(() => rmSync(dir, { recursive: true, force: true }))

it('la compilación de producción arranca limpia', async () => {
  build('vite.config.ts')
  document.body.innerHTML = '<div id="app"></div>'
  const html = readFileSync(join(dir, 'index.html'), 'utf8')
  await run(join(dir, /src="\.\/(assets\/index-[^"]+)"/.exec(html)![1]!))
  await until('Lo que repites deja huella')
  expect(readdirSync(dir)).toContain('sw.js')
})

it('la vista previa de un solo archivo arranca y navega', async () => {
  build('vite.demo.config.ts')
  const html = readFileSync(join(dir, 'demo.html'), 'utf8')
  const code = /<script type="module">([\s\S]*)<\/script>\s*<\/body>/.exec(html)![1]!
  writeFileSync(join(dir, 'demo.mjs'), code.replaceAll('<\\/script', '</script'))
  document.body.innerHTML = '<div id="barra"></div><div id="app"></div>'
  await run(join(dir, 'demo.mjs'))
  await until('Vista previa con datos ficticios')
  await until('cumplidos')
  for (const [link, text] of [
    ['Hábitos', 'Biblioteca de hábitos'],
    ['Calendario', 'Temporalidad'],
    ['Estadísticas', 'Lo que muestran tus datos'],
    ['Logros', 'Recorridos'],
  ] as const) {
    const a = [...document.querySelectorAll('nav a')].find((x) => x.textContent === link) as HTMLElement
    a.click()
    for (let i = 0; i < 100 && !document.body.innerHTML.includes(text); i++) await new Promise((r) => setTimeout(r, 50))
    expect(document.body.innerHTML).toContain(text)
  }
})
