# Criterios de aceptación

Estado al 31 de diciembre de 2026, versión 1.0.0. **A**: prueba automática que pasa. **V**: revisión visual sobre imágenes aproximadas, sin navegador. **N**: escrito, falta ejecutarlo en navegador o dispositivo real.

## Casos críticos

| Caso | Estado | Prueba |
| --- | --- | --- |
| Siete días cumplidos desbloquean su hito | A | `domain/milestones`, `integration/persistence` |
| Un día no programado no rompe la racha | A | `domain/streaks` |
| El día en curso no cuenta como incumplido | A | `domain/streaks`, `domain/analytics` |
| Una pausa no genera incumplimientos | A | `domain/streaks`, `integration/persistence` |
| Cambiar la frecuencia no altera el historial | A | `domain/habits`, `domain/streaks`, `ui/flows` |
| Un registro duplicado no infla las cifras | A | `integration/persistence` |
| Una corrección retroactiva recalcula todo | A | `domain/streaks`, `integration/persistence` |
| Tres por semana se completa al tercer registro | A | `domain/streaks` |
| El avance parcial se refleja bien | A | `domain/analytics`, `ui/flows` |
| El futuro no baja el porcentaje | A | `domain/analytics` |
| El año bisiesto tiene 366 días | A | `domain/dates` |
| Recargar no duplica logros | A | `integration/persistence` |
| La información sobrevive a cerrar y abrir | A | `integration/persistence`, `ui/flows` |
| Exportar e importar conserva el estado exacto | A | `integration/persistence`, `ui/flows` |
| Se puede registrar sin conexión | A, N | Sin red la escritura es local y `pwa/service-worker` prueba la apertura; falta el navegador real (`e2e/flujos`) |

## Definition of Done

| Criterio | Estado |
| --- | --- |
| Funciona de extremo a extremo; crear y gestionar hábitos; cuatro tipos; frecuencias, rachas e hitos | A |
| Registros y configuraciones persisten | A |
| Calendario con siete temporalidades, gráficas con datos reales, filtros, cifras coherentes entre pantallas | A |
| Exportar e importar; errores gestionados (archivo dañado, guardado fallido, base que no abre) | A |
| Modo claro y oscuro | A, V |
| Sin conexión e instalable | A en entorno simulado, N en navegador |
| Responsive en los siete tamaños pedidos | V; medición de desbordes en N |
| Experiencia móvil refinada | V, N en teléfono |
| Estados vacíos diseñados | V, A |
| Sin botones sin función ni textos provisionales | A: cada control de las pantallas revisadas tiene nombre y los flujos lo usan |
| Pruebas y compilación correctas | A |
| Lighthouse, LCP, CLS, INP | N, sin medir |
| `AGENTS.md`, `memory.md` y documentos al día; otro agente puede continuar | A (`check:docs`) y revisión |

## Cómo cerrar los N

[Plan de verificación en dispositivos](../plans/active/verificacion-en-dispositivos.md).
