import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'

/** Fecha fija para que calendarios y capturas sean reproducibles (miércoles). */
export const HOY = '2026-12-30'

export async function abrir(page: Page, ruta = '') {
  await page.clock.install({ time: new Date(`${HOY}T12:00:00-06:00`) })
  await page.goto(`./#/${ruta}`)
}
/** Primer uso sin elegir hábitos. */
export async function omitirBienvenida(page: Page) {
  await abrir(page)
  await page.getByRole('button', { name: 'Omitir' }).click()
  await expect(page.getByRole('heading', { name: 'Empieza con un solo hábito' })).toBeVisible()
}
export const ir = (page: Page, ruta: string) =>
  page.evaluate((r) => {
    location.hash = `/${r}`
  }, ruta)

export async function crearHabito(page: Page, nombre: string) {
  await ir(page, 'nuevo')
  await page.getByLabel('Nombre').fill(nombre)
  await page.getByRole('button', { name: 'Crear hábito' }).click()
  await expect(page.getByRole('button', { name: `Marcar ${nombre} como cumplido` })).toBeVisible()
}
/** Importa un respaldo ficticio con la interfaz, como lo haría una persona. */
export async function importar(page: Page, archivo: string) {
  await ir(page, 'ajustes/datos')
  await page.getByLabel('Archivo de respaldo').setInputFiles({
    name: 'respaldo.json',
    mimeType: 'application/json',
    buffer: readFileSync(archivo),
  })
  await page.getByRole('radio', { name: 'Reemplazar' }).click()
  await page.getByRole('button', { name: 'Reemplazar todo' }).click()
  await expect(page.getByText('Respaldo importado')).toBeVisible()
}
