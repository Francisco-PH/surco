import { toISO } from '@/domain/dates'
import { dueReminders, isQuiet, stillDue } from '@/domain/reminders'
import { t } from '@/i18n'
import { datasets, settingsOf, useApp } from '@/state/store'

/**
 * Lo que una PWA sin servidor puede hacer de verdad:
 *  - avisar mientras la app está abierta (showNotification);
 *  - mostrar los pendientes como número en el icono;
 *  - exportar los recordatorios al calendario del sistema, que sí avisa con la app cerrada.
 * No se simulan avisos en segundo plano. Ver docs/architecture/offline-strategy.md.
 */
export const notificationState = (): NotificationPermission | 'unsupported' =>
  typeof Notification === 'undefined' ? 'unsupported' : Notification.permission

export async function askPermission(): Promise<boolean> {
  if (typeof Notification === 'undefined') return false
  return (await Notification.requestPermission()) === 'granted'
}

const shown = new Set<string>()
/** Se llama cada minuto. Avisa una vez por recordatorio y día, fuera de horas de silencio. */
export async function notifyDue(): Promise<number> {
  const s = useApp.getState()
  const settings = settingsOf(s.memory)
  if (!settings.notifications || notificationState() !== 'granted' || isQuiet(s.minutes, settings)) return 0
  const due = dueReminders(datasets(s).active.timelines, [...s.memory.reminders.values()], s.today, s.minutes)
  let count = 0
  for (const d of due) {
    const key = `${d.reminder.id}:${toISO(s.today)}`
    // Solo lo que venció en los últimos 15 minutos; lo anterior ya se ve en Hoy.
    if (shown.has(key) || s.minutes - d.minutes > 15) continue
    shown.add(key)
    const habit = d.timeline.bundle.habit
    const options: NotificationOptions = {
      body: habit.cue || habit.motivation || t('Es buen momento para avanzar.'),
      tag: key,
      icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
      data: { habitId: habit.id },
    }
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification(habit.name, options)
    else new Notification(habit.name, options)
    count++
  }
  return count
}

/** Número de pendientes en el icono, donde el sistema lo permite. */
export function updateBadge() {
  const s = useApp.getState()
  const nav = navigator as Navigator & {
    setAppBadge?: (n?: number) => Promise<void>
    clearAppBadge?: () => Promise<void>
  }
  if (!nav.setAppBadge || !nav.clearAppBadge) return
  const n = settingsOf(s.memory).badge
    ? datasets(s).active.timelines.filter((tl) => tl.byDay.has(s.today) && stillDue(tl, s.today)).length
    : 0
  void (n ? nav.setAppBadge(n) : nav.clearAppBadge()).catch(() => undefined)
}
