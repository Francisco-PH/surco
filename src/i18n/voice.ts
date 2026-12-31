import { activePause } from '@/domain/habits'
import { levelOf, tracksOf } from '@/domain/milestones'
import { streaksOf } from '@/domain/streaks'
import { dayInfo, type Timeline } from '@/domain/timeline'
import type { DayNum } from '@/domain/types'
import { t, tn } from '.'
import { cap, fmtAmount, fmtNumber, fmtRelative, unitCount } from './format'
import { stateName } from './progress'

/**
 * Lo que dice el personaje de un hábito. Siempre es un dato real de ese hábito: nunca premia sin
 * motivo ni reclama una falta.
 */
export function speak(tl: Timeline, day: DayNum = tl.today): string {
  const { habit, versions } = tl.bundle
  const s = streaksOf(tl)
  const info = dayInfo(tl, day)
  const done = info.state === 'done' || info.state === 'extra'
  const track = tracksOf(tl)[0]!
  const left = track.next.threshold - track.value
  const u = (n: number) => unitCount(s.unit, n)
  const total = u(track.value)
  if (habit.archivedOn) return t('Juntamos {x}. Aquí sigue todo guardado.', { x: total })
  if (activePause(tl.bundle, tl.today)) return t('Estoy en pausa. La racha se queda como estaba y nada se borra.')
  if (day < tl.today)
    return t('{d}: {s}.', { d: cap(fmtRelative(day, tl.today)), s: stateName(info.state, info.exceeded).toLowerCase() })
  if (info.state === 'rest') return t('Hoy toca descanso. La racha no se rompe.')
  if (track.value === 0 && !done) return t('Hoy empezamos. Con una vez basta.')
  if (habit.kind === 'limit' && !done)
    return info.exceeded
      ? t('Hoy nos pasamos. Queda anotado y mañana empieza en cero.')
      : t('Llevamos {a}. El límite es {b}. Yo vigilo.', {
          a: fmtNumber(info.value),
          b: fmtAmount('limit', info.target, versions.at(-1)!.goal.unit),
        })
  if (done && s.current > 1 && s.current >= s.best)
    return t('Vamos {x} al hilo. Es nuestra mejor marca.', { x: u(s.current) })
  if (left <= 3)
    return tn(left, 'Falta {x} para el nivel {n2}.', 'Faltan {x} para el nivel {n2}.', {
      x: u(left),
      n2: levelOf(tl) + 1,
    })
  if (!done && s.current > 0 && s.best > s.current && s.toRecord <= 5)
    return t('{x} más y rompemos nuestro récord de {b}.', { x: cap(u(s.toRecord)), b: fmtNumber(s.best) })
  if (done)
    return s.current > 1
      ? t('Listo por hoy. Vamos {x} al hilo.', { x: u(s.current) })
      : t('Listo por hoy. Ya son {x} en total.', { x: total })
  if (s.current >= 3) return t('Vamos {x} al hilo. ¿Seguimos?', { x: u(s.current) })
  return t('Ya son {x} en total, y eso no se borra. ¿Vamos por otro?', { x: total })
}
