import { ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { achievementsOf, type Achievement } from '@/domain/achievements'
import { nearestMilestone, tracksOf, type Milestone, type Track } from '@/domain/milestones'
import type { Timeline } from '@/domain/timeline'
import { t, tn } from '@/i18n'
import { fmtDate, fmtNumber } from '@/i18n/format'
import { achievementText, milestoneTitle, sealLabel, trackAmount } from '@/i18n/progress'
import { useApp } from '@/state/store'
import { Seal } from '../charts/Seal'
import { shareMilestone } from '../charts/shareCard'
import { GoalCard, GoalSheet } from '../habit/GoalSheet'
import { MilestoneSheet } from '../habit/Journey'
import { lastVersion, useDatasets, useSettings } from '../hooks'
import { Badge, Bar, Empty, Segmented, Section, Sheet } from '../kit'
import { go } from '../router'

type Tab = 'habitos' | 'metas' | 'generales'

export function Achievements({ tab: raw }: { tab?: string | undefined }) {
  const { all, active } = useDatasets()
  const { weekStart } = useSettings()
  const memory = useApp((s) => s.memory)
  const tab: Tab = raw === 'metas' || raw === 'generales' ? raw : 'habitos'
  const [goal, setGoal] = useState<{ habit: string; id?: string } | 'pick' | null>(null)
  const [open, setOpen] = useState<Achievement | null>(null)
  const [recent, setRecent] = useState<{ tl: Timeline; track: Track; m: Milestone } | null>(null)
  const global = useMemo(
    () => achievementsOf(all, [...memory.notes.values()], weekStart),
    [all, memory.notes, weekStart],
  )
  const latest = useMemo(
    () =>
      all.timelines
        .flatMap((tl) =>
          tracksOf(tl).flatMap((track) =>
            track.milestones.filter((m) => m.reachedOn !== null).map((m) => ({ tl, track, m })),
          ),
        )
        .sort((a, b) => b.m.reachedOn! - a.m.reachedOn! || b.m.weight - a.m.weight || b.m.threshold - a.m.threshold),
    [all],
  )
  const got = global.filter((a) => a.reachedOn !== null)
  const goals = [...memory.goals.values()].sort((a, b) => a.createdAt - b.createdAt)
  const sel = goal && goal !== 'pick' ? all.timelines.find((x) => x.bundle.habit.id === goal.habit) : undefined

  return (
    <div className="screen">
      <header className="topbar">
        <h1>{t('Logros')}</h1>
        <span className="muted small num">{tn(latest.length + got.length, '{n} alcanzado', '{n} alcanzados')}</span>
      </header>
      <Segmented<Tab>
        label={t('Tipo de logro')}
        value={tab}
        onChange={(x) => go(x === 'habitos' ? 'logros' : `logros/${x}`, { replace: true })}
        options={[
          { value: 'habitos', label: t('Por hábito') },
          { value: 'metas', label: t('Mis metas') },
          { value: 'generales', label: t('Generales') },
        ]}
      />
      {tab === 'habitos' &&
        (active.timelines.length === 0 ? (
          <Empty
            title={t('El recorrido empieza con un hábito')}
            body={t('Cada hábito tiene su propio camino de hitos, de un día a mil y más.')}
          >
            <button type="button" className="btn primary" onClick={() => go('nuevo')}>
              {t('Crear hábito')}
            </button>
          </Empty>
        ) : (
          <>
            {latest.length > 0 && (
              <Section title={t('Recientes')}>
                <ul className="seal-row">
                  {latest.slice(0, 8).map(({ tl, track, m }) => (
                    <li key={m.key}>
                      <button type="button" onClick={() => setRecent({ tl, track, m })}>
                        <Seal
                          n={m.threshold}
                          weight={m.weight}
                          reached
                          size={78}
                          label={sealLabel(track, m.threshold)}
                        />
                        <b className="clip">{tl.bundle.habit.name}</b>
                        <span className="hint">
                          {milestoneTitle(track, m.threshold, lastVersion(tl.bundle).goal.unit)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            <Section title={t('Recorridos')}>
              <ul className="list">
                {active.timelines.map((tl) => {
                  const { track, milestone } = nearestMilestone(tl)
                  const h = tl.bundle.habit
                  const unit = lastVersion(tl.bundle).goal.unit
                  const left = Math.max(0, Math.round((milestone.threshold - track.value) * 100) / 100)
                  return (
                    <li key={h.id} data-color={h.color}>
                      <button type="button" className="link-row" onClick={() => go(`habito/${h.id}/recorrido`)}>
                        <Badge icon={h.icon} color={h.color} />
                        <span className="grow">
                          <span className="title">{h.name}</span>
                          <span className="hint">
                            {milestoneTitle(track, milestone.threshold, unit)} ·{' '}
                            {t('faltan {x}', { x: trackAmount(track, left, unit) })}
                          </span>
                          <Bar
                            gold
                            value={track.toNext}
                            label={t('Avance de {name} al siguiente hito', { name: h.name })}
                          />
                        </span>
                        <ChevronRight size={18} aria-hidden className="chev" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Section>
          </>
        ))}
      {tab === 'metas' && (
        <>
          {goals.length ? (
            <div className="goal-grid">
              {goals.map((g) => {
                const tl = all.timelines.find((x) => x.bundle.habit.id === g.habitId)
                return (
                  tl && <GoalCard key={g.id} tl={tl} goal={g} onOpen={() => setGoal({ habit: g.habitId, id: g.id })} />
                )
              })}
            </div>
          ) : (
            <Empty
              title={t('Metas a tu medida')}
              body={t('Leer mil páginas, entrenar cien veces, sostener 90 % durante tres meses.')}
            />
          )}
          {active.timelines.length > 0 && (
            <button type="button" className="btn primary" onClick={() => setGoal('pick')}>
              <Plus size={18} aria-hidden /> {t('Nueva meta')}
            </button>
          )}
        </>
      )}
      {tab === 'generales' && (
        <ul className="badge-grid">
          {global.map((a) => {
            const x = achievementText(a.id)
            return (
              <li key={a.id}>
                <button type="button" onClick={() => setOpen(a)}>
                  <Seal
                    n={achSeed(a)}
                    weight={a.weight}
                    reached={a.reachedOn !== null}
                    size={84}
                    label={a.target > 1 ? fmtNumber(a.target) : '1'}
                  />
                  <b>{x.title}</b>
                  <span className="hint">
                    {a.reachedOn !== null
                      ? fmtDate(a.reachedOn)
                      : a.target > 1
                        ? t('{a} de {b}', { a: fmtNumber(a.current), b: fmtNumber(a.target) })
                        : t('Por alcanzar')}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {open && (
        <Sheet
          title={achievementText(open.id).title}
          onClose={() => setOpen(null)}
          footer={
            open.reachedOn !== null && (
              <button
                type="button"
                className="btn primary"
                onClick={() =>
                  void shareMilestone({
                    habit: 'Surco',
                    title: achievementText(open.id).title,
                    date: fmtDate(open.reachedOn!),
                    n: achSeed(open),
                    weight: open.weight,
                    label: open.target > 1 ? fmtNumber(open.target) : '1',
                  })
                }
              >
                {t('Compartir tarjeta')}
              </button>
            )
          }
        >
          <div className="milestone-sheet">
            <Seal
              n={achSeed(open)}
              weight={open.weight}
              reached={open.reachedOn !== null}
              size={148}
              label={open.target > 1 ? fmtNumber(open.target) : '1'}
            />
            <p>{achievementText(open.id).body}</p>
            <p className="hint">
              {open.reachedOn !== null
                ? t('Alcanzado el {d}', { d: fmtDate(open.reachedOn) })
                : t('Llevas {a} de {b}', { a: fmtNumber(open.current), b: fmtNumber(open.target) })}
            </p>
          </div>
        </Sheet>
      )}
      {goal === 'pick' && (
        <Sheet title={t('¿Para qué hábito?')} onClose={() => setGoal(null)}>
          <ul className="list">
            {active.timelines.map(({ bundle: { habit: h } }) => (
              <li key={h.id}>
                <button type="button" className="link-row" onClick={() => setGoal({ habit: h.id })}>
                  <Badge icon={h.icon} color={h.color} size={34} />
                  <span className="grow title">{h.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      {sel && goal && goal !== 'pick' && (
        <GoalSheet
          key={goal.habit}
          tl={sel}
          goal={goal.id ? memory.goals.get(goal.id) : undefined}
          onClose={() => setGoal(null)}
        />
      )}
      {recent && <MilestoneSheet tl={recent.tl} track={recent.track} m={recent.m} onClose={() => setRecent(null)} />}
    </div>
  )
}
/** Semilla del dibujo: distinta por logro aunque compartan cantidad. */
export const achSeed = (a: Pick<Achievement, 'id' | 'target'>) => a.target + a.id.length * 3
