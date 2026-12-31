import {
  Archive,
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarPlus,
  ChartNoAxesColumn,
  Database,
  Download,
  Info,
  NotebookPen,
  Palette,
  Shapes,
  Share,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { parseBackup, toCSV, type BackupFile } from '@/domain/backup'
import { localTime, resolveZone, toDay, toISO } from '@/domain/dates'
import { COLORS } from '@/domain/habits'
import { buildICS } from '@/domain/reminders'
import { dayInfo, timelineOf } from '@/domain/timeline'
import type { HabitCategory, ThemePref, UserSettings } from '@/domain/types'
import type { SafetyCopy } from '@/data/repository'
import { t, tn } from '@/i18n'
import { fmtClock, fmtDate, fmtInstant, fmtNumber } from '@/i18n/format'
import { backupErrorText, stateName } from '@/i18n/progress'
import { deliver, isIOS, isStandalone } from '@/platform/files'
import { hasHaptics } from '@/platform/haptics'
import { askPermission, notificationState } from '@/platform/notifications'
import {
  installAvailable,
  onInstallChange,
  promptInstall,
  requestPersistence,
  storageInfo,
  type StorageInfo,
} from '@/platform/pwa'
import {
  deleteCategory,
  importBackup,
  makeBackup,
  markExported,
  planMerge,
  resetAll,
  restoreSafety,
  saveCategory,
  saveProfile,
  saveSettings,
} from '@/state/actions'
import { backupMetaOf, datasets, getRepository, now, profileOf, toast, useApp } from '@/state/store'
import { useSettings, useToday } from '../hooks'
import { COLOR_NAMES, HABIT_ICONS, HabitIcon } from '../icons'
import { Badge, Confirm, Field, LinkRow, Section, Segmented, Sheet, Switch } from '../kit'
import { back, go } from '../router'

export function Settings({ section }: { section?: string | undefined }) {
  switch (section) {
    case 'apariencia':
      return <Appearance />
    case 'fechas':
      return <Dates />
    case 'recordatorios':
      return <Reminders />
    case 'categorias':
      return <Categories />
    case 'datos':
      return <Data />
    case 'instalar':
      return <Install />
    case 'acerca':
      return <About />
    default:
      return <Home />
  }
}
function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="screen narrow">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={() => back('ajustes')} aria-label={t('Volver')}>
          <ArrowLeft size={21} aria-hidden />
        </button>
        <h1>{title}</h1>
      </header>
      <div className="stack">{children}</div>
    </div>
  )
}

function Home() {
  const memory = useApp((s) => s.memory)
  const persistence = useApp((s) => s.persistence)
  const profile = profileOf(memory)
  const [name, setName] = useState(profile.name)
  const backup = backupMetaOf(memory)
  const today = useToday()
  const archived = [...memory.habits.values()].filter((h) => h.archivedOn).length
  const entries = [...memory.entries.values()].reduce((a, m) => a + m.size, 0)
  const stale = entries >= 20 && (!backup?.lastExportAt || now() - backup.lastExportAt > 30 * 864e5)
  const ic = (I: typeof Bell) => <I size={20} aria-hidden className="set-ic" />
  return (
    <div className="screen narrow">
      <header className="topbar">
        <button type="button" className="icon-btn only-mobile" onClick={() => back('hoy')} aria-label={t('Volver')}>
          <ArrowLeft size={21} aria-hidden />
        </button>
        <h1>{t('Ajustes')}</h1>
      </header>
      <div className="stack">
        {persistence === 'memory' && (
          <p className="notice">
            {t(
              'Estás en modo temporal: este navegador no permite guardar datos o es una vista previa. Lo que registres se perderá al cerrar.',
            )}
          </p>
        )}
        {stale && (
          <button type="button" className="notice" onClick={() => go('ajustes/datos')}>
            <Database size={18} aria-hidden />
            <span className="grow">
              {backup?.lastExportAt
                ? t('Tu último respaldo tiene más de un mes. Haz uno nuevo.')
                : t('Aún no tienes un respaldo. Tus datos viven solo en este dispositivo.')}
            </span>
          </button>
        )}
        <Field label={t('Tu nombre')}>
          {(p) => (
            <input
              {...p}
              className="input"
              value={name}
              maxLength={40}
              autoComplete="given-name"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => name.trim() !== profile.name && void saveProfile({ name: name.trim() })}
            />
          )}
        </Field>
        <div className="list">
          <LinkRow icon={ic(Palette)} title={t('Apariencia y movimiento')} onClick={() => go('ajustes/apariencia')} />
          <LinkRow icon={ic(CalendarPlus)} title={t('Fecha, hora y semana')} onClick={() => go('ajustes/fechas')} />
          <LinkRow icon={ic(Bell)} title={t('Recordatorios')} onClick={() => go('ajustes/recordatorios')} />
          <LinkRow
            icon={ic(Shapes)}
            title={t('Categorías')}
            note={String(memory.categories.size)}
            onClick={() => go('ajustes/categorias')}
          />
        </div>
        <div className="list">
          <LinkRow
            icon={ic(NotebookPen)}
            title={t('Diario')}
            note={tn(memory.notes.size, '{n} nota', '{n} notas')}
            onClick={() => go('diario')}
          />
          <LinkRow
            icon={ic(ChartNoAxesColumn)}
            title={t('Resúmenes')}
            note={t('Semana, mes y año')}
            onClick={() => go(`resumen/semana/${toISO(today)}`)}
          />
          <LinkRow icon={ic(BookOpen)} title={t('Biblioteca de hábitos')} onClick={() => go('biblioteca')} />
          <LinkRow
            icon={ic(Archive)}
            title={t('Hábitos archivados')}
            note={String(archived)}
            onClick={() => go('habitos/archivados')}
          />
        </div>
        <div className="list">
          <LinkRow icon={ic(Database)} title={t('Datos y respaldos')} onClick={() => go('ajustes/datos')} />
          {!isStandalone() && (
            <LinkRow
              icon={ic(Smartphone)}
              title={t('Instalar en este dispositivo')}
              onClick={() => go('ajustes/instalar')}
            />
          )}
          <LinkRow icon={ic(Info)} title={t('Privacidad y acerca de')} onClick={() => go('ajustes/acerca')} />
        </div>
      </div>
    </div>
  )
}

function Appearance() {
  const s = useSettings()
  const set = (p: Partial<UserSettings>) => void saveSettings(p)
  return (
    <Page title={t('Apariencia y movimiento')}>
      <div className="field">
        <span className="label">{t('Tema')}</span>
        <Segmented<ThemePref>
          label={t('Tema')}
          value={s.theme}
          onChange={(theme) => set({ theme })}
          options={[
            { value: 'system', label: t('Sistema') },
            { value: 'light', label: t('Claro') },
            { value: 'dark', label: t('Oscuro') },
          ]}
        />
      </div>
      <div className="field">
        <span className="label">{t('Animaciones')}</span>
        <Segmented<UserSettings['motion']>
          label={t('Animaciones')}
          value={s.motion}
          onChange={(motion) => set({ motion })}
          options={[
            { value: 'system', label: t('Sistema') },
            { value: 'full', label: t('Completas') },
            { value: 'reduced', label: t('Reducidas') },
          ]}
        />
      </div>
      <div className="list">
        <Switch
          on={s.haptics && hasHaptics()}
          disabled={!hasHaptics()}
          label={t('Vibración al registrar')}
          onChange={(haptics) => set({ haptics })}
          {...(!hasHaptics() && {
            hint: t(
              'Este dispositivo o navegador no la permite. En iPhone, Safari no ofrece vibración a las apps web.',
            ),
          })}
        />
      </div>
      <Section title={t('Qué se ve en Hoy')}>
        <div className="list">
          <Switch on={s.homeWeek} label={t('Semana')} onChange={(homeWeek) => set({ homeWeek })} />
          <Switch on={s.homeNext} label={t('Próximos hitos')} onChange={(homeNext) => set({ homeNext })} />
          <Switch
            on={s.homeInsight}
            label={t('Observación destacada')}
            onChange={(homeInsight) => set({ homeInsight })}
          />
        </div>
      </Section>
    </Page>
  )
}

const zones = (): string[] =>
  typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('timeZone')
    : ['America/Mexico_City', 'America/Hermosillo', 'America/Tijuana', 'UTC']
function Dates() {
  const s = useSettings()
  const today = useToday()
  const set = (p: Partial<UserSettings>) => void saveSettings(p)
  return (
    <Page title={t('Fecha, hora y semana')}>
      <div className="list">
        <label className="row-setting">
          <span className="grow">
            {t('La semana empieza en')}
            <span className="hint">{t('Aplica a las vistas y a los hábitos semanales nuevos')}</span>
          </span>
          <select className="input" value={s.weekStart} onChange={(e) => set({ weekStart: +e.target.value as 1 | 7 })}>
            <option value={1}>{t('Lunes')}</option>
            <option value={7}>{t('Domingo')}</option>
          </select>
        </label>
        <label className="row-setting">
          <span className="grow">{t('Formato de fecha')}</span>
          <select
            className="input"
            value={s.dateFormat}
            onChange={(e) => set({ dateFormat: e.target.value as UserSettings['dateFormat'] })}
          >
            <option value="long">{t('31 dic 2026')}</option>
            <option value="dmy">31/12/2026</option>
            <option value="iso">2026-12-31</option>
          </select>
        </label>
        <Switch
          on={s.hour12}
          label={t('Reloj de 12 horas')}
          hint={t('Ejemplo: {h}', { h: fmtClock('19:30') })}
          onChange={(hour12) => set({ hour12 })}
        />
        <label className="row-setting">
          <span className="grow">
            {t('Zona horaria')}
            <span className="hint">{t('Hoy es {d}', { d: fmtDate(today, 'full') })}</span>
          </span>
          <select className="input" value={s.timeZone} onChange={(e) => set({ timeZone: e.target.value })}>
            <option value="auto">{t('La del dispositivo')}</option>
            {zones().map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <label className="row-setting">
          <span className="grow">
            {t('El día termina a las')}
            <span className="hint">
              {t('Si te desvelas, lo que registres antes de esa hora cuenta para el día anterior')}
            </span>
          </span>
          <select className="input" value={s.dayStartHour} onChange={(e) => set({ dayStartHour: +e.target.value })}>
            {[0, 1, 2, 3, 4, 5].map((h) => (
              <option key={h} value={h}>
                {fmtClock(`0${h}:00`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="list">
        <div className="row-setting">
          <span className="grow">{t('Idioma')}</span>
          <span className="muted">{t('Español (México)')}</span>
        </div>
      </div>
      <p className="hint">
        {t('Cambiar de zona horaria no mueve tus registros: cada uno conserva el día en que lo hiciste.')}
      </p>
    </Page>
  )
}

function Reminders() {
  const s = useSettings()
  const memory = useApp((x) => x.memory)
  const today = useToday()
  const [state, setState] = useState(notificationState)
  const set = (p: Partial<UserSettings>) => void saveSettings(p)
  const list = [...memory.reminders.values()]
    .filter((r) => r.enabled && memory.bundles.get(r.habitId) && !memory.habits.get(r.habitId)?.archivedOn)
    .sort((a, b) => a.time.localeCompare(b.time))
  const enable = async (on: boolean) => {
    if (!on) return set({ notifications: false })
    const ok = state === 'granted' || (await askPermission())
    setState(notificationState())
    if (ok) set({ notifications: true })
    else
      toast(t('El permiso está bloqueado. Puedes cambiarlo en los ajustes del navegador o del sistema.'), {
        tone: 'error',
      })
  }
  const exportICS = async () => {
    const items = list.map((reminder) => ({ reminder, bundle: memory.bundles.get(reminder.habitId)! }))
    const stamp = new Date(now()).toISOString().replace(/[-:]|\.\d{3}/g, '')
    const ics = buildICS(items, today, stamp, (b) => ({
      title: b.habit.name,
      body: [b.habit.cue, b.habit.motivation].filter(Boolean).join('\n'),
    }))
    const r = await deliver(new Blob([ics], { type: 'text/calendar' }), 'surco-recordatorios.ics')
    if (r === 'downloaded') toast(t('Archivo descargado. Ábrelo para agregarlo a tu calendario.'))
  }
  return (
    <Page title={t('Recordatorios')}>
      <Section title={t('Con la app cerrada')}>
        <p className="muted">
          {t(
            'Una app web no puede programar avisos por sí sola sin un servidor. La forma confiable es pasar tus recordatorios al calendario del teléfono: ahí suenan siempre, aunque Surco esté cerrada.',
          )}
        </p>
        <button type="button" className="btn primary" disabled={!list.length} onClick={() => void exportICS()}>
          <CalendarPlus size={18} aria-hidden /> {t('Llevar a mi calendario')}
        </button>
        {isIOS() && (
          <p className="hint">{t('En iPhone, elige Calendario al abrir el archivo y toca Agregar todos.')}</p>
        )}
        <p className="hint">
          {t('Si cambias un recordatorio, vuelve a exportarlo y elimina el evento anterior del calendario.')}
        </p>
      </Section>
      <Section title={t('Con la app abierta')}>
        <div className="list">
          <Switch
            on={s.notifications && state === 'granted'}
            disabled={state === 'unsupported'}
            label={t('Notificaciones')}
            hint={
              state === 'unsupported'
                ? isIOS()
                  ? t('En iPhone están disponibles después de instalar Surco en la pantalla de inicio.')
                  : t('Este navegador no las permite.')
                : state === 'denied'
                  ? t('Bloqueadas en los ajustes del navegador.')
                  : t('Avisa a la hora exacta mientras Surco esté abierta.')
            }
            onChange={(v) => void enable(v)}
          />
          <Switch
            on={s.badge}
            label={t('Número de pendientes en el icono')}
            hint={t('Se actualiza cuando abres la app, donde el sistema lo permite')}
            onChange={(badge) => set({ badge })}
          />
          <Switch
            on={s.quietEnabled}
            label={t('Horas de silencio')}
            hint={t('Sin avisos de {a} a {b}', { a: fmtClock(s.quietFrom), b: fmtClock(s.quietTo) })}
            onChange={(quietEnabled) => set({ quietEnabled })}
          />
          {s.quietEnabled && (
            <div className="row-setting pair">
              <Field label={t('Desde')}>
                {(p) => (
                  <input
                    {...p}
                    type="time"
                    className="input"
                    value={s.quietFrom}
                    onChange={(e) => e.target.value && set({ quietFrom: e.target.value })}
                  />
                )}
              </Field>
              <Field label={t('Hasta')}>
                {(p) => (
                  <input
                    {...p}
                    type="time"
                    className="input"
                    value={s.quietTo}
                    onChange={(e) => e.target.value && set({ quietTo: e.target.value })}
                  />
                )}
              </Field>
            </div>
          )}
        </div>
      </Section>
      <Section title={t('Tus recordatorios')}>
        {list.length ? (
          <ul className="list">
            {list.map((r) => (
              <li key={r.id}>
                <LinkRow
                  title={memory.habits.get(r.habitId)!.name}
                  note={
                    r.days.length === 7
                      ? t('Todos los días que toque')
                      : tn(r.days.length, '{n} día por semana', '{n} días por semana')
                  }
                  end={<b className="num">{fmtClock(r.time)}</b>}
                  onClick={() => go(`editar/${r.habitId}`)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="quiet-line">{t('Agrégalos desde la edición de cada hábito, en Más opciones.')}</p>
        )}
      </Section>
    </Page>
  )
}

function Categories() {
  const memory = useApp((s) => s.memory)
  const [edit, setEdit] = useState<HabitCategory | 'new' | null>(null)
  const list = [...memory.categories.values()].sort((a, b) => a.order - b.order)
  const count = (id: string) => [...memory.habits.values()].filter((h) => h.categoryId === id).length
  return (
    <Page title={t('Categorías')}>
      <ul className="list">
        {list.map((c) => (
          <li key={c.id}>
            <LinkRow
              icon={<Badge icon={c.icon} color={c.color} size={34} />}
              title={c.name}
              note={tn(count(c.id), '{n} hábito', '{n} hábitos')}
              onClick={() => setEdit(c)}
            />
          </li>
        ))}
      </ul>
      <button type="button" className="btn primary" onClick={() => setEdit('new')}>
        {t('Nueva categoría')}
      </button>
      {edit && (
        <CategorySheet
          cat={edit === 'new' ? null : edit}
          used={edit === 'new' ? 0 : count(edit.id)}
          onClose={() => setEdit(null)}
        />
      )}
    </Page>
  )
}
function CategorySheet({ cat, used, onClose }: { cat: HabitCategory | null; used: number; onClose: () => void }) {
  const [name, setName] = useState(cat?.name ?? '')
  const [color, setColor] = useState(cat?.color ?? COLORS[0]!)
  const [icon, setIcon] = useState(cat?.icon ?? 'leaf')
  const [tried, setTried] = useState(false)
  return (
    <Sheet
      title={cat ? t('Editar categoría') : t('Nueva categoría')}
      onClose={onClose}
      footer={
        <>
          {cat && (
            <button
              type="button"
              className="btn bad-text"
              onClick={() => {
                deleteCategory(cat.id)
                onClose()
              }}
            >
              {t('Eliminar')}
            </button>
          )}
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setTried(true)
              if (!name.trim()) return
              saveCategory({ ...(cat && { id: cat.id }), name: name.trim(), color, icon })
              onClose()
            }}
          >
            {t('Guardar')}
          </button>
        </>
      }
    >
      <Field label={t('Nombre')} error={tried && !name.trim() ? t('Escribe un nombre.') : null}>
        {(p) => (
          <input {...p} className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        )}
      </Field>
      <div className="swatches" role="radiogroup" aria-label={t('Color')}>
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={color === c}
            data-color={c}
            aria-label={t(COLOR_NAMES[c])}
            onClick={() => setColor(c)}
          />
        ))}
      </div>
      <div className="icons" role="radiogroup" aria-label={t('Icono')} data-color={color}>
        {Object.entries(HABIT_ICONS).map(([k, [, label]]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={icon === k}
            aria-label={t(label)}
            onClick={() => setIcon(k)}
          >
            <HabitIcon name={k} size={21} />
          </button>
        ))}
      </div>
      {used > 0 && (
        <p className="hint">
          {tn(
            used,
            'Si la eliminas, {n} hábito quedará sin categoría. No se borra.',
            'Si la eliminas, {n} hábitos quedarán sin categoría. No se borran.',
          )}
        </p>
      )}
    </Sheet>
  )
}

const REASON: Record<SafetyCopy['reason'], string> = {
  'before-import': 'Antes de importar',
  'before-reset': 'Antes de borrar todo',
  'before-restore': 'Antes de restaurar',
}

function Data() {
  const memory = useApp((s) => s.memory)
  const today = useToday()
  const settings = useSettings()
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [copies, setCopies] = useState<SafetyCopy[]>([])
  const [reset, setReset] = useState(false)
  const [restore, setRestore] = useState<SafetyCopy | null>(null)
  const [busy, setBusy] = useState(false)
  const meta = backupMetaOf(memory)
  const entries = [...memory.entries.values()].reduce((a, m) => a + m.size, 0)
  const refresh = () => {
    void storageInfo().then(setInfo)
    void getRepository().safetyCopies().then(setCopies)
  }
  useEffect(refresh, [])
  const day = toISO(today)
  const dayOf = (at: number) => fmtDate(localTime(at, resolveZone(settings.timeZone)).day)

  const exportJSON = async () => {
    const r = await deliver(
      new Blob([JSON.stringify(makeBackup())], { type: 'application/json' }),
      `surco-respaldo-${day}.json`,
    )
    if (r === 'cancelled') return
    await markExported()
    toast(r === 'shared' ? t('Respaldo compartido') : t('Respaldo descargado'))
  }
  const exportCSV = async () => {
    const rows: (string | number)[][] = [
      [t('Fecha'), t('Hábito'), t('Categoría'), t('Estado'), t('Cantidad'), t('Meta'), t('Unidad'), t('Nota')],
    ]
    const notes = new Map(
      [...memory.notes.values()].filter((n) => n.habitId).map((n) => [`${n.habitId}:${n.date}`, n.text]),
    )
    for (const { bundle: b } of datasets({ memory, today }).all.timelines) {
      const tl = timelineOf(b, today)
      for (const e of [...b.entries.values()].sort((x, y) => (x.date < y.date ? -1 : 1))) {
        const i = dayInfo(tl, toDay(e.date))
        rows.push([
          e.date,
          b.habit.name,
          memory.categories.get(b.habit.categoryId ?? '')?.name ?? '',
          stateName(i.state, i.exceeded),
          e.value,
          i.target,
          b.versions.at(-1)!.goal.unit,
          notes.get(e.id) ?? '',
        ])
      }
    }
    const r = await deliver(new Blob([toCSV(rows)], { type: 'text/csv;charset=utf-8' }), `surco-registros-${day}.csv`)
    if (r === 'downloaded') toast(t('Registros descargados'))
  }
  const read = async (f: File | undefined) => {
    setError(null)
    if (!f) return
    if (f.size > 60e6) return setError(t('El archivo es demasiado grande para ser un respaldo de Surco.'))
    const r = parseBackup(await f.text())
    if (r.ok) setPending(r.backup)
    else setError(backupErrorText(r.error))
  }
  const run = async (f: () => Promise<void>, ok: string) => {
    setBusy(true)
    try {
      await f()
      toast(ok)
    } catch (e) {
      console.error(e)
      toast(t('No se pudo completar. Tus datos anteriores siguen intactos.'), { tone: 'error' })
    } finally {
      setBusy(false)
      setPending(null)
      refresh()
    }
  }
  const mb = (n: number | null) => (n === null ? '—' : `${fmtNumber(n / 1048576, 1)} MB`)
  return (
    <Page title={t('Datos y respaldos')}>
      <p className="muted">
        {t(
          'Tus datos viven en este dispositivo y nadie más los ve. Si borras la app o los datos del navegador, se pierden: guarda un respaldo de vez en cuando.',
        )}
      </p>
      <Section title={t('Guardar una copia')}>
        <button type="button" className="btn primary" onClick={() => void exportJSON()}>
          <Download size={18} aria-hidden /> {t('Exportar respaldo completo')}
        </button>
        <p className="hint">
          {meta?.lastExportAt
            ? t('Último respaldo: {d}, {h}', { d: dayOf(meta.lastExportAt), h: fmtInstant(meta.lastExportAt) })
            : t('Todavía no has hecho ninguno.')}
        </p>
        <button type="button" className="btn" disabled={!entries} onClick={() => void exportCSV()}>
          <Share size={17} aria-hidden /> {t('Exportar registros en CSV')}
        </button>
      </Section>
      <Section title={t('Recuperar')}>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="sr"
          tabIndex={-1}
          aria-label={t('Archivo de respaldo')}
          onChange={(e) => {
            void read(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <button type="button" className="btn" onClick={() => file.current?.click()}>
          <Upload size={18} aria-hidden /> {t('Importar un respaldo')}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {copies.length > 0 && (
          <ul className="list">
            {copies.map((c) => (
              <li key={c.id}>
                <LinkRow
                  title={t(REASON[c.reason])}
                  note={`${dayOf(c.at)}, ${fmtInstant(c.at)} · ${tn(c.data.entries.length, '{n} registro', '{n} registros')}`}
                  onClick={() => setRestore(c)}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={t('Almacenamiento')}>
        <div className="list">
          <div className="row-setting">
            <span className="grow">{t('Contenido')}</span>
            <span className="num muted">
              {t('{a} hábitos, {b} registros', { a: memory.habits.size, b: fmtNumber(entries) })}
            </span>
          </div>
          <div className="row-setting">
            <span className="grow">{t('Espacio usado')}</span>
            <span className="num muted">{mb(info?.usage ?? null)}</span>
          </div>
          <div className="row-setting">
            <span className="grow">
              {t('Protección contra borrado automático')}
              <span className="hint">
                {info?.persisted
                  ? t('El navegador conservará tus datos aunque falte espacio.')
                  : t('Pide al navegador que no elimine tus datos si falta espacio.')}
              </span>
            </span>
            {info?.persisted ? (
              <b>{t('Activa')}</b>
            ) : (
              <button
                type="button"
                className="btn sm"
                onClick={() =>
                  void requestPersistence().then((ok) => {
                    toast(
                      ok
                        ? t('Protección activada')
                        : t('El navegador no la concedió. Instalar la app ayuda a obtenerla.'),
                    )
                    refresh()
                  })
                }
              >
                {t('Activar')}
              </button>
            )}
          </div>
        </div>
      </Section>
      <button type="button" className="btn bad-text" onClick={() => setReset(true)}>
        <Trash2 size={18} aria-hidden /> {t('Borrar todos los datos')}
      </button>
      {pending && (
        <ImportSheet
          b={pending}
          busy={busy}
          onClose={() => setPending(null)}
          onRun={(mode) => void run(() => importBackup(pending, mode), t('Respaldo importado'))}
        />
      )}
      {restore && (
        <Confirm
          title={t('¿Restaurar esta copia?')}
          action={t('Restaurar')}
          onClose={() => setRestore(null)}
          onConfirm={() => void run(() => restoreSafety(restore), t('Copia restaurada'))}
          body={
            <p>
              {t('Reemplaza lo que tienes ahora. Antes se guarda otra copia automática por si cambias de opinión.')}
            </p>
          }
        />
      )}
      {reset && (
        <ResetSheet
          entries={entries}
          onClose={() => setReset(false)}
          onRun={() => void run(resetAll, t('Todos los datos se borraron'))}
        />
      )}
    </Page>
  )
}

function ImportSheet({
  b,
  busy,
  onClose,
  onRun,
}: {
  b: BackupFile
  busy: boolean
  onClose: () => void
  onRun: (m: 'merge' | 'replace') => void
}) {
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const plan = planMerge(b)
  const at = Date.parse(b.exportedAt)
  const dates = b.data.entries.map((e) => e.date).sort()
  return (
    <Sheet
      title={t('Revisar antes de importar')}
      onClose={onClose}
      footer={
        <button
          type="button"
          className={`btn ${mode === 'replace' ? 'danger' : 'primary'}`}
          disabled={busy}
          onClick={() => onRun(mode)}
        >
          {busy ? t('Importando…') : mode === 'merge' ? t('Combinar') : t('Reemplazar todo')}
        </button>
      }
    >
      <ul className="list">
        {(
          [
            [t('Creado'), Number.isNaN(at) ? '—' : fmtDate(Math.floor(at / 864e5))],
            [t('Hábitos'), String(b.data.habits.length)],
            [t('Registros'), fmtNumber(b.data.entries.length)],
            [t('Periodo'), dates.length ? `${fmtDate(toDay(dates[0]!))} – ${fmtDate(toDay(dates.at(-1)!))}` : '—'],
            [t('Notas y metas'), String(b.data.notes.length + b.data.goals.length)],
          ] as const
        ).map(([k, v]) => (
          <li key={k} className="row-setting">
            <span className="grow">{k}</span>
            <span className="num muted">{v}</span>
          </li>
        ))}
      </ul>
      <Segmented
        label={t('Cómo importar')}
        value={mode}
        onChange={setMode}
        options={[
          { value: 'merge', label: t('Combinar') },
          { value: 'replace', label: t('Reemplazar') },
        ]}
      />
      <p className="muted">
        {mode === 'merge'
          ? t(
              'Se agregan {a} hábitos y {b} registros nuevos, y se actualizan {c}. Si algo existe en ambos, gana la versión más reciente. No se duplica nada.',
              {
                a: plan.added.habits,
                b: fmtNumber(plan.added.entries),
                c: Object.values(plan.updated).reduce((x, y) => x + y, 0),
              },
            )
          : t('Todo lo que hay ahora en este dispositivo se sustituye por el contenido del respaldo.')}
      </p>
      <p className="hint">{t('Antes de importar se guarda una copia automática de tus datos actuales.')}</p>
    </Sheet>
  )
}
function ResetSheet({ entries, onClose, onRun }: { entries: number; onClose: () => void; onRun: () => void }) {
  const [text, setText] = useState('')
  const word = t('BORRAR')
  return (
    <Sheet
      title={t('Borrar todos los datos')}
      alert
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn danger"
          disabled={text.trim().toUpperCase() !== word}
          onClick={() => {
            onRun()
            onClose()
          }}
        >
          {t('Borrar todo')}
        </button>
      }
    >
      <p>
        {tn(
          entries,
          'Se eliminarán tus hábitos, {n} registro, notas, metas y ajustes.',
          'Se eliminarán tus hábitos, {n} registros, notas, metas y ajustes.',
        )}
      </p>
      <p className="muted">
        {t(
          'Queda una copia automática en este dispositivo, dentro de Recuperar. Para estar seguro, exporta un respaldo antes.',
        )}
      </p>
      <Field label={t('Escribe {w} para confirmar', { w: word })}>
        {(p) => (
          <input
            {...p}
            className="input"
            value={text}
            autoComplete="off"
            autoCapitalize="characters"
            onChange={(e) => setText(e.target.value)}
          />
        )}
      </Field>
    </Sheet>
  )
}

function Install() {
  const [can, setCan] = useState(installAvailable)
  useEffect(() => onInstallChange(() => setCan(installAvailable())), [])
  const ios = isIOS()
  const steps = ios
    ? [
        t('Abre esta página en Safari.'),
        t('Toca el botón Compartir, el cuadro con una flecha hacia arriba.'),
        t('Elige Agregar a inicio.'),
        t('Confirma con Agregar. Surco aparecerá con su icono.'),
      ]
    : [
        t('Abre el menú del navegador, arriba a la derecha.'),
        t('Elige Instalar Surco o Agregar a la pantalla principal.'),
        t('Confirma. Surco se abrirá en su propia ventana.'),
      ]
  return (
    <Page title={t('Instalar Surco')}>
      <p className="muted">
        {t('Instalada se abre a pantalla completa, funciona sin conexión y el sistema protege mejor tus datos.')}
      </p>
      {can && (
        <button type="button" className="btn primary" onClick={() => void promptInstall()}>
          <Download size={18} aria-hidden /> {t('Instalar ahora')}
        </button>
      )}
      <ol className="steps">
        {steps.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
      {ios && (
        <p className="notice">
          {t(
            'En iPhone, la app instalada guarda sus datos por separado de Safari. Si ya registraste algo aquí, exporta un respaldo e impórtalo en la app instalada.',
          )}
        </p>
      )}
    </Page>
  )
}

function About() {
  return (
    <Page title={t('Privacidad y acerca de')}>
      <Section title={t('Privacidad')}>
        <div className="prose">
          <p>
            {t(
              'Surco no tiene cuentas, anuncios ni analítica. No envía tus hábitos, notas ni horarios a ningún servidor.',
            )}
          </p>
          <p>{t('Los archivos que exportas se crean en tu dispositivo y solo salen de él si tú los compartes.')}</p>
          <p>{t('Los respaldos no están cifrados: guárdalos en un lugar de confianza.')}</p>
        </div>
      </Section>
      <Section title={t('Cómo se calcula')}>
        <div className="prose">
          <p>
            {t(
              'Cumplimiento: objetivos cumplidos entre objetivos que ya vencieron o ya cumpliste. Lo de hoy no cuenta como fallado mientras tengas tiempo.',
            )}
          </p>
          <p>
            {t(
              'Pausas, descansos y días no programados quedan fuera de la cuenta. Los avances parciales se guardan, pero no cuentan como cumplidos.',
            )}
          </p>
          <p>
            {t('Las estimaciones usan el ritmo de tus últimas cuatro semanas y solo aparecen con datos suficientes.')}
          </p>
        </div>
      </Section>
      <p className="hint">{t('Surco {v} · compilación {b}', { v: __APP_VERSION__, b: __BUILD_ID__ })}</p>
    </Page>
  )
}
