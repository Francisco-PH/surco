# Calendarios

Código: `domain/calendar.ts`, `ui/charts/calendar.tsx`, `ui/screens/Calendar.tsx`.

| Vista | Rango | Muestra |
| --- | --- | --- |
| Día | Uno | Hábitos con su estado y registro, notas, lo que no tocaba |
| Semana | Según el primer día elegido | Matriz de hábitos y días, % por día, cuotas, comparación, patrón |
| Mes | Natural | Intensidad por día, completos, hitos, resumen |
| Trimestre | Natural | Tres meses, comparación, constancia semanal, reparto |
| Semestre | Seis meses que terminan en el elegido | Igual, con mejor tramo |
| Año | 365 o 366 días | Mapa, mes a mes, mejor tramo |
| Historial | Todo | Por año, evolución completa, comparación de dos rangos libres |

## Intensidad

Con varios hábitos: cumplidos entre lo que tocaba ese día. Con uno solo: su estado. Un día sin nada programado queda vacío, no en cero.

## Estados

Cumplido, parcial, no cumplido, pendiente, sin registro, no tocaba, en pausa, descanso, futuro, hoy, extra y con hito. Cada uno tiene forma o símbolo además de color, y su nombre en la etiqueta para lectores de pantalla. La leyenda está en "Cómo leer el calendario".

**Día completo**: tenía obligaciones diarias y se cumplieron todas. Las cuotas no lo condicionan.
