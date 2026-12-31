import { useEffect } from 'react'
import { achievementsOf, type AchievementId } from '@/domain/achievements'
import { goalProgress, tracksOf } from '@/domain/milestones'
import type { Dataset } from '@/domain/analytics'
import { t, tn } from '@/i18n'
import { fmtDate, fmtNumber } from '@/i18n/format'
import { achievementText, milestoneTitle, sealLabel, trackAmount } from '@/i18n/progress'
import { haptic } from '@/platform/haptics'
import { closeCelebration, settingsOf, useApp, type Celebration as Event } from '@/state/store'
import type { Memory } from '@/state/memory'
import { Seal } from '../charts/Seal'
import { shareCard } from '../charts/shareCard'
import type { Look } from '../art/cast'
import { Party, Scene } from '../art/Scene'
import { Sprite } from '../art/Sprite'
import { effortSentence } from '../habit/Journey'
import { lastVersion, useDatasets } from '../hooks'
import { Sheet, useWorkSheetOpen } from '../kit'
import { achSeed } from '../screens/Achievements'
import { streaksOf } from '@/domain/streaks'
import { dayInfo } from '@/domain/timeline'
import { Share } from '../pixel'

interface View {
  title: string
  subject: string
  body: string
  next: string | null
  n: number
  label: string
  /** Personaje que festeja. Los logros generales no tienen uno propio. */
  look?: Look
}

/** Resuelve la clave del desbloqueo a lo que se muestra. null si ya no aplica. */
export function describeUnlock(e: Event, ds: Dataset, m: Memory): View | null {
  if (e.key.startsWith('global:')) {
    const a = achievementsOf(ds, [...m.notes.values()], settingsOf(m).weekStart).find((x) => x.key === e.key)
    if (!a) return null
    const x = achievementText(e.key.slice(7) as AchievementId)
    return {
      title: x.title,
      subject: t('Logro general'),
      body: x.body,
      next: null,
      n: achSeed(a),
      label: a.target > 1 ? fmtNumber(a.target) : '1',
    }
  }
  if (e.key.startsWith('goal:')) {
    const g = m.goals.get(e.key.slice(5))
    const tl = g && ds.timelines.find((x) => x.bundle.habit.id === g.habitId)
    if (!g || !tl || goalProgress(tl, g).reachedOn === null) return null
    return {
      title: g.name,
      subject: tl.bundle.habit.name,
      body: t('Te lo propusiste y lo cumpliste.'),
      next: t('¿Cuál será tu siguiente meta?'),
      n: g.target,
      label: fmtNumber(g.metric === 'amount' && tl.bundle.habit.kind === 'duration' ? g.target / 60 : g.target, 0),
      look: tl.bundle.habit,
    }
  }
  for (const tl of ds.timelines) {
    if (!e.key.startsWith(`${tl.bundle.habit.id}:`)) continue
    for (const tr of tracksOf(tl)) {
      const ms = tr.milestones.find((x) => x.key === e.key)
      if (!ms || ms.reachedOn === null) continue
      const unit = lastVersion(tl.bundle).goal.unit
      return {
        title: milestoneTitle(tr, ms.threshold, unit),
        subject: tl.bundle.habit.name,
        body: ms.threshold === 1 ? t('El primero es el que abre el camino.') : effortSentence(tl, ms),
        next: t('Lo que sigue: {m}, a {x} de distancia.', {
          m: milestoneTitle(tr, tr.next.threshold, unit).toLowerCase(),
          x: trackAmount(tr, Math.round((tr.next.threshold - tr.value) * 100) / 100, unit),
        }),
        n: ms.threshold,
        label: sealLabel(tr, ms.threshold),
        look: tl.bundle.habit,
      }
    }
  }
  return null
}

/** Celebra hitos y días completos. Los hitos pequeños usan una franja que no interrumpe. */
export function Celebration() {
  const event = useApp((s) => s.celebration)
  const memory = useApp((s) => s.memory)
  const full = useApp((s) => s.completedDay)
  const { all } = useDatasets()
  const view = event ? describeUnlock(event, all, memory) : null
  const small = event?.weight === 1
  const busy = useWorkSheetOpen()

  useEffect(() => {
    if (event && !busy) haptic(event.weight === 3 ? 'major' : 'success')
  }, [event, busy])
  // El registro que lo desbloqueó ya no existe: no hay nada que celebrar.
  const stale = event !== null && view === null
  useEffect(() => {
    if (stale) closeCelebration()
  }, [stale])
  useEffect(() => {
    if (!event || !small || busy) return
    const id = setTimeout(closeCelebration, 7000)
    return () => clearTimeout(id)
  }, [event, small, busy])

  // Nunca interrumpe un registro a medias: espera a que se cierre la hoja.
  if (busy) return null
  if (event && view && !small)
    return (
      <Sheet
        celebration
        title={<span className="sr">{t('Hito alcanzado')}</span>}
        onClose={closeCelebration}
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() =>
                void shareCard({
                  habit: view.subject,
                  title: view.title,
                  date: fmtDate(event.reachedOn),
                  n: view.n,
                  weight: event.weight,
                  label: view.label,
                  ...(view.look && { look: view.look }),
                })
              }
            >
              <Share size={18} aria-hidden /> {t('Compartir')}
            </button>
            <button type="button" className="btn primary" onClick={closeCelebration}>
              {t('Seguir')}
            </button>
          </>
        }
      >
        <div className={`celebrate w${event.weight}`}>
          <Confetti />
          <Sprite {...(view.look ? { look: view.look } : { row: 0 })} k={event.weight === 3 ? 4 : 3} pose="festeja" />
          <Seal
            n={view.n}
            weight={event.weight}
            reached
            animate
            size={event.weight === 3 ? 176 : 144}
            label={view.label}
          />
          <h3>{view.title}</h3>
          <p className="muted">
            {view.subject} · {fmtDate(event.reachedOn)}
          </p>
          <p>{view.body}</p>
          {view.next && <p className="hint">{view.next}</p>}
          {event.more > 0 && (
            <p className="hint">
              {tn(
                event.more,
                'También alcanzaste otro logro. Está en Logros.',
                'También alcanzaste otros {n} logros. Están en Logros.',
              )}
            </p>
          )}
        </div>
      </Sheet>
    )
  if (full !== null) return <FullDay day={full} ds={all} extra={event && view} />
  if (event && view)
    return (
      <div className="celebrate-strip" role="status">
        <Seal n={view.n} weight={1} reached animate size={54} label={view.label} />
        <span className="grow">
          <b>{view.title}</b>
          <span>{view.subject}</span>
        </span>
        <button type="button" onClick={closeCelebration}>
          {t('Genial')}
        </button>
      </div>
    )
  return null
}

/** Lluvia de pixeles. Decorativa; se apaga con el movimiento reducido. */
const Confetti = () => (
  <span className="confetti" aria-hidden>
    {Array.from({ length: 18 }, (_, i) => (
      <i key={i} style={{ left: `${(i * 37 + 4) % 100}%`, animationDelay: `${-((i * 7) % 18) / 10}s` }} />
    ))}
  </span>
)

function FullDay({ day, ds, extra }: { day: number; ds: Dataset; extra: View | null }) {
  const close = () => useApp.setState({ completedDay: null, celebration: null })
  const minutes = useApp((s) => s.minutes)
  const items = ds.timelines.filter((tl) => ['done', 'extra'].includes(dayInfo(tl, day).state))
  const longest = items.reduce((m, tl) => Math.max(m, streaksOf(tl).unit === 'day' ? streaksOf(tl).current : 0), 0)
  useEffect(() => haptic('success'), [])
  return (
    <Sheet
      celebration
      title={<span className="sr">{t('Día completo')}</span>}
      onClose={close}
      footer={
        <button type="button" className="btn primary" onClick={close}>
          {t('Cerrar el día')}
        </button>
      }
    >
      <div className="full-day">
        <Scene minutes={minutes}>
          <Confetti />
          <Party
            cheer
            items={items.map((tl) => ({ id: tl.bundle.habit.id, look: tl.bundle.habit, on: true }))}
            label={t('Todo el equipo festeja')}
          />
        </Scene>
        <h3>{t('Equipo completo')}</h3>
        <p>
          {tn(items.length, 'Cumpliste {n} hábito este {d}.', 'Cumpliste {n} hábitos este {d}.', {
            d: fmtDate(day, 'full'),
          })}
        </p>
        {longest >= 3 && <p>{t('Tu racha más larga de hoy va en {n} días.', { n: longest })}</p>}
      </div>
      {extra && (
        <div className="full-extra">
          <Seal n={extra.n} weight={1} reached animate size={54} label={extra.label} />
          <span className="grow">
            <b>{extra.title}</b>
            <span>{extra.subject}</span>
          </span>
        </div>
      )}
    </Sheet>
  )
}
