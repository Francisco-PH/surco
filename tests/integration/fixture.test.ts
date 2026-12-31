import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { createBackup, parseBackup } from '@/domain/backup'
import { toDay } from '@/domain/dates'
import { buildScenario } from '@/demo/scenarios'

const FILE = 'e2e/datos/un-mes.json'
/** Datos ficticios para Playwright. Regenerar: borrar el archivo y ejecutar npm test. */
it('el respaldo de las pruebas de navegador es válido y reproducible', () => {
  const data = buildScenario('un-mes', toDay('2026-12-30'))
  const text = `${JSON.stringify(createBackup(data, 'e2e', new Date(0)))}\n`
  if (!existsSync(FILE)) {
    mkdirSync('e2e/datos', { recursive: true })
    writeFileSync(FILE, text)
  }
  const saved = readFileSync(FILE, 'utf8')
  expect(parseBackup(saved).ok).toBe(true)
  expect(JSON.parse(saved)).toEqual(JSON.parse(text))
})
