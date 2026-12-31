import { expect, test } from '@playwright/test'
import { importar, ir, omitirBienvenida } from './ayuda'

/** Capturas en test-results/pantallas y comprobación de desbordes y accesibilidad en los siete tamaños. */
const TAMANOS = [
  [360, 800],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const
// Solo aquí: permite inyectar axe pese a la política de contenido estricta.
test.use({ bypassCSP: true })

const RUTAS = {
  hoy: 'hoy',
  habitos: 'habitos',
  formulario: 'nuevo',
  biblioteca: 'biblioteca',
  semana: 'calendario/semana',
  mes: 'calendario/mes',
  ano: 'calendario/ano',
  estadisticas: 'estadisticas',
  logros: 'logros',
  resumen: 'resumen/mes/2026-12-30',
  ajustes: 'ajustes',
  datos: 'ajustes/datos',
}

for (const [width, height] of TAMANOS)
  for (const tema of ['light', 'dark'] as const)
    test(`${width}x${height} ${tema}`, async ({ page }) => {
      test.setTimeout(120000)
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' })
      await omitirBienvenida(page)
      await importar(page, 'e2e/datos/un-mes.json')
      await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
      for (const [nombre, ruta] of Object.entries(RUTAS)) {
        await ir(page, ruta)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await page.screenshot({ path: `test-results/pantallas/${width}-${tema}-${nombre}.png`, fullPage: true })
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        expect(sobra, `${nombre} se desborda a lo ancho`).toBeLessThanOrEqual(0)
        const fallas = await page.evaluate(async () => {
          const axe = (
            window as unknown as {
              axe?: {
                run: (
                  o: object,
                ) => Promise<{ violations: { id: string; nodes: { html: string; failureSummary: string }[] }[] }>
              }
            }
          ).axe
          if (!axe) return ['axe no cargó']
          const r = await axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })
          return r.violations.flatMap((v) =>
            v.nodes.slice(0, 4).map((n) => `${v.id}: ${n.html.slice(0, 160)} | ${n.failureSummary.slice(0, 260)}`),
          )
        })
        expect.soft(fallas, `${nombre} ${tema}`).toEqual([])
      }
    })
