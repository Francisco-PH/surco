# Cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado semántico.

## [2.0.1] - 2026-12-31

### Corregido
- Las estrellas de la escena nocturna ya no forman hileras ni quedan detrás del título.

## [2.0.0] - 2026-12-31

Interfaz nueva, en estilo de videojuego de los noventa. Los datos y las reglas no cambian.

### Añadido
- Nueve personajes en pixel art, uno por hábito, que duermen, despiertan, caminan y festejan según tus registros. Se eligen al crear o editar; los hábitos anteriores reciben el suyo.
- Escena de Hoy que cambia con la hora, niveles por hábito, mapa con el personaje donde vas y frases con datos reales.
- Cartuchos con dibujo propio para cada hito y tarjeta para compartir con el personaje.
- Icono nuevo de la app.

### Cambiado
- Fuentes, colores, iconos, botones y gráficas. Menos cajas y un solo color de acción.
- Un hábito se distingue por su personaje, color y nombre en lugar de un icono de línea. Las categorías conservan sus iconos.
- La barra de estado del iPhone usa el estilo del sistema, para que la hora se lea sobre fondo claro.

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
