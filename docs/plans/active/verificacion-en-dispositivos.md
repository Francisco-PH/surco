# Verificación en dispositivos reales

Pendiente porque el entorno donde se construyó no tenía navegador. Requisito: publicar la app o servirla con HTTPS.

1. `npm run e2e:install` y `npm run e2e` en una computadora, o la acción Validar en GitHub. Corregir lo que salga y anotar el resultado en `docs/ENTREGA.md`.
2. Revisar las capturas de `test-results/pantallas` en los siete tamaños.
3. Lighthouse en Chrome (DevTools, pestaña Lighthouse, móvil) sobre la versión publicada. Metas: 90 rendimiento, 95 accesibilidad, 95 buenas prácticas.
4. iPhone: instalar, zonas seguras, teclado sobre las hojas, modo avión, compartir respaldo, importar `.ics`, actualización.
5. VoiceOver: registrar, crear y leer el calendario.
6. Abrir con mucho historial en el teléfono y medir. Si pasa de un segundo, ver la decisión 003.

Al terminar, mover a `completed/`.
