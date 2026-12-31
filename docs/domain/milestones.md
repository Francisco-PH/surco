# Hitos y logros

Código: `domain/milestones.ts`, `achievements.ts`. Festejo: `unlock` en `state/store.ts`.

## Recorridos automáticos

| Recorrido | Mide | Umbrales |
| --- | --- | --- |
| Cumplidos | Días, semanas o meses logrados. Fallar no resta | Días: 1, 3, 7, 14, 21, 30, 45, 60, 90, 100, 180, 270, 365, 500, 730, 1000, y luego cada 250. Semanas: 1, 2, 4, 8, 12, 16, 26, 39, 52, 78, 104, 156, y cada 52. Meses: 1, 2, 3, 6, 9, 12, 18, 24, 36, y cada 12 |
| Racha | Primera vez que se llega a esa longitud | Los mismos, desde 3 días o 2 periodos |
| Sesiones | Días con sesión en hábitos de cuota | 1, 10, 25, 50, 75, 100, 150, 200, 250, 365, 500, 750, 1000, y cada 250 |
| Acumulado | Horas, páginas, pasos | Horas: de 1 a 1000, y cada 250. Cantidades: 1, 2.5, 5 por potencias de diez, según la meta |

El tiempo desde el inicio se muestra aparte y no es un hito. Un hito alcanzado se conserva aunque la racha termine; si se corrige el registro que lo sostenía, deja de estar alcanzado.

## Metas propias

Cumplimientos, sesiones, cantidad, racha o **constancia** (porcentaje mínimo en una ventana de días). La constancia exige que la ventana completa tenga historia: 90 % en tres meses no se logra en la primera semana.

## Estimación

Ritmo de las últimas cuatro semanas. Solo aparece con 14 días de historia, muestra mínima (4 registros, o 2 periodos en cuotas) y un resultado a menos de cinco años. Rachas y constancia no se estiman.

## Festejar una sola vez

Lo alcanzado se recalcula siempre. `unlocks` guarda la clave estable `hábito:recorrido:unidad:umbral` de lo ya festejado. Al abrir, importar o editar una meta, lo que resulte alcanzado se anota en silencio. Deshacer el registro que desbloqueó algo retira también esa anotación.

## Logros generales

Quince: primer hábito, primer registro, primer día completo, siete días seguidos de actividad, semana perfecta, 30 días activos, 100, 1,000 y 5,000 registros, primer récord (superar una racha de 3 o más), regreso tras una interrupción, 30 días completos, 100 horas, 10 reflexiones y un año.
