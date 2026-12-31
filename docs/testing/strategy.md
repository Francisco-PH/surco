# Estrategia de pruebas

| Nivel | Dónde | Comprueba |
| --- | --- | --- |
| Dominio | `tests/domain` | Reglas puras, casos límite de fechas, comparación con cálculos independientes, rendimiento |
| Integración | `tests/integration` | IndexedDB (simulada con fake-indexeddb): recarga, atomicidad, migración, fallo de escritura, deshacer, festejos, respaldos, reloj |
| Interfaz | `tests/ui` | La app completa montada en happy-dom, usada por rol y nombre accesible |
| Accesibilidad | `tests/ui/accessibility.test.tsx` | axe-core en todas las pantallas, foco y teclado |
| PWA | `tests/pwa` | El `sw.js` real en un entorno simulado |
| Estáticas | `scripts/check-*.mjs` | Capas, contraste, tamaño y contenido de la compilación |
| Navegador | `e2e` | Flujos en Chromium y WebKit, siete tamaños en claro y oscuro con capturas, desbordes y contraste real |

`npm run validate` ejecuta todo menos el navegador; con `-- --e2e` lo incluye. La integración continua (`.github/workflows/validar.yml`) ejecuta ambos y guarda las capturas.

## Criterios

- Prueba comportamiento observable, no implementación. Busca por rol y nombre.
- Fecha fija con `boot('2026-03-10')` de `tests/app.tsx`. Nunca dependas de la fecha real.
- Un error corregido deja una prueba.
- Los datos ficticios salen de `src/demo/scenarios.ts`: nuevo, pocos días, un mes, varios años y extremo (30 hábitos, 5 años). Son reproducibles.

## Lo que estas pruebas no ven

happy-dom no pinta. Desbordes, contraste real, animaciones, gestos y service worker en un navegador de verdad dependen de Playwright, que corre en GitHub con cada `push`, y de un teléfono. `npm run layout` da una imagen aproximada para revisar maquetación donde no hay navegador.
