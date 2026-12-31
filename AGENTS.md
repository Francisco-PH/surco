# Surco: guía para agentes

Lee este archivo completo antes de trabajar. Es la fuente principal de contexto. El estado del proyecto está en [memory.md](memory.md).

## Propósito y visión

Surco es una PWA personal de hábitos, en español, local y sin cuentas. Ayuda a sostener hábitos durante años y a ver la evolución. Cada hábito tiene un personaje en pixel art: duerme mientras falta, camina cuando cumples y sube de nivel con la constancia. Detalle en [docs/product/vision.md](docs/product/vision.md).

## Protocolo obligatorio

Rige toda sesión, durante toda la vida del proyecto.

**Antes de trabajar**
1. Leer `AGENTS.md`.
2. Leer `memory.md`.
3. Consultar la documentación relevante para la tarea (tabla al final).
4. Revisar el estado actual del repositorio (`git status`, `git log -5`).
5. Identificar dependencias y posibles efectos secundarios.
6. Comprender las decisiones arquitectónicas existentes (`docs/architecture/decisions/`).
7. Establecer un plan proporcionado a la tarea.

**Durante el trabajo**
1. Respetar las convenciones del proyecto.
2. Mantener coherencia con la arquitectura.
3. Reutilizar componentes y lógica existentes.
4. Registrar decisiones importantes.
5. Mantener actualizada la documentación afectada.
6. Añadir pruebas para funcionalidades nuevas.
7. Corregir los problemas detectados dentro del alcance de la tarea.
8. Validar los cambios progresivamente.

**Al finalizar**
1. Ejecutar las pruebas relevantes.
2. Validar tipos y calidad de código.
3. Comprobar la compilación. (Los puntos 1 a 3 son `npm run validate`.)
4. Revisar visualmente las interfaces modificadas.
5. Verificar que no haya regresiones.
6. Actualizar `memory.md`.
7. Actualizar `AGENTS.md` si cambian las convenciones o la arquitectura.
8. Actualizar los documentos afectados y `CHANGELOG.md`.
9. Registrar pendientes y limitaciones reales.
10. Dejar el proyecto preparado para que otro agente continúe.

## Comandos

Node 22 o superior. Funcionan igual en Windows (PowerShell), macOS y Linux.

| Comando | Qué hace |
| --- | --- |
| `npm ci` | Instala dependencias |
| `npm run dev` | App en desarrollo (sin service worker) |
| `npm run dev:demo` | App con datos ficticios en memoria |
| `npm run validate` | **Validación completa**: tipos, reglas, formato, arquitectura, contraste, documentos, pruebas, compilación |
| `npm test` / `npm run test:watch` | Pruebas de dominio, integración, interfaz, accesibilidad y service worker |
| `npm run e2e:install`, `npm run e2e` | Navegador real con Playwright (compila antes con `npm run build`) |
| `npm run build`, `npm run preview` | Producción en `dist/` y servidor local en el puerto 4173 |
| `npm run build:demo` | Vista previa en un solo archivo, `dist-demo/demo.html` |
| `npm run format` | Aplica Prettier |
| `npm run layout -- hoy 390x844` | Imagen aproximada sin navegador (necesita Python con WeasyPrint) |

## Stack

React 19, TypeScript estricto, Vite 8, Zustand 5, Dexie 4 (IndexedDB), lucide-react (solo categorías). Estilos, personajes, iconos, gráficas SVG, router, textos y service worker son propios. Pruebas: Vitest, happy-dom, Testing Library, fake-indexeddb, axe-core y Playwright. No añadas dependencias sin una razón escrita en una decisión.

## Estructura y capas

```
src/domain/    reglas puras: fechas, programación, obligaciones, rachas, hitos, estadísticas, respaldo
src/data/      puerto Repository e implementaciones (IndexedDB, memoria)
src/state/     memoria en RAM, única puerta de escritura (commit) y acciones
src/platform/  archivos, notificaciones, instalación, vibración
src/i18n/      textos t()/tn() y formatos
src/ui/        App, router, kit, art (personajes y escena), charts, habit (piezas de hábito), screens, shell, styles
src/sw/        plantilla del service worker
src/demo/      escenarios ficticios y vista previa (nunca entra en producción)
tests/ e2e/ scripts/ tools/layout/
```

Quién importa a quién (lo exige `npm run check:arch`): `domain` a nadie; `data` e `i18n` a `domain`; `state` a `domain`, `data`, `i18n`, `platform`; `platform` a `domain`, `i18n`, `state`; `ui` a todas menos `demo`. Sin ciclos. Mapa completo en [docs/architecture/overview.md](docs/architecture/overview.md).

## Reglas que no se rompen

**Dominio.** `Obligation` (`src/domain/timeline.ts`) es la única fuente de verdad. Rachas, hitos, calendario y estadísticas se derivan de ella; ninguna pantalla recalcula por su cuenta.
- Lo abierto (hoy, la semana en curso) no cuenta como fallado. Pausas, descansos y días no programados son neutrales. El futuro nunca baja un porcentaje.
- En límites, sin registro no es éxito.
- Cambiar meta o frecuencia crea una `HabitVersion`; el pasado se evalúa con la suya.
- Los hitos se recalculan siempre; `unlocks` solo evita repetir festejos.

**Fechas.** Un día es `ISODate` (`'AAAA-MM-DD'`) o `DayNum` (entero). Un momento es `Instant` (ms). No uses `Date` para aritmética de días: usa `src/domain/dates.ts`. "Hoy" viene de `useToday()` o `state.today`, nunca de `new Date()`. La hora se lee con `now()`, que las pruebas pueden fijar.

**Escritura.** Todo cambio pasa por `commit()` en `src/state/store.ts`, desde una función de `actions.ts`. Es optimista, atómico y ofrece deshacer. Los componentes no escriben en el repositorio.

**Persistencia.** Nunca edites una versión publicada de `SCHEMAS`: añade otra con su `upgrade` y una prueba. El id de un registro es `${habitId}:${fecha}`, por eso no se duplica. `localStorage` solo guarda preferencias mínimas (`surco:*`) y, por milisegundos, los cambios que la base aún no confirma (`src/state/journal.ts`).

**Convivencia.** Base `surco-habitos`, canal `surco`, cachés `surco:<ruta>:`. El service worker solo borra las suyas: otras apps pueden compartir dominio.

**Privacidad.** Sin analítica, sin fuentes ni servicios externos (la CSP lo impide). Sin datos personales, claves ni tokens en código o documentos. Los datos ficticios viven en `src/demo` y producción empieza vacía.

**Selectores de Zustand.** Deben devolver referencias estables. Crear un objeto dentro del selector provoca un ciclo infinito de pintado.

## Convenciones

- Interfaz, documentos y mensajes de commit en español. Nombres de código en inglés; clases CSS cortas en inglés.
- Texto visible siempre con `t('…')` o `tn(n, 'uno', 'varios')`; el lint rechaza texto suelto en JSX.
- Tono: directo, cálido, sin culpa. "No cumplido", no "fallaste". Sin rayas largas ni signos de exclamación gratuitos.
- Color solo con variables de `tokens.css`. Todo par nuevo de texto y fondo se agrega a `scripts/check-contrast.mjs`.
- El color nunca es la única señal: acompáñalo de forma, icono o texto.
- Toque mínimo 44 px. Todo control tiene nombre accesible. Hojas con `Sheet`, que maneja foco y Esc.
- Iconos de interfaz desde `ui/pixel.tsx`; personajes con `Sprite`. El arte se cambia en `scripts/arte` y se vuelve a generar, nunca a mano.
- Comentarios: el porqué, no el qué.
- Commits pequeños y en presente.

## Procedimientos

**Corregir un error.** 1) Reproducirlo con una prueba que falle. 2) Corregir la causa en la capa que corresponde. 3) `npm run validate`. 4) Anotar en `memory.md` si deja una lección y en `CHANGELOG.md`.

**Añadir una funcionalidad.** 1) Definir la regla en `src/domain` con pruebas. 2) Si guarda datos: tipo en `types.ts`, validador en `backup.ts`, esquema nuevo si hay tabla, acción en `actions.ts`. 3) Interfaz con piezas de `kit`, `charts` y `habit`. 4) Prueba de flujo en `tests/ui` y ruta en la prueba de accesibilidad. 5) Escenario en `src/demo` si cambia lo que se ve. 6) Documentos.

**Documentar.** Se documenta el comportamiento real. Cada dato vive en un solo documento; los demás enlazan. Una decisión difícil de revertir va en `docs/architecture/decisions/` como `NNN-tema.md`. Un trabajo largo tiene su plan en `docs/plans/active/` y se mueve a `completed/`.

## Definition of Done

`npm run validate` pasa; hay pruebas de lo nuevo; se revisó en 360, 768 y 1440 px, claro y oscuro; funciona con teclado y sin conexión; estados vacío, error y muchos datos cubiertos; sin botones sin función; documentos y `memory.md` al día. Lo que no se pudo comprobar está escrito. Lista completa en [docs/testing/acceptance-criteria.md](docs/testing/acceptance-criteria.md).

## Errores conocidos y límites

- iPhone: sin vibración, y los avisos con la app cerrada solo llegan por el calendario `.ics`. Ver [offline-strategy](docs/architecture/offline-strategy.md).
- `happy-dom` no calcula tamaños ni colores: maquetación y contraste real se comprueban con Playwright.
- `vite.config.ts` escribe la lista de archivos en `sw.js` buscando `= __FILES__`. `npm run check:build` detecta si falla.
- ESLint se queda en la 9 porque `eslint-plugin-jsx-a11y` todavía no admite la 10.

Más en [docs/development/troubleshooting.md](docs/development/troubleshooting.md).

## Documentación

| Si vas a tocar… | Lee |
| --- | --- |
| Alcance, pantallas, flujos | [vision](docs/product/vision.md), [features](docs/product/features.md), [user-flows](docs/product/user-flows.md) |
| Capas, estado, datos | [overview](docs/architecture/overview.md), [data-model](docs/architecture/data-model.md), [offline-strategy](docs/architecture/offline-strategy.md), [decisions](docs/architecture/decisions/) |
| Interfaz | [design-system](docs/design/design-system.md), [components](docs/design/components.md), [interaction-patterns](docs/design/interaction-patterns.md) |
| Reglas de negocio | [habits](docs/domain/habits.md), [streaks](docs/domain/streaks.md), [milestones](docs/domain/milestones.md), [calendars](docs/domain/calendars.md), [analytics](docs/domain/analytics.md) |
| Pruebas | [strategy](docs/testing/strategy.md), [acceptance-criteria](docs/testing/acceptance-criteria.md) |
| Entorno, errores, publicar | [setup](docs/development/setup.md), [troubleshooting](docs/development/troubleshooting.md), [deployment](docs/development/deployment.md) |
| Entrega de la versión 1.0 | [ENTREGA](docs/ENTREGA.md) |
