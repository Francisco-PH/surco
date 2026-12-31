# Modelo de datos

Tipos en `src/domain/types.ts`. Base `surco-habitos`, esquema 1 en `src/data/dexieRepository.ts`.

| Tabla | Contenido | Índices |
| --- | --- | --- |
| `habits` | Datos del hábito: nombre, tipo, icono, color, fechas, momento, prioridad, orden, archivado | `id` |
| `versions` | Programación y meta vigentes desde una fecha | `id`, `habitId` |
| `pauses` | Pausas, vacaciones y tiempo archivado | `id`, `habitId` |
| `entries` | Un registro por hábito y día: valor, descanso, confirmado, historial de cambios (40 como máximo), zona | `id`, `habitId`, `date` |
| `notes` | Notas de día, hábito, registro, logro, interrupción o revisión | `id`, `habitId`, `date` |
| `categories` | Categorías editables | `id` |
| `reminders` | Hora, días, activo | `id`, `habitId` |
| `goals` | Metas propias (milestones personalizados) | `id`, `habitId` |
| `unlocks` | Hitos ya festejados | `id` |
| `meta` | `settings`, `profile`, `timer`, `backup` | `id` |
| `changes` | Bitácora de escrituras, últimas 2,000 | `++seq`, `at` |
| `safety` | Copias automáticas, últimas 5 | `id`, `at` |

Los hitos y logros automáticos no se guardan: se calculan. `unlocks` solo recuerda qué se festejó.

## Garantías

- **Sin duplicados.** El id del registro es `${habitId}:${fecha}`: escribir dos veces actualiza.
- **Fechas y momentos separados.** `ISODate` es un día del calendario de la persona. `Instant` es un momento absoluto. Cambiar de zona horaria no mueve registros.
- **Atomicidad.** Una lista de cambios entra completa en una transacción o no entra.
- **Integridad.** Eliminar un hábito borra en la misma operación sus versiones, registros, pausas, notas, metas, recordatorios y festejos. Eliminar una categoría solo desliga sus hábitos.
- **Validación.** El formulario valida con `validateDraft`; un archivo importado, con `parseBackup`, registro por registro.

## Migraciones

Agrega un elemento al final de `SCHEMAS` con la versión siguiente, las tablas que cambian y un `upgrade`. Nunca edites una publicada: hay una prueba que lo detecta. Amplía la prueba de migración en `tests/integration/persistence.test.ts`.

## Formato del respaldo

JSON con `format: "surco-backup"`, `version: 1`, `app`, `exportedAt`, `counts` y `data` (todas las tablas menos `changes` y `safety`). No incluye temporizador ni fecha del último respaldo, que son del dispositivo. Si el formato cambia, sube `BACKUP_VERSION` y convierte las versiones anteriores dentro de `parseBackup`. Un archivo más nuevo que la app se rechaza con un mensaje claro.

Al **combinar** gana el documento con `updatedAt` mayor y no se borra nada. Al **reemplazar** se sustituye todo en una transacción. En ambos casos se guarda antes una copia automática.
