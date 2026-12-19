"""Documentos oficiales mêtis align · Markdown → PDF con el lenguaje visual del sitio.

Uso:  python3 docs/sos/diseno/render.py            (genera todos los PDF de es/ y en/ en pdf/)
      python3 docs/sos/diseno/render.py es/02-metodologia.md

Requisitos: markdown, playwright (Chromium). Fuente Poppins incluida en diseno/fuentes.

Cada .md empieza con un encabezado simple:
---
titulo: Methodology & Operating
destacado: Framework.
subtitulo: Texto bajo el título.
etiqueta: Documento rector
portada: cordillera-alba        (foto de app/public/sitio, sin extensión)
cierre: cumbre-noche
version: Versión 1.0 · Diciembre 2026
---
"""
import re
import sys
from pathlib import Path

import markdown
from playwright.sync_api import sync_playwright

SOS = Path(__file__).resolve().parent.parent
RAIZ = SOS.parent.parent
FOTOS = RAIZ / "app" / "public" / "sitio"
LOGO_BLANCO = RAIZ / "app" / "public" / "brand" / "logo-horizontal-blanco.svg"
LOGO = RAIZ / "app" / "public" / "brand" / "logo-horizontal.svg"
FUENTES = Path(__file__).resolve().parent / "fuentes"
SALIDA = SOS / "pdf"

TEXTOS = {
    "es": {"firma": "Strategy by design. Alignment by people. Growth by execution.", "web": "metisalign.mx", "pag": "Página",
           "contacto": "Contacto", "lema": "El sistema de gestión que conecta la estrategia, las personas y el crecimiento.",
           "conf": "Uso interno y de clientes de mêtis align."},
    "en": {"firma": "Strategy by design. Alignment by people. Growth by execution.", "web": "metisalign.mx/en", "pag": "Page",
           "contacto": "Contact", "lema": "The operating system for strategy, people, and growth.",
           "conf": "For mêtis align and its clients."},
}

CSS = """
@font-face { font-family: Poppins; font-weight: 300; src: url('{F}/Poppins-Light.ttf'); }
@font-face { font-family: Poppins; font-weight: 400; src: url('{F}/Poppins-Regular.ttf'); }
@font-face { font-family: Poppins; font-weight: 500; src: url('{F}/Poppins-Medium.ttf'); }
@font-face { font-family: Poppins; font-weight: 600; src: url('{F}/Poppins-SemiBold.ttf'); }
@page { size: Letter; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: Poppins, sans-serif; font-weight: 300; color: #3B3F5C; font-size: 9.6pt; line-height: 1.68; }
strong { font-weight: 500; color: #171A3A; }
a { color: #4F3FE0; text-decoration: none; }

/* Portada: foto a sangre con velo índigo, como el encabezado del sitio */
.portada { position: relative; width: 215.9mm; height: 279.4mm; overflow: hidden; color: #fff; background: #0E1030; }
.portada img.foto { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.portada .velo { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(14,16,48,.55) 0%, rgba(14,16,48,.15) 38%, rgba(14,16,48,.78) 72%, rgba(14,16,48,.96) 100%); }
.portada .arriba { position: absolute; top: 20mm; left: 20mm; right: 20mm; display: flex; justify-content: space-between; align-items: center; }
.portada .arriba img { height: 9mm; }
.portada .arriba span { font-size: 7.5pt; letter-spacing: .24em; text-transform: uppercase; opacity: .75; }
.portada .texto { position: absolute; left: 20mm; right: 28mm; bottom: 34mm; }
.portada .etiqueta { font-size: 7.5pt; letter-spacing: .26em; text-transform: uppercase; color: #2EE6A8; font-weight: 500; }
.portada h1 { margin: 6mm 0 0; font-size: 38pt; line-height: 1.08; font-weight: 300; letter-spacing: -.01em; }
.portada h1 b { font-weight: 600; }
.portada .sub { margin-top: 7mm; max-width: 135mm; font-size: 11pt; line-height: 1.6; color: rgba(255,255,255,.82); }
.portada .pie { position: absolute; left: 20mm; right: 20mm; bottom: 14mm; display: flex; justify-content: space-between; font-size: 7.5pt; letter-spacing: .12em; color: rgba(255,255,255,.6); border-top: 1px solid rgba(255,255,255,.2); padding-top: 4mm; }

/* Interior */
.cuerpo { }
.cuerpo > p:first-child { font-size: 12pt; line-height: 1.6; color: #171A3A; font-weight: 300; }
h2 { font-size: 20pt; font-weight: 300; color: #171A3A; line-height: 1.2; margin: 15mm 0 5mm; letter-spacing: -.01em; page-break-after: avoid; break-after: avoid; break-inside: avoid; page-break-inside: avoid; }
h2 .num { display: block; font-size: 7.5pt; letter-spacing: .26em; color: #4F3FE0; font-weight: 500; margin-bottom: 2.5mm; break-after: avoid; }
h2.salto { page-break-before: always; break-before: page; margin-top: 0; }
h3 { font-size: 12.5pt; font-weight: 500; color: #171A3A; margin: 9mm 0 3mm; page-break-after: avoid; break-after: avoid; }
h4 { font-size: 7.5pt; font-weight: 500; letter-spacing: .22em; text-transform: uppercase; color: #4F3FE0; margin: 6mm 0 2mm; page-break-after: avoid; }
p { margin: 0 0 3.2mm; }
ul, ol { margin: 0 0 4mm; padding-left: 5mm; }
li { margin-bottom: 1.4mm; }
ul li::marker { color: #14C98E; }
hr { border: 0; height: 0; margin: 0; page-break-after: always; break-after: page; }
code { font-family: Poppins, sans-serif; font-size: 8.6pt; color: #4F3FE0; background: #F1F0FD; padding: .3mm 1.4mm; border-radius: 1mm; }

/* Tablas limpias: sin rejilla, solo líneas finas, encabezado espaciado */
table { width: 100%; border-collapse: collapse; margin: 4mm 0 6mm; font-size: 8.4pt; line-height: 1.5; }
thead th { text-align: left; font-weight: 500; font-size: 6.8pt; letter-spacing: .16em; text-transform: uppercase; color: #7A7E99; padding: 0 3mm 2.4mm 0; border-bottom: 1.2px solid #171A3A; }
tbody td { padding: 2.6mm 3mm 2.6mm 0; border-bottom: 1px solid #E6E7EF; vertical-align: top; }
tbody td:first-child { color: #171A3A; font-weight: 400; }
tr { page-break-inside: avoid; break-inside: avoid; }

/* Ficha (definición en negritas al inicio de párrafo) */
p.ficha { display: grid; grid-template-columns: 34mm 1fr; column-gap: 5mm; margin: 0; padding: 2.4mm 0; border-bottom: 1px solid #EEEFF5; page-break-inside: avoid; }
p.ficha > strong:first-child { font-size: 6.8pt; font-weight: 500; letter-spacing: .16em; text-transform: uppercase; color: #7A7E99; padding-top: .7mm; }

/* Elementos propios */
.chip { display: inline-block; font-size: 6.6pt; letter-spacing: .1em; text-transform: uppercase; font-weight: 500; color: #9A5B00; background: #FFF3DB; border-radius: 10mm; padding: .5mm 2.6mm; white-space: nowrap; }
.nota { border-left: 2px solid #14C98E; padding: 1mm 0 1mm 5mm; margin: 5mm 0; color: #171A3A; font-weight: 300; font-size: 10.5pt; }
.banda { position: relative; height: 62mm; margin: 0 0 9mm; border-radius: 3mm; overflow: hidden; page-break-inside: avoid; }
.banda img { width: 100%; height: 100%; object-fit: cover; display: block; }
.banda .velo { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(14,16,48,.85) 0%, rgba(14,16,48,.35) 60%, rgba(14,16,48,.1) 100%); }
.banda .t { position: absolute; left: 9mm; bottom: 8mm; right: 40mm; color: #fff; }
.banda .t span { font-size: 7pt; letter-spacing: .26em; text-transform: uppercase; color: #2EE6A8; font-weight: 500; }
.banda .t div { font-size: 19pt; font-weight: 300; line-height: 1.2; margin-top: 2mm; }
.banda .t div b { font-weight: 600; }
.ciclo { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0; margin: 6mm 0 8mm; border-top: 1.2px solid #171A3A; }
.ciclo div { padding: 4mm 3mm 0 0; }
.ciclo div span { display: block; font-size: 7pt; color: #4F3FE0; letter-spacing: .2em; }
.ciclo div b { display: block; font-size: 12pt; font-weight: 500; color: #171A3A; margin: 1.5mm 0 1mm; }
.ciclo div i { font-style: normal; font-size: 8pt; line-height: 1.45; color: #6B6F8A; display: block; }
img.lam { display: block; width: 100%; border: 1px solid #E6E8F2; border-radius: 2mm; margin: 0 0 6mm; page-break-inside: avoid; break-inside: avoid; }
.ciclo.c4 { grid-template-columns: repeat(4, 1fr); }
.ciclo.c3 { grid-template-columns: repeat(3, 1fr); }
.indice { margin: 4mm 0 0; padding: 0; list-style: none; }
.indice li { display: flex; gap: 6mm; padding: 2.6mm 0; border-bottom: 1px solid #E6E7EF; font-size: 10pt; color: #171A3A; margin: 0; }
.indice li span { color: #4F3FE0; font-size: 8pt; letter-spacing: .14em; width: 8mm; padding-top: .6mm; }

/* Contraportada */
.cierre { position: relative; width: 215.9mm; height: 279.4mm; overflow: hidden; color: #fff; background: #0E1030; }
.cierre img.foto { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .9; }
.cierre .velo { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(14,16,48,.92) 0%, rgba(14,16,48,.55) 55%, rgba(14,16,48,.9) 100%); }
.cierre .c { position: absolute; left: 20mm; right: 20mm; top: 30mm; }
.cierre .c img { height: 11mm; }
.cierre .c p { margin-top: 12mm; font-size: 22pt; line-height: 1.25; font-weight: 300; max-width: 150mm; color: #fff; }
.cierre .c small { display: block; margin-top: 8mm; font-size: 8pt; letter-spacing: .22em; text-transform: uppercase; color: #2EE6A8; }
.cierre .p { position: absolute; left: 20mm; right: 20mm; bottom: 16mm; font-size: 8pt; color: rgba(255,255,255,.65); display: flex; justify-content: space-between; border-top: 1px solid rgba(255,255,255,.2); padding-top: 4mm; }
"""


def leer(md_path: Path):
    txt = md_path.read_text()
    meta = {}
    if txt.startswith("---"):
        cab, txt = txt[3:].split("\n---", 1)
        for linea in cab.strip().splitlines():
            if ":" in linea:
                k, v = linea.split(":", 1)
                meta[k.strip()] = v.strip()
    return meta, txt.strip()


def foto(nombre: str) -> str:
    """JPEG reducido (1600 px, calidad 72) en caché para que los PDF pesen poco."""
    from PIL import Image
    cache = Path("/tmp/metis-fotos"); cache.mkdir(exist_ok=True)
    destino = cache / f"{nombre}.jpg"
    if not destino.exists():
        im = Image.open(FOTOS / f"{nombre}.webp").convert("RGB")
        im.thumbnail((1600, 1600))
        im.save(destino, "JPEG", quality=72, optimize=True, progressive=True)
    return destino.as_uri()


def html_de(md_path: Path) -> str:
    idioma = md_path.parent.name
    t = TEXTOS[idioma]
    meta, cuerpo_md = leer(md_path)
    # Bandas con foto:  ::banda cumbres-rosa | Etiqueta | Título **destacado**
    def banda(m):
        f, et, ti = [x.strip() for x in m.group(1).split("|")]
        ti = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", ti)
        return f'<div class="banda"><img src="{foto(f)}"><div class="velo"></div><div class="t"><span>{et}</span><div>{ti}</div></div></div>'
    cuerpo_md = re.sub(r"^::banda (.+)$", banda, cuerpo_md, flags=re.M)
    html = markdown.markdown(cuerpo_md, extensions=["tables", "fenced_code", "md_in_html", "attr_list"])
    # Numeración de secciones: "## 3. Título" → número espaciado arriba del título
    def h2(m):
        attrs, num, titulo = m.group(1) or "", m.group(2), m.group(3)
        return f'<h2{attrs}><span class="num">{int(num):02d}</span>{titulo}</h2>'
    html = re.sub(r"<h2([^>]*)>(\d+)\.\s*(.+?)</h2>", h2, html)
    # Fichas: párrafos que empiezan con <strong>Etiqueta.</strong>
    html = re.sub(r"<p><strong>([^<]{2,40}?)\.?</strong>\s*", lambda m: f'<p class="ficha"><strong>{m.group(1).rstrip(".")}</strong><span>', html)
    html = re.sub(r'(<p class="ficha">.*?)</p>', lambda m: m.group(1) + "</span></p>", html, flags=re.S)
    # Marca de honestidad
    html = re.sub(r"(?:<strong>)?\[(Diseñado, no implementado|Designed, not implemented)\](?:</strong>)?", r'<span class="chip">\1</span>', html)
    titulo = meta.get("titulo", "")
    destacado = meta.get("destacado", "")
    portada = f"""
<section class="portada">
  <img class="foto" src="{foto(meta.get('portada', 'cordillera-alba'))}">
  <div class="velo"></div>
  <div class="arriba"><img src="{LOGO_BLANCO.as_uri()}"><span>{meta.get('etiqueta', '')}</span></div>
  <div class="texto">
    <div class="etiqueta">mêtis align · Strategic Operating System</div>
    <h1>{titulo} <b>{destacado}</b></h1>
    <div class="sub">{meta.get('subtitulo', '')}</div>
  </div>
  <div class="pie"><span>{meta.get('version', '')}</span><span>{t['web']}</span></div>
</section>"""
    cierre = f"""
<section class="cierre">
  <img class="foto" src="{foto(meta.get('cierre', 'cumbre-noche'))}"><div class="velo"></div>
  <div class="c"><img src="{LOGO_BLANCO.as_uri()}"><p>{t['lema']}</p><small>{t['firma']}</small></div>
  <div class="p"><span>{t['conf']}</span><span>{t['web']}</span></div>
</section>"""
    css = CSS.replace("{F}", FUENTES.as_uri())
    envolver = lambda b: f"<!doctype html><html lang='{idioma}'><head><meta charset='utf-8'><style>{css}</style></head><body>{b}</body></html>"
    return envolver(portada), envolver(f"<main class='cuerpo'>{html}</main>"), envolver(cierre)


def _pdf(navegador, html: str, ruta: Path, con_margen: bool, pie: str = ""):
    tmp = ruta.with_suffix(".tmp.html")
    tmp.write_text(html)
    pagina = navegador.new_page()
    pagina.goto(tmp.as_uri(), wait_until="networkidle")
    if con_margen:
        pagina.pdf(path=str(ruta), format="Letter", print_background=True, display_header_footer=True,
                   header_template="<div></div>", footer_template=pie,
                   margin={"top": "22mm", "bottom": "20mm", "left": "20mm", "right": "20mm"})
    else:
        pagina.pdf(path=str(ruta), format="Letter", print_background=True, margin={"top": "0", "bottom": "0", "left": "0", "right": "0"})
    pagina.close()
    tmp.unlink()


def render(md_path: Path, navegador):
    from pypdf import PdfWriter, PdfReader
    md_path = md_path.resolve()
    idioma = md_path.parent.name
    meta, _ = leer(md_path)
    SALIDA.mkdir(exist_ok=True)
    portada, cuerpo, cierre = html_de(md_path)
    nombre_corto = (meta.get("titulo", "") + " " + meta.get("destacado", "")).strip().rstrip(".")
    pie = f"""<div style="width:100%;font-family:Poppins,sans-serif;font-size:6.5pt;letter-spacing:.14em;color:#9A9DB4;padding:0 20mm;display:flex;justify-content:space-between;">
      <span>MÊTIS ALIGN · {nombre_corto.upper()}</span><span class="pageNumber"></span></div>"""
    base = SALIDA / f".{md_path.stem}-{idioma}"
    partes = [(portada, False), (cuerpo, True), (cierre, False)]
    rutas = []
    for i, (h, m) in enumerate(partes):
        r = Path(f"{base}-{i}.pdf"); _pdf(navegador, h, r, m, pie); rutas.append(r)
    w = PdfWriter()
    for r in rutas:
        for pg in PdfReader(str(r)).pages:
            w.add_page(pg)
        r.unlink()
    w.add_metadata({"/Title": f"mêtis align · {nombre_corto}", "/Author": "mêtis align"})
    salida = SALIDA / f"{md_path.stem}-{idioma}.pdf"
    with open(salida, "wb") as f:
        w.write(f)
    return salida


if __name__ == "__main__":
    archivos = [Path(a) for a in sys.argv[1:]] or sorted((SOS / "es").glob("*.md")) + sorted((SOS / "en").glob("*.md"))
    with sync_playwright() as p:
        b = p.chromium.launch()
        for a in archivos:
            print(render(a if a.is_absolute() else (SOS / a), b).name)
        b.close()
