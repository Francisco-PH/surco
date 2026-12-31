# Cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado semántico.

## [1.0.0] - 2026-12-31

Primera versión completa.

### Añadido
- Hoy: avance del día, semana, registro con un toque, deshacer, filtros, orden, notas y festejo del día completo.
- Hábitos de hacer, cantidad, tiempo y límite, con seis tipos de frecuencia, versiones que protegen el historial, pausas, descansos y archivo.
- Rachas por día, semana o mes, y recorrido de hitos sin fin con sellos generados, metas propias y logros generales.
- Calendario de día a historial completo, con filtros y comparación de periodos.
- Estadísticas con 14 periodos, gráficas con tabla de datos y observaciones calculadas en el dispositivo.
- Temporizador, rutinas en secuencia, biblioteca de 39 hábitos, diario y resúmenes de semana, mes y año.
- Respaldo JSON y CSV, importación con vista previa, copias automáticas y borrado con confirmación.
- PWA instalable y sin conexión, avisos con la app abierta y recordatorios hacia el calendario del sistema.
- Modo claro y oscuro, movimiento reducido, uso con teclado y lector de pantalla.

### Corregido antes de publicar
- La lista de archivos sin conexión quedaba vacía en `sw.js` por un marcador repetido en un comentario. Lo detectó `check:build`.
- Ciclo infinito de pintado cuando faltaban los ajustes, por crear un objeto nuevo en cada lectura.
- "Deshacer" de un aviso viejo podía pisar un cambio posterior. Ahora solo se ofrece para el último.
- Cerrar la app milisegundos después de un toque podía perder ese cambio. Ahora se anota de forma síncrona y se recupera al abrir.
- Sin conexión, la app abría en blanco en servidores que envían `Vary: Origin`.
- El aviso de hito tapaba los botones del encabezado en teléfonos y un tono del calendario tenía poco contraste.
- Los festejos ya no interrumpen un registro a medias ni se encadenan.
