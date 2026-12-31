import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { abrir, crearHabito, importar, ir, omitirBienvenida } from './ayuda'

const DATOS = 'e2e/datos/un-mes.json'

test('primera apertura, bienvenida y persistencia al recargar', async ({ page }) => {
  await abrir(page)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lo que repites deja huella')
  await page.getByLabel(/¿Cómo te llamas\?/).fill('Alex')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('button', { name: /^Beber agua/ }).click()
  await page.getByRole('button', { name: 'Empezar con 1 hábito' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Alex')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Alex')
  await expect(page.getByText('Beber agua')).toBeVisible()
})

test('crear hábito diario, registrar y deshacer', async ({ page }) => {
  await omitirBienvenida(page)
  await crearHabito(page, 'Tender la cama')
  await crearHabito(page, 'Leer')
  await page.getByRole('button', { name: 'Marcar Leer como cumplido' }).click()
  await expect(page.getByRole('button', { name: 'Leer: cumplido. Quitar registro' })).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByRole('button', { name: 'Marcar Leer como cumplido' })).toBeVisible()
})

test('crear hábito semanal', async ({ page }) => {
  await omitirBienvenida(page)
  await ir(page, 'nuevo')
  await page.getByLabel('Nombre').fill('Entrenar')
  await page.getByRole('radio', { name: 'Veces por semana' }).click()
  await page.getByRole('button', { name: 'Crear hábito' }).click()
  await expect(page.getByText('0 de 3 esta semana')).toBeVisible()
})

test('crear hábito cuantitativo, avance parcial y edición del registro', async ({ page }) => {
  await omitirBienvenida(page)
  await ir(page, 'nuevo')
  await page.getByLabel('Nombre').fill('Agua')
  await page.getByRole('radio', { name: /Cantidad/ }).click()
  await page.getByRole('button', { name: 'Crear hábito' }).click()
  await page.getByRole('button', { name: 'Sumar 1 vaso a Agua' }).click()
  await expect(page.getByText('1 de 8 vasos')).toBeVisible()
  await page.getByRole('button', { name: /^Abrir registro de Agua/ }).click()
  const hoja = page.getByRole('dialog')
  await hoja.getByLabel(/Cantidad exacta/).fill('5')
  await hoja.getByRole('button', { name: 'Fijar' }).click()
  await expect(hoja).toContainText('En curso')
  await page.keyboard.press('Escape')
  await expect(page.getByText('5 de 8 vasos')).toBeVisible()
})

test('calendario en sus siete temporalidades y estadísticas', async ({ page }) => {
  await omitirBienvenida(page)
  await importar(page, DATOS)
  await ir(page, 'calendario')
  for (const v of ['Día', 'Semana', 'Mes', 'Trimestre', 'Semestre', 'Año', 'Historial']) {
    await page.getByRole('radio', { name: v, exact: true }).click()
    await expect(page.getByRole('radio', { name: v, exact: true })).toBeChecked()
  }
  await ir(page, 'estadisticas')
  await expect(page.getByRole('heading', { name: 'Lo que muestran tus datos' })).toBeVisible()
})

test('desbloquear un hito con historial controlado', async ({ page }) => {
  await omitirBienvenida(page)
  await crearHabito(page, 'Leer')
  await page.getByRole('button', { name: 'Marcar Leer como cumplido' }).click()
  await expect(page.getByRole('dialog')).toContainText('Equipo completo')
  await page.getByRole('button', { name: 'Cerrar el día' }).click()
  await ir(page, 'logros/generales')
  await expect(page.getByText('Primer', { exact: false }).first()).toBeVisible()
})

test('archivar y restaurar', async ({ page }) => {
  await omitirBienvenida(page)
  await crearHabito(page, 'Leer')
  await page.getByRole('button', { name: /^Abrir registro de Leer/ }).click()
  await page.getByRole('button', { name: 'Ver el recorrido completo' }).click()
  await page.getByRole('button', { name: 'Más acciones' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Archivar/ })
    .click()
  await expect(page.getByText(/Archivado desde/)).toBeVisible()
  await page.getByRole('button', { name: 'Restaurar' }).click()
  await ir(page, 'hoy')
  await expect(page.getByRole('button', { name: 'Marcar Leer como cumplido' })).toBeVisible()
})

test('exportar, borrar todo y restaurar', async ({ page }) => {
  await omitirBienvenida(page)
  await crearHabito(page, 'Leer')
  // Fuerza la descarga: en móviles se usaría la hoja de compartir del sistema.
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }))
  await ir(page, 'ajustes/datos')
  const descarga = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar respaldo completo' }).click()
  const archivo = await (await descarga).path()
  expect(JSON.parse(await readFile(archivo, 'utf8')).counts.habits).toBe(1)
  await page.getByRole('button', { name: 'Borrar todos los datos' }).click()
  await page.getByLabel(/Escribe BORRAR/).fill('BORRAR')
  await page.getByRole('button', { name: 'Borrar todo', exact: true }).click()
  await page.getByRole('button', { name: 'Omitir' }).click()
  await importar(page, archivo)
  await ir(page, 'hoy')
  await expect(page.getByText('Leer')).toBeVisible()
})

test('sin conexión: abre, registra y conserva', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright no simula service workers sin red en WebKit')
  await omitirBienvenida(page)
  await crearHabito(page, 'Leer')
  // Espera a que el service worker controle la página, con su estado en el mensaje si no llega.
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const r = await navigator.serviceWorker.getRegistration()
          if (!r) return 'sin registro'
          return r.active?.state ?? `instalando: ${r.installing?.state}, esperando: ${r.waiting?.state}`
        }),
      { timeout: 15000 },
    )
    .toBe('activated')
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Marcar Leer como cumplido' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Leer: cumplido. Quitar registro' })).toBeVisible()
  // Las pantallas que se cargan por partes también están guardadas.
  await ir(page, 'calendario/ano')
  await expect(page.getByRole('heading', { name: 'Mes a mes' })).toBeVisible()
  await crearHabito(page, 'Caminar')
})

test('modo claro, oscuro y por sistema', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await omitirBienvenida(page)
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await ir(page, 'ajustes/apariencia')
  await page.getByRole('radio', { name: 'Claro' }).click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'light')
})

test('se maneja con teclado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Solo escritorio')
  await omitirBienvenida(page)
  await crearHabito(page, 'Leer')
  const abrirHoja = page.getByRole('button', { name: /^Abrir registro de Leer/ })
  await abrirHoja.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(abrirHoja).toBeFocused()
})
