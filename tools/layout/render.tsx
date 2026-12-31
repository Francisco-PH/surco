/**
 * Fotografía aproximada de las pantallas SIN navegador: pinta la app en happy-dom con
 * datos ficticios y guarda el HTML; layout.py lo convierte a PNG con WeasyPrint.
 * Sirve para revisar maquetación donde no hay navegador. No sustituye a Playwright.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { act, fireEvent, render } from '@testing-library/react'
import { test } from 'vitest'
import { MemoryRepository } from '@/data/memoryRepository'
import { buildScenario, type Scenario } from '@/demo/scenarios'
import { toDay } from '@/domain/dates'
import { setClock, start } from '@/state/store'
import { saveSettings } from '@/state/actions'
import { App } from '@/ui/App'
import { setupRouter } from '@/ui/router'

interface Shot {
  name: string
  route: string
  scenario?: Scenario
  theme?: 'light' | 'dark'
  click?: string[]
}
const SHOTS: Shot[] = JSON.parse(process.env.SHOTS ?? '[]')
const SIZES: [number, number][] = JSON.parse(process.env.SIZES ?? '[[390,844]]')
const OUT = '.layout'
const TODAY = toDay('2026-12-30')

const css = readdirSync('dist/assets')
  .filter((f) => f.endsWith('.css'))
  .map((f) => readFileSync(`dist/assets/${f}`, 'utf8'))
  .join('\n')
const PROPS = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'opacity',
  'font-size',
  'font-weight',
  'stroke-linecap',
]

/** Evalúa las media queries de ancho y sustituye lo que WeasyPrint no entiende. */
function flatten(src: string, w: number, h: number): string {
  let out = ''
  let i = 0
  while (i < src.length) {
    const at = src.indexOf('@media', i)
    if (at < 0) {
      out += src.slice(i)
      break
    }
    out += src.slice(i, at)
    const open = src.indexOf('{', at)
    let depth = 1
    let j = open + 1
    while (depth) {
      if (src[j] === '{') depth++
      if (src[j] === '}') depth--
      j++
    }
    const q = src.slice(at + 6, open)
    const min = /min-width:\s*(\d+)/.exec(q) ?? /width>=(\d+)/.exec(q)
    const max = /max-width:\s*(\d+)/.exec(q) ?? /width<=(\d+)/.exec(q)
    if ((min || max) && (!min || w >= +min[1]!) && (!max || w <= +max[1]!)) out += src.slice(open + 1, j - 1)
    i = j
  }
  return out
    .replace(/@font-face\{[^}]*\}/g, '')
    .replace(/env\([^)]*\)/g, '0px')
    .replace(/(\d+)dvh/g, (_, n: string) => `${(+n * h) / 100}px`)
    .replace(/inset:\s*0([;}])/g, 'top:0;right:0;bottom:0;left:0$1')
    .replace(/inset:auto auto 0 0/g, 'bottom:0;left:0')
}

for (const [w, h] of SIZES)
  for (const s of SHOTS)
    test(`${s.name} ${w}`, async () => {
      mkdirSync(OUT, { recursive: true })
      Object.assign(window, { innerWidth: w, innerHeight: h })
      window.happyDOM?.setViewport?.({ width: w, height: h })
      const panel = w < 700 ? w - 68 : w < 900 ? w - 92 : (Math.min(1160, w - (w < 1200 ? 92 : 224)) - 72 - 32) / 2 - 36
      globalThis.ResizeObserver = class {
        constructor(private f: ResizeObserverCallback) {}
        observe() {
          act(() => this.f([{ contentRect: { width: panel } } as ResizeObserverEntry], this as never))
        }
        disconnect() {}
        unobserve() {}
      } as never
      setClock(() => TODAY * 864e5 + 18 * 36e5)
      setupRouter('memory', s.route)
      const style = document.createElement('style')
      style.textContent = flatten(css, w, h)
      document.head.append(style)
      const host = document.createElement('div')
      host.id = 'app'
      document.body.replaceChildren(host)
      render(<App />, { container: host })
      await act(async () => {
        await start(new MemoryRepository(buildScenario(s.scenario ?? 'varios-anos', TODAY)))
        if (s.scenario !== 'nuevo' || s.route !== '')
          await saveSettings({ theme: s.theme ?? 'light', timeZone: 'America/Mexico_City' })
      })
      for (let k = 0; k < 8; k++) await act(() => new Promise((r) => setTimeout(r, 25)))
      for (const sel of s.click ?? []) {
        const el = sel.startsWith('text:')
          ? [...document.querySelectorAll('button,summary')].find((b) => b.textContent!.trim().startsWith(sel.slice(5)))
          : document.querySelector(sel)
        if (!el) throw new Error(`No existe ${sel}`)
        await act(async () => {
          fireEvent.click(el)
          await new Promise((r) => setTimeout(r, 60))
        })
      }
      for (const svg of document.querySelectorAll('svg')) {
        for (const el of [svg, ...svg.querySelectorAll('*')]) {
          const c = getComputedStyle(el as Element)
          for (const p of PROPS) {
            const v = c.getPropertyValue(p)
            if (v && v !== 'auto' && !(p === 'opacity' && v === '1'))
              (el as Element).setAttribute(p, v === 'currentColor' || v === 'currentcolor' ? c.color : v)
          }
          for (const p of ['fill', 'stroke'])
            if (/currentcolor/i.test((el as Element).getAttribute(p) ?? '')) (el as Element).setAttribute(p, c.color)
        }
      }
      for (const d of document.querySelectorAll('details:not([open])'))
        for (const c of [...d.children]) if (c.tagName !== 'SUMMARY') c.remove()
      for (const el of document.querySelectorAll('input,textarea'))
        el.setAttribute('value', (el as HTMLInputElement).value)
      const attrs = [...document.documentElement.attributes].map((a) => `${a.name}="${a.value}"`).join(' ')
      writeFileSync(
        `${OUT}/${s.name}-${w}.html`,
        `<!doctype html><html ${attrs}><head><meta charset="utf-8"><style>${flatten(css, w, h)}</style></head><body>${document.body.innerHTML}</body></html>`,
      )
      style.remove()
    })
