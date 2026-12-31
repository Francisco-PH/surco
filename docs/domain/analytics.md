# Estadísticas

Código: `domain/analytics.ts`, `insights.ts`, `recap.ts`. Todas las pantallas usan estas funciones.

## Cumplimiento

`cumplidas ÷ elegibles`. Elegible es lo que ya venció o ya se cumplió. Quedan fuera lo abierto, lo neutral y lo futuro. Sin elegibles el resultado es vacío ("—"), nunca 0 %.

- Un parcial cuenta como no cumplido. Su avance se muestra aparte.
- Una cuota cuenta una vez, en el día en que se logró o, si no, cuando venció.
- Los extras suman a "cumplimientos", no al porcentaje.
- La suma de días, semanas o meses es igual al total del rango. Hay pruebas que lo exigen.

## Periodos y comparación

Los 14 periodos están en `RANGE_PRESETS`. Un periodo en curso se compara con el mismo tramo del anterior (1 al 10 de marzo contra 1 al 10 de febrero). La diferencia se da en puntos porcentuales. "Todo" no se compara.

## Muestras mínimas

Un hábito necesita 4 obligaciones para aparecer como mejor, peor o con mejora. Por debajo se omite.

## Observaciones

`insightsOf` es determinista y local. Cada una exige su muestra:

| Observación | Condición |
| --- | --- |
| Tendencia | 12 obligaciones en cada bloque de 4 semanas y cambio de 5 puntos o más |
| Mejor día | 5 días de la semana con 6 o más casos en 90 días, y 3 puntos de ventaja |
| Fin de semana | 8 y 20 casos, diferencia de 10 puntos |
| Récord superado | El anterior era de 3 o más |
| Cerca de récord o hito | Faltan 3 o menos, o el 10 % |
| Necesita atención | 8 casos en 30 días y menos de 50 % |
| Día en que se corta | 5 interrupciones, 40 % en el mismo día |

Describen lo que pasó. No afirman causas ni predicen. Hábitos archivados o en pausa no generan avisos.
