# Verificación en dispositivos reales

La app está en https://francisco-ph.github.io/surco/. El navegador real ya pasó; falta el teléfono.

1. Hecho: la acción Validar pasa en Chromium y WebKit. Resultado en [ENTREGA](../../ENTREGA.md).
2. Mirar las capturas de la acción Validar (artefacto `resultado-pantallas`) en los siete tamaños. Las revisiones automáticas ya pasan.
3. Lighthouse en Chrome (DevTools, pestaña Lighthouse, móvil) sobre la versión publicada. Metas: 90 rendimiento, 95 accesibilidad, 95 buenas prácticas.
4. iPhone: instalar, zonas seguras, teclado sobre las hojas, modo avión, compartir respaldo, importar `.ics`, actualización.
5. VoiceOver: registrar, crear y leer el calendario.
6. Abrir con mucho historial en el teléfono y medir. Si pasa de un segundo, ver la decisión 003.

Al terminar, mover a `completed/`.
