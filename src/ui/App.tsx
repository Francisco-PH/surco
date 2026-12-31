import { CalendarDays, ChartNoAxesColumn, Layers, Plus, Settings as Gear, Sprout, Trophy } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { isISODate } from '@/domain/dates'
import { t } from '@/i18n'
import { notifyDue, updateBadge } from '@/platform/notifications'
import { dismissToast, profileOf, settingsOf, start, tick, getRepository, useApp, type Toast } from '@/state/store'
import { useMedia } from './hooks'
import { useSheetOpen } from './kit'
import { go, useRoute } from './router'
import { Habits } from './screens/Habits'
import { Today } from './screens/Today'
import { ErrorBoundary } from './shell/ErrorBoundary'
import { BRAND, Logo } from './shell/Logo'

const Celebration = lazy(() => import('./shell/Celebration').then((m) => ({ default: m.Celebration })))
const Onboarding = lazy(() => import('./shell/Onboarding').then((m) => ({ default: m.Onboarding })))
const HabitForm = lazy(() => import('./screens/HabitForm').then((m) => ({ default: m.HabitForm })))
const HabitDetail = lazy(() => import('./screens/HabitDetail').then((m) => ({ default: m.HabitDetail })))
const Library = lazy(() => import('./screens/Library').then((m) => ({ default: m.Library })))
const Calendar = lazy(() => import('./screens/Calendar').then((m) => ({ default: m.Calendar })))
const Stats = lazy(() => import('./screens/Stats').then((m) => ({ default: m.Stats })))
const Achievements = lazy(() => import('./screens/Achievements').then((m) => ({ default: m.Achievements })))
const Settings = lazy(() => import('./screens/Settings').then((m) => ({ default: m.Settings })))
const Journal = lazy(() => import('./screens/Journal').then((m) => ({ default: m.Journal })))
const Focus = lazy(() => import('./screens/Focus').then((m) => ({ default: m.Focus })))
const RecapScreen = lazy(() => import('./screens/Recap').then((m) => ({ default: m.RecapScreen })))

const NAV = [
  { to: 'hoy', icon: Sprout, label: 'Hoy', match: ['', 'hoy'] },
  {
    to: 'habitos',
    icon: Layers,
    label: 'Hábitos',
    match: ['habitos', 'habito', 'nuevo', 'editar', 'duplicar', 'plantilla', 'biblioteca'],
  },
  { to: 'calendario', icon: CalendarDays, label: 'Calendario', match: ['calendario', 'resumen'] },
  { to: 'estadisticas', icon: ChartNoAxesColumn, label: 'Estadísticas', match: ['estadisticas'] },
  { to: 'logros', icon: Trophy, label: 'Logros', match: ['logros'] },
] as const

export function App() {
  const status = useApp((s) => s.status)
  const memory = useApp((s) => s.memory)
  const settings = useApp((s) => settingsOf(s.memory))
  const route = useRoute()
  const [a = 'hoy', b, c] = route.path
  const dark = useMedia('(prefers-color-scheme: dark)')
  const calm = useMedia('(prefers-reduced-motion: reduce)')

  useEffect(() => {
    if (status !== 'ready') return
    const theme = settings.theme === 'system' ? (dark ? 'dark' : 'light') : settings.theme
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.motion = settings.motion === 'reduced' || (settings.motion === 'system' && calm) ? 'reduced' : 'full'
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((m) => m.setAttribute('content', theme === 'dark' ? '#0a2b2d' : '#0b4144'))
    try {
      localStorage.setItem('surco:tema', settings.theme)
    } catch {
      /* solo evita el destello inicial */
    }
  }, [status, settings.theme, settings.motion, dark, calm])

  // Reloj: cambia de día solo, avisa recordatorios y actualiza el número del icono.
  useEffect(() => {
    if (status !== 'ready') return
    const beat = () => {
      tick()
      void notifyDue()
      updateBadge()
    }
    beat()
    const id = setInterval(beat, 30000)
    const wake = () => document.visibilityState === 'visible' && beat()
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [status])
  useEffect(() => {
    if (status === 'ready') updateBadge()
  }, [status, memory])
  useEffect(() => {
    window.scrollTo?.(0, 0)
  }, [a, b])

  if (status === 'loading') return <Splash />
  if (status === 'failed') return <Failed />
  if (!profileOf(memory).onboardedAt)
    return (
      <Suspense fallback={<Splash />}>
        <Onboarding />
      </Suspense>
    )

  const date = isISODate(b) ? b : undefined
  const screen = (() => {
    switch (a) {
      case 'habitos':
        return <Habits key={b} tab={b} />
      case 'habito':
        return <HabitDetail key={b} id={b ?? ''} tab={c} />
      case 'nuevo':
        return <HabitForm key="nuevo" mode="new" />
      case 'editar':
        return <HabitForm key={route.key} mode="edit" id={b} />
      case 'duplicar':
        return <HabitForm key={route.key} mode="duplicate" id={b} />
      case 'plantilla':
        return <HabitForm key={route.key} mode="template" id={b} />
      case 'biblioteca':
        return <Library />
      case 'calendario':
        return <Calendar view={b} date={c} />
      case 'estadisticas':
        return <Stats />
      case 'logros':
        return <Achievements tab={b} />
      case 'ajustes':
        return <Settings key={b} section={b} />
      case 'diario':
        return <Journal />
      case 'enfoque':
        return b === 'rutina' ? <Focus key={route.key} moment={c} /> : <Focus key={route.key} id={b} />
      case 'resumen':
        return <RecapScreen kind={b} date={c} />
      default:
        return <Today date={date} />
    }
  })()
  const immersive = a === 'enfoque'
  // Cambiar formato de fecha u hora vuelve a pintar todo con las nuevas preferencias.
  const format = `${settings.dateFormat}${settings.hour12}${settings.timeZone}${settings.locale}`
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        {t('Saltar al contenido')}
      </a>
      <div className={`shell${immersive ? ' immersive' : ''}`} key={format}>
        {!immersive && <Nav current={a} />}
        <main id="main" tabIndex={-1}>
          <ErrorBoundary resetKey={route.key}>
            <Suspense fallback={<div className="screen skeleton" role="status" aria-label={t('Cargando')} />}>
              {screen}
            </Suspense>
          </ErrorBoundary>
        </main>
        {!immersive && (a === 'hoy' || a === 'habitos') && (
          <button type="button" className="fab" onClick={() => go('nuevo')} aria-label={t('Crear hábito')}>
            <Plus size={26} aria-hidden />
          </button>
        )}
      </div>
      <Toasts />
      <Suspense fallback={null}>
        <Celebration />
      </Suspense>
    </>
  )
}

function Nav({ current }: { current: string }) {
  return (
    <nav className="nav" aria-label={t('Principal')}>
      <p className="nav-brand">
        <Logo size={30} /> <span>{BRAND}</span>
      </p>
      <ul>
        {NAV.map(({ to, icon: Icon, label, match }) => (
          <li key={to}>
            <a
              href={`#/${to}`}
              aria-current={(match as readonly string[]).includes(current) ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault()
                go(to)
              }}
            >
              <Icon size={22} strokeWidth={1.9} aria-hidden />
              <span>{t(label)}</span>
            </a>
          </li>
        ))}
        <li className="only-wide">
          <a
            href="#/ajustes"
            aria-current={['ajustes', 'diario'].includes(current) ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault()
              go('ajustes')
            }}
          >
            <Gear size={22} strokeWidth={1.9} aria-hidden />
            <span>{t('Ajustes')}</span>
          </a>
        </li>
      </ul>
    </nav>
  )
}

function Toasts() {
  const toasts = useApp((s) => s.toasts)
  const update = useApp((s) => s.update)
  const [later, setLater] = useState(false)
  // Fuera de #app: una hoja abierta deja inerte la app, pero un error debe seguir anunciándose.
  return createPortal(
    <div className="toasts" role="region" aria-label={t('Avisos')} aria-live="polite">
      {update && !later && (
        <div className="toast">
          <span>{t('Hay una versión nueva de Surco.')}</span>
          <button type="button" onClick={() => setLater(true)}>
            {t('Después')}
          </button>
          <button type="button" onClick={update}>
            {t('Actualizar')}
          </button>
        </div>
      )}
      {toasts.map((x) => (
        <ToastItem key={x.id} toast={x} />
      ))}
    </div>,
    document.body,
  )
}
function ToastItem({ toast }: { toast: Toast }) {
  // Una hoja abierta oculta los avisos; su tiempo corre cuando se cierra.
  const waiting = useSheetOpen() && toast.tone !== 'error'
  useEffect(() => {
    if (waiting) return
    const id = setTimeout(() => dismissToast(toast.id), toast.action ? 6500 : 4200)
    return () => clearTimeout(id)
  }, [toast, waiting])
  return (
    <div className={`toast ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : undefined}>
      <span>{toast.text}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action!.run()
            dismissToast(toast.id)
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  )
}

const Splash = () => (
  <div className="splash on-field" role="status" aria-label={t('Cargando Surco')}>
    <Logo size={72} />
  </div>
)
function Failed() {
  const failure = useApp((s) => s.failure)
  return (
    <div className="screen narrow">
      <div className="empty" role="alert">
        <h1>{t('No se pudo abrir tu información')}</h1>
        <p>
          {t(
            'El almacenamiento del navegador no respondió. Suele resolverse al cerrar otras pestañas de Surco o salir del modo privado.',
          )}
        </p>
        <button type="button" className="btn primary" onClick={() => void start(getRepository())}>
          {t('Reintentar')}
        </button>
        <p className="hint">{failure}</p>
      </div>
    </div>
  )
}
