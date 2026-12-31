"""Genera los PNG de la app desde public/icons/icon.svg.

Solo hace falta al cambiar el logotipo. Requiere: pip install weasyprint pillow, y poppler (pdftoppm).
Uso: python scripts/icons.py
"""
import pathlib, re, subprocess, tempfile
from PIL import Image
from weasyprint import HTML

ICONS = pathlib.Path(__file__).resolve().parent.parent / "public" / "icons"
svg = (ICONS / "icon.svg").read_text()
square = svg.replace('rx="116"', 'rx="0"')
# Maskable: el dibujo se reduce al 78 % para quedar dentro de la zona segura circular.
mask = re.sub(r"<g fill", '<g transform="translate(56 56) scale(.78)" fill', square)

def png(source: str, size: int, name: str) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        t = pathlib.Path(tmp)
        page = f"<style>@page{{size:{size}px {size}px;margin:0}}body{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>{source}"
        HTML(string=page).write_pdf(t / "i.pdf")
        subprocess.run(["pdftoppm", "-r", "192", "-png", "-singlefile", str(t / "i.pdf"), str(t / "i")], check=True)
        Image.open(t / "i.png").convert("RGB").resize((size, size), Image.LANCZOS).save(ICONS / name, optimize=True)

for size in (192, 512):
    png(square, size, f"icon-{size}.png")
png(square, 180, "apple-touch-icon.png")
png(mask, 512, "icon-maskable-512.png")
