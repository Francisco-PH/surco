import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DexieRepository } from '@/data/dexieRepository'
import type { Repository } from '@/data/repository'
import { toDay } from '@/domain/dates'
import { emptyDraft, type HabitDraft } from '@/domain/habits'
import { flush, setClock, start, useApp } from '@/state/store'
import { saveProfile, saveSettings } from '@/state/actions'
import { App } from '@/ui/App'
import { currentRoute, go, setupRouter } from '@/ui/router'

export const ZONE = 'America/Mexico_City'
/** Fija el reloj a una fecha y hora de la Ciudad de México (UTC−6, sin horario de verano). */
export function at(date: string, hour = 12, minute = 0) {
  const ms = toDay(date) * 864e5 + (hour + 6) * 36e5 + minute * 6e4
  setClock(() => ms)
  return ms
}
let n = 0
/** Base de datos nueva y vacía por prueba. */
export const freshName = () => `prueba-${++n}-${Math.random().toString(36).slice(2)}`

/** Arranca el estado como una persona que ya pasó la bienvenida. */
export async function boot(date: string, repo: Repository = new DexieRepository(freshName()), onboarded = true) {
  at(date)
  localStorage.clear()
  await start(repo)
  await saveSettings({ timeZone: ZONE })
  if (onboarded) await saveProfile({ onboardedAt: 1 })
  await flush()
  return repo
}
export const draft = (p: Partial<HabitDraft> & { start?: string } = {}): HabitDraft => ({
  ...emptyDraft(useApp.getState().today),
  name: 'Leer',
  ...(p.start && { startDate: p.start }),
  ...p,
})

/** Deja que terminen cargas diferidas, efectos y guardados. */
export async function settle(ms = 30) {
  const wait = (n: number) =>
    act(async () => {
      await new Promise((r) => setTimeout(r, n))
      await flush()
    })
  await wait(ms)
  // Las pantallas se cargan por partes: espera a que desaparezca el esqueleto.
  for (let i = 0; i < 200 && document.querySelector('.skeleton, .splash'); i++) await wait(25)
}
/** Monta la app completa en una ruta. */
export async function open(route: string) {
  setupRouter('memory', route)
  const host = document.createElement('div')
  host.id = 'app'
  document.body.replaceChildren(host)
  const view = render(<App />, { container: host })
  await screen.findAllByRole('heading')
  await settle()
  return { user: userEvent.setup(), ...view }
}
export const visit = async (route: string) => {
  act(() => go(route))
  await settle()
}
export const route = () => currentRoute().key
export const state = () => useApp.getState()
