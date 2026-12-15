"""Convierte los .md de docs/sos a PDF con la marca mêtis (requiere markdown y wkhtmltopdf)."""
import subprocess, sys
from pathlib import Path
import markdown

CSS = """
@page { size: Letter; margin: 18mm 16mm; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #171A3A; font-size: 10.5pt; line-height: 1.5; }
.marca { color: #4F3FE0; font-size: 8.5pt; letter-spacing: .2em; text-transform: uppercase; border-bottom: 2px solid #14C98E; padding-bottom: 6px; margin-bottom: 18px; }
h1 { font-size: 22pt; font-weight: 300; margin: 0 0 12px; }
h2 { font-size: 14pt; color: #4F3FE0; margin-top: 22px; border-bottom: 1px solid #E4E6F0; padding-bottom: 4px; page-break-after: avoid; }
h3 { font-size: 12pt; margin-top: 16px; page-break-after: avoid; }
table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 9pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th { background: #171A3A; color: #fff; text-align: left; padding: 5px 6px; font-weight: 600; }
td { border-bottom: 1px solid #E4E6F0; padding: 5px 6px; vertical-align: top; }
code { background: #F1F0FD; color: #4F3FE0; padding: 0 3px; font-size: 9pt; }
pre { background: #F7F7FB; padding: 10px; font-size: 9pt; }
strong { color: #171A3A; }
hr { border: 0; border-top: 1px solid #E4E6F0; margin: 18px 0; }
"""

def build(md_path: Path):
    html = markdown.markdown(md_path.read_text(), extensions=["tables", "fenced_code"])
    doc = f"<html><head><meta charset='utf-8'><style>{CSS}</style></head><body><div class='marca'>mêtis align · Strategic Operating System</div>{html}</body></html>"
    tmp = md_path.with_suffix(".tmp.html")
    tmp.write_text(doc)
    subprocess.run(["wkhtmltopdf", "-q", "--enable-local-file-access", str(tmp), str(md_path.with_suffix(".pdf"))], check=False)
    tmp.unlink()

if __name__ == "__main__":
    for p in sys.argv[1:]:
        build(Path(p))
