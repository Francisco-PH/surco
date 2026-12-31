import { emptyDraft, type HabitDraft } from './habits'
import type { ColorKey, DayNum, Goal, HabitKind, Moment, Schedule } from './types'

/** Objetivos personales con los que se agrupa la biblioteca. */
export const AIMS = ['energia', 'cuerpo', 'mente', 'enfoque', 'dinero', 'descanso', 'vinculos', 'dejar'] as const
export type Aim = (typeof AIMS)[number]

export interface Template {
  id: string
  aim: Aim
  name: string
  icon: string
  color: ColorKey
  category: string
  kind: HabitKind
  target: number
  unit: string
  schedule: 'daily' | 'weekdays' | { days: number[] } | { weekly: number } | { monthdays: number[] }
  moment: Moment
  cue: string
  /** Primer paso pequeño que se sugiere como descripción. */
  tip: string
}

const T = (
  id: string, aim: Aim, name: string, icon: string, color: ColorKey, category: string, kind: HabitKind,
  target: number, unit: string, schedule: Template['schedule'], moment: Moment, cue: string, tip: string,
): Template => ({ id, aim, name, icon, color, category, kind, target, unit, schedule, moment, cue, tip })

export const LIBRARY: Template[] = [
  T('agua', 'energia', 'Beber agua', 'droplets', 'anil', 'salud', 'quantity', 8, 'vasos', 'daily', 'any', 'Cada vez que me levante del escritorio', 'Deja una botella llena a la vista desde la mañana.'),
  T('desayuno', 'energia', 'Desayunar con proteína', 'egg', 'maiz', 'salud', 'check', 1, '', 'daily', 'morning', 'Después de servirme el café', 'Ten dos opciones listas para no decidir con prisa.'),
  T('verduras', 'energia', 'Comer verduras', 'salad', 'nopal', 'salud', 'quantity', 3, 'porciones', 'daily', 'any', 'Al servir cada comida', 'Empieza por una porción en la comida principal.'),
  T('sol', 'energia', 'Salir a la luz del día', 'sun', 'maiz', 'bienestar', 'duration', 10, 'min', 'daily', 'morning', 'Después de desayunar', 'Cinco minutos en la banqueta también cuentan.'),
  T('vitaminas', 'energia', 'Tomar suplementos', 'pill', 'barro', 'salud', 'check', 1, '', 'daily', 'morning', 'Después de desayunar', 'Déjalos junto a algo que ya uses cada mañana.'),
  T('ejercicio', 'cuerpo', 'Entrenar', 'dumbbell', 'barro', 'ejercicio', 'duration', 45, 'min', { weekly: 3 }, 'any', 'Al salir del trabajo', 'Prepara la ropa la noche anterior.'),
  T('caminar', 'cuerpo', 'Caminar', 'footprints', 'nopal', 'ejercicio', 'quantity', 8000, 'pasos', 'daily', 'any', 'Después de comer', 'Una vuelta a la cuadra ya rompe la inercia.'),
  T('flexiones', 'cuerpo', 'Hacer flexiones', 'biceps-flexed', 'grana', 'ejercicio', 'quantity', 20, 'repeticiones', 'daily', 'morning', 'Antes de bañarme', 'Divide el total en series cortas durante el día.'),
  T('estirar', 'cuerpo', 'Estirar', 'person-standing', 'jamaica', 'ejercicio', 'duration', 10, 'min', 'daily', 'evening', 'Antes de lavarme los dientes', 'Dos posturas bastan para empezar.'),
  T('correr', 'cuerpo', 'Correr', 'timer', 'anil', 'ejercicio', 'quantity', 5, 'km', { days: [2, 4, 6] }, 'morning', 'Al despertar', 'Alterna trote y caminata las primeras semanas.'),
  T('bici', 'cuerpo', 'Andar en bicicleta', 'bike', 'petroleo', 'ejercicio', 'duration', 40, 'min', { weekly: 2 }, 'any', 'El sábado por la mañana', 'Deja la bici lista y a la mano.'),
  T('meditar', 'mente', 'Meditar', 'flower-2', 'bugambilia', 'bienestar', 'duration', 10, 'min', 'daily', 'morning', 'Después de apagar la alarma', 'Tres respiraciones conscientes son un buen inicio.'),
  T('diario', 'mente', 'Escribir en el diario', 'notebook-pen', 'barro', 'personal', 'check', 1, '', 'daily', 'evening', 'Después de cenar', 'Una sola frase sobre el día es suficiente.'),
  T('gratitud', 'mente', 'Anotar algo que agradezco', 'heart', 'jamaica', 'bienestar', 'check', 1, '', 'daily', 'evening', 'Al acostarme', 'Busca algo pequeño y concreto.'),
  T('respirar', 'mente', 'Pausa para respirar', 'wind', 'petroleo', 'bienestar', 'check', 3, 'veces', 'weekdays', 'any', 'Al terminar cada junta', 'Un minuto sin pantalla.'),
  T('leer', 'mente', 'Leer', 'book-open', 'anil', 'aprendizaje', 'quantity', 20, 'páginas', 'daily', 'evening', 'Al meterme a la cama', 'Deja el libro sobre la almohada.'),
  T('musica', 'mente', 'Practicar un instrumento', 'music', 'bugambilia', 'creatividad', 'duration', 20, 'min', { weekly: 4 }, 'evening', 'Después de cenar', 'Ten el instrumento fuera del estuche.'),
  T('dibujar', 'mente', 'Dibujar', 'palette', 'jamaica', 'creatividad', 'duration', 15, 'min', { weekly: 3 }, 'any', 'Con el café de la tarde', 'Una libreta pequeña quita la presión.'),
  T('estudiar', 'enfoque', 'Estudiar', 'graduation-cap', 'anil', 'aprendizaje', 'duration', 60, 'min', 'weekdays', 'evening', 'Después de la comida', 'Usa el temporizador en bloques de 25 minutos.'),
  T('idioma', 'enfoque', 'Practicar un idioma', 'languages', 'petroleo', 'aprendizaje', 'duration', 15, 'min', 'daily', 'any', 'En el camino al trabajo', 'La constancia pesa más que la duración.'),
  T('profundo', 'enfoque', 'Trabajo profundo', 'target', 'maiz', 'productividad', 'duration', 90, 'min', 'weekdays', 'morning', 'Al sentarme, antes de abrir el correo', 'Silencia el teléfono durante el bloque.'),
  T('planear', 'enfoque', 'Planear el día', 'list-checks', 'nopal', 'productividad', 'check', 1, '', 'weekdays', 'morning', 'Con el primer café', 'Elige solo tres prioridades.'),
  T('bandeja', 'enfoque', 'Vaciar pendientes', 'inbox', 'barro', 'productividad', 'check', 1, '', { days: [5] }, 'afternoon', 'El viernes antes de cerrar', 'Decide, delega o borra.'),
  T('cama', 'enfoque', 'Tender la cama', 'bed', 'bugambilia', 'personal', 'check', 1, '', 'daily', 'morning', 'Al levantarme', 'Una victoria antes de salir del cuarto.'),
  T('orden', 'enfoque', 'Ordenar 10 minutos', 'house', 'petroleo', 'personal', 'duration', 10, 'min', 'daily', 'evening', 'Después de lavar los platos', 'Una sola superficie cada noche.'),
  T('gastos', 'dinero', 'Registrar mis gastos', 'receipt', 'nopal', 'finanzas', 'check', 1, '', 'daily', 'evening', 'Al llegar a casa', 'Hazlo el mismo día: es más fácil recordar.'),
  T('ahorro', 'dinero', 'Apartar ahorro', 'piggy-bank', 'maiz', 'finanzas', 'check', 1, '', { monthdays: [1, 15] }, 'morning', 'El día que recibo mi pago', 'Primero aparta, después gasta.'),
  T('revision', 'dinero', 'Revisar mis cuentas', 'chart-line', 'anil', 'finanzas', 'check', 1, '', { days: [7] }, 'afternoon', 'El domingo por la tarde', 'Quince minutos evitan sorpresas.'),
  T('dormir', 'descanso', 'Acostarme a mi hora', 'moon', 'bugambilia', 'sueno', 'check', 1, '', 'daily', 'evening', 'Cuando suene la alarma de dormir', 'Pon una alarma para empezar a prepararte.'),
  T('pantallas', 'descanso', 'Sin pantallas antes de dormir', 'smartphone', 'grana', 'sueno', 'duration', 30, 'min', 'daily', 'evening', 'Al ponerme la pijama', 'Carga el teléfono fuera del cuarto.'),
  T('horas', 'descanso', 'Dormir bien', 'bed-double', 'anil', 'sueno', 'quantity', 7.5, 'horas', 'daily', 'morning', 'Al despertar, anotar las horas', 'Registra lo que dormiste la noche anterior.'),
  T('llamar', 'vinculos', 'Llamar a alguien que quiero', 'phone', 'jamaica', 'relaciones', 'check', 1, '', { weekly: 2 }, 'any', 'En el camino a casa', 'Cinco minutos bastan.'),
  T('familia', 'vinculos', 'Tiempo sin teléfono en familia', 'users', 'barro', 'relaciones', 'duration', 30, 'min', 'daily', 'evening', 'Al sentarnos a cenar', 'Deja los teléfonos en otra habitación.'),
  T('mascota', 'vinculos', 'Pasear a la mascota', 'paw-print', 'nopal', 'relaciones', 'check', 2, 'paseos', 'daily', 'any', 'Al despertar y al volver a casa', 'También suma pasos.'),
  T('azucar', 'dejar', 'Reducir el azúcar', 'candy-off', 'grana', 'salud', 'limit', 2, 'antojos', 'daily', 'any', 'Antes de pedir un postre', 'Anota cada antojo: verlo ya cambia la decisión.'),
  T('redes', 'dejar', 'Limitar redes sociales', 'smartphone', 'bugambilia', 'productividad', 'limit', 45, 'min', 'daily', 'evening', 'Antes de dormir, revisar el tiempo en pantalla', 'Quita las notificaciones de la pantalla de inicio.'),
  T('fumar', 'dejar', 'No fumar', 'cigarette-off', 'barro', 'salud', 'limit', 0, 'cigarros', 'daily', 'any', 'Al cerrar el día', 'Registra cada día, también los difíciles.'),
  T('cafe', 'dejar', 'Moderar el café', 'coffee', 'maiz', 'salud', 'limit', 2, 'tazas', 'daily', 'any', 'Al servirme cada taza', 'Cambia la de la tarde por una infusión.'),
  T('compras', 'dejar', 'Evitar compras impulsivas', 'shopping-bag', 'jamaica', 'finanzas', 'limit', 0, 'compras', 'daily', 'any', 'Antes de pagar algo que no planeé', 'Espera 24 horas antes de decidir.'),
]

export function draftFromTemplate(x: Template, today: DayNum, weekStart: 1 | 7): HabitDraft {
  const base = emptyDraft(today)
  const s = x.schedule
  const anchor = base.startDate
  const weekdays = (days: number[]): Schedule => ({ type: 'weekdays', days, everyWeeks: 1, anchor })
  const schedule: Schedule =
    s === 'daily'
      ? { type: 'daily' }
      : s === 'weekdays'
        ? weekdays([1, 2, 3, 4, 5])
        : 'days' in s
          ? weekdays(s.days)
          : 'weekly' in s
            ? { type: 'weekly', measure: 'days', times: s.weekly, weekStart }
            : { type: 'monthdays', days: s.monthdays }
  const goal: Goal = { target: x.target, unit: x.unit, taper: null }
  return {
    ...base,
    name: x.name,
    description: x.tip,
    cue: x.cue,
    icon: x.icon,
    color: x.color,
    categoryId: `cat-${x.category}`,
    kind: x.kind,
    moment: x.moment,
    schedule,
    goal,
  }
}
