import { settingsOf, useApp } from '@/state/store'

const PATTERNS = { light: 8, tap: 14, success: [14, 40, 24], major: [20, 50, 20, 50, 60] } as const
/** Vibración breve. Safari en iPhone no implementa navigator.vibrate: ahí no hace nada. */
export function haptic(kind: keyof typeof PATTERNS) {
  if (!settingsOf(useApp.getState().memory).haptics) return
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(PATTERNS[kind] as number | number[])
}
export const hasHaptics = () => typeof navigator !== 'undefined' && 'vibrate' in navigator
