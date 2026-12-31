import { describe, expect, it, vi } from 'vitest'
import { DexieRepository, SCHEMAS } from '@/data/dexieRepository'
import { MAX_SAFETY_COPIES } from '@/data/repository'
import { emptySnapshot, parseBackup } from '@/domain/backup'
import { summarize } from '@/domain/analytics'
import { toDay, toISO } from '@/domain/dates'
import { streaksOf } from '@/domain/streaks'
import { TABLE_NAMES, type Snapshot } from '@/domain/types'
import * as A from '@/state/actions'
import {
  backupMetaOf,
  datasets,
  flush,
  getRepository,
  profileOf,
  settingsOf,
  snapshotNow,
  start,
  tick,
  timerOf,
  useApp,
} from '@/state/store'
import { buildScenario } from '@/demo/scenarios'
import { at, boot, draft, freshName } from '../app'
import { span } from '../helpers'

const S = () => useApp.getState()
const tl = (id: string) => datasets(S()).all.timelines.find((t) => t.bundle.habit.id === id)!
const logDays = (id: string, days: string[]) => days.forEach((d) => A.toggleDone(id, toDay(d)))
const sorted = (s: Snapshot) =>
  Object.fromEntries(TABLE_NAMES.map((t) => [t, [...s[t]].sort((a, b) => (a.id < b.id ? -1 : 1))]))
/** Cierra y vuelve a abrir la misma base, como al recargar la página. */
async function reopen(name: string) {
  await flush()
  await start(new DexieRepository(name))
}

describe('persistencia en IndexedDB', () => {
  it('empieza limpio: categorías sugeridas y ningún hábito, registro ni logro', async () => {
    await boot('2026-03-10')
    const s = snapshotNow()
    expect([s.habits.length, s.entries.length, s.unlocks.length, s.notes.length]).toEqual([0, 0, 0, 0])
    expect(s.categories).toHaveLength(10)
  })

  it('todo sobrevive a cerrar y volver a abrir', async () => {
    const name = freshName()
    await boot('2026-03-10', new DexieRepository(name))
    const id = A.addHabit(
      draft({
        start: '2026-03-01',
        name: 'Leer',
        kind: 'quantity',
        goal: { target: 20, unit: 'páginas', taper: null },
      }),
    )
    A.logValue(id, toDay('2026-03-09'), 20)
    A.logAdd(id, toDay('2026-03-10'), 7.5)
    A.saveNote({ kind: 'entry', habitId: id, date: '2026-03-10', ref: null, text: 'Buen capítulo' })
    A.saveGoal({
      habitId: id,
      name: 'Mil',
      description: '',
      metric: 'amount',
      target: 1000,
      windowDays: null,
      from: null,
    })
    A.saveReminders(id, [{ id: 'r1', time: '21:00', days: [1, 3, 5], enabled: true }])
    A.pauseHabits([id], '2026-04-01', '2026-04-05')
    await A.saveSettings({ theme: 'dark', weekStart: 7, dateFormat: 'iso' })
    await A.saveProfile({ name: 'Alex' })
    const before = sorted(snapshotNow())
    await reopen(name)
    expect(sorted(snapshotNow())).toEqual(before)
    expect(settingsOf(S().memory)).toMatchObject({ theme: 'dark', weekStart: 7, dateFormat: 'iso' })
    expect(profileOf(S().memory).name).toBe('Alex')
    expect(tl(id).bundle.entries.get('2026-03-10')!.value).toBe(7.5)
  })

  it('un cambio hecho justo antes de cerrar la app se recupera al abrir', async () => {
    const name = freshName()
    const repo = new DexieRepository(name)
    await boot('2026-03-10', repo)
    const id = A.addHabit(draft({ start: '2026-03-01', name: 'Leer' }))
    await flush()
    const pending = () => Object.keys(localStorage).filter((k) => k.startsWith('surco:pendiente:'))
    expect(pending()).toEqual([])

    // La app se cierra antes de que la base llegue a escribir: apply nunca termina.
    vi.spyOn(repo, 'apply').mockReturnValue(new Promise(() => undefined))
    A.toggleDone(id, toDay('2026-03-10'))
    expect(pending()).toHaveLength(1)

    await start(new DexieRepository(name))
    expect(snapshotNow().entries).toHaveLength(1)
    expect(pending()).toEqual([])
  })

  it('una anotación pendiente dañada no impide abrir', async () => {
    localStorage.setItem('surco:pendiente:x', '{mal')
    localStorage.setItem('surco:pendiente:y', '[{"table":"otra","put":[]}]')
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await boot('2026-03-10')
    expect(S().status).toBe('ready')
    expect(localStorage.getItem('surco:pendiente:x')).toBeNull()
    expect(localStorage.getItem('surco:pendiente:y')).toBeNull()
  })

  it('registrar dos veces el mismo día actualiza el registro, no lo duplica', async () => {
    const repo = await boot('2026-03-10')
    const id = A.addHabit(draft())
    const today = S().today
    for (let i = 0; i < 5; i++) A.logValue(id, today, 1)
    A.toggleDone(id, today)
    A.toggleDone(id, today)
    await flush()
    expect((await repo.load()).entries.filter((e) => e.habitId === id)).toHaveLength(1)
  })

  it('un grupo de cambios se guarda completo o no se guarda', async () => {
    const repo = new DexieRepository(freshName())
    const base = buildScenario('pocos-dias', toDay('2026-03-10'))
    await repo.replaceAll(base)
    const bad = { ...base.habits[0]!, id: undefined as unknown as string }
    await expect(
      repo.apply([
        { table: 'entries', del: base.entries.map((e) => e.id) },
        { table: 'habits', put: [bad] },
      ]),
    ).rejects.toThrow()
    expect(sorted(await repo.load())).toEqual(sorted(base))
    const broken = { ...emptySnapshot(), habits: [bad] }
    await expect(repo.replaceAll(broken)).rejects.toThrow()
    expect(sorted(await repo.load())).toEqual(sorted(base))
  })

  it('si el guardado falla, avisa y muestra lo que sí quedó en disco', async () => {
    const repo = (await boot('2026-03-10')) as DexieRepository
    const id = A.addHabit(draft())
    await flush()
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const fail = vi.spyOn(repo, 'apply').mockRejectedValueOnce(new Error('QuotaExceededError'))
    A.logValue(id, S().today, 1)
    expect(tl(id).bundle.entries.size).toBe(1)
    await flush()
    await new Promise((r) => setTimeout(r, 20))
    expect(tl(id).bundle.entries.size).toBe(0)
    expect(S().toasts.at(-1)).toMatchObject({ tone: 'error' })
    fail.mockRestore()
    quiet.mockRestore()
    A.logValue(id, S().today, 1)
    await flush()
    expect((await repo.load()).entries).toHaveLength(1)
  })

  it('migrar a un esquema nuevo conserva los datos', async () => {
    const name = freshName()
    const v1 = new DexieRepository(name)
    const base = buildScenario('un-mes', toDay('2026-03-10'))
    await v1.replaceAll(base)
    v1.close()
    const next = new DexieRepository(name, [
      ...SCHEMAS,
      {
        version: SCHEMAS.at(-1)!.version + 1,
        stores: { habits: 'id, categoryId' },
        upgrade: (tx) =>
          tx
            .table('habits')
            .toCollection()
            .modify((h: { nuevo?: boolean }) => {
              h.nuevo = true
            }),
      },
    ])
    const after = await next.load()
    expect(after.entries).toHaveLength(base.entries.length)
    expect(after.habits.every((h) => (h as unknown as { nuevo: boolean }).nuevo)).toBe(true)
    expect(after.habits.map(({ id }) => id).sort()).toEqual(base.habits.map((h) => h.id).sort())
  })

  it('el esquema publicado solo crece', () => {
    expect(SCHEMAS.map((s) => s.version)).toEqual(SCHEMAS.map((_, i) => i + 1))
    // Si esta comparación falla, se editó una versión publicada: hay que añadir otra.
    expect(SCHEMAS[0]!.stores).toMatchInlineSnapshot(`
      {
        "categories": "id",
        "changes": "++seq, at",
        "entries": "id, habitId, date",
        "goals": "id, habitId",
        "habits": "id",
        "meta": "id",
        "notes": "id, habitId, date",
        "pauses": "id, habitId",
        "reminders": "id, habitId",
        "safety": "id, at",
        "unlocks": "id",
        "versions": "id, habitId",
      }
    `)
  })

  it('el registro de cambios anota tabla, operación e ids', async () => {
    const repo = (await boot('2026-03-10')) as DexieRepository
    const id = A.addHabit(draft())
    await flush()
    const log = await repo.db.table('changes').toArray()
    expect(log).toContainEqual(expect.objectContaining({ table: 'habits', op: 'put', ids: [id] }))
  })
})

describe('coherencia entre registros, rachas, hitos y estadísticas', () => {
  it('cambiar un registro actualiza todo a la vez y deshacer lo devuelve', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ start: '2026-03-01' }))
    logDays(id, span('2026-03-01', '2026-03-09'))
    const range = { from: toDay('2026-03-01'), to: toDay('2026-03-10') }
    const read = () => [streaksOf(tl(id)).current, summarize(datasets(S()).all, range, null).tally.done]
    expect(read()).toEqual([9, 9])
    A.clearEntry(id, toDay('2026-03-05'))
    expect(read()).toEqual([4, 8])
    S().toasts.at(-1)!.action!.run()
    expect(read()).toEqual([9, 9])
  })

  it('un hito se desbloquea una vez y no se repite al recargar', async () => {
    const name = freshName()
    await boot('2026-03-07', new DexieRepository(name))
    const id = A.addHabit(draft({ start: '2026-03-01' }))
    logDays(id, span('2026-03-01', '2026-03-06'))
    useApp.setState({ celebration: null })
    A.toggleDone(id, S().today)
    expect(S().celebration?.key).toBe(`${id}:done:day:7`)
    const keys = () => [...S().memory.unlocks.keys()].filter((k) => k.startsWith(id)).sort()
    const once = keys()
    expect(once).toContain(`${id}:streak:day:7`)
    await reopen(name)
    expect(S().celebration).toBeNull()
    expect(keys()).toEqual(once)
    // Quitar y volver a poner el registro tampoco lo celebra otra vez.
    A.clearEntry(id, S().today)
    A.toggleDone(id, S().today)
    expect(S().celebration).toBeNull()
  })

  it('deshacer el registro que desbloqueó un hito también retira el desbloqueo', async () => {
    await boot('2026-03-07')
    const id = A.addHabit(draft({ start: '2026-03-01' }))
    logDays(id, span('2026-03-01', '2026-03-06'))
    A.toggleDone(id, S().today)
    S().toasts.at(-1)!.action!.run()
    expect(S().memory.unlocks.has(`${id}:streak:day:7`)).toBe(false)
    expect(S().celebration).toBeNull()
  })

  it('varios toques seguidos dejan un solo aviso y deshacer revierte el último', async () => {
    await boot('2026-03-07')
    const id = A.addHabit(draft({ kind: 'quantity', goal: { target: 8, unit: 'vasos', taper: null } }))
    for (let i = 0; i < 3; i++) A.logAdd(id, S().today, 1)
    expect(S().toasts.filter((x) => x.text.includes('registrado'))).toHaveLength(1)
    S().toasts.at(-1)!.action!.run()
    expect(tl(id).bundle.entries.get('2026-03-07')!.value).toBe(2)
  })

  it('una meta que ya estaba cumplida al crearla no se festeja después', async () => {
    await boot('2026-03-07')
    const id = A.addHabit(draft({ start: '2026-03-01' }))
    logDays(id, span('2026-03-01', '2026-03-05'))
    useApp.setState({ celebration: null })
    A.saveGoal({ habitId: id, name: 'Dos', description: '', metric: 'done', target: 2, windowDays: null, from: null })
    expect(S().celebration).toBeNull()
    A.toggleDone(id, toDay('2026-03-06'))
    expect(S().celebration).toBeNull()
  })

  it('el día completo se celebra una sola vez', async () => {
    await boot('2026-03-07')
    const id = A.addHabit(draft())
    A.toggleDone(id, S().today)
    expect(S().completedDay).toBe(S().today)
    useApp.setState({ completedDay: null })
    A.clearEntry(id, S().today)
    A.toggleDone(id, S().today)
    expect(S().completedDay).toBeNull()
  })
})

describe('reloj', () => {
  it('a medianoche cambia de día sin romper la racha ni mover registros', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ start: '2026-03-08' }))
    logDays(id, span('2026-03-08', '2026-03-10'))
    at('2026-03-10', 23, 59)
    tick()
    expect(toISO(S().today)).toBe('2026-03-10')
    at('2026-03-11', 0, 0)
    tick()
    expect(toISO(S().today)).toBe('2026-03-11')
    expect(streaksOf(tl(id)).current).toBe(3)
  })
  it('cambiar de zona horaria no reescribe las fechas ya registradas', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ start: '2026-03-08' }))
    logDays(id, span('2026-03-08', '2026-03-10'))
    const before = [...tl(id).bundle.entries.keys()]
    await A.saveSettings({ timeZone: 'Asia/Tokyo' })
    expect(toISO(S().today)).toBe('2026-03-11')
    expect([...tl(id).bundle.entries.keys()]).toEqual(before)
    expect(streaksOf(tl(id)).current).toBe(3)
  })
  it('si el reloj retrocede, los registros quedan y nada falla', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ start: '2026-03-08' }))
    logDays(id, span('2026-03-08', '2026-03-10'))
    at('2026-03-09')
    tick()
    expect(tl(id).bundle.entries.size).toBe(3)
    expect(streaksOf(tl(id)).current).toBeGreaterThan(0)
  })
})

describe('ciclo de vida del hábito', () => {
  it('archivar conserva el historial y restaurar no genera incumplimientos', async () => {
    await boot('2026-03-10')
    const id = A.addHabit(draft({ start: '2026-03-01' }))
    logDays(id, span('2026-03-01', '2026-03-09'))
    A.archiveHabit(id)
    expect(datasets(S()).active.timelines).toHaveLength(0)
    expect(tl(id).bundle.entries.size).toBe(9)
    await flush()
    at('2026-03-20')
    await start(getRepository())
    A.unarchiveHabit(id)
    expect(tl(id).bundle.pauses[0]).toMatchObject({ from: '2026-03-10', to: '2026-03-19', reason: 'archive' })
    expect(streaksOf(tl(id)).current).toBe(9)
  })

  it('eliminar borra todo lo del hábito y deshacer lo recupera completo', async () => {
    const repo = await boot('2026-03-10')
    const keep = A.addHabit(draft({ name: 'Otro', start: '2026-03-01' }))
    A.toggleDone(keep, S().today)
    const id = A.addHabit(draft({ start: '2026-03-01' }))
    logDays(id, span('2026-03-01', '2026-03-09'))
    A.saveNote({ kind: 'habit', habitId: id, date: '2026-03-02', ref: null, text: 'Nota' })
    A.saveGoal({ habitId: id, name: 'M', description: '', metric: 'done', target: 5, windowDays: null, from: null })
    A.saveReminders(id, [{ id: 'r', time: '08:00', days: [1], enabled: true }])
    await flush()
    const before = sorted(await repo.load())
    A.deleteHabit(id)
    await flush()
    const gone = JSON.stringify({ ...(await repo.load()), meta: [] })
    expect(gone).not.toContain(id)
    expect(gone).toContain(keep)
    S().toasts.at(-1)!.action!.run()
    await flush()
    expect(sorted(await repo.load())).toEqual(before)
  })

  it('borrar una categoría deja sus hábitos sin categoría', async () => {
    await boot('2026-03-10')
    const cat = A.saveCategory({ name: 'Música', color: 'grana', icon: 'music' })
    const id = A.addHabit(draft({ categoryId: cat }))
    A.deleteCategory(cat)
    expect(S().memory.habits.get(id)!.categoryId).toBeNull()
    expect(S().memory.categories.has(cat)).toBe(false)
  })

  it('reordenar solo mueve los hábitos indicados', async () => {
    await boot('2026-03-10')
    const ids = ['A', 'B', 'C', 'D'].map((name) => A.addHabit(draft({ name })))
    A.moveHabit([ids[1]!, ids[3]!], ids[3]!, -1)
    expect(datasets(S()).active.timelines.map((t) => t.bundle.habit.name)).toEqual(['A', 'D', 'C', 'B'])
  })

  it('el temporizador sobrevive a cerrar la app y suma al día en que empezó', async () => {
    const name = freshName()
    await boot('2026-03-10', new DexieRepository(name))
    const id = A.addHabit(draft({ kind: 'duration', goal: { target: 30, unit: 'min', taper: null } }))
    at('2026-03-10', 23, 50)
    A.startTimer(id)
    at('2026-03-11', 0, 15)
    await reopen(name)
    expect(timerOf(S().memory)?.habitId).toBe(id)
    expect(A.finishTimer()).toBe(25)
    expect(tl(id).bundle.entries.get('2026-03-10')!.value).toBe(25)
    expect(timerOf(S().memory)).toBeUndefined()
  })
})

describe('respaldos', () => {
  const text = () => JSON.stringify(A.makeBackup())
  const parse = (s: string) => {
    const r = parseBackup(s)
    if (!r.ok) throw new Error(r.error.code)
    return r.backup
  }

  it('exportar e importar en otro dispositivo reproduce los datos exactos', async () => {
    await boot('2026-03-10')
    await A.importBackup(
      parse(JSON.stringify({ ...A.makeBackup(), data: buildScenario('varios-anos', S().today) })),
      'replace',
    )
    const before = sorted(A.makeBackup().data)
    const file = text()
    await boot('2026-03-10')
    expect(S().memory.habits.size).toBe(0)
    await A.importBackup(parse(file), 'replace')
    expect(sorted(A.makeBackup().data)).toEqual(before)
    expect(S().celebration).toBeNull()
  })

  it('combinar dos veces no duplica y conserva lo que solo existe aquí', async () => {
    await boot('2026-03-10')
    const a = A.addHabit(draft({ name: 'A', start: '2026-03-01' }))
    A.toggleDone(a, S().today)
    const file = parse(text())
    A.clearEntry(a, S().today)
    const b = A.addHabit(draft({ name: 'B' }))
    await A.importBackup(file, 'merge')
    await A.importBackup(file, 'merge')
    expect([...S().memory.habits.values()].map((h) => h.name).sort()).toEqual(['A', 'B'])
    expect(tl(a).bundle.entries.size).toBe(1)
    expect(S().memory.habits.has(b)).toBe(true)
  })

  it('guarda una copia antes de importar, restaurar o borrar, y permite volver', async () => {
    const repo = await boot('2026-03-10')
    const id = A.addHabit(draft({ name: 'Valioso' }))
    await A.resetAll()
    expect(S().memory.habits.size).toBe(0)
    expect(profileOf(S().memory).onboardedAt).toBeNull()
    const [copy] = await repo.safetyCopies()
    expect(copy!.reason).toBe('before-reset')
    await A.restoreSafety(copy!)
    expect(S().memory.habits.get(id)!.name).toBe('Valioso')
    for (let i = 0; i < 7; i++) await A.resetAll()
    expect(await repo.safetyCopies()).toHaveLength(MAX_SAFETY_COPIES)
  })

  it('exportar anota la fecha del último respaldo', async () => {
    await boot('2026-03-10')
    await A.markExported()
    expect(backupMetaOf(S().memory)!.lastExportAt).toBe(at('2026-03-10'))
  })
})
