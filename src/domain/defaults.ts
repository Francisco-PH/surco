import type { ColorKey, HabitCategory, Instant, UserProfile, UserSettings } from './types'

export const defaultSettings = (now: Instant): UserSettings => ({
  id: 'settings',
  theme: 'system',
  locale: 'es-MX',
  weekStart: 1,
  dateFormat: 'long',
  hour12: true,
  timeZone: 'auto',
  dayStartHour: 0,
  motion: 'system',
  haptics: true,
  notifications: false,
  quietEnabled: true,
  quietFrom: '22:00',
  quietTo: '07:00',
  badge: true,
  homeWeek: true,
  homeNext: true,
  homeInsight: true,
  updatedAt: now,
})
export const defaultProfile = (now: Instant): UserProfile => ({
  id: 'profile',
  name: '',
  onboardedAt: null,
  tips: [],
  updatedAt: now,
})

const CATS: [string, string, ColorKey, string][] = [
  ['salud', 'Salud', 'petroleo', 'heart-pulse'],
  ['ejercicio', 'Ejercicio', 'barro', 'dumbbell'],
  ['aprendizaje', 'Aprendizaje', 'anil', 'book-open'],
  ['productividad', 'Productividad', 'maiz', 'target'],
  ['finanzas', 'Finanzas', 'nopal', 'piggy-bank'],
  ['bienestar', 'Bienestar', 'jamaica', 'leaf'],
  ['sueno', 'Sueño', 'bugambilia', 'moon'],
  ['personal', 'Desarrollo personal', 'grana', 'sprout'],
  ['creatividad', 'Creatividad', 'jamaica', 'palette'],
  ['relaciones', 'Relaciones', 'barro', 'users'],
]
export const defaultCategories = (now: Instant): HabitCategory[] =>
  CATS.map(([id, name, color, icon], order) => ({ id: `cat-${id}`, name, color, icon, order, updatedAt: now }))
