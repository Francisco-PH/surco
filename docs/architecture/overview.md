# Arquitectura

Aplicación de una página, sin servidor. Los datos viven en IndexedDB y se cargan completos a memoria al abrir.

```
        ui  ──lee──▶ state (Zustand) ◀── actions ── ui
                      │      ▲
        domain ◀─────┤      │ commit(ops)
   (funciones puras)  ▼      │
                    data: Repository ──▶ IndexedDB
```

## Un registro, de principio a fin

1. `LogControl` llama `toggleDone(id, día)` en `state/actions.ts`.
2. La acción construye el registro con `domain/entries.ts` y llama `commit([op], { undo })`.
3. `reduce` (`state/memory.ts`) aplica el cambio en RAM y devuelve el inverso, base de Deshacer. Solo cambia de identidad el `HabitBundle` tocado.
4. `timelineOf`, `streaksOf` y `tracksOf` guardan resultados por identidad en `WeakMap`: se recalcula un hábito, no todos.
5. `unlock` compara hitos alcanzados con los ya anotados y prepara el festejo.
6. La escritura va a una cola y a una sola transacción. Si falla, se avisa y se relee el disco.

La interfaz responde en el paso 3, sin esperar al disco.

## Módulos

- **domain**: `dates` (calendario civil sin `Date`), `scheduling` (¿toca hoy?), `timeline` (obligaciones y estado del día), `streaks`, `milestones`, `achievements`, `analytics`, `insights`, `recap`, `calendar`, `habits` (crear y editar), `entries`, `reminders` (vencidos e `.ics`), `backup` (formato, validación, combinar, CSV), `library`, `defaults`.
- **data**: `repository` (puerto), `dexieRepository`, `memoryRepository` (vista previa y pruebas).
- **state**: `memory`, `store` (`useApp`, `commit`, reloj, arranque), `actions`.
- **platform**: capacidades del navegador, cada una con salida digna si no existe.
- **ui**: `router` por hash, `kit` (piezas base), `charts` (SVG propio), `habit`, `screens` (carga diferida), `shell` (bienvenida, festejos, errores).

## Varias pestañas

Tras guardar se avisa por `BroadcastChannel`; las otras pestañas releen.

## Camino a la sincronización

`Repository` es la única frontera con el almacenamiento. Cada documento tiene id estable y `updatedAt`, la tabla `changes` registra qué cambió, y `mergeSnapshots` ya combina por "gana lo más reciente". Una versión con nube sería otra implementación del puerto; faltarían marcas de borrado para propagar eliminaciones.

## Decisiones

[001 PWA local sin servidor](decisions/001-local-first.md) · [002 Obligación como fuente única](decisions/002-obligaciones.md) · [003 Todo en memoria](decisions/003-memoria.md) · [004 Interfaz y gráficas propias](decisions/004-interfaz-propia.md) · [005 Service worker propio](decisions/005-service-worker.md) · [006 Recordatorios honestos](decisions/006-recordatorios.md)
