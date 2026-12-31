"""Convierte .layout/*.html en PNG con WeasyPrint. Uso: python tools/layout/layout.py [alto]"""
import logging, pathlib, re, subprocess, sys
from weasyprint import CSS, HTML
from weasyprint.text.fonts import FontConfiguration
logging.getLogger("weasyprint").setLevel(logging.CRITICAL)
logging.getLogger("fontTools").setLevel(logging.CRITICAL)
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / ".layout"
# WeasyPrint aplica mal min-height y flex dentro de <button>: para la foto se usa un elemento neutro.
swap = lambda t: re.sub(r"(?<![\w.-])button(?![\w-]*=)(?![\w-])", "xbutton", t)
fonts = "".join(
    f"@font-face{{font-family:'{n}';font-weight:{w};src:url('{(ROOT / 'node_modules' / f).as_uri()}')}}"
    for n, w, f in (
        ("Rubik Variable", "300 900", "@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2"),
        ("Jersey 10", "400", "@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2"),
    )
)
height = int(sys.argv[1]) if len(sys.argv) > 1 else 1800
for page in sorted(OUT.glob("*.html")):
    w = int(re.search(r"-(\d+)\.html$", page.name)[1])
    cfg = FontConfiguration()
    css = CSS(string="xbutton{display:inline-block;box-sizing:border-box}" + f"@page{{size:{w}px {height}px;margin:0}}{fonts}button,input,select,textarea{{appearance:none;border:0;font:inherit;background:none}}", font_config=cfg)
    HTML(string=swap(page.read_text()), base_url=str(ROOT)).write_pdf(page.with_suffix(".pdf"), stylesheets=[css], font_config=cfg, presentational_hints=True)
    subprocess.run(["pdftoppm", "-r", "96", "-png", "-f", "1", "-l", "1", "-singlefile", str(page.with_suffix(".pdf")), str(page.with_suffix(""))], check=True)
    page.with_suffix(".pdf").unlink()
print("listo:", len(list(OUT.glob("*.png"))))
