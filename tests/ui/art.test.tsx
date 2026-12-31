import { readFileSync } from 'node:fs'
import { act, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { COLORS } from '@/domain/habits'
import { LIBRARY } from '@/domain/library'
import { levelOf } from '@/domain/milestones'
import { toDay } from '@/domain/dates'
import { speak } from '@/i18n/voice'
import * as A from '@/state/actions'
import { closeCelebration, datasets, useApp } from '@/state/store'
import { CAST, rowOf, WHO, whoOf } from '@/ui/art/cast'
import { hourOf, pattern } from '@/ui/art/pixels'
import { HABIT_ICONS } from '@/ui/icons'
import { boot, draft, open, settle, state } from '../app'
import { span } from '../helpers'

const timeline = (id: string) => datasets(state()).all.timelines.find((x) => x.bundle.habit.id === id)!
const calm = () => {
  closeCelebration()
  useApp.setState({ completedDay: null, toasts: [] })
}

describe('elenco', () => {
  it('la lámina tiene ocho cuadros y tres paletas por personaje', () => {
    const png = readFileSync('src/ui/art/personajes.png')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([24 * 8, 29 * 3 * WHO.length])
  })
  it('todo hábito, viejo o nuevo, tiene personaje y fila válidos', () => {
    const icons = [...Object.keys(HABIT_ICONS), ...LIBRARY.map((x) => x.icon), ...WHO, 'desconocido']
    for (const icon of icons)
      for (const color of COLORS) {
        const row = rowOf({ icon, color })
        expect(CAST[whoOf({ icon, color })]).toBeDefined()
        expect(row).toBeGreaterThanOrEqual(0)
        expect(row).toBeLessThan(WHO.length * 3)
      }
    expect(whoOf({ icon: 'droplets', color: 'anil' })).toBe('jarro')
    expect(whoOf({ icon: 'sprout', color: 'anil', kind: 'limit' })).toBe('candado')
    expect(whoOf({ icon: 'folio', color: 'anil', kind: 'limit' })).toBe('folio')
  })
  it('el dibujo de un cartucho es estable y simétrico', () => {
    for (const n of [1, 7, 30, 365, 1000]) {
      const p = pattern(n).map(String)
      expect(pattern(n).map(String)).toEqual(p)
      for (const [x, y] of pattern(n)) expect(p).toContain(String([10 - x, y]))
    }
  })
  it('la escena sigue la hora', () => {
    expect([3, 7, 12, 18, 22].map((h) => hourOf(h * 60))).toEqual(['noche', 'alba', 'dia', 'tarde', 'noche'])
  })
})

describe('personaje de un hábito', () => {
  it('se elige al crear y se guarda con el hábito', async () => {
    await boot('2026-03-10')
    const { user } = await open('nuevo')
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Personaje' })).getByRole('radio', { name: /^Quinqué/ }),
    )
    await user.type(screen.getByLabelText('Nombre'), 'Dormir a las once')
    await user.click(screen.getByRole('button', { name: 'Crear hábito' }))
    await settle()
    expect([...state().memory.habits.values()][0]!.icon).toBe('quinque')
  })
  it('en Hoy camina cuando cumples', async () => {
    await boot('2026-03-10')
    A.addHabit(draft({ name: 'Leer' }))
    A.addHabit(draft({ name: 'Otro' }))
    await open('hoy')
    expect(document.querySelectorAll('.party .p-camina')).toHaveLength(0)
    act(() => A.toggleDone([...state().memory.habits.keys()][0]!, state().today))
    await settle()
    expect(document.querySelectorAll('.party .p-camina')).toHaveLength(1)
    expect(document.querySelectorAll('.party .hole')).toHaveLength(1)
  })
  it('sube de nivel con sus hitos y habla con datos reales', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer', start: '2026-03-01' }))
    expect(levelOf(timeline(id))).toBe(0)
    expect(speak(timeline(id))).toBe('Hoy empezamos. Con una vez basta.')
    for (const d of span('2026-03-01', '2026-03-09')) A.toggleDone(id, toDay(d))
    calm()
    const before = levelOf(timeline(id))
    expect(before).toBeGreaterThan(1)
    A.toggleDone(id, toDay('2026-03-10'))
    calm()
    expect(speak(timeline(id))).toBe('Vamos 10 días al hilo. Es nuestra mejor marca.')
    A.clearEntry(id, toDay('2026-03-05'))
    expect(speak(timeline(id), toDay('2026-03-05'))).toMatch(/sin registro\.$/)
  })
})
