"""Genera los iconos de la app (public/icons) desde la lámina de personajes: Brío corriendo sobre el camino.

Solo hace falta al cambiar el dibujo o los colores. Requiere: pip install pillow.
Uso: python scripts/arte/icono_app.py
"""
import pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
ICONS = ROOT / "public" / "icons"
FONDO, SUELO, SOMBRA = (39, 67, 217), (255, 210, 63), (232, 164, 28)
hoja = Image.open(ROOT / "src/ui/art/personajes.png").convert("RGBA")
brio = hoja.crop((6 * 24, 0, 7 * 24, 29))
brio = brio.crop(brio.getbbox())


def icono(lado: int) -> Image.Image:
    """Un icono de `lado` x `lado` pixeles de dibujo. Brío queda dentro de la zona segura circular."""
    im = Image.new("RGB", (lado, lado), FONDO)
    piso = lado - 6
    im.paste(SUELO, (0, piso, lado, lado))
    im.paste(SOMBRA, (0, piso, lado, piso + 1))
    im.paste(brio, ((lado - brio.width) // 2, piso - brio.height + 1), brio)
    return im


for lado, escala, nombre in ((32, 6, "icon-192"), (32, 16, "icon-512"), (30, 6, "apple-touch-icon"), (32, 16, "icon-maskable-512")):
    icono(lado).resize((lado * escala, lado * escala), Image.NEAREST).save(ICONS / f"{nombre}.png", optimize=True)

im, partes = icono(32), []
for y in range(32):
    x = 0
    while x < 32:
        c, a = im.getpixel((x, y)), x
        while x < 32 and im.getpixel((x, y)) == c:
            x += 1
        if c != FONDO:
            partes.append(f'<path fill="#{c[0]:02x}{c[1]:02x}{c[2]:02x}" d="M{a} {y}h{x - a}v1h-{x - a}z"/>')
(ICONS / "icon.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">'
    f'<path fill="#{FONDO[0]:02x}{FONDO[1]:02x}{FONDO[2]:02x}" d="M0 0h32v32H0z"/>{"".join(partes)}</svg>\n'
)
