import { useState } from 'react'
import { draftFromTemplate, LIBRARY } from '@/domain/library'
import type { ThemePref } from '@/domain/types'
import { t, tn } from '@/i18n'
import { describeGoal, describeSchedule } from '@/i18n/format'
import { addHabit, saveProfile, saveSettings } from '@/state/actions'
import { now, useApp } from '@/state/store'
import { type Look, type Who } from '../art/cast'
import { Party, Scene } from '../art/Scene'
import { Sprite } from '../art/Sprite'
import { useSettings, useToday } from '../hooks'
import { Field, Segmented } from '../kit'
import { go } from '../router'
import { BRAND } from './Logo'
import { ArrowLeft, Check } from '../pixel'

/** Elenco de la portada, cada quien con su paleta original. */
const TEAM: [Who, Look['color']][] = [
  ['brio', 'barro'],
  ['jarro', 'barro'],
  ['folio', 'anil'],
  ['cuerda', 'petroleo'],
  ['morralla', 'maiz'],
  ['quinque', 'bugambilia'],
  ['penca', 'nopal'],
]
const PICKS = ['agua', 'leer', 'meditar', 'ejercicio', 'caminar', 'dormir', 'gastos', 'diario', 'redes']

/** Bienvenida en tres pasos. Todo se puede omitir y nada exige cuenta. */
export function Onboarding() {
  const today = useToday()
  const settings = useSettings()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [demo, setDemo] = useState(0)
  const minutes = useApp((s) => s.minutes)

  const finish = (route: string) => {
    for (const id of picked) {
      const x = LIBRARY.find((l) => l.id === id)
      if (x) addHabit(draftFromTemplate(x, today, settings.weekStart))
    }
    void saveProfile({ name: name.trim().slice(0, 40), onboardedAt: now() })
    go(route, { replace: true })
  }
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  return (
    <div className="onboarding">
      <section className="ob-art">
        <Scene minutes={minutes}>
          <p className="ob-brand">{BRAND}</p>
          <Party
            items={TEAM.map(([who, color], i) => ({
              id: who,
              look: { icon: who, color },
              on: step !== 1 || i < demo,
            }))}
            label={t('Ilustración: {n} personajes de Surco en el desierto', { n: TEAM.length })}
          />
        </Scene>
      </section>
      <section className="ob-panel">
        <div className="ob-steps" aria-label={t('Paso {n} de 3', { n: step + 1 })} role="img">
          {[0, 1, 2].map((i) => (
            <i key={i} className={i <= step ? 'on' : ''} />
          ))}
        </div>
        {step === 0 && (
          <>
            <h1>{t('Lo que repites deja huella')}</h1>
            <p className="lead-text">
              {t('Surco te ayuda a sostener tus hábitos y a ver cómo, día tras día, se vuelven parte de ti.')}
            </p>
            <Field label={t('¿Cómo te llamas?')} optional={t('(opcional)')}>
              {(p) => (
                <input
                  {...p}
                  className="input"
                  value={name}
                  maxLength={40}
                  autoComplete="given-name"
                  onChange={(e) => setName(e.target.value)}
                />
              )}
            </Field>
            <div className="field">
              <span className="label">{t('Apariencia')}</span>
              <Segmented<ThemePref>
                label={t('Apariencia')}
                value={settings.theme}
                onChange={(theme) => void saveSettings({ theme })}
                options={[
                  { value: 'system', label: t('Sistema') },
                  { value: 'light', label: t('Claro') },
                  { value: 'dark', label: t('Oscuro') },
                ]}
              />
            </div>
            <p className="hint">{t('Sin cuenta y sin anuncios. Tus datos se guardan solo en este dispositivo.')}</p>
          </>
        )}
        {step === 1 && (
          <>
            <h1>{t('Un toque y queda registrado')}</h1>
            <p className="lead-text">
              {t('Cada hábito tiene un personaje. Duerme mientras falta y se pone en camino cuando cumples.')}
            </p>
            <button type="button" className="ob-try" onClick={() => setDemo((d) => (d >= 7 ? 0 : d + 1))}>
              <span className={`log${demo >= 7 ? ' done' : ''}`} data-color="petroleo">
                {demo >= 7 ? <Check size={24} aria-hidden /> : <span className="num">{demo}</span>}
              </span>
              <span className="grow">
                {demo >= 7
                  ? t('Siete de siete. Así se ve una semana completa.')
                  : t('Pruébalo: toca para despertar a uno')}
              </span>
            </button>
            <ul className="ob-points">
              <li>{t('Los días que no tocan nunca rompen tu racha.')}</li>
              <li>{t('Puedes pausar, descansar y corregir días pasados.')}</li>
              <li>{t('Los avances parciales también quedan guardados.')}</li>
            </ul>
          </>
        )}
        {step === 2 && (
          <>
            <h1>{t('¿Por dónde empiezas?')}</h1>
            <p className="lead-text">{t('Uno o dos bastan. Podrás ajustar cada detalle después.')}</p>
            <ul className="ob-picks">
              {PICKS.map((id) => {
                const x = LIBRARY.find((l) => l.id === id)!
                const d = draftFromTemplate(x, today, settings.weekStart)
                const on = picked.includes(id)
                return (
                  <li key={id}>
                    <button type="button" aria-pressed={on} onClick={() => toggle(id)}>
                      <Sprite look={x} pose={on ? 'listo' : 'duerme'} />
                      <span className="grow">
                        <b>{x.name}</b>
                        <span className="hint">
                          {describeSchedule(d.schedule)}
                          {describeGoal(d.kind, d.goal) && ` · ${describeGoal(d.kind, d.goal)}`}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <button type="button" className="btn quiet" onClick={() => finish('nuevo')}>
              {t('Prefiero crear el mío')}
            </button>
          </>
        )}
        <div className="ob-foot">
          {step > 0 ? (
            <button
              type="button"
              className="icon-btn outlined"
              onClick={() => setStep(step - 1)}
              aria-label={t('Paso anterior')}
            >
              <ArrowLeft size={20} aria-hidden />
            </button>
          ) : (
            <button type="button" className="btn quiet" onClick={() => finish('hoy')}>
              {t('Omitir')}
            </button>
          )}
          <button type="button" className="btn primary" onClick={() => (step < 2 ? setStep(step + 1) : finish('hoy'))}>
            {step < 2
              ? t('Continuar')
              : picked.length
                ? tn(picked.length, 'Empezar con {n} hábito', 'Empezar con {n} hábitos')
                : t('Empezar en blanco')}
          </button>
        </div>
      </section>
    </div>
  )
}
