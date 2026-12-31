import { COLORS } from '@/domain/habits'
import type { ColorKey, Habit } from '@/domain/types'
import { PALETAS } from './paletas'

/**
 * El elenco. Cada personaje cuida un tipo de hábito. El orden es el de la lámina de sprites.
 * `color` es el que trae al elegirlo; después se puede cambiar. Los textos son claves de t().
 */
export const CAST = {
  brio: { name: 'Brío', what: 'Un cerillo que corre', job: 'Movimiento', color: 'barro' },
  jarro: { name: 'Jarro', what: 'Un jarrito de barro', job: 'Agua y comida', color: 'barro' },
  folio: { name: 'Folio', what: 'Una polilla con alas de libro', job: 'Leer y aprender', color: 'anil' },
  canto: { name: 'Canto', what: 'Tres piedras en equilibrio', job: 'Calma', color: 'anil' },
  cuerda: { name: 'Cuerda', what: 'Un juguete de hojalata', job: 'Orden y trabajo', color: 'petroleo' },
  morralla: { name: 'Morralla', what: 'Un monedero con cordón', job: 'Dinero', color: 'maiz' },
  quinque: { name: 'Quinqué', what: 'Una lámpara de noche', job: 'Descanso y diario', color: 'bugambilia' },
  candado: { name: 'Candado', what: 'Un guardián serio', job: 'Dejar o limitar', color: 'anil' },
  penca: { name: 'Penca', what: 'Un nopal joven', job: 'Todo lo demás', color: 'nopal' },
} as const satisfies Record<string, { name: string; what: string; job: string; color: ColorKey }>
export type Who = keyof typeof CAST
export const WHO = Object.keys(CAST) as Who[]

/** Hábitos creados antes del elenco: su icono dice quién los cuida. */
const BY_ICON: Partial<Record<Who, string>> = {
  brio: 'dumbbell footprints biceps-flexed person-standing timer bike mountain',
  jarro: 'droplets egg salad pill coffee heart-pulse',
  folio: 'book-open graduation-cap languages palette music brush brain',
  canto: 'flower-2 wind heart leaf smile sun',
  cuerda: 'target list-checks inbox house code wrench laundry shower phone',
  morralla: 'receipt piggy-bank chart-line shopping-bag',
  quinque: 'moon bed bed-double smartphone notebook-pen',
  candado: 'cigarette-off candy-off wine',
}
const FROM_ICON = new Map(
  Object.entries(BY_ICON).flatMap(([who, icons]) => icons.split(' ').map((i) => [i, who as Who] as const)),
)

/** Lo mínimo para dibujar el personaje de un hábito. */
export type Look = Pick<Habit, 'icon' | 'color'> & { kind?: Habit['kind'] }

/** Personaje de un hábito: el elegido (se guarda en `icon`) o el que toca por su icono anterior. */
export function whoOf(h: Look): Who {
  if (h.icon in CAST) return h.icon as Who
  return h.kind === 'limit' ? 'candado' : (FROM_ICON.get(h.icon) ?? 'penca')
}
/** Fila de la lámina: tres paletas por personaje; manda la más cercana al color del hábito. */
export function rowOf(h: Look): number {
  const who = whoOf(h)
  return WHO.indexOf(who) * 3 + Number(PALETAS[who][Math.max(0, COLORS.indexOf(h.color))])
}
