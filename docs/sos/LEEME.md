# Documentos SOS · mêtis align

- `es/` y `en/`: fuente en Markdown (español e inglés, mismos nombres de archivo). El inglés sigue `docs/align/METIS_ALIGN_TERMINOLOGY.md`.
- `pdf/`: PDFs con diseño oficial (portada con foto, cuerpo minimalista, contraportada). Se generan, no se editan a mano.
- `diseno/render.py`: generador. Usa las fotos de `app/public/sitio/`, el logo de `app/public/brand/` y Poppins de `diseno/fuentes/`.
- `toolkit/`: plantillas editables del Consultant Toolkit.

Regenerar todo (requiere `pip install markdown pypdf pillow playwright` y `playwright install chromium`):

    cd docs/sos && python3 diseno/render.py

Un solo documento: `python3 diseno/render.py es/02-metodologia.md`.

Marcas del Markdown: encabezado `---` con titulo, destacado, subtitulo, etiqueta, portada, cierre y version; `::banda foto | Etiqueta | Título **destacado**` para una banda con foto; `{: .salto}` al final de un `##` para empezar página; párrafos que empiezan con **Etiqueta.** se muestran como ficha; `[Diseñado, no implementado]` / `[Designed, not implemented]` se muestra como marca.
