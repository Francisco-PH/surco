# Sistema de diseño

Fuente de verdad: `src/ui/styles/tokens.css`. Usa siempre variables.

## Color

- **Campo** (`--field`, `--field-2`): verde petróleo profundo de los encabezados y festejos. Encima solo van `--field-ink`, `--field-ink-2` y el dorado `--furrow-on`.
- **Marca** (`--brand`): acciones y selección. **Dorado** (`--gold-fill`): progreso y logro, nada más.
- **Superficies**: `--bg`, `--surface`, `--sunken`. **Textos**: `--ink`, `--ink-2`, `--ink-3`.
- **Intensidad** (`--i0` a `--i4`): un solo tono para mapas y calendarios.
- **Hábito**: ocho colores, `--c-*` con su fondo `--s-*`. Se aplican con `data-color="anil"`, que define `--h` y `--hs`.

El modo oscuro tiene valores propios, no una inversión. Se elige por sistema o a mano (`data-theme` en `<html>`; `public/tema.js` lo aplica antes de pintar).

`npm run check:contrast` exige 4.5:1 en texto y 3:1 en gráficos y bordes de control, en ambos temas. El orden de los ocho colores (`COLORS` en `domain/habits.ts`) se verificó con simulación de daltonismo: colores vecinos se distinguen, y siempre van acompañados de icono y nombre.

## Tipografía

`Familjen Grotesk` para títulos y cifras grandes (`.display`), `Instrument Sans` para lo demás. Se sirven desde la app, solo con alfabeto latino. Cifras en columnas con `.num` (ancho fijo). Escala de `--t-xs` (13 px) a `--t-4xl` (72 px). Todo en `rem`: respeta el tamaño de texto del sistema.

## Espacio, forma y tamaños

Espaciado `--s1` a `--s12` (4 a 56 px). Radios: 8 controles, 12 avisos, 18 tarjetas. Las tarjetas se separan por color de superficie, casi sin bordes; sombra solo en lo que flota.

| Ancho | Navegación | Contenido |
| --- | --- | --- |
| menos de 900 px | Barra inferior | Una columna; mini meses a tres columnas desde 700 |
| 900 a 1199 px | Riel lateral con iconos | Dos columnas donde ayuda |
| 1200 px o más | Barra lateral con nombres | Máximo 1160 px |

Se respetan las zonas seguras del iPhone con `--safe-t` y `--safe-b`.

## Movimiento

Breve y con sentido: 140 ms para respuesta al toque, 240 ms para hojas y vistas, 620 ms para trazos de surcos y sellos. El dorado se dibuja, no aparece. Con movimiento reducido (sistema o Ajustes) todo ocurre al instante y nada depende de la animación.

## Iconos

Lucide, trazo 1.9. Los del hábito están en `ui/icons.tsx` con nombre en español para lectores de pantalla. El logotipo son tres surcos; los PNG se generan con `scripts/icons.py`.
