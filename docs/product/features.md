# Funcionalidades

Lo que existe hoy. Las reglas de cálculo están en [docs/domain](../domain/).

| Área | Qué hace | Código principal |
| --- | --- | --- |
| **Hoy** | Saludo, fecha, porcentaje, cumplidos y pendientes, equipo de personajes en su escena, semana navegable, días pasados y futuros, filtros por momento y categoría, orden, nota del día, próximos hitos, una observación, avisos de ayer sin registrar y de recordatorios vencidos | `screens/Today.tsx` |
| **Registro** | Un toque para cumplir o sumar un paso; hoja con cantidad exacta, descanso, nota e historial del registro; deshacer | `habit/LogControl.tsx`, `habit/EntrySheet.tsx` |
| **Hábitos** | Crear, editar, duplicar, pausar uno o todos, reanudar, archivar, restaurar, eliminar con confirmación, reordenar | `screens/Habits.tsx`, `HabitForm.tsx`, `HabitDetail.tsx` |
| **Detalle** | Resumen, recorrido de hitos, calendario propio, mapa de actividad, historial, récords, rachas anteriores, notas y metas | `screens/HabitDetail.tsx`, `habit/Journey.tsx` |
| **Calendario** | Día, semana, mes, trimestre, semestre, año e historial; filtro por hábito o categoría; comparar dos periodos | `screens/Calendar.tsx` |
| **Estadísticas** | 14 periodos, comparación con el anterior, gráficas que responden una pregunta cada una, observaciones | `screens/Stats.tsx`, `domain/insights.ts` |
| **Logros** | Por hábito, metas propias y 15 generales; tarjeta de imagen para compartir | `screens/Achievements.tsx`, `charts/shareCard.ts` |
| **Concentración** | Temporizador que sobrevive a cerrar la app y rutina que encadena los hábitos de un momento del día | `screens/Focus.tsx` |
| **Resúmenes** | Semana, mes y año, con reflexión e imagen para compartir | `screens/Recap.tsx` |
| **Diario** | Notas de días, hábitos, registros, logros, interrupciones y revisiones, con búsqueda | `screens/Journal.tsx` |
| **Biblioteca** | 39 plantillas editables, ordenadas por objetivo personal | `domain/library.ts` |
| **Ajustes** | Nombre, tema, movimiento, vibración, semana, fecha, hora, zona horaria, hora de cierre del día, bloques de Hoy, recordatorios, categorías, datos, instalación, privacidad | `screens/Settings.tsx` |

## Tipos de hábito

| Tipo | Ejemplo | Se cumple |
| --- | --- | --- |
| Hacerlo (`check`) | Tender la cama, o varias veces al día | Al llegar a las veces indicadas |
| Cantidad (`quantity`) | 20 páginas | Al llegar a la meta; antes es parcial |
| Tiempo (`duration`) | 45 minutos | Igual, con temporizador |
| Dejar o limitar (`limit`) | Máximo 2, o cero | Al cerrar el día sin pasarse |

## Diferencias por plataforma

| | iPhone (instalada) | Android | Computadora |
| --- | --- | --- | --- |
| Sin conexión | Sí | Sí | Sí |
| Vibración | No existe en Safari | Sí | No |
| Aviso con la app abierta | Sí, instalada | Sí | Sí |
| Aviso con la app cerrada | Por calendario | Por calendario | Por calendario |
| Número en el icono | Con permiso de notificaciones | Según el lanzador | Chrome y Edge |

La tabla resume lo que documentan las plataformas. No se comprobó en dispositivos reales: ver [ENTREGA](../ENTREGA.md).
