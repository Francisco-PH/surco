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
| `Bar`, `Ring` | Avance lineal y circular |
| `Badge` | Icono de hábito o categoría sobre su color |
| `Empty`, `Section`, `Stat`, `LinkRow` | Estado vacío, bloque con título, cifra con etiqueta, fila que navega |

## Gráficas, `ui/charts`

| Pieza | Responde |
| --- | --- |
| `FieldArt` | ¿Cómo va el día? Una línea por hábito |
| `Seal` | ¿Qué hito es? |
| `LineChart` | ¿Cómo evoluciona? Con media móvil, lectura con dedo, puntero o flechas |
| `Columns`, `Stacked`, `Rows` | ¿Qué grupo va mejor? ¿Cómo se reparte? ¿Qué hábito? |
| `MonthCalendar`, `HeatStrip`, `CalendarLegend` | Calendario y mapa de actividad |
| `DataTable` | La misma información en tabla. Toda gráfica la lleva |

Reglas: una pregunta por gráfica, un solo eje, texto en color de texto, sin números en cada punto salvo pocas barras.

## Hábito, `ui/habit`

`HabitRow` (fila de Hoy), `LogControl` (el círculo que registra), `EntrySheet` (hoja de registro), `ScheduleField` y `Stepper`, `ReminderFields`, `Journey` y `MilestoneSheet`, `GoalSheet` y `GoalCard`.
