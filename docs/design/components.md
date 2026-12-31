# Componentes

Antes de crear uno, busca aquí. Los textos entran ya traducidos con `t()`.

## Base, `ui/kit`

| Pieza | Uso |
| --- | --- |
| `Sheet`, `Confirm` | Hoja inferior en teléfono, diálogo en escritorio. Atrapa el foco, lo devuelve, cierra con Esc, fondo o arrastre. `celebration` hace que espere a que se cierren las demás |
| `Segmented` | Opción única. Patrón radiogroup con flechas. `scroll` si no caben |
| `Chip` | Filtro activo o no |
| `Switch` | Preferencia de sí o no, con ayuda |
| `Field` | Etiqueta, ayuda y error ligados al control; recibe una función que da los atributos |
| `Bar`, `Fill` | Avance en bloques y nivel dentro de un control |
| `Badge` | Icono de una categoría sobre su color |
| `Empty`, `Section`, `Stat`, `LinkRow` | Estado vacío, bloque con título, cifra con etiqueta, fila que navega |

## Personajes, `ui/art`

| Pieza | Uso |
| --- | --- |
| `Sprite` | Un personaje: `look` (el hábito), `k` (escala entera) y `pose`. Decorativo: el nombre del hábito siempre va escrito |
| `cast.ts` | Quién cuida cada hábito. `whoOf` respeta el elegido (se guarda en `habit.icon`) y deduce el de hábitos anteriores por su icono |
| `Scene`, `Party` | El desierto según la hora y el equipo en el camino: camina quien cumplió |
| `pixels.ts` | Paisaje, dibujo de los cartuchos y casillas del mapa, calculados |

Lo que dice un personaje sale de `speak()` en `i18n/voice.ts` y siempre es un dato real. El nivel es `levelOf()` en `domain/milestones.ts`.

## Gráficas, `ui/charts`

| Pieza | Responde |
| --- | --- |
| `Seal` | ¿Qué hito es? Un cartucho con su propio dibujo |
| `LineChart` | ¿Cómo evoluciona? Con media móvil, lectura con dedo, puntero o flechas |
| `Columns`, `Stacked`, `Rows` | ¿Qué grupo va mejor? ¿Cómo se reparte? ¿Qué hábito? |
| `MonthCalendar`, `HeatStrip`, `CalendarLegend` | Calendario y mapa de actividad |
| `DataTable` | La misma información en tabla. Toda gráfica la lleva |

Reglas: una pregunta por gráfica, un solo eje, texto en color de texto, sin números en cada punto salvo pocas barras.

## Hábito, `ui/habit`

`HabitRow` (fila de Hoy), `LogControl` (el cuadro que registra), `EntrySheet` (hoja de registro), `ScheduleField` y `Stepper`, `ReminderFields`, `Journey` y `MilestoneSheet`, `GoalSheet` y `GoalCard`.
