import { useMemo, useState } from 'react'
import { COLORS, draftOf, emptyDraft, validateDraft, type HabitDraft } from '@/domain/habits'
import { draftFromTemplate, LIBRARY } from '@/domain/library'
import { duplicateDraft } from '@/domain/habits'
import type { HabitKind, Moment } from '@/domain/types'
import { t } from '@/i18n'
import { describeGoal, describeSchedule } from '@/i18n/format'
import { draftErrorText, momentName } from '@/i18n/progress'
import { addHabit, saveReminders, updateHabit } from '@/state/actions'
import { toast, useApp } from '@/state/store'
import { ReminderFields, type ReminderDraft } from '../habit/ReminderFields'
import { ScheduleField, Stepper } from '../habit/ScheduleField'
import { useSettings, useToday } from '../hooks'
import { CAST, WHO, whoOf, type Look, type Who } from '../art/cast'
import { Sprite } from '../art/Sprite'
import { COLOR_NAMES } from '../icons'
import { Field, Segmented, Sheet, Switch } from '../kit'
import { back, go } from '../router'
import { ArrowLeft, ChevronDown } from '../pixel'

export function HabitForm({ mode, id }: { mode: 'new' | 'edit' | 'duplicate' | 'template'; id?: string | undefined }) {
  const today = useToday()
  const settings = useSettings()
  const memory = useApp((s) => s.memory)
  const b = id ? memory.bundles.get(id) : undefined
  const initial = useMemo<HabitDraft>(() => {
    if (mode === 'edit' && b) return draftOf(b)
    if (mode === 'duplicate' && b) return duplicateDraft(b, today, t('(copia)'))
    const tpl = mode === 'template' ? LIBRARY.find((x) => x.id === id) : undefined
    return tpl ? draftFromTemplate(tpl, today, settings.weekStart) : emptyDraft(today)
    // El borrador se calcula una vez: editar no debe reiniciarlo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [d, setD] = useState(initial)
  const [target, setTarget] = useState(String(initial.goal.target))
  const [reminders, setReminders] = useState<ReminderDraft[]>(() =>
    mode === 'edit' && b
      ? [...memory.reminders.values()].filter((r) => r.habitId === id).sort((a, c) => a.time.localeCompare(c.time))
      : [],
  )
  const [tried, setTried] = useState(false)
  const [more, setMore] = useState(mode === 'edit')
  const [picker, setPicker] = useState(false)
  const patch = (p: Partial<HabitDraft>) => setD((x) => ({ ...x, ...p }))
  const errors = validateDraft(d)
  const err = (k: keyof HabitDraft) => (tried && errors[k] ? draftErrorText(errors[k]) : null)
  const editing = mode === 'edit' && !!b

  if (mode === 'edit' && !b) return null

  const setKind = (kind: HabitKind) => {
    const preset = { check: [1, ''], quantity: [8, 'vasos'], duration: [15, 'min'], limit: [0, 'veces'] }[kind] as [
      number,
      string,
    ]
    setTarget(String(preset[0]))
    const period = d.schedule.type === 'weekly' || d.schedule.type === 'monthly'
    patch({
      kind,
      goal: { target: preset[0], unit: preset[1], taper: null },
      ...(kind === 'limit' && period ? { schedule: { type: 'daily' } } : {}),
    })
  }
  const setGoalNumber = (s: string) => {
    setTarget(s)
    const n = Number(s.replace(',', '.'))
    patch({ goal: { ...d.goal, target: s.trim() === '' ? NaN : n } })
  }
  const submit = () => {
    setTried(true)
    if (Object.keys(errors).length) {
      const inMore = ['startDate', 'endDate', 'preferredTime'].some((k) => k in errors)
      if (inMore) setMore(true)
      setTimeout(() =>
        document.querySelector<HTMLElement>('[aria-invalid="true"], .error')?.scrollIntoView?.({ block: 'center' }),
      )
      return
    }
    const target = editing ? (updateHabit(b.habit.id, d), b.habit.id) : addHabit(d)
    saveReminders(target, reminders)
    if (editing) back(`habito/${target}`)
    else {
      toast(t('{name} ya está en tu día', { name: d.name.trim() }), {
        action: { label: t('Ver'), run: () => go(`habito/${target}`) },
      })
      go('hoy', { replace: true })
    }
  }
  const kinds: { value: HabitKind; title: string; note: string }[] = [
    { value: 'check', title: t('Hacerlo'), note: t('Tender la cama') },
    { value: 'quantity', title: t('Cantidad'), note: t('8 vasos, 20 páginas') },
    { value: 'duration', title: t('Tiempo'), note: t('15 minutos') },
    { value: 'limit', title: t('Dejar o limitar'), note: t('Máximo 2, o cero') },
  ]
  const cats = [...memory.categories.values()].sort((a, c) => a.order - c.order)
  const totalQuota = 'measure' in d.schedule && d.schedule.measure === 'total'

  return (
    <div className="screen narrow">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={() => back('habitos')} aria-label={t('Volver')}>
          <ArrowLeft size={21} aria-hidden />
        </button>
        <h1>{editing ? t('Editar hábito') : t('Nuevo hábito')}</h1>
        {!editing && mode !== 'template' && (
          <button type="button" className="btn quiet sm" onClick={() => go('biblioteca')}>
            {t('Sugerencias')}
          </button>
        )}
      </header>
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {!editing && <CastPicker look={d} onPick={(icon) => patch({ icon, color: CAST[icon].color })} />}
        <div className="name-row" data-color={d.color}>
          <button
            type="button"
            className="face"
            onClick={() => setPicker(true)}
            aria-label={t('Cambiar personaje y color')}
          >
            <Sprite look={d} k={2} pose="reposo" />
          </button>
          <div className="grow">
            <Field label={t('Nombre')} error={err('name')}>
              {(p) => (
                <input
                  {...p}
                  className="input big"
                  value={d.name}
                  maxLength={80}
                  autoComplete="off"
                  enterKeyHint="done"
                  placeholder={t('Leer antes de dormir')}
                  onChange={(e) => patch({ name: e.target.value })}
                />
              )}
            </Field>
          </div>
        </div>

        {!editing ? (
          <div className="field">
            <span className="label" id="kind-l">
              {t('¿Cómo se cumple?')}
            </span>
            <div className="kinds" role="radiogroup" aria-labelledby="kind-l">
              {kinds.map((k) => (
                <button
                  key={k.value}
                  type="button"
                  role="radio"
                  aria-checked={d.kind === k.value}
                  onClick={() => setKind(k.value)}
                >
                  <b>{k.title}</b>
                  <span>{k.note}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="hint">
            {t(
              'Los cambios de meta o frecuencia valen a partir de hoy. Tu historial anterior se conserva tal como fue.',
            )}
          </p>
        )}

        {d.kind === 'check' ? (
          <div className="field">
            <span className="label">{t('Veces al día')}</span>
            <Stepper
              value={d.goal.target || 1}
              min={1}
              max={20}
              onChange={(n) =>
                patch({ goal: { ...d.goal, target: n, unit: n > 1 && !d.goal.unit ? 'veces' : d.goal.unit } })
              }
              text={d.goal.target > 1 ? t('{n} veces al día', { n: d.goal.target }) : t('Una vez al día')}
            />
          </div>
        ) : (
          <div className={d.kind === 'duration' ? '' : 'pair'}>
            <Field
              label={d.kind === 'limit' ? t('Máximo por día') : totalQuota ? t('Meta del periodo') : t('Meta por día')}
              error={err('goal')}
              {...(d.kind === 'limit' && { hint: t('Cero significa abstinencia') })}
            >
              {(p) => (
                <span className="inline">
                  <input
                    {...p}
                    className="input"
                    inputMode="decimal"
                    value={target}
                    onChange={(e) => setGoalNumber(e.target.value)}
                  />
                  {d.kind === 'duration' && <span className="muted">{t('minutos')}</span>}
                </span>
              )}
            </Field>
            {d.kind !== 'duration' && (
              <Field label={t('Unidad')}>
                {(p) => (
                  <input
                    {...p}
                    className="input"
                    value={d.goal.unit}
                    maxLength={24}
                    placeholder={t('vasos')}
                    onChange={(e) => patch({ goal: { ...d.goal, unit: e.target.value } })}
                  />
                )}
              </Field>
            )}
          </div>
        )}
        {d.kind === 'limit' && d.goal.target > 0 && (
          <div className="list">
            <Switch
              on={!!d.goal.taper}
              label={t('Reducir poco a poco')}
              hint={t('El límite baja solo hasta donde tú decidas')}
              onChange={(on) =>
                patch({
                  goal: {
                    ...d.goal,
                    taper: on ? { step: Math.max(1, Math.round(d.goal.target / 10)), everyDays: 7, floor: 0 } : null,
                  },
                })
              }
            />
            {d.goal.taper && (
              <div className="taper">
                {(
                  [
                    ['step', t('Bajar')],
                    ['everyDays', t('Cada (días)')],
                    ['floor', t('Hasta')],
                  ] as const
                ).map(([k, l]) => (
                  <Field key={k} label={l}>
                    {(p) => (
                      <input
                        {...p}
                        type="number"
                        min={0}
                        className="input"
                        value={d.goal.taper![k]}
                        onChange={(e) =>
                          patch({ goal: { ...d.goal, taper: { ...d.goal.taper!, [k]: +e.target.value } } })
                        }
                      />
                    )}
                  </Field>
                ))}
              </div>
            )}
          </div>
        )}

        <ScheduleField
          value={d.schedule}
          kind={d.kind}
          onChange={(schedule) => patch({ schedule })}
          error={err('schedule')}
        />

        <button
          type="button"
          className="disclosure"
          aria-expanded={more}
          aria-controls="more"
          onClick={() => setMore(!more)}
        >
          <span className="grow">
            <b>{t('Más opciones')}</b>
            <span className="hint">{t('Señal, motivación, categoría, horario, recordatorios y fechas')}</span>
          </span>
          <ChevronDown size={20} aria-hidden />
        </button>
        {more && (
          <div id="more" className="form">
            <Field label={t('¿Después de qué lo harás?')} hint={t('Unirlo a algo que ya haces facilita recordarlo.')}>
              {(p) => (
                <input
                  {...p}
                  className="input"
                  value={d.cue}
                  maxLength={120}
                  placeholder={t('Después de servirme el café')}
                  onChange={(e) => patch({ cue: e.target.value })}
                />
              )}
            </Field>
            <Field label={t('¿Por qué te importa?')}>
              {(p) => (
                <textarea
                  {...p}
                  className="input"
                  value={d.motivation}
                  maxLength={400}
                  placeholder={t('Quiero llegar con energía al final del día')}
                  onChange={(e) => patch({ motivation: e.target.value })}
                />
              )}
            </Field>
            <Field label={t('Descripción')}>
              {(p) => (
                <textarea
                  {...p}
                  className="input"
                  value={d.description}
                  maxLength={400}
                  onChange={(e) => patch({ description: e.target.value })}
                />
              )}
            </Field>
            <Field label={t('Categoría')}>
              {(p) => (
                <select
                  {...p}
                  className="input"
                  value={d.categoryId ?? ''}
                  onChange={(e) => patch({ categoryId: e.target.value || null })}
                >
                  <option value="">{t('Sin categoría')}</option>
                  {cats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div className="field">
              <span className="label">{t('Momento del día')}</span>
              <Segmented<Moment>
                label={t('Momento del día')}
                value={d.moment}
                onChange={(moment) => patch({ moment })}
                options={[
                  { value: 'any', label: momentName('any'), short: t('Libre') },
                  { value: 'morning', label: momentName('morning') },
                  { value: 'afternoon', label: momentName('afternoon') },
                  { value: 'evening', label: momentName('evening') },
                ]}
              />
            </div>
            <Field label={t('Hora preferida')} error={err('preferredTime')}>
              {(p) => (
                <input
                  {...p}
                  type="time"
                  className="input"
                  value={d.preferredTime ?? ''}
                  onChange={(e) => patch({ preferredTime: e.target.value || null })}
                />
              )}
            </Field>
            <ReminderFields list={reminders} onChange={setReminders} suggested={d.preferredTime} />
            <div className="field">
              <span className="label">{t('Prioridad')}</span>
              <Segmented
                label={t('Prioridad')}
                value={d.priority}
                onChange={(priority) => patch({ priority })}
                options={[
                  { value: 1, label: t('Alta') },
                  { value: 2, label: t('Normal') },
                  { value: 3, label: t('Baja') },
                ]}
              />
            </div>
            <div className="field">
              <span className="label">{t('Dificultad')}</span>
              <Segmented
                label={t('Dificultad')}
                value={d.difficulty ?? 0}
                onChange={(n) => patch({ difficulty: n === 0 ? null : (n as 1 | 2 | 3) })}
                options={[
                  { value: 0, label: t('Sin definir'), short: '–' },
                  { value: 1, label: t('Fácil') },
                  { value: 2, label: t('Media') },
                  { value: 3, label: t('Difícil') },
                ]}
              />
            </div>
            <div className="pair">
              <Field label={t('Inicio')} error={err('startDate')}>
                {(p) => (
                  <input
                    {...p}
                    type="date"
                    className="input"
                    value={d.startDate}
                    onChange={(e) => patch({ startDate: e.target.value })}
                  />
                )}
              </Field>
              <Field label={t('Fin')} optional={t('(opcional)')} error={err('endDate')}>
                {(p) => (
                  <input
                    {...p}
                    type="date"
                    className="input"
                    value={d.endDate ?? ''}
                    min={d.startDate}
                    onChange={(e) => patch({ endDate: e.target.value || null })}
                  />
                )}
              </Field>
            </div>
            <p className="hint">
              {t('Si ya lo venías haciendo, adelanta el inicio y registra los días anteriores desde el calendario.')}
            </p>
          </div>
        )}
        <div className="form-foot">
          <p className="hint">
            {describeSchedule(d.schedule)}
            {describeGoal(d.kind, d.goal) && !Number.isNaN(d.goal.target) && ` · ${describeGoal(d.kind, d.goal)}`}
          </p>
          <button type="submit" className="btn primary block">
            {editing ? t('Guardar cambios') : t('Crear hábito')}
          </button>
        </div>
      </form>
      {picker && (
        <Sheet
          title={t('Personaje y color')}
          onClose={() => setPicker(false)}
          footer={
            <button type="button" className="btn primary" onClick={() => setPicker(false)}>
              {t('Listo')}
            </button>
          }
        >
          <CastPicker look={d} onPick={(icon) => patch({ icon, color: CAST[icon].color })} />
          <div className="swatches" role="radiogroup" aria-label={t('Color')}>
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={d.color === c}
                data-color={c}
                aria-label={t(COLOR_NAMES[c])}
                onClick={() => patch({ color: c })}
              />
            ))}
          </div>
        </Sheet>
      )}
    </div>
  )
}

/** Los nueve personajes. El elegido se guarda como icono del hábito y se presenta debajo. */
function CastPicker({ look, onPick }: { look: Look; onPick: (who: Who) => void }) {
  const mine = whoOf(look)
  const { name, what, job } = CAST[mine]
  return (
    <div className="field" data-color={look.color}>
      <div className="cast" role="radiogroup" aria-label={t('Personaje')}>
        {WHO.map((who) => (
          <button
            key={who}
            type="button"
            role="radio"
            aria-checked={who === mine}
            aria-label={t('{n}: {j}', { n: t(CAST[who].name), j: t(CAST[who].job) })}
            onClick={() => onPick(who)}
          >
            <Sprite
              look={who === mine ? look : { icon: who, color: CAST[who].color }}
              pose={who === mine ? 'reposo' : 'quieto'}
            />
          </button>
        ))}
      </div>
      <p className="bio">
        <b>{t(name)}</b> {t('{w}. Cuida: {j}.', { w: t(what), j: t(job).toLowerCase() })}
      </p>
    </div>
  )
}
