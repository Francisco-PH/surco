# Sin conexión, instalación y avisos

## Service worker

`src/sw/sw.js` es una plantilla; al compilar, `vite.config.ts` escribe la versión (depende del contenido) y la lista exacta de archivos.

- **Instalar:** descarga todos los archivos. Si uno falla, no se instala nada.
- **Servir:** caché primero, red después. Cualquier navegación dentro de su ruta devuelve `index.html`.
- **Actualizar:** la versión nueva espera. La app muestra un aviso; al aceptar se activa y recarga. Los datos están en IndexedDB y no se tocan.
- **Limpiar:** al activarse borra solo cachés con prefijo `surco:<ruta>:`. Puede convivir con otras apps en el mismo dominio.

Tras la primera carga completa funciona todo sin red: crear, editar, registrar, calendario, estadísticas, logros, ajustes y respaldos. La app no llama a ningún servidor.

## Duración de los datos

IndexedDB puede borrarse si la persona elimina los datos del sitio o la app, o si falta espacio. Safari además puede borrar sitios sin uso; instalar la app lo evita según la documentación de WebKit. Por eso Ajustes ofrece pedir almacenamiento persistente, muestra el último respaldo y guarda copias automáticas antes de operaciones de riesgo.

En iPhone, Safari y la app instalada tienen almacenes separados.

## Avisos: qué es posible

Una PWA sin servidor no puede programar un aviso para cuando está cerrada. Surco no lo simula. Ofrece:

1. **Calendario `.ics`** con alarmas y repetición, para que el calendario del sistema avise. Es la vía recomendada. Si cambia un recordatorio hay que volver a exportar y borrar el evento anterior.
2. **Notificación con la app abierta**, a la hora exacta, respetando horas de silencio.
3. **Número en el icono** con los pendientes, donde el sistema lo permite. Se actualiza al abrir la app.

Para avisos push haría falta un servidor con claves VAPID que guarde horarios. Eso cambia la promesa de privacidad: requiere una decisión nueva.

## Límite de la regla `.ics`

Los días 29, 30 y 31 se exportan como "último día del mes". Una cuota semanal o mensual avisa todos los días elegidos, porque el calendario no sabe si ya se cumplió.
