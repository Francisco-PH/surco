import { expect, test } from '@playwright/test'
import { importar, ir } from './ayuda'

/** Mediciones en un navegador real. Se imprimen y se vigilan con márgenes amplios. */
test('carga, estabilidad y respuesta al toque', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Solo Chromium expone estas métricas')
  // Con el reloj real: el simulado de ayuda.ts alteraría las mediciones.
  await page.goto('./')
  await page.getByRole('button', { name: 'Omitir' }).click()
  await importar(page, 'e2e/datos/un-mes.json')
  await ir(page, 'hoy')
  await page.reload()
  await page.locator('.habit-row').first().waitFor()
  await page.waitForTimeout(600)
  const vitals = await page.evaluate(
    () =>
      new Promise<{ lcp: number; cls: number }>((done) => {
        let lcp = 0
        let cls = 0
        new PerformanceObserver((l) => l.getEntries().forEach((e) => (lcp = e.startTime))).observe({
          type: 'largest-contentful-paint',
          buffered: true,
        })
        new PerformanceObserver((l) =>
          l.getEntries().forEach((e) => {
            const s = e as unknown as { value: number; hadRecentInput: boolean }
            if (!s.hadRecentInput) cls += s.value
          }),
        ).observe({ type: 'layout-shift', buffered: true })
        requestAnimationFrame(() => requestAnimationFrame(() => done({ lcp, cls })))
      }),
  )
  const boton = page.getByRole('button', { name: /^(Sumar|Marcar) / }).first()
  await boton.evaluate((b) => {
    ;(window as unknown as { t: Promise<number> }).t = new Promise((done) =>
      b.addEventListener(
        'click',
        () => {
          const t0 = performance.now()
          requestAnimationFrame(() => setTimeout(() => done(performance.now() - t0)))
        },
        { once: true, capture: true },
      ),
    )
  })
  await boton.click()
  const toque = await page.evaluate(() => (window as unknown as { t: Promise<number> }).t)
  console.log(
    `[medición ${test.info().project.name}] LCP ${vitals.lcp.toFixed(0)} ms, CLS ${vitals.cls.toFixed(3)}, del toque al repintado ${toque.toFixed(0)} ms`,
  )
  expect(vitals.lcp).toBeLessThan(2500)
  expect(vitals.cls).toBeLessThan(0.1)
  expect(toque).toBeLessThan(200)
})
