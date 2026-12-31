import { useState } from 'react'
import { AIMS, draftFromTemplate, LIBRARY, type Aim } from '@/domain/library'
import { t } from '@/i18n'
import { describeGoal, describeSchedule } from '@/i18n/format'
import { aimName } from '@/i18n/progress'
import { useSettings, useToday } from '../hooks'
import { Sprite } from '../art/Sprite'
import { Chip } from '../kit'
import { back, go } from '../router'
import { ArrowLeft, Plus, Search } from '../pixel'

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function Library() {
  const today = useToday()
  const { weekStart } = useSettings()
  const [aim, setAim] = useState<Aim | null>(null)
  const [q, setQ] = useState('')
  const hits = LIBRARY.filter(
    (x) => (!aim || x.aim === aim) && fold(`${x.name} ${x.category} ${x.tip}`).includes(fold(q.trim())),
  )
  return (
    <div className="screen">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={() => back('habitos')} aria-label={t('Volver')}>
          <ArrowLeft size={21} aria-hidden />
        </button>
        <h1>{t('Biblioteca')}</h1>
        <button type="button" className="btn quiet sm" onClick={() => go('nuevo')}>
          {t('Desde cero')}
        </button>
      </header>
      <label className="search">
        <Search size={18} aria-hidden />
        <span className="sr">{t('Buscar en la biblioteca')}</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('Buscar: leer, agua, ahorro…')}
        />
      </label>
      <div className="chips" role="group" aria-label={t('Objetivo personal')}>
        <Chip on={!aim} onClick={() => setAim(null)}>
          {t('Todo')}
        </Chip>
        {AIMS.map((a) => (
          <Chip key={a} on={aim === a} onClick={() => setAim(aim === a ? null : a)}>
            {aimName(a)}
          </Chip>
        ))}
      </div>
      {!hits.length && (
        <p className="quiet-line">
          {t('Nada con ese nombre.')}{' '}
          <button type="button" className="btn quiet sm" onClick={() => go('nuevo')}>
            {t('Créalo desde cero')}
          </button>
        </p>
      )}
      <div className="library">
        {AIMS.filter((a) => hits.some((x) => x.aim === a)).map((a) => (
          <section key={a} className="section">
            <h2>{aimName(a)}</h2>
            <ul className="list">
              {hits
                .filter((x) => x.aim === a)
                .map((x) => {
                  const d = draftFromTemplate(x, today, weekStart)
                  return (
                    <li key={x.id}>
                      <button type="button" className="link-row" onClick={() => go(`plantilla/${x.id}`)}>
                        <Sprite look={x} />
                        <span className="grow">
                          <span className="title">{x.name}</span>
                          <span className="hint">
                            {describeSchedule(d.schedule)}
                            {describeGoal(d.kind, d.goal) && ` · ${describeGoal(d.kind, d.goal)}`}
                          </span>
                        </span>
                        <Plus size={19} aria-hidden className="chev" />
                      </button>
                    </li>
                  )
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
