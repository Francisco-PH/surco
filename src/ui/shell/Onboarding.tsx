import { ArrowLeft, Check } from 'lucide-react'
import { useState } from 'react'
import { draftFromTemplate, LIBRARY } from '@/domain/library'
import type { ThemePref } from '@/domain/types'
import { t, tn } from '@/i18n'
import { describeGoal, describeSchedule } from '@/i18n/format'
import { addHabit, saveProfile, saveSettings } from '@/state/actions'
import { now } from '@/state/store'
import { FieldArt } from '../charts/FieldArt'
import { useSettings, useToday } from '../hooks'
import { Badge, Field, Segmented } from '../kit'
import { go } from '../router'
import { BRAND, Logo } from './Logo'

const PICKS = ['agua', 'leer', 'meditar', 'ejercicio', 'caminar', 'dormir', 'gastos', 'diario', 'redes']

/** Bienvenida en tres pasos. Todo se puede omitir y nada exige cuenta. */
export function Onboarding() {
  const today = useToday()
  const settings = useSettings()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [demo, setDemo] = useState(0)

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
      <section className="ob-art on-field">
        <div className="ob-brand">
          <Logo size={34} /> {BRAND}
        </div>
        <FieldArt
          items={Array.from({ length: 7 }, (_, i) => ({
            id: String(i),
            progress: step === 1 ? (i < demo ? 1 : 0) : [1, 1, 0.85, 1, 0.6, 1, 0.35][i]!,
            streak: 3 + i * 6,
          }))}
          label={t('Ilustración: surcos que se llenan con cada día cumplido')}
        />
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
              {t('Cada hábito es un surco. Al cumplirlo se llena de dorado; con la constancia se hace más profundo.')}
            </p>
            <button type="button" className="ob-try" onClick={() => setDemo((d) => (d >= 7 ? 0 : d + 1))}>
              <span className={`log${demo >= 7 ? ' done' : ''}`} data-color="petroleo">
                {demo >= 7 ? <Check size={22} strokeWidth={3} aria-hidden /> : <span className="num">{demo}</span>}
              </span>
              <span className="grow">
                {demo >= 7
                  ? t('Siete de siete. Así se ve una semana completa.')
                  : t('Pruébalo: toca para llenar un surco')}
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
                      <Badge icon={x.icon} color={x.color} size={36} done={on} />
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
