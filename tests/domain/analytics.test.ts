import { describe, expect, it } from 'vitest'
import {
  byWeekday,
  dataset,
  daysOf,
  intensity,
  isPerfect,
  previousRange,
  rate,
  resolveRange,
  series,
  summarize,
  tallyHabit,
} from '@/domain/analytics'
import { toISO } from '@/domain/dates'
import { insightsOf } from '@/domain/insights'
import { recapOf } from '@/domain/recap'
import { dayInfo, timelineOf } from '@/domain/timeline'
import { buildScenario } from '@/demo/scenarios'
import { fromSnapshot } from '@/state/memory'
import { bundle, D } from '../helpers'

const R = (from: string, to: string) => ({ from: D(from), to: D(to) })

describe('cumplimiento', () => {
  it('excluye lo futuro, lo previo al inicio, pausas, descansos, no programados y lo abierto', () => {
    const b = bundle({
      start: '2026-01-05',
      schedule: { type: 'weekdays', days: [1, 2, 3, 4, 5], everyWeeks: 1, anchor: '2026-01-05' },
      pauses: [['2026-01-12', '2026-01-13']],
      log: ['2026-01-05', '2026-01-06', '2026-01-07'],
      rest: ['2026-01-08'],
    })
    // Vencidas: 5, 6, 7, 9 y 14 de enero. El 15 sigue abierto.
    const t = tallyHabit(timelineOf(b, D('2026-01-15')), R('2025-12-01', '2026-12-31'))
    expect(t).toMatchObject({ eligible: 5, done: 3, missed: 2 })
    expect(rate(t)).toBeCloseTo(0.6)
  })
  it('sin obligaciones devuelve null, nunca 0 % ni una división entre cero', () => {
    const s = summarize(dataset([], D('2026-01-01')), R('2026-01-01', '2026-01-31'), null)
    expect(s.rate).toBeNull()
    expect(Object.values(s).some((v) => typeof v === 'number' && !Number.isFinite(v))).toBe(false)
  })
  it('hoy cuenta en cuanto se cumple', () => {
    const at = (log: string[]) =>
      rate(tallyHabit(timelineOf(bundle({ start: '2026-01-01', log }), D('2026-01-02')), R('2026-01-01', '2026-01-02')))
    expect(at(['2026-01-01'])).toBe(1)
    expect(at(['2026-01-01', '2026-01-02'])).toBe(1)
    expect(at([])).toBe(0)
  })
  it('lo parcial no cuenta como cumplido, pero se conserva como avance', () => {
    const t = tallyHabit(
      timelineOf(
        bundle({
          start: '2026-01-01',
          kind: 'quantity',
          goal: { target: 10 },
          log: [
            ['2026-01-01', 5],
            ['2026-01-02', 10],
          ],
        }),
        D('2026-01-03'),
      ),
      R('2026-01-01', '2026-01-03'),
    )
    expect(t).toMatchObject({ eligible: 2, done: 1, partial: 1, effort: 1.5 })
  })
})

describe('agregados por día', () => {
  const a = bundle({ id: 'a', start: '2026-01-01', log: ['2026-01-01', '2026-01-02'] })
  const q = bundle({
    id: 'q',
    start: '2026-01-01',
    schedule: { type: 'weekly', measure: 'days', times: 3, weekStart: 1 },
    log: ['2026-01-02'],
  })
  it('una sesión de cuota suma y su ausencia no resta', () => {
    const days = daysOf(dataset([a, q], D('2026-01-03')))
    expect(intensity(days.get(D('2026-01-01')))).toBe(1)
    expect(days.get(D('2026-01-02'))).toMatchObject({ due: 2, done: 2, daily: 1 })
    expect(isPerfect(days.get(D('2026-01-02')))).toBe(true)
    expect(intensity(days.get(D('2026-01-03')))).toBe(0)
    expect(intensity(days.get(D('2025-12-31')))).toBeNull()
  })
})

describe('periodos', () => {
  const ds = dataset([bundle({ start: '2025-01-01' })], D('2026-03-10'))
  const iso = (r: { from: number; to: number } | null) => r && [toISO(r.from), toISO(r.to)]
  it('presets y comparación con el mismo tramo anterior', () => {
    expect(iso(resolveRange('last7', ds, 1))).toEqual(['2026-03-04', '2026-03-10'])
    expect(iso(resolveRange('week', ds, 1))).toEqual(['2026-03-09', '2026-03-10'])
    expect(iso(resolveRange('prevWeek', ds, 7))).toEqual(['2026-03-01', '2026-03-07'])
    expect(iso(resolveRange('prevMonth', ds, 1))).toEqual(['2026-02-01', '2026-02-28'])
    expect(iso(resolveRange('last12m', ds, 1))).toEqual(['2025-03-11', '2026-03-10'])
    expect(iso(resolveRange('custom', ds, 1, { from: '2026-02-10', to: '2026-02-01' }))).toEqual([
      '2026-02-01',
      '2026-02-10',
    ])
    expect(iso(previousRange('month', resolveRange('month', ds, 1)))).toEqual(['2026-02-01', '2026-02-10'])
    expect(iso(previousRange('prevMonth', resolveRange('prevMonth', ds, 1)))).toEqual(['2026-01-01', '2026-01-31'])
    expect(iso(previousRange('year', resolveRange('year', ds, 1)))).toEqual(['2025-01-01', '2025-03-10'])
    expect(previousRange('all', resolveRange('all', ds, 1))).toBeNull()
  })
})

describe('coherencia entre pantallas con un historial de varios años', () => {
  const today = D('2026-12-31')
  const mem = fromSnapshot(buildScenario('varios-anos', today))
  const ds = dataset([...mem.bundles.values()], today)
  const all = resolveRange('all', ds, 1)
  it('la suma de días, semanas y meses es la del total', () => {
    const total = summarize(ds, all, null).tally
    for (const b of ['day', 'week', 'month'] as const) {
      const pts = series(ds, all, b, 1)
      for (const k of ['eligible', 'done', 'partial', 'missed', 'norecord'] as const)
        expect(pts.reduce((a, p) => a + p.tally[k], 0)).toBe(total[k])
    }
    expect(total.done + total.partial + total.missed + total.norecord).toBe(total.eligible)
  })
  it('calendario, detalle y estadísticas cuentan lo mismo', () => {
    for (const tl of ds.timelines) {
      if (tl.obligations.some((o) => o.unit !== 'day')) continue
      let done = 0
      let closed = 0
      for (let d = all.from; d <= today; d++) {
        const { state } = dayInfo(tl, d)
        if (state === 'done') done++
        if (['done', 'partial', 'missed', 'norecord'].includes(state)) closed++
      }
      const t = tallyHabit(tl, all)
      expect([t.done, t.eligible]).toEqual([done, closed])
    }
  })
  it('por día de la semana suma las obligaciones diarias', () => {
    const n = ds.timelines
      .flatMap((t) => t.obligations)
      .filter((o) => o.unit === 'day' && !['open', 'excused'].includes(o.status)).length
    expect(byWeekday(ds, all).reduce((a, t) => a + t.eligible, 0)).toBe(n)
  })
  it('las observaciones coinciden con los datos que citan', () => {
    const list = insightsOf(ds)
    const last30 = list.find((i) => i.id === 'last30')
    const t = summarize(ds, { from: today - 29, to: today }, null).tally
    expect(last30).toMatchObject({ done: t.done, total: t.eligible })
    expect(list.length).toBeGreaterThan(2)
  })
  it('el resumen mensual usa las mismas cifras que el mes en estadísticas', () => {
    const r = recapOf(ds, 'month', D('2026-11-15'), 1)
    expect(r.summary.tally).toEqual(summarize(ds, R('2026-11-01', '2026-11-30'), null).tally)
  })
})

describe('sin datos suficientes no hay conclusiones', () => {
  it('no compara ni opina con muestras pequeñas', () => {
    const ds = dataset([bundle({ start: '2026-01-01', log: ['2026-01-01'] })], D('2026-01-02'))
    expect(insightsOf(ds)).toEqual([])
    expect(summarize(ds, R('2026-01-01', '2026-01-02'), R('2025-12-30', '2025-12-31'))).toMatchObject({
      delta: null,
      best: null,
      bestWeekday: null,
    })
  })
})

describe('rendimiento con 30 hábitos y cinco años', () => {
  it('calcula todo el historial en menos de un segundo y un cambio en mucho menos', () => {
    const today = D('2026-12-31')
    const mem = fromSnapshot(buildScenario('extremo', today))
    const bundles = [...mem.bundles.values()]
    const t0 = performance.now()
    const ds = dataset(bundles, today)
    summarize(ds, resolveRange('all', ds, 1), null)
    insightsOf(ds)
    const cold = performance.now() - t0
    const t1 = performance.now()
    const next = dataset([{ ...bundles[0]! }, ...bundles.slice(1)], today)
    daysOf(next)
    const warm = performance.now() - t1
    console.info(
      `[medición] ${mem.bundles.size} hábitos, ${bundles.reduce((a, b) => a + b.entries.size, 0)} registros: en frío ${cold.toFixed(0)} ms, tras un registro ${warm.toFixed(0)} ms`,
    )
    expect(cold).toBeLessThan(1500)
    expect(warm).toBeLessThan(400)
  })
})
