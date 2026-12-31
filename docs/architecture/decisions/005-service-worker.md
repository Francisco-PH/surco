# 005. Service worker propio

**Contexto.** La app puede compartir dominio con otras (`usuario.github.io/otra`).
**Decisión.** Un archivo de 70 líneas con lista exacta de archivos, caché por ruta y versión, y actualización con permiso.
**Motivo.** Todo es estático: no hacen falta estrategias por tipo de recurso. Es fácil de leer y de probar completo.
**Costo.** Cada versión descarga de nuevo todos los archivos, unos 300 kB comprimidos.
