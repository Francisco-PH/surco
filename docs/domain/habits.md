# Hábitos y registros

Código: `domain/habits.ts`, `scheduling.ts`, `entries.ts`, `timeline.ts`.

## Frecuencias

| Tipo | Regla |
| --- | --- |
| Todos los días | Cada día |
| Días de la semana | Días elegidos, cada 1 a 4 semanas contadas desde el ancla |
| Días del mes | 1 a 31 o el último. Si el mes no tiene ese día, cae en el último, una sola vez |
| Cada N días | Desde el ancla |
| Veces por semana o por mes | **Cuota**: se cumplen N días, o se suma una cantidad en el periodo |

Las cuatro primeras piden algo un día concreto. Las cuotas piden algo dentro de un periodo: ningún día suelto se incumple. "Varias veces al día" es un hábito de hacer con meta mayor a uno.

## Obligación

Lo que el hábito pedía en un día, semana o mes. Estados:

| Estado | Significa | ¿Cuenta? |
| --- | --- | --- |
| `done` | Cumplida | Sí |
| `partial` | Venció con avance | Sí, no cumplida |
| `missed` | Venció sin avance, o límite superado | Sí, no cumplida |
| `norecord` | Límite sin registro al cerrar el día | Sí, no cumplida |
| `open` | Todavía hay tiempo | No |
| `excused` | Descanso, o periodo recortado que no se alcanzó | No |

Un periodo recortado por inicio, fin, pausa o cambio de versión no se da por fallado: si se alcanza la cuota, suma; si no, es neutral.

## Límites

Se cumplen con valor menor o igual al máximo **y** registro. Hoy cuenta solo al tocar "Cerrar el día" u "Hoy lo logré"; pasarse cuenta de inmediato. Pueden bajar solos: `step` cada `everyDays` días hasta `floor`. No admiten cuotas.

## Cambios sin alterar el pasado

Cambiar meta o frecuencia crea una versión desde hoy. Si la cuota sigue siendo del mismo tipo, rige desde el inicio del periodo en curso. Dos cambios el mismo día dejan una sola versión. Cambiar nombre, color o categoría no crea versiones. El tipo del hábito no se cambia: hay que duplicarlo o crear otro.

## Pausa, descanso y archivo

- **Pausa**: rango con o sin fin. Los días no piden nada y la racha continúa.
- **Descanso**: un día neutral dentro de un hábito por día.
- **Archivo**: deja de contar desde ese día. Al restaurar, el hueco se vuelve pausa.

## Registros

Uno por hábito y día. Se guarda cantidad y sus últimos 40 cambios. Cumplir en un día que no tocaba es **extra**: suma a los cumplidos y a los hitos, sin afectar el porcentaje.

## Día vigente

Depende de la zona horaria elegida y de la hora de cierre (0 a 5 de la mañana): a la 1:00 puede seguir contando el día anterior. Cambiar de zona no mueve lo registrado.
