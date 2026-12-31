import { useEffect, useMemo, useState } from 'react'
import { targetOn, versionOn } from '@/domain/scheduling'
import { toDay } from '@/domain/dates'
import type { HabitBundle, UserSettings } from '@/domain/types'
import { datasets, settingsOf, useApp } from '@/state/store'

export function useDatasets() {
  const memory = useApp((s) => s.memory)
  const today = useApp((s) => s.today)
  return useMemo(() => datasets({ memory, today }), [memory, today])
}
export const useSettings = (): UserSettings => useApp((s) => settingsOf(s.memory))
export const useToday = () => useApp((s) => s.today)

export const goalOf = (b: HabitBundle, day: number) => {
  const v = versionOn(b.versions, day)
  return { ...v.goal, target: targetOn(v.goal, toDay(v.from), day), schedule: v.schedule }
}
export const lastVersion = (b: HabitBundle) => b.versions.at(-1)!

/** Incremento rápido razonable para una meta: 8 vasos → 1, 20 páginas → 5, 8000 pasos → 2000. */
export function quickStep(target: number): number {
  if (target <= 12) return target < 1 ? target : 1
  const raw = target / 4
  const p = 10 ** Math.floor(Math.log10(raw))
  const m = raw / p
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p
}

export function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia(query)
    const f = () => setOn(m.matches)
    f()
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [query])
  return on
}
/** Reloj de un segundo para el temporizador. */
export function useSecond(active: boolean) {
  const [, set] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => set((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [active])
}
