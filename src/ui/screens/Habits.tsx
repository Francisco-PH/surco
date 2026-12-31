import { useState } from 'react'
import { rate, tallyHabit } from '@/domain/analytics'
import { toISO } from '@/domain/dates'
import { activePause } from '@/domain/habits'
import { levelOf } from '@/domain/milestones'
import { streaksOf } from '@/domain/streaks'
import type { Timeline } from '@/domain/timeline'
import { t, tn } from '@/i18n'
import { describeGoal, describeSchedule, fmtPct, unitCount } from '@/i18n/format'
import { pauseHabits, resumeHabits } from '@/state/actions'
import { toast, useApp } from '@/state/store'
import { lastVersion, useDatasets, useToday } from '../hooks'
import { Sprite } from '../art/Sprite'
import { Empty, Field, Segmented, Sheet } from '../kit'
import { go } from '../router'
import { ReorderSheet } from './ReorderSheet'
import { Archive, ArrowDownUp, BookOpen, Crown, Flag, Flame, Plane, Plus, Star } from '../pixel'

type Tab = 'active' | 'paused' | 'archived'

export function Habits({ tab: initial }: { tab?: string | undefined }) {
  const { all, active } = useDatasets()
  const today = useToday()
  const cats = useApp((s) => s.memory.categories)
  const [tab, setTab] = useState<Tab>(initial === 'archivados' ? 'archived' : 'active')
  const [reorder, setReorder] = useState(false)
  const [vacation, setVacation] = useState(false)
  const paused = active.timelines.filter((tl) => activePause(tl.bundle, today))
  const running = active.timelines.filter((tl) => !activePause(tl.bundle, today))
  const archived = all.timelines.filter((tl) => tl.bundle.habit.archivedOn)
  const list = { active: running, paused, archived }[tab]
  const groups = [...cats.values()]
    .sort((a, b) => a.order - b.order)
    .map((c) => ({ id: c.id, name: c.name, items: list.filter((tl) => tl.bundle.habit.categoryId === c.id) }))
    .concat({
      id: 'none',
      name: t('Sin categoría'),
      items: list.filter((tl) => !cats.has(tl.bundle.habit.categoryId ?? '')),
    })
    .filter((g) => g.items.length)

  return (
    <div className="screen">
      <header className="topbar">
        <h1>{t('Hábitos')}</h1>
        {active.timelines.length > 1 && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => setReorder(true)}
            aria-label={t('Reordenar hábitos')}
          >
            <ArrowDownUp size={20} aria-hidden />
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          onClick={() => go('biblioteca')}
          aria-label={t('Biblioteca de hábitos')}
        >
          <BookOpen size={20} aria-hidden />
        </button>
        <button type="button" className="btn primary sm" onClick={() => go('nuevo')}>
          <Plus size={18} aria-hidden /> {t('Nuevo')}
        </button>
      </header>
      {(paused.length > 0 || archived.length > 0) && (
        <Segmented<Tab>
          label={t('Estado')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'active', label: t('Activos ({n})', { n: running.length }) },
            { value: 'paused', label: t('En pausa ({n})', { n: paused.length }) },
            { value: 'archived', label: t('Archivados ({n})', { n: archived.length }) },
          ]}
        />
      )}
      {!list.length && tab === 'active' && (
        <Empty
          title={active.timelines.length ? t('Todo está en pausa') : t('Todavía no hay hábitos')}
          body={
            active.timelines.length
              ? t('Reanuda uno cuando estés listo. Tus rachas te esperan.')
              : t('Crea uno a tu medida o parte de una sugerencia.')
          }
        >
          <button type="button" className="btn primary" onClick={() => go('nuevo')}>
            {t('Crear hábito')}
          </button>
          <button type="button" className="btn" onClick={() => go('biblioteca')}>
            {t('Ver sugerencias')}
          </button>
        </Empty>
      )}
      {!list.length && tab !== 'active' && (
        <p className="quiet-line">{tab === 'paused' ? t('Ningún hábito en pausa.') : t('Ningún hábito archivado.')}</p>
      )}
      <div className="stack">
        {groups.map((g) => (
          <section key={g.id} className="section">
            <h2>{g.name}</h2>
            <ul className="team">
              {g.items.map((tl) => (
                <Item key={tl.bundle.habit.id} tl={tl} today={today} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {tab === 'active' && running.length > 1 && (
        <button type="button" className="note-line" onClick={() => setVacation(true)}>
          <Plane size={18} aria-hidden />
          <span className="grow">
            {t('¿Viaje o descanso?')} <span className="muted">{t('Pausa todos tus hábitos sin perder rachas.')}</span>
          </span>
        </button>
      )}
      {tab === 'paused' && paused.length > 1 && (
        <button type="button" className="btn" onClick={() => resumeHabits(paused.map((tl) => tl.bundle.habit.id))}>
          {t('Reanudar todos')}
        </button>
      )}
      {reorder && <ReorderSheet onClose={() => setReorder(false)} />}
      {vacation && <VacationSheet ids={running.map((tl) => tl.bundle.habit.id)} onClose={() => setVacation(false)} />}
    </div>
  )
}

function Item({ tl, today }: { tl: Timeline; today: number }) {
  const { habit } = tl.bundle
  const v = lastVersion(tl.bundle)
  const s = streaksOf(tl)
  const r = rate(tallyHabit(tl, { from: today - 29, to: today }))
  const goal = describeGoal(habit.kind, v.goal)
  const resting = !!habit.archivedOn || !!activePause(tl.bundle, today)
  const days = tl.successDays.length
  const rank =
    days >= 365 ? (
      <Crown size={18} aria-label={t('Un año cumplido')} />
    ) : days >= 100 ? (
      <Star size={18} aria-label={t('100 días cumplidos')} />
    ) : days >= 30 ? (
      <Flag size={18} aria-label={t('30 días cumplidos')} />
    ) : null
  return (
    <li data-color={habit.color}>
      <button type="button" className="card" onClick={() => go(`habito/${habit.id}`)}>
        <span className="stage">
          <Sprite look={habit} k={3} pose={resting ? 'duerme' : 'reposo'} />
          {rank && <span className="rank">{rank}</span>}
        </span>
        <span className="title">
          {habit.name} {habit.archivedOn && <Archive size={12} aria-label={t('Archivado')} />}
        </span>
        <span className="card-line num">
          {t('Nivel {n}', { n: levelOf(tl) })}
          {!habit.archivedOn && ` · ${fmtPct(r)}`}
          {!habit.archivedOn && s.current > 1 && (
            <span className="streak">
              <Flame size={12} /> <span className="sr">{t('racha')}</span> {unitCount(s.unit, s.current)}
            </span>
          )}
        </span>
        <span className="hint">
          {describeSchedule(v.schedule)}
          {goal && ` · ${goal}`}
        </span>
      </button>
    </li>
  )
}

export function VacationSheet({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const today = useToday()
  const [from, setFrom] = useState(toISO(today))
  const [to, setTo] = useState('')
  const bad = to !== '' && to < from
  return (
    <Sheet
      title={ids.length === 1 ? t('Pausar hábito') : t('Pausar mis hábitos')}
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn primary"
          disabled={bad || !from}
          onClick={() => {
            pauseHabits(ids, from, to || null, ids.length === 1 ? 'pause' : 'vacation')
            if (from > toISO(today)) toast(t('La pausa quedó programada'))
            onClose()
          }}
        >
          {tn(ids.length, 'Pausar {n} hábito', 'Pausar {n} hábitos')}
        </button>
      }
    >
      <p className="muted">
        {t('Los días en pausa no cuentan como incumplidos y tus rachas continúan donde se quedaron.')}
      </p>
      <div className="pair">
        <Field label={t('Desde')}>
          {(p) => <input {...p} type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />}
        </Field>
        <Field label={t('Hasta')} optional={t('(opcional)')} error={bad ? t('Debe ser posterior al inicio.') : null}>
          {(p) => (
            <input {...p} type="date" className="input" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          )}
        </Field>
      </div>
    </Sheet>
  )
}
