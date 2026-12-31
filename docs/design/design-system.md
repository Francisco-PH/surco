# Sistema de diseño

Fuente de verdad: `src/ui/styles/tokens.css`. Usa siempre variables.

Estilo: videojuego de los noventa con interfaz mínima. Fondo liso, una sola voz de color, números grandes en letra de pixel y personajes que cuentan cómo va cada hábito. Lo retro vive en los personajes, la escena, los números y las esquinas; los textos se leen en una letra normal.

## Color

- **Superficies**: `--bg` (blanco o azul noche), `--sunken` para lo que se toca o agrupa. **Textos**: `--ink`, `--ink-2`, `--ink-3`.
- **Marca** (`--brand`): azul cobalto. Acciones y selección. **Flama** (`--gold-fill`): rachas e hitos, nada más.
- **Escena** (`.scene`): cuatro paletas según la hora (alba, día, tarde, noche). En modo oscuro siempre es de noche.
- **Intensidad** (`--i0` a `--i4`): un solo tono para mapas y calendarios.
- **Hábito**: ocho colores, `--c-*` con su fondo `--s-*`. Se aplican con `data-color="anil"`, que define `--h` y `--hs`. El color también elige la paleta del personaje.

El modo oscuro tiene valores propios, no una inversión. Se elige por sistema o a mano (`data-theme` en `<html>`; `public/tema.js` lo aplica antes de pintar).

`npm run check:contrast` exige 4.5:1 en texto y 3:1 en gráficos y bordes de control, en ambos temas. El color de un hábito siempre va acompañado de su personaje y su nombre.

## Tipografía

`Jersey 10` para títulos y cifras (`.display`), `Rubik` para todo lo que se lee. Se sirven desde la app, solo con alfabeto latino. Jersey es angosta y de un solo peso: desde `--t-xl` los tamaños están pensados para ella y no se usa en negritas. Cifras en columnas con `.num`. Todo en `rem`: respeta el tamaño de texto del sistema.

## Pixeles

- `--px` (3 px) es el lado de un pixel de la interfaz. Los marcos son `box-shadow: var(--frame)` (color en `--edge`) y las esquinas recortadas `clip-path: var(--notch)`. No hay radios ni sombras difusas.
- Los personajes se escalan solo por enteros (`k`), con `image-rendering: pixelated`.
- Los avances van en bloques (`.bar`, `.columns .track`): se pueden contar.
- Un elemento con esquinas recortadas lleva el contorno de foco hacia adentro; afuera no se vería.

## Tamaños

| Ancho | Navegación | Contenido |
| --- | --- | --- |
| menos de 900 px | Barra inferior | Una columna; mini meses a tres columnas desde 700 |
| 900 a 1199 px | Riel lateral con iconos | Dos columnas donde ayuda |
| 1200 px o más | Barra lateral con nombres | Máximo 1160 px |

Se respetan las zonas seguras del iPhone con `--safe-t` y `--safe-b`.

## Movimiento

Por cuadros, como un juego: `steps()` en vez de curvas. 100 ms para respuesta al toque, 180 ms para hojas y vistas, 480 ms para barras y cartuchos. Los personajes alternan dos cuadros. Con movimiento reducido (sistema o Ajustes) nada se anima y nada depende de la animación.

## Arte

Todo es propio y se genera con Python (`pillow`):

| Guion | Produce |
| --- | --- |
| `scripts/arte/personajes.py` | `ui/art/personajes.png` y `paletas.ts`: nueve personajes, ocho cuadros, tres paletas |
| `scripts/arte/iconos.py` | `ui/art/trazos.ts`: iconos de interfaz de 12 × 12, que `ui/pixel.tsx` expone |
| `scripts/arte/icono_app.py` | Los iconos de instalación en `public/icons` |

Los iconos de categorías siguen siendo Lucide (`ui/icons.tsx`), con nombre en español para lectores de pantalla.
