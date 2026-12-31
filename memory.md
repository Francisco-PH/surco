# Memoria del proyecto

Estado vivo. Actualízala al terminar cada sesión: corrige lo que cambió, no acumules diario. Las reglas están en [AGENTS.md](AGENTS.md).

## Estado actual

- **Versión 2.0.1, 31 de diciembre de 2026.** Interfaz nueva en estilo retro con personajes ([decisión 007](docs/architecture/decisions/007-estilo-retro.md)); mismas funciones, reglas y datos que la 1.0.0. La persona dueña pidió subirla y publicarla en https://francisco-ph.github.io/surco/.
- `npm run validate` pasa completo: 164 pruebas en 16 archivos, tipos, reglas, formato, arquitectura, contraste, documentos y compilación.
- La acción Validar corre Playwright en Chromium y WebKit con cada `push`: todo pasa. **No se ha probado en un teléfono real.** Es el pendiente principal.

## Próximos pasos

1. [Verificar en un teléfono y con Lighthouse](docs/plans/active/verificacion-en-dispositivos.md).
2. Publicar cambios es manual (acción Publicar) y requiere el visto bueno de la persona dueña: [deployment](docs/development/deployment.md).
3. Con uso real, revisar los umbrales de festejos y observaciones.

## Implementado

Todo lo de [features](docs/product/features.md): Hoy, cuatro tipos de hábito, seis frecuencias, rachas, hitos, metas, logros, calendario de siete temporalidades, estadísticas, observaciones, temporizador, rutinas, resúmenes, diario, biblioteca, recordatorios, respaldos, PWA, modo claro y oscuro.

## Pendiente o fuera de alcance

Sincronización, avisos push, otros idiomas (la base existe: `registerCatalog`), respaldo cifrado, cuotas para límites, cambiar el tipo de un hábito, orden de categorías.

## Decisiones

Las grandes tienen archivo en [decisions](docs/architecture/decisions/). Otras:

- El español es la clave de los textos: no hay archivo de traducciones que mantener mientras exista un solo idioma.
- Un parcial cuenta como no cumplido en el porcentaje; su avance se muestra aparte. Contarlo a medias volvía las cifras imposibles de verificar.
- Los días extra suman a hitos, no al porcentaje: así nunca pasa de 100 %.
- Hitos menores a un mes no abren ventana. Un solo festejo por acción.
- Solo se puede deshacer el último cambio.
- El tipo de un hábito no se edita: cambiaría el sentido de sus registros.
- Borrar todo exige escribir BORRAR y aun así guarda una copia automática.

## Problemas resueltos que enseñan algo

| Problema | Lección |
| --- | --- |
| `sw.js` quedaba con la lista de archivos sin sustituir porque el marcador aparecía antes en un comentario | La compilación se revisa con `check:build`; los marcadores se buscan con su contexto (`= __FILES__`) |
| Sin conexión, la app abría en blanco en servidores que envían `Vary: Origin` | Lo encontró la primera corrida en un navegador real. La caché se consulta con `ignoreVary` |
| La vista previa en un archivo fallaba al abrir por un marcador de precarga de Vite | `tests/pwa/build.test.ts` arranca las dos compilaciones |
| Ciclo infinito de pintado | Los selectores de Zustand devuelven referencias estables |
| Deshacer un aviso viejo pisaba cambios nuevos | Un solo aviso con Deshacer |
| El festejo aparecía encima de la hoja de registro | Las celebraciones esperan a que se cierren las demás hojas |
| Una meta ya cumplida al crearla se festejaba al siguiente registro | Guardar una meta anota en silencio lo ya alcanzado |
| Pruebas inestables con pantallas diferidas | `settle()` espera a que desaparezca el esqueleto |
| Con movimiento reducido, una animación infinita de 0.01 ms parpadearía sin parar | La regla global apaga las animaciones (`animation: none`), no las acelera |
| `clip-path` recorta el contorno de foco | En piezas con esquinas de pixel el contorno va hacia adentro |

## Problemas abiertos

Ninguno conocido que impida el uso. Riesgos sin comprobar en un dispositivo: gesto de arrastre de las hojas, teclado del iPhone sobre las hojas, el movimiento de los personajes, y compartir la tarjeta de imagen (Safari exige que ocurra poco después del toque).

## Dependencias

Producción: react, react-dom, zustand, dexie, lucide-react (solo iconos de categorías) y dos fuentes de Fontsource (Rubik y Jersey 10). `npm install` informó 0 vulnerabilidades el 31 de diciembre de 2026. ESLint se mantiene en la 9 por `eslint-plugin-jsx-a11y`.

## Deuda técnica

- `ui/screens/Settings.tsx` y `Calendar.tsx` son archivos largos; dividirlos por página si crecen.
- `Reminders` avisa cuotas aunque ya estén cumplidas en el calendario `.ics`, por límite del formato.
- La estructura `changes` solo se escribe; nadie la lee todavía. Existe para una futura sincronización.

## Últimas mediciones

31 de diciembre de 2026, Node 22 en Linux con 4 núcleos y happy-dom, no en un teléfono. 30 hábitos, cinco años, 36 mil registros:

- Calcular todo el historial: 190 a 215 ms. Tras un registro: 4 a 11 ms.
- Abrir la base y calcular: 290 a 330 ms. Registrar y repintar Hoy: 58 a 67 ms.
- Peso con gzip: 145.5 kB de arranque, 198 kB todo el JS, 10.7 kB de CSS, 46 kB de fuentes.
- Lighthouse, LCP, CLS e INP: sin medir.

## Suposiciones

Una sola persona por dispositivo. Español de México, formato 1,234.5. Semana desde el lunes, cambiable. El calendario del teléfono puede abrir archivos `.ics`.

## Contexto para continuar

- El código se entrega como paquete git (`surco.bundle`) y como carpeta. `scripts/persist.sh` los genera.
- Puede convivir en `usuario.github.io` con otra app de la misma persona. No toques nada de ella: nombres de base, cachés y claves son exclusivos.
- `npm run layout` sirvió para revisar maquetación sin navegador. WeasyPrint alinea mal algunos textos centrados y no recorta filas con desplazamiento: no son fallas de la app.
