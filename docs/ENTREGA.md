# Entrega de Surco 1.0.0

31 de diciembre de 2026.

## 1. Nombre e identidad

**Surco.** "Lo que repites deja huella." Cada hábito es un surco que se llena de dorado con el avance y se hace más grueso con la racha. Verde petróleo y dorado maíz, sellos de guilloché para los hitos, tipografías Familjen Grotesk e Instrument Sans. Más en [vision](product/vision.md) y [design-system](design/design-system.md).

## 2. Funcionalidades

Lista completa en [features](product/features.md). Hoy, cuatro tipos de hábito, rachas, hitos y metas, calendario de siete temporalidades, estadísticas, temporizador y rutinas, resúmenes, diario, biblioteca, recordatorios, respaldos y ajustes.

## 3. Tecnologías

React 19, TypeScript estricto, Vite 8, Zustand 5, Dexie 4 sobre IndexedDB, lucide-react. Estilos, gráficas, router y service worker propios. Vitest, Testing Library, axe-core y Playwright.

## 4. Decisiones de arquitectura

Local y sin servidor; una sola fuente de verdad para todos los cálculos; todo en memoria con guardado atómico; interfaz propia; service worker propio; recordatorios honestos. Razones y costos en [decisions](architecture/decisions/).

## 5. Estructura

`domain`, `data`, `state`, `platform`, `i18n`, `ui`, `sw`, `demo`. Mapa en [overview](architecture/overview.md).

## 6. Rachas

Obligaciones consecutivas cumplidas en días, semanas o meses. Lo no programado, pausas y descansos no rompen; lo que aún puede cumplirse tampoco. [streaks](domain/streaks.md).

## 7. Hitos

Hasta cuatro recorridos por hábito (cumplidos, racha, sesiones, acumulado) sin límite superior, metas propias y 15 logros generales. Cada uno se festeja una vez. [milestones](domain/milestones.md).

## 8. Calendarios

Día, semana, mes, trimestre, semestre, año e historial, con doce estados distinguibles sin color, filtros y comparación de periodos. [calendars](domain/calendars.md).

## 9. Estadísticas

Cumplimiento = cumplidas entre elegibles. 14 periodos, comparación con el mismo tramo anterior, observaciones con muestra mínima. [analytics](domain/analytics.md).

## 10. Persistencia y sin conexión

IndexedDB con transacciones, migraciones y bitácora; respaldo JSON validado y copias automáticas. Tras la primera carga todo funciona sin red. [data-model](architecture/data-model.md), [offline-strategy](architecture/offline-strategy.md).

## 11. Harness Engineering

[AGENTS.md](../AGENTS.md) con el protocolo obligatorio de sesión, [memory.md](../memory.md) con el estado, un comando de validación, reglas de capas comprobadas por código, documentos con enlaces verificados e integración continua lista para usarse.

## 12. Documentación

El índice está al final de [AGENTS.md](../AGENTS.md).

## 13. Pruebas y resultados reales

Ejecutadas el 31 de diciembre de 2026: las primeras en Linux con Node 22; las de navegador, en GitHub Actions con Chromium y WebKit reales.

| Comprobación | Resultado |
| --- | --- |
| Pruebas de dominio, integración, interfaz, accesibilidad y PWA | 157 de 157 |
| Tipos, reglas, formato, capas, documentos | Sin errores |
| Contraste | 118 pares cumplen AA, claro y oscuro |
| axe-core (WCAG 2.2 A y AA) | 35 rutas con tres años de datos, más bienvenida y pantallas vacías: sin infracciones. Contraste y tamaño de toque no se evalúan ahí |
| Flujos en navegador (Playwright) | 32 pasan en Android (Chromium), iPhone (WebKit) y escritorio; 4 se omiten a propósito. En WebKit no se simula la falta de red |
| Pantallas en navegador | 12 rutas en siete tamaños, claro y oscuro: sin desbordes ni infracciones de axe, contraste incluido |
| Sin conexión en Chromium | Abre, registra, crea hábitos y conserva los datos |
| Medición en Chromium, en el servidor de pruebas | LCP 0.16 a 0.33 s, CLS 0, del toque al repintado 11 a 12 ms. En un teléfono será más lento |
| Compilación | Correcta; 143.5 kB de arranque con gzip; 34 archivos guardados sin conexión |
| Rachas contra un cálculo independiente | 400 historias aleatorias idénticas |
| 30 hábitos y cinco años | Calcular todo: unos 200 ms. Registrar y repintar: unos 60 ms, en happy-dom |
| Revisión visual | Imágenes aproximadas (WeasyPrint) de las pantallas principales a 360, 390, 430, 768, 1280, 1440 y 1920 px, claro y oscuro en varias. Se corrigieron más de quince detalles |

**Lo que encontró el navegador real.** La app abría en blanco sin conexión en servidores que envían `Vary: Origin`; un cambio hecho justo antes de cerrar podía perderse; un tono del calendario tenía poco contraste y el aviso de hito tapaba botones en teléfonos. Todo está corregido.

**No comprobado.**

- Lighthouse e INP sobre la versión publicada.
- Instalación, uso sin conexión, vibración, compartir y calendario en un iPhone o Android reales. WebKit de pruebas no es Safari de iPhone.
- Fluidez de animaciones y gestos, y lectores de pantalla.

Cómo hacerlo: [plan de verificación](plans/active/verificacion-en-dispositivos.md). Detalle por requisito: [acceptance-criteria](testing/acceptance-criteria.md).

## 14. Ejecutar

`npm ci` y `npm run dev`. [setup](development/setup.md).

## 15. Compilar para producción

`npm run build` genera `dist/`; `npm run preview` la sirve en http://localhost:4173.

## 16. Instalar

iPhone: Safari, Compartir, Agregar a inicio. Android: menú de Chrome, Instalar app. Computadora: icono en la barra de Chrome o Edge. Requiere HTTPS.

## 17. Publicar

Publicada en https://francisco-ph.github.io/surco/. Para actualizarla: Actions, **Publicar**, Run workflow. Detalle en [deployment](development/deployment.md). También sirve cualquier servidor de archivos estáticos.

## 18. Límites conocidos

- Sin sincronización: cada dispositivo tiene sus datos. Borrar la app o los datos del sitio los elimina.
- Con la app cerrada, los avisos llegan solo por el calendario `.ics`, que hay que volver a exportar si cambia un recordatorio.
- iPhone no permite vibración desde la web, y la app instalada no comparte datos con Safari.
- Los respaldos no están cifrados.
- Un hábito de límite no admite cuota semanal o mensual. El tipo de un hábito no se cambia después de crearlo.
- Solo español por ahora.

## 19. Mejoras con más valor

1. Sincronización opcional con cifrado de extremo a extremo, usando el puerto `Repository`.
2. Avisos push con un servidor mínimo, si se acepta ese costo de privacidad.
3. Respaldo automático a una carpeta elegida, donde el navegador lo permita.
4. Atajos de Siri o del sistema para registrar sin abrir la app.
5. Respaldo cifrado con contraseña.

## Auditoría final

- **Usuario:** qué falta hoy se ve en la primera línea; registrar es un toque; el guardado que falla se avisa.
- **Diseño:** el motivo del surco une Hoy, detalle, resúmenes, festejos y bienvenida. Falta sentir el movimiento en un teléfono.
- **Ingeniería:** reglas puras, capas verificadas, cinco dependencias de producción más dos fuentes. Dos pantallas largas quedan anotadas como deuda.
- **Calidad:** se probaron archivo dañado, guardado fallido, cambio de fecha y de zona, reloj que retrocede, toques repetidos, edición antigua y cinco años de historia. Esta etapa encontró y corrigió nueve fallas, entre ellas la lista vacía del service worker.
- **Próximo agente:** AGENTS.md, memory.md y `npm run validate` bastan para empezar.
