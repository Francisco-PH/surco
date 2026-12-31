import { describe, expect, it } from 'vitest'
import { createBackup, emptySnapshot, mergeSnapshots, parseBackup, toCSV } from '@/domain/backup'
import { toDay } from '@/domain/dates'
import type { Snapshot } from '@/domain/types'
import { buildScenario } from '@/demo/scenarios'

const base = () => buildScenario('un-mes', toDay('2026-03-10'))
const file = (change?: (d: Snapshot) => void, extra: object = {}) => {
  const backup = structuredClone(createBackup(base(), '1.0.0', new Date(0)))
  change?.(backup.data)
  return JSON.stringify({ ...backup, ...extra })
}
const code = (s: string) => {
  const r = parseBackup(s)
  return r.ok ? 'ok' : r.error.code
}

describe('lectura de respaldos', () => {
  it('acepta lo que exporta', () => {
    const r = parseBackup(file())
    expect(r.ok && r.backup.data.entries.length).toBe(base().entries.length)
  })
  it.each([
    ['texto que no es JSON', '{"a":', 'not-json'],
    ['otro JSON', '{"hola":1}', 'not-surco'],
    ['una lista', '[]', 'not-surco'],
    ['un archivo cortado', file().slice(0, 900), 'not-json'],
    ['una versión futura', file(undefined, { version: 99 }), 'newer-version'],
    ['una tabla ausente', file((d) => delete (d as Partial<Snapshot>).entries), 'missing-table'],
    ['un valor negativo', file((d) => (d.entries[0]!.value = -1)), 'invalid-record'],
    ['una fecha imposible', file((d) => (d.entries[0]!.date = '2026-02-30')), 'invalid-record'],
    ['un color inyectado', file((d) => ((d.habits[0] as { color: string }).color = 'red;x')), 'invalid-record'],
    ['un registro repetido', file((d) => d.entries.push(d.entries[0]!)), 'duplicate-id'],
    ['un registro sin hábito', file((d) => d.habits.pop()), 'orphan'],
    ['un hábito sin versión', file((d) => (d.versions = [])), 'orphan'],
    ['un id que no corresponde a su fecha', file((d) => (d.entries[0]!.id = 'x:2026-01-01')), 'duplicate-id'],
  ])('rechaza %s', (_, text, expected) => expect(code(text)).toBe(expected))
  it('no incluye el temporizador ni los datos del dispositivo', () => {
    const d = base()
    d.meta.push({ id: 'timer', habitId: null, date: '2026-01-01', startedAt: 1, accumulatedMs: 0, updatedAt: 0 })
    expect(createBackup(d, '1', new Date(0)).data.meta.some((m) => m.id === 'timer')).toBe(false)
  })
})

describe('combinar', () => {
  it('es idempotente y gana lo más reciente', () => {
    const a = base()
    const b = structuredClone(a)
    b.habits[0] = { ...b.habits[0]!, name: 'Nuevo', updatedAt: a.habits[0]!.updatedAt + 1 }
    b.habits[1] = { ...b.habits[1]!, name: 'Viejo', updatedAt: a.habits[1]!.updatedAt - 1 }
    const one = mergeSnapshots(a, b)
    expect(one.updated.habits).toBe(1)
    expect(one.result.habits[0]!.name).toBe('Nuevo')
    expect(one.result.habits[1]!.name).toBe(a.habits[1]!.name)
    expect(mergeSnapshots(one.result, b).result).toEqual(one.result)
    expect(mergeSnapshots(emptySnapshot(), a).added.entries).toBe(a.entries.length)
  })
})

describe('CSV', () => {
  it('escapa comillas y neutraliza fórmulas', () => {
    expect(toCSV([['a,b', 'dijo "sí"', '=SUMA(A1)', '-2', -2, 1.5]])).toBe(
      '\uFEFF"a,b","dijo ""sí""",\'=SUMA(A1),\'-2,-2,1.5\r\n',
    )
  })
})
