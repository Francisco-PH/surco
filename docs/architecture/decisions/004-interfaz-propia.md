# 004. Interfaz, gráficas y router propios

**Contexto.** Se busca identidad propia, poco peso y control de accesibilidad.
**Decisión.** CSS con variables, piezas en `ui/kit`, gráficas SVG en `ui/charts` y un router de 80 líneas por hash.
**Motivo.** Las bibliotecas de gráficas pesan más que toda la app y traen su propio estilo. El hash funciona en cualquier subcarpeta sin configurar el servidor.
**Costo.** Mantener ese código. Está cubierto por pruebas y documentado en `docs/design`.
