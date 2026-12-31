import { act, screen } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it } from 'vitest'
import { MemoryRepository } from '@/data/memoryRepository'
import { buildScenario } from '@/demo/scenarios'
import { toDay } from '@/domain/dates'
import { boot, open, route, settle, state, visit } from '../app'

/**
 * Reglas automáticas de WCAG 2.2 A y AA sobre cada pantalla. El contraste depende del
 * pintado real: se comprueba aparte con scripts/check-contrast.mjs.
 */
async function audit(where: string) {
  const r = await axe.run(document.body, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
    rules: { 'color-contrast': { enabled: false }, 'target-size': { enabled: false }, region: { enabled: false } },
  })
  const text = r.violations.map((v) => `${where}: ${v.id} · ${v.nodes[0]!.html.slice(0, 160)}`)
  expect(text).toEqual([])
  // Garantiza que axe de verdad evaluó la pantalla.
  expect(r.passes.length, where).toBeGreaterThan(8)
}
const ROUTES = [
  'hoy',
  'hoy/2026-03-08',
  'habitos',
  'habitos/archivados',
  'nuevo',
  'biblioteca',
  'calendario/dia/2026-03-09',
  'calendario/semana/2026-03-09',
  'calendario/mes/2026-03-09',
  'calendario/trimestre/2026-03-09',
  'calendario/semestre/2026-03-09',
  'calendario/ano/2026-03-09',
  'calendario/historial/2026-03-09',
  'estadisticas',
  'logros',
  'logros/metas',
  'logros/generales',
  'diario',
  'resumen/semana/2026-03-09',
  'resumen/mes/2026-02-09',
  'resumen/ano/2025-03-09',
  'ajustes',
  'ajustes/apariencia',
  'ajustes/fechas',
  'ajustes/recordatorios',
  'ajustes/categorias',
  'ajustes/datos',
  'ajustes/instalar',
  'ajustes/acerca',
]

describe('accesibilidad automática (axe)', () => {
  it('la auditoría detecta un botón sin nombre', async () => {
    document.body.innerHTML = '<main><h1>Prueba</h1><button><svg></svg></button><input></main>'
    await expect(audit('control')).rejects.toThrow('expected [ …(2) ] to deeply equal []')
  })
  it('todas las pantallas con tres años de datos', { timeout: 120000 }, async () => {
    await boot('2026-03-10', new MemoryRepository(buildScenario('varios-anos', toDay('2026-03-10'))))
    await open('hoy')
    const id = [...state().memory.habits.keys()][0]!
    for (const r of [
      ...ROUTES,
      `habito/${id}`,
      `habito/${id}/recorrido`,
      `habito/${id}/calendario`,
      `habito/${id}/historial`,
      `editar/${id}`,
      `enfoque/${id}`,
    ]) {
      await visit(r)
      expect(route()).toBe(r)
      expect(screen.getAllByRole('heading', { level: 1 }), r).toHaveLength(1)
      await audit(r)
    }
  })
  it('bienvenida y pantallas vacías', { timeout: 60000 }, async () => {
    await boot('2026-03-10', new MemoryRepository(), false)
    const { user } = await open('')
    await audit('bienvenida')
    await user.click(screen.getByRole('button', { name: 'Omitir' }))
    await settle()
    for (const r of ['hoy', 'habitos', 'calendario', 'estadisticas', 'logros', 'diario']) {
      await visit(r)
      await audit(`${r} vacío`)
    }
  })
  it('las hojas atrapan el foco, se cierran con Esc y lo devuelven', async () => {
    await boot('2026-03-10', new MemoryRepository(buildScenario('un-mes', toDay('2026-03-10'))))
    const { user } = await open('hoy')
    const opener = screen.getAllByRole('button', { name: /^Abrir registro de/ })[0]!
    await user.click(opener)
    await settle()
    const dialog = screen.getByRole('dialog')
    await audit('hoja de registro')
    expect(dialog).toHaveFocus()
    expect(document.getElementById('app')).toHaveAttribute('inert')
    for (let i = 0; i < 30; i++) {
      await user.tab()
      expect(dialog.contains(document.activeElement)).toBe(true)
    }
    await user.keyboard('{Escape}')
    await settle()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
  })
  it('los selectores se manejan con flechas', async () => {
    await boot('2026-03-10', new MemoryRepository(buildScenario('un-mes', toDay('2026-03-10'))))
    const { user } = await open('calendario/mes/2026-03-10')
    act(() => screen.getByRole('radio', { name: 'Mes' }).focus())
    await user.keyboard('{ArrowRight}')
    await settle()
    expect(screen.getByRole('radio', { name: 'Trimestre' })).toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Trimestre' })).toBeChecked()
  })
})
