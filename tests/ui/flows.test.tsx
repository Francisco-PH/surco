import { act, screen, waitFor, within } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DexieRepository } from '@/data/dexieRepository'
import { summarize } from '@/domain/analytics'
import { toDay } from '@/domain/dates'
import * as A from '@/state/actions'
import { closeCelebration, datasets, flush, start, useApp } from '@/state/store'
import { boot, draft, freshName, open, route, settle, state, visit } from '../app'
import { span } from '../helpers'

type User = ReturnType<typeof userEvent.setup>
const btn = (name: string | RegExp) => screen.getByRole('button', { name })
const press = async (u: User, name: string | RegExp) => {
  await u.click(btn(name))
  await settle()
}
const radio = async (u: User, group: string, name: string) => {
  await u.click(within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name }))
  await settle()
}
const habit = (name: string) => [...state().memory.habits.values()].find((h) => h.name === name)!
const entry = (name: string, date: string) => state().memory.bundles.get(habit(name).id)!.entries.get(date)
/** Descarta avisos y celebraciones que dejó la preparación de la prueba. */
const calm = () => {
  closeCelebration()
  useApp.setState({ completedDay: null, toasts: [] })
}
/** Fechas y horas: happy-dom no simula el selector nativo. */
const setDate = async (label: string, value: string) => {
  const { fireEvent } = await import('@testing-library/react')
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
  await settle()
}

describe('primer uso', () => {
  it('bienvenida, elección de hábitos y llegada a Hoy; al recargar no se repite', async () => {
    const name = freshName()
    await boot('2026-03-10', new DexieRepository(name), false)
    const { user } = await open('')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lo que repites deja huella')
    await user.type(screen.getByLabelText(/¿Cómo te llamas\?/), 'Alex')
    await press(user, 'Continuar')
    await press(user, /Pruébalo/)
    await press(user, 'Continuar')
    await press(user, /^Beber agua/)
    await press(user, /^Leer/)
    await press(user, 'Empezar con 2 hábitos')
    expect(route()).toBe('hoy')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Buenas tardes, Alex')
    expect(state().memory.habits.size).toBe(2)
    await flush()
    await act(() => start(new DexieRepository(name)))
    await settle()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Buenas tardes, Alex')
  })
  it('se puede omitir y empieza vacío, sin datos de ejemplo', async () => {
    await boot('2026-03-10', undefined, false)
    const { user } = await open('')
    await press(user, 'Omitir')
    expect(state().memory.habits.size).toBe(0)
    expect(screen.getByText('Empieza con un solo hábito')).toBeInTheDocument()
  })
})

describe('crear hábitos', () => {
  it('diario, con validación visible', async () => {
    await boot('2026-03-10')
    const { user } = await open('nuevo')
    await press(user, 'Crear hábito')
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe un nombre')
    expect(screen.getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true')
    await user.type(screen.getByLabelText('Nombre'), 'Tender la cama')
    await press(user, 'Crear hábito')
    expect(route()).toBe('hoy')
    expect(btn('Marcar Tender la cama como cumplido')).toBeEnabled()
  })
  it('semanal flexible', async () => {
    await boot('2026-03-10')
    const { user } = await open('nuevo')
    await user.type(screen.getByLabelText('Nombre'), 'Entrenar')
    await radio(user, 'Frecuencia', 'Veces por semana')
    await user.click(
      within(screen.getByRole('group', { name: '3 días por semana' })).getByRole('button', { name: 'Más' }),
    )
    await press(user, 'Crear hábito')
    expect(state().memory.bundles.get(habit('Entrenar').id)!.versions[0]!.schedule).toMatchObject({
      type: 'weekly',
      times: 4,
    })
    expect(screen.getByRole('region', { name: 'A tu ritmo' })).toHaveTextContent('0 de 4 esta semana')
  })
  it('cuantitativo, días fijos, y un toque suma un paso', async () => {
    await boot('2026-03-10')
    const { user } = await open('nuevo')
    await user.type(screen.getByLabelText('Nombre'), 'Agua')
    await user.click(screen.getByRole('radio', { name: /Cantidad/ }))
    await user.clear(screen.getByLabelText('Meta por día'))
    await user.type(screen.getByLabelText('Meta por día'), '2,5')
    await user.clear(screen.getByLabelText('Unidad'))
    await user.type(screen.getByLabelText('Unidad'), 'litros')
    await radio(user, 'Frecuencia', 'Días de la semana')
    await press(user, 'Crear hábito')
    expect(state().memory.bundles.get(habit('Agua').id)!.versions[0]!.goal).toMatchObject({
      target: 2.5,
      unit: 'litros',
    })
    await press(user, /^Sumar .* a Agua$/)
    expect(entry('Agua', '2026-03-10')!.value).toBeGreaterThan(0)
  })
  it('desde la biblioteca, editable antes de guardar', async () => {
    await boot('2026-03-10')
    const { user } = await open('biblioteca')
    await user.type(screen.getByRole('searchbox'), 'medit')
    await settle()
    await press(user, /Meditar/)
    const use = screen.queryByRole('button', { name: /Usar|Agregar|Personalizar/ })
    if (use) await user.click(use)
    await settle()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Meditar')
  })
})

describe('registrar', () => {
  it('un toque cumple, otro lo quita y deshacer lo recupera', async () => {
    await boot('2026-03-10')
    A.addHabit(draft({ name: 'Leer' }))
    A.addHabit(draft({ name: 'Otro' }))
    const { user } = await open('hoy')
    await press(user, 'Marcar Leer como cumplido')
    expect(entry('Leer', '2026-03-10')!.value).toBe(1)
    expect(screen.getByRole('img', { name: /^50 % de avance/ })).toBeInTheDocument()
    await press(user, 'Leer: cumplido. Quitar registro')
    expect(entry('Leer', '2026-03-10')).toBeUndefined()
    await press(user, 'Deshacer')
    expect(entry('Leer', '2026-03-10')!.value).toBe(1)
  })
  it('parcial, corrección exacta y retroactivo desde la hoja', async () => {
    await boot('2026-03-10')
    A.addHabit(
      draft({
        name: 'Páginas',
        start: '2026-03-01',
        kind: 'quantity',
        goal: { target: 20, unit: 'páginas', taper: null },
      }),
    )
    const { user } = await open('hoy')
    await press(user, /^Abrir registro de Páginas/)
    const sheet = screen.getByRole('dialog')
    await user.type(within(sheet).getByLabelText(/Cantidad exacta/), '12')
    await press(user, 'Fijar')
    expect(sheet).toHaveTextContent('En curso')
    await user.clear(within(sheet).getByLabelText(/Cantidad exacta/))
    await user.type(within(sheet).getByLabelText(/Cantidad exacta/), '25')
    await press(user, 'Fijar')
    expect(sheet).toHaveTextContent('Cumplido')
    // El festejo del día completo espera a que se cierre el registro.
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    await user.keyboard('{Escape}')
    await settle()
    expect(screen.getByRole('dialog')).toHaveTextContent('Equipo completo')
    await user.keyboard('{Escape}')
    await settle()
    expect(screen.queryByRole('dialog')).toBeNull()
    await press(user, /lunes 9 de marzo/i)
    expect(route()).toBe('hoy/2026-03-09')
    await press(user, /^Abrir registro de Páginas/)
    await press(user, 'Marcar cumplido')
    expect(entry('Páginas', '2026-03-09')).toMatchObject({ value: 20, log: [{ source: 'retro' }] })
  })
  it('un día futuro no se puede registrar', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer' }))
    await open('hoy/2026-03-11')
    expect(btn('Marcar Leer como cumplido')).toBeDisabled()
    A.logValue(id, toDay('2026-03-11'), 1)
    expect(entry('Leer', '2026-03-11')).toBeUndefined()
  })
  it('un límite no se da por logrado sin registro', async () => {
    await boot('2026-03-10')
    A.addHabit(
      draft({
        name: 'Sin alcohol',
        start: '2026-03-01',
        kind: 'limit',
        goal: { target: 0, unit: 'copas', taper: null },
      }),
    )
    const { user } = await open('hoy')
    expect(screen.getByText(/Ayer quedó 1 hábito sin registrar/)).toBeInTheDocument()
    await press(user, /^Abrir registro de Sin alcohol/)
    await press(user, 'Hoy lo logré')
    expect(entry('Sin alcohol', '2026-03-10')).toMatchObject({ value: 0, confirmed: true })
  })
  it('desbloquea un hito con historial controlado y lo celebra', async () => {
    await boot('2026-03-07')
    const id = A.addHabit(draft({ name: 'Leer', start: '2026-02-06' }))
    for (const d of span('2026-02-06', '2026-03-06')) A.toggleDone(id, toDay(d))
    A.saveGoal({
      habitId: id,
      name: 'Un mes leyendo',
      description: '',
      metric: 'done',
      target: 30,
      windowDays: null,
      from: null,
    })
    calm()
    const { user } = await open('hoy')
    await press(user, 'Marcar Leer como cumplido')
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(/Un mes leyendo|30 días/)
    await press(user, 'Seguir')
    await visit(`habito/${id}/recorrido`)
    expect(document.body).toHaveTextContent('Un mes leyendo')
  })
})

describe('editar, archivar y restaurar', () => {
  it('editar la meta conserva lo anterior', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(
      draft({
        name: 'Leer',
        start: '2026-03-01',
        kind: 'quantity',
        goal: { target: 10, unit: 'páginas', taper: null },
      }),
    )
    for (const d of span('2026-03-01', '2026-03-09')) A.logValue(id, toDay(d), 10)
    calm()
    const { user } = await open(`editar/${id}`)
    await user.clear(screen.getByLabelText('Meta por día'))
    await user.type(screen.getByLabelText('Meta por día'), '20')
    await press(user, 'Guardar cambios')
    expect(state().memory.bundles.get(id)!.versions).toHaveLength(2)
    const r = { from: toDay('2026-03-01'), to: toDay('2026-03-09') }
    expect(summarize(datasets(state()).all, r, null).tally.done).toBe(9)
  })
  it('archivar lo saca de Hoy y restaurar lo devuelve con su historial', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer', start: '2026-03-01' }))
    A.toggleDone(id, toDay('2026-03-09'))
    calm()
    const { user } = await open(`habito/${id}`)
    await press(user, 'Más acciones')
    await press(user, /^Archivar/)
    await visit('hoy')
    expect(screen.queryByText('Leer')).toBeNull()
    await visit(`habito/${id}`)
    await press(user, 'Restaurar')
    await visit('hoy')
    expect(btn('Marcar Leer como cumplido')).toBeInTheDocument()
    expect(entry('Leer', '2026-03-09')!.value).toBe(1)
  })
  it('eliminar pide confirmación', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer' }))
    const { user } = await open(`habito/${id}`)
    await press(user, 'Más acciones')
    await press(user, /^Eliminar/)
    expect(state().memory.habits.has(id)).toBe(true)
    await press(user, /^Eliminar/)
    expect(state().memory.habits.has(id)).toBe(false)
  })
})

describe('calendario, estadísticas y logros', () => {
  it('cambia entre las siete temporalidades y abre un día', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer', start: '2025-01-01' }))
    for (const d of span('2025-12-20', '2026-03-09')) A.toggleDone(id, toDay(d))
    calm()
    const { user } = await open('calendario')
    for (const v of ['Semana', 'Mes', 'Trimestre', 'Semestre', 'Año', 'Historial', 'Día', 'Mes']) {
      await radio(user, 'Temporalidad', v)
      expect(document.querySelector('.screen')!.textContent!.length).toBeGreaterThan(80)
    }
    await press(user, 'Periodo anterior')
    expect(document.body).toHaveTextContent(/febrero/i)
    await user.click(screen.getAllByRole('button', { name: /14 de febrero/ })[0]!)
    await settle()
    expect(document.body).toHaveTextContent('Leer')
  })
  it('las estadísticas muestran las mismas cifras que el motor', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer', start: '2026-02-01' }))
    for (const d of span('2026-02-01', '2026-02-20')) A.toggleDone(id, toDay(d))
    await open('estadisticas')
    const s = summarize(datasets(state()).all, { from: toDay('2026-02-09'), to: toDay('2026-03-10') }, null)
    expect(s.tally).toMatchObject({ done: 12, eligible: 29 })
    expect(document.body).toHaveTextContent('41 %')
  })
  it('logros muestra desbloqueados y próximos', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer', start: '2026-03-01' }))
    for (const d of span('2026-03-01', '2026-03-09')) A.toggleDone(id, toDay(d))
    await open('logros')
    expect(document.body).toHaveTextContent('Leer')
    await visit('logros/generales')
    expect(document.body).toHaveTextContent(/Primer/)
  })
})

describe('notas y reflexión', () => {
  it('nota del hábito, de un registro y del día aparecen en el diario', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer' }))
    const { user } = await open(`habito/${id}/historial`)
    await press(user, 'Agregar una nota sobre este hábito')
    await user.type(screen.getByRole('textbox'), 'Mejor en papel')
    await press(user, 'Guardar')
    await visit('hoy')
    await press(user, 'Escribe una línea sobre este día')
    await user.type(screen.getByRole('textbox'), 'Día tranquilo')
    await press(user, 'Guardar')
    await press(user, /^Abrir registro de Leer/)
    await user.type(screen.getByLabelText('Nota'), 'Capítulo tres')
    await user.keyboard('{Escape}')
    await settle()
    await visit('diario')
    for (const x of ['Mejor en papel', 'Día tranquilo', 'Capítulo tres']) expect(document.body).toHaveTextContent(x)
    expect([...state().memory.notes.values()].map((n) => n.kind).sort()).toEqual(['day', 'entry', 'habit'])
  })
  it('la reflexión del resumen queda ligada a su periodo', async () => {
    await boot('2026-03-10')
    A.addHabit(draft({ name: 'Leer', start: '2026-03-01' }))
    const { user } = await open('resumen/semana/2026-03-04')
    await user.type(screen.getByRole('textbox'), 'Bajar la meta')
    await press(user, 'Guardar reflexión')
    expect([...state().memory.notes.values()][0]).toMatchObject({ kind: 'review', ref: 'week:2026-03-02' })
  })
})

describe('ajustes y datos', () => {
  it('modo oscuro, claro y por sistema', async () => {
    await boot('2026-03-10')
    const { user } = await open('ajustes/apariencia')
    await radio(user, 'Tema', 'Oscuro')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('surco:tema')).toBe('dark')
    await radio(user, 'Tema', 'Claro')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
  it('exporta, borra todo y restaura desde el archivo', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Leer' }))
    A.toggleDone(id, toDay('2026-03-10'))
    let file: Blob | undefined
    const url = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      file = b as Blob
      return 'blob:x'
    })
    const { user } = await open('ajustes/datos')
    await press(user, 'Exportar respaldo completo')
    const text = await file!.text()
    url.mockRestore()
    expect(JSON.parse(text).counts).toMatchObject({ habits: 1, entries: 1 })
    await press(user, 'Borrar todos los datos')
    expect(btn('Borrar todo')).toBeDisabled()
    await user.type(screen.getByLabelText(/Escribe BORRAR/), 'borrar')
    await press(user, 'Borrar todo')
    await waitFor(() => expect(state().memory.habits.size).toBe(0))
    await press(user, 'Omitir')
    await visit('ajustes/datos')
    await user.upload(
      screen.getByLabelText('Archivo de respaldo'),
      new File([text], 'r.json', { type: 'application/json' }),
    )
    await settle()
    expect(screen.getByRole('dialog')).toHaveTextContent('Revisar antes de importar')
    await press(user, 'Combinar')
    await waitFor(() => expect(state().memory.habits.size).toBe(1))
    expect(entry('Leer', '2026-03-10')!.value).toBe(1)
  })
  it('un archivo dañado se rechaza sin tocar los datos', async () => {
    await boot('2026-03-10')
    A.addHabit(draft({ name: 'Leer' }))
    const { user } = await open('ajustes/datos')
    await user.upload(
      screen.getByLabelText('Archivo de respaldo'),
      new File(['{"a":'], 'r.json', { type: 'application/json' }),
    )
    await settle()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(state().memory.habits.size).toBe(1)
  })
  it('recordatorios se agregan desde el formulario', async () => {
    await boot('2026-03-10')
    const { user } = await open('nuevo')
    await user.type(screen.getByLabelText('Nombre'), 'Leer')
    await press(user, /^Más opciones/)
    await press(user, 'Agregar recordatorio')
    await setDate('Hora preferida', '21:30')
    await press(user, 'Crear hábito')
    expect(state().memory.reminders.size).toBe(1)
    expect(habit('Leer').preferredTime).toBe('21:30')
  })
})
