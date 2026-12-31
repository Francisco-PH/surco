import { act } from '@testing-library/react'
import { expect, it } from 'vitest'
import { DexieRepository } from '@/data/dexieRepository'
import { buildScenario } from '@/demo/scenarios'
import { toDay } from '@/domain/dates'
import * as A from '@/state/actions'
import { flush, start } from '@/state/store'
import { boot, freshName, open, state, visit } from '../app'

/** Medidas en Node con happy-dom: sirven para detectar retrocesos, no equivalen a un teléfono. */
it('30 hábitos y cinco años: abrir, registrar y navegar', { timeout: 60000 }, async () => {
  const name = freshName()
  await boot('2026-12-31')
  const repo = new DexieRepository(name)
  await repo.replaceAll(buildScenario('extremo', toDay('2026-12-31')))
  const t0 = performance.now()
  await start(repo)
  const load = performance.now() - t0
  await open('hoy')
  const ids = [...state().memory.habits.keys()]
  const taps = ids.slice(0, 8).map((id) => {
    const t = performance.now()
    act(() => A.toggleDone(id, state().today))
    return performance.now() - t
  })
  await flush()
  const views: string[] = []
  for (const r of ['calendario/mes', 'calendario/ano', 'estadisticas', 'logros']) {
    const t = performance.now()
    await visit(r)
    views.push(`${r} ${(performance.now() - t).toFixed(0)}`)
  }
  const tap = taps.sort((a, b) => a - b)[4]!
  const entries = [...state().memory.entries.values()].reduce((a, m) => a + m.size, 0)
  console.info(
    `[medición] ${ids.length} hábitos, ${entries} registros. Abrir base y calcular ${load.toFixed(0)} ms; registrar y repintar Hoy ${tap.toFixed(0)} ms (mediana de 8); vistas en ms: ${views.join(', ')}`,
  )
  expect(load).toBeLessThan(6000)
  expect(tap).toBeLessThan(700)
})
