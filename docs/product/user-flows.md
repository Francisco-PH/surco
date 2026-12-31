# Flujos

Rutas internas del router por hash (`#/hoy`). Cada flujo tiene prueba en `tests/ui/flows.test.tsx` y, los marcados con ◆, también en `e2e/flujos.spec.ts`.

1. **Primer uso** ◆ Bienvenida de tres pasos: nombre y tema, prueba de un registro, elección de hábitos. Se puede omitir. Llega a `hoy`.
2. **Registrar** ◆ Toque en el círculo. Aviso con Deshacer. Si se cumplió todo, festejo del día (una vez por día).
3. **Registro detallado** ◆ Toque en el nombre: hoja con cantidad exacta, descanso, nota, historial.
4. **Corregir el pasado** Semana de Hoy, calendario o historial: abre la misma hoja con esa fecha. Todo se recalcula.
5. **Crear** ◆ `nuevo`: nombre, cómo se cumple, frecuencia. El resto queda en Más opciones. O `biblioteca`, y luego editar.
6. **Editar meta o frecuencia** `editar/:id`. Rige desde hoy; el pasado queda igual.
7. **Pausar** Desde el detalle, o todos a la vez en `habitos` (viaje o descanso).
8. **Archivar y restaurar** ◆ Menú del detalle. El tiempo archivado queda como pausa.
9. **Revisar** ◆ `calendario/:vista/:fecha`, `estadisticas`, `resumen/:periodo/:fecha`.
10. **Hitos** `habito/:id/recorrido`. Al alcanzar uno se festeja una vez; se puede compartir y anotar.
11. **Respaldo** ◆ `ajustes/datos`: exportar, importar con vista previa, combinar o reemplazar, volver a una copia automática, borrar todo escribiendo BORRAR.
12. **Actualizar la app** Aviso "Hay una versión nueva" con Después y Actualizar. Nunca se recarga sola.
