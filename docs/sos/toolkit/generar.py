"""Genera el núcleo del Consultant Toolkit de mêtis align (archivos editables).

Uso: python3 docs/sos/toolkit/generar.py   (requiere python-docx, openpyxl, python-pptx)
Cada archivo trae: instrucciones, ejemplo completo (Grupo Andes) y criterio de terminado.
"""
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import CellIsRule
from openpyxl.worksheet.datavalidation import DataValidation
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from pptx import Presentation
from pptx.util import Inches, Pt as PPt
from pptx.dml.color import RGBColor as PRGB

BASE = Path(__file__).parent
INK, INDIGO, MINT = "171A3A", "4F3FE0", "14C98E"
HEAD = PatternFill("solid", fgColor=INK)
SOFT = PatternFill("solid", fgColor="EEEBFD")
EDIT = PatternFill("solid", fgColor="FFFBEA")
thin = Side(style="thin", color="D5D7E0")
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)


# ---------- utilidades Excel ----------
def hoja_instrucciones(wb, titulo, pasos, criterio):
    ws = wb.active
    ws.title = "Instrucciones"
    ws["A1"] = titulo
    ws["A1"].font = Font(size=16, bold=True, color=INK)
    ws["A2"] = "mêtis align · Consultant Toolkit v1.0"
    ws["A2"].font = Font(size=10, color=INDIGO)
    r = 4
    ws.cell(r, 1, "Cómo se usa").font = Font(bold=True, color=INDIGO)
    for i, p in enumerate(pasos, 1):
        r += 1
        ws.cell(r, 1, f"{i}. {p}").alignment = Alignment(wrap_text=True, vertical="top")
    r += 2
    ws.cell(r, 1, "Criterio de terminado").font = Font(bold=True, color=INDIGO)
    for c in criterio:
        r += 1
        ws.cell(r, 1, f"☐ {c}").alignment = Alignment(wrap_text=True, vertical="top")
    r += 2
    ws.cell(r, 1, "Celdas amarillas: se llenan. Celdas blancas: se calculan solas. La hoja «Ejemplo» muestra el caso Grupo Andes completo.").font = Font(italic=True, color="666666")
    ws.column_dimensions["A"].width = 110
    return ws


def tabla(ws, fila, cabeceras, filas, anchos=None, editable_cols=()):
    for j, h in enumerate(cabeceras, 1):
        c = ws.cell(fila, j, h)
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = HEAD
        c.alignment = Alignment(wrap_text=True, vertical="center")
        c.border = BOX
    for i, f in enumerate(filas, 1):
        for j, v in enumerate(f, 1):
            c = ws.cell(fila + i, j, v)
            c.border = BOX
            c.alignment = Alignment(wrap_text=True, vertical="top")
            if j in editable_cols:
                c.fill = EDIT
    if anchos:
        for j, w in enumerate(anchos, 1):
            ws.column_dimensions[chr(64 + j)].width = w
    ws.freeze_panes = ws.cell(fila + 1, 2)


def titulo_hoja(ws, t, sub=""):
    ws["A1"] = t
    ws["A1"].font = Font(size=14, bold=True, color=INK)
    if sub:
        ws["A2"] = sub
        ws["A2"].font = Font(size=10, color="666666")


# ---------- 01 Discover · Alignment Index consolidado ----------
DIMS = ["Claridad estratégica", "Cascada y responsables", "Un dato, una fuente", "Ritmo de gestión", "Desempeño y consecuencias"]


def index_xlsx():
    wb = Workbook()
    hoja_instrucciones(wb, "Alignment Index · consolidado del equipo directivo", [
        "Envía el Índice (metisalign.mx/indice) a cada miembro del equipo directivo por separado.",
        "Captura en «Captura» las 21 respuestas (0 a 4) de cada persona, una columna por persona. La pregunta 21 (conversaciones 1 a 1) va dentro de Ritmo de gestión.",
        "La hoja calcula el puntaje por dimensión (0–100), el promedio, la dispersión y el nivel.",
        "Lee primero la dimensión más baja y la de mayor dispersión: ahí está la conversación.",
        "Lleva el resultado a la presentación de Discover (presentacion-discover.pptx).",
    ], [
        "Respondió al menos el 80 % del equipo directivo.",
        "Cada dimensión tiene promedio y dispersión calculados.",
        "Se identificaron la dimensión más baja y la de mayor desacuerdo.",
        "No se presenta como diagnóstico científico; es una herramienta práctica.",
    ])
    for nombre, datos in (("Captura", None), ("Ejemplo", "andes")):
        ws = wb.create_sheet(nombre)
        titulo_hoja(ws, "Respuestas por persona (0 = no existe · 4 = funciona en toda la empresa)", "Grupo Andes · 5 directivos" if datos else "Escribe el nombre de cada persona en la fila 4")
        personas = ["Patricia E.", "Jorge S.", "Ana G.", "Mariana T.", "Luis R."] if datos else ["Persona 1", "Persona 2", "Persona 3", "Persona 4", "Persona 5", "Persona 6"]
        ejemplo = [
            [3, 3, 2, 3, 2], [2, 3, 2, 2, 2], [1, 1, 2, 1, 1], [2, 2, 2, 1, 2],
            [3, 2, 2, 2, 3], [2, 2, 1, 2, 2], [2, 1, 2, 1, 1], [1, 2, 1, 1, 2],
            [1, 1, 0, 1, 1], [0, 1, 1, 0, 1], [1, 2, 1, 1, 1], [1, 0, 1, 1, 0],
            [3, 3, 2, 3, 2], [1, 2, 1, 1, 2], [2, 2, 1, 2, 1], [1, 1, 2, 1, 1],
            [2, 1, 1, 2, 1], [1, 1, 0, 1, 1], [2, 1, 1, 2, 1], [1, 2, 1, 1, 2],
        ]
        cab = ["#", "Dimensión"] + personas
        # v2: 21 preguntas; la 21 (conversaciones 1 a 1) va dentro de Ritmo de gestión, después de la 16.
        orden = list(range(1, 17)) + [21] + list(range(17, 21))
        dim_de = {q: (q - 1) // 4 for q in range(1, 21)}
        dim_de[21] = 3
        ejemplo = {q + 1: v for q, v in enumerate(ejemplo)}
        ejemplo[21] = [1, 2, 1, 1, 1]
        filas = []
        for q in orden:
            vals = ejemplo[q] if datos else [None] * len(personas)
            filas.append([q, DIMS[dim_de[q]]] + vals)
        tabla(ws, 4, cab, filas, [5, 26] + [13] * len(personas), editable_cols=range(3, 3 + len(personas)))
        dv = DataValidation(type="whole", operator="between", formula1=0, formula2=4, showErrorMessage=True, error="Usa un valor de 0 a 4")
        ws.add_data_validation(dv)
        last = chr(64 + 2 + len(personas))
        dv.add(f"C5:{last}{4 + len(orden)}")
        # rango de filas de cada dimensión (en el orden de la tabla)
        rangos = []
        for d in range(5):
            rs = [5 + k for k, q in enumerate(orden) if dim_de[q] == d]
            rangos.append((rs[0], rs[-1], len(rs)))
        # puntaje por persona y dimensión y resumen
        cols = [chr(67 + k) for k in range(len(personas))]
        rp = 6 + len(orden) + 2
        ws.cell(rp - 1, 1, "Puntaje por persona y dimensión (0–100)").font = Font(bold=True, color=INDIGO)
        for d in range(5):
            r = rp + d
            a, b, n = rangos[d]
            ws.cell(r, 2, DIMS[d])
            for c in cols:
                ws[f"{c}{r}"] = f'=IF(COUNT({c}{a}:{c}{b})={n},ROUND(SUM({c}{a}:{c}{b})/{n * 4}*100,0),"")'
        r0 = rp + 7
        ws.cell(r0 - 1, 1, "Resultado del equipo por dimensión").font = Font(bold=True, color=INDIGO)
        for j, h in enumerate(["", "Dimensión", "Promedio", "Mínimo", "Máximo", "Dispersión (máx–mín)"], 1):
            c = ws.cell(r0, j, h); c.font = Font(bold=True, color="FFFFFF"); c.fill = HEAD
        last = cols[-1]
        for d in range(5):
            r = r0 + 1 + d
            src = f"C{rp + d}:{last}{rp + d}"
            ws.cell(r, 2, DIMS[d])
            ws.cell(r, 3, f'=IF(COUNT({src})=0,"",ROUND(AVERAGE({src}),0))')
            ws.cell(r, 4, f'=IF(COUNT({src})=0,"",MIN({src}))')
            ws.cell(r, 5, f'=IF(COUNT({src})=0,"",MAX({src}))')
            ws.cell(r, 6, f'=IF(COUNT({src})=0,"",E{r}-D{r})')
        rt = r0 + 7
        ws.cell(rt, 2, "Índice total").font = Font(bold=True)
        ws.cell(rt, 3, f'=IF(COUNT(C{r0+1}:C{r0+5})=0,"",ROUND(AVERAGE(C{r0+1}:C{r0+5}),0))').font = Font(bold=True)
        ws.cell(rt + 1, 2, "Nivel")
        ws.cell(rt + 1, 3, f'=IF(C{rt}="","",IF(C{rt}>=75,"Alineada y en ritmo",IF(C{rt}>=55,"Alineada con esfuerzo",IF(C{rt}>=30,"En construcción","Desconectada"))))')
        ws.conditional_formatting.add(f"F{r0+1}:F{r0+5}", CellIsRule(operator="greaterThanOrEqual", formula=["40"], fill=PatternFill("solid", fgColor="FDE2E3")))
    wb.save(BASE / "01-discover" / "alignment-index-consolidado.xlsx")


# ---------- 01 Discover · presentación ----------
def discover_pptx():
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)

    def slide(titulo, cuerpo, eyebrow="DISCOVER"):
        s = prs.slides.add_slide(prs.slide_layouts[6])
        bg = s.background.fill; bg.solid(); bg.fore_color.rgb = PRGB(0xFF, 0xFF, 0xFF)
        tb = s.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(11.5), Inches(0.4)).text_frame
        tb.text = eyebrow; p = tb.paragraphs[0]; p.font.size = PPt(12); p.font.color.rgb = PRGB(0x4F, 0x3F, 0xE0); p.font.bold = True
        tb = s.shapes.add_textbox(Inches(0.8), Inches(1.0), Inches(11.5), Inches(1.2)).text_frame
        tb.word_wrap = True; tb.text = titulo; p = tb.paragraphs[0]; p.font.size = PPt(32); p.font.color.rgb = PRGB(0x17, 0x1A, 0x3A)
        tb = s.shapes.add_textbox(Inches(0.8), Inches(2.5), Inches(11.5), Inches(4.5)).text_frame
        tb.word_wrap = True
        for i, line in enumerate(cuerpo):
            p = tb.paragraphs[0] if i == 0 else tb.add_paragraph()
            p.text = line; p.font.size = PPt(18); p.font.color.rgb = PRGB(0x33, 0x36, 0x55); p.space_after = PPt(10)
        return s

    slide("Instrucciones de esta plantilla", [
        "1. Reemplaza el ejemplo de Grupo Andes con los datos del cliente (diapositivas 3 a 7).",
        "2. Usa los resultados de alignment-index-consolidado.xlsx y las entrevistas.",
        "3. Cada brecha debe tener evidencia: una cita, un dato o un documento.",
        "4. Habla del sistema, no de personas. Ningún hallazgo nombra culpables.",
        "Criterio de terminado: el director general aprueba el reporte y el alcance de Design y Align.",
    ], "CÓMO SE USA")
    slide("Grupo Andes · diagnóstico de alineación", ["Resultados del Alignment Index, entrevistas y revisión de indicadores.", "Preparado por mêtis align."])
    slide("Índice total: 37 · En construcción", [
        "Claridad estratégica 49 · Cascada y responsables 44 · Un dato, una fuente 20 · Ritmo de gestión 40 · Desempeño y consecuencias 31.",
        "La dimensión más baja es «Un dato, una fuente».",
        "Mayor desacuerdo entre directivos: Desempeño y consecuencias (19 puntos entre la respuesta más alta y la más baja).",
    ])
    slide("Lo que encontramos", [
        "El OTIF se reporta distinto en cada CEDIS; nadie es dueño del dato nacional.",
        "Las metas de venta existen, pero logística y servicio miden por su lado.",
        "Las juntas mensuales se usan para conciliar cifras, no para decidir.",
        "El bono depende de la percepción del jefe, no del cumplimiento de metas.",
    ])
    slide("Hipótesis de causa", [
        "No hay catálogo único de indicadores ni Owners por alcance.",
        "La estrategia no está bajada a líneas de acción con indicadores.",
        "No existe un ritmo de sesiones con datos cargados antes de la junta.",
    ])
    slide("Propuesta de siguientes pasos", [
        "Design (2–3 semanas): MEGA, líneas de acción, indicadores corporativos y renuncias.",
        "Align (3–4 semanas): catálogo único, Owners, scorecards aprobados, Academy.",
        "Execute: primer cierre mensual acompañado alrededor de la semana 12.",
    ])
    prs.save(BASE / "01-discover" / "presentacion-discover.pptx")


# ---------- 02 Design · Strategy Blueprint ----------
def blueprint_docx():
    doc = Document()
    st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(11)

    def h(t, lvl=1):
        p = doc.add_heading(t, lvl)
        for r in p.runs: r.font.color.rgb = RGBColor(0x17, 0x1A, 0x3A)

    def nota(t):
        p = doc.add_paragraph(); r = p.add_run(t); r.italic = True; r.font.color.rgb = RGBColor(0x4F, 0x3F, 0xE0)

    h("Strategy Blueprint", 0)
    nota("mêtis align · Consultant Toolkit v1.0 · Fase Design")
    h("Instrucciones")
    for t in [
        "Se llena en el taller de estrategia con el equipo directivo. Primero la MEGA, luego las líneas de acción (LAE), luego indicadores e iniciativas, al final las renuncias.",
        "El texto en azul es el ejemplo de Grupo Andes: bórralo y escribe el del cliente.",
        "Valídalo contra el presupuesto antes de firmarlo.",
        "Lo que quede aquí se captura en la plataforma: Configuración → Estrategia y Catálogo.",
    ]:
        doc.add_paragraph(t, style="List Number")
    h("Criterio de terminado")
    for t in ["La MEGA cabe en una frase y tiene número y fecha.", "Hay de 3 a 5 LAE propias del negocio (no genéricas).", "Cada LAE tiene al menos un indicador con dueño y meta en tres niveles.", "La lista de renuncias no está vacía.", "Firma del director general."]:
        doc.add_paragraph("☐ " + t)

    h("1. MEGA")
    nota("Ser el distribuidor #1 del norte de México y llegar a $300M de EBITDA en 2032.")
    doc.add_paragraph("Por qué importa (una o dos frases):")
    nota("Pasar de $180M a $300M de EBITDA, con la mejor experiencia de servicio de la región y un equipo que crece con la empresa.")

    h("2. Líneas de Acción Estratégica (LAE)")
    t = doc.add_table(rows=1, cols=4); t.style = "Light Grid Accent 1"
    for i, c in enumerate(["LAE", "Qué significa para nosotros", "Indicador corporativo", "Dueño"]): t.rows[0].cells[i].text = c
    for fila in [
        ("Crecimiento rentable", "Ganar cuentas nuevas sin sacrificar margen.", "Margen EBITDA; Venta a nuevas cuentas", "Director comercial"),
        ("Excelencia operativa", "Entregar perfecto y al menor costo.", "OTIF; Costo logístico / Venta", "Director de operaciones"),
        ("Experiencia del cliente", "Que el cliente nos recomiende y se quede.", "NPS de clientes", "Directora de servicio"),
        ("Talento y cultura", "Retener y desarrollar a la gente clave.", "Rotación de personal operativo", "Director de personas"),
    ]:
        cells = t.add_row().cells
        for i, v in enumerate(fila): cells[i].text = v

    h("3. Indicadores corporativos y metas")
    t = doc.add_table(rows=1, cols=6); t.style = "Light Grid Accent 1"
    for i, c in enumerate(["Indicador", "Fórmula", "Dirección", "Mínima", "Satisfactoria", "Sobresaliente"]): t.rows[0].cells[i].text = c
    for fila in [
        ("Margen EBITDA", "EBITDA / Venta neta", "Sube", "11 %", "12 %", "13 %"),
        ("OTIF", "Pedidos a tiempo y completos / Pedidos totales", "Sube", "92 %", "95 %", "97 %"),
        ("NPS de clientes", "% promotores − % detractores", "Sube", "40", "50", "60"),
        ("Rotación operativa", "Bajas del mes / Plantilla promedio", "Baja", "4 %", "3 %", "2.5 %"),
    ]:
        cells = t.add_row().cells
        for i, v in enumerate(fila): cells[i].text = v

    h("4. Iniciativas (1 o 2 por LAE)")
    for t_ in ["Implementación WMS (Excelencia operativa) · dueño: gerente de sistemas · fin: junio.", "Portal de clientes (Experiencia del cliente) · dueño: directora de servicio · fin: noviembre."]:
        nota("• " + t_)
    h("5. Lo que dejamos de hacer")
    for t_ in ["Pedidos menores a $5,000 fuera de ruta.", "Abrir nuevas plazas fuera del norte antes de 2028."]:
        nota("• " + t_)
    h("6. Firma")
    doc.add_paragraph("Director general: ______________________    Fecha: ____________")
    doc.save(BASE / "02-design" / "strategy-blueprint.docx")


# ---------- 03 Align · catálogo y mapa ----------
def catalogo_xlsx():
    wb = Workbook()
    hoja_instrucciones(wb, "Catálogo de indicadores y mapa de alineación", [
        "Una fila por indicador o proyecto. Un indicador se define una sola vez para toda la empresa.",
        "Liga cada indicador a una LAE. Si no se puede ligar, probablemente no es estratégico.",
        "En «Owners» asigna un responsable por alcance (nacional, región, CEDIS…). Sólo el Owner captura el dato.",
        "En «Causa y efecto» anota qué indicador impulsa a cuál, con una frase de explicación.",
        "Al terminar, captura todo en la plataforma: Catálogo, Alcances y Mapa de alineación.",
    ], [
        "Cero indicadores sin LAE.",
        "Cada indicador tiene fórmula, unidad, dirección y periodicidad.",
        "Cada alcance tiene exactamente un Owner.",
        "Ningún indicador está duplicado con otro nombre.",
        "Cada relación causa-efecto tiene explicación.",
    ])
    cab = ["Clave", "Tipo", "Nombre", "Fórmula", "Unidad", "Dirección", "Periodicidad", "LAE"]
    ej = [
        ["e-otif", "Indicador", "Cumplimiento de entregas OTIF", "Pedidos a tiempo y completos / Pedidos totales", "%", "Sube", "Mensual", "Excelencia operativa"],
        ["e-costlog", "Indicador", "Costo logístico / Venta", "Costo de distribución / Venta neta", "%", "Baja", "Mensual", "Excelencia operativa"],
        ["e-newacc", "Indicador", "Venta a nuevas cuentas", "Venta neta de clientes con antigüedad < 12 meses", "$", "Sube", "Mensual", "Crecimiento rentable"],
        ["e-ebitda", "Indicador", "Margen EBITDA", "EBITDA / Venta neta", "%", "Sube", "Mensual", "Crecimiento rentable"],
        ["e-nps", "Indicador", "NPS de clientes", "% promotores − % detractores", "pts", "Sube", "Trimestral", "Experiencia del cliente"],
        ["e-rot", "Indicador", "Rotación de personal operativo", "Bajas del mes / Plantilla promedio", "%", "Baja", "Mensual", "Talento y cultura"],
        ["e-wms", "Proyecto", "Implementación WMS", "Hitos completados / Hitos plan", "% avance", "Sube", "Mensual", "Excelencia operativa"],
        ["e-portal", "Proyecto", "Portal de clientes", "Hitos completados / Hitos plan", "% avance", "Sube", "Mensual", "Experiencia del cliente"],
    ]
    for nombre, rows in (("Catálogo", [[None] * 8 for _ in range(30)]), ("Ejemplo catálogo", ej)):
        ws = wb.create_sheet(nombre)
        titulo_hoja(ws, "Catálogo único de indicadores y proyectos")
        tabla(ws, 4, cab, rows, [11, 11, 30, 40, 10, 10, 13, 24], editable_cols=range(1, 9) if rows[0][0] is None else ())
        for col, opts in (("B", '"Indicador,Proyecto"'), ("F", '"Sube,Baja"'), ("G", '"Mensual,Bimestral,Trimestral,Anual"')):
            dv = DataValidation(type="list", formula1=opts); ws.add_data_validation(dv); dv.add(f"{col}5:{col}200")
    cab2 = ["Clave del indicador", "Alcance", "Owner", "Correo"]
    ej2 = [["e-otif", "Nacional", "Jorge Salinas", "jorge@andes.mx"], ["e-otif", "Región Norte", "Mariana Torres", "mariana@andes.mx"], ["e-otif", "CEDIS Monterrey", "Diego Pérez", "diego@andes.mx"], ["e-nps", "Nacional", "Ana Garza", "ana@andes.mx"]]
    for nombre, rows in (("Owners", [[None] * 4 for _ in range(40)]), ("Ejemplo owners", ej2)):
        ws = wb.create_sheet(nombre); titulo_hoja(ws, "Un Owner por indicador y alcance")
        tabla(ws, 4, cab2, rows, [20, 22, 24, 28], editable_cols=range(1, 5) if rows[0][0] is None else ())
    cab3 = ["Indicador que impulsa", "Indicador impulsado", "Explicación en una frase"]
    ej3 = [["OTIF", "NPS de clientes", "Entregar a tiempo y completo es lo que más mueve la recomendación."], ["NPS de clientes", "Venta a nuevas cuentas", "Los clientes que recomiendan traen cuentas nuevas."], ["Rotación operativa", "OTIF", "Personal nuevo comete más errores de surtido."]]
    for nombre, rows in (("Causa y efecto", [[None] * 3 for _ in range(20)]), ("Ejemplo causa y efecto", ej3)):
        ws = wb.create_sheet(nombre); titulo_hoja(ws, "Relaciones de causa y efecto (Alignment Map)")
        tabla(ws, 4, cab3, rows, [28, 28, 70], editable_cols=range(1, 4) if rows[0][0] is None else ())
    wb.save(BASE / "03-align" / "catalogo-y-mapa.xlsx")


# ---------- 03 Align · scorecard ----------
def scorecard_xlsx():
    wb = Workbook()
    hoja_instrucciones(wb, "Performance Scorecard individual", [
        "El colaborador propone de 5 a 8 elementos (indicadores o proyectos) de su catálogo.",
        "El jefe ajusta pesos y metas. Los pesos deben sumar 100 %.",
        "Las metas se fijan en tres niveles antes de que empiece el periodo.",
        "La columna «Real» se usa en el seguimiento. El cumplimiento se calcula igual que en la plataforma: real entre meta satisfactoria (al revés si el indicador debe bajar), con tope de 0 % a 120 %.",
        "Una vez aprobado, se captura en la plataforma (Mi Scorecard) y se aprueba ahí.",
    ], [
        "Tiene entre 5 y 8 elementos.",
        "Los pesos suman exactamente 100 % (la celda se pone verde).",
        "Cada elemento tiene mínima, satisfactoria y sobresaliente.",
        "Lo aprobaron colaborador y jefe directo.",
    ])
    cab = ["Elemento", "LAE", "Alcance", "Dirección", "Peso %", "Mínima", "Satisfactoria", "Sobresaliente", "Real", "Cumplimiento", "Ponderado"]
    ej = [
        ["OTIF", "Excelencia operativa", "Región Norte", "Sube", 25, 92, 95, 97, 94],
        ["Costo logístico / Venta", "Excelencia operativa", "Región Norte", "Baja", 20, 6.5, 6.0, 5.5, 6.1],
        ["Rotación operativa", "Talento y cultura", "Región Norte", "Baja", 15, 4, 3, 2.5, 2.8],
        ["Implementación WMS", "Excelencia operativa", "CEDIS Monterrey", "Sube", 20, 70, 85, 100, 80],
        ["NPS de clientes", "Experiencia del cliente", "Región Norte", "Sube", 10, 40, 50, 60, 52],
        ["Venta a nuevas cuentas (M$)", "Crecimiento rentable", "Región Norte", "Sube", 10, 8, 10, 12, 9],
    ]
    for nombre, rows in (("Scorecard", [[None] * 9 for _ in range(8)]), ("Ejemplo", ej)):
        ws = wb.create_sheet(nombre)
        titulo_hoja(ws, "Scorecard · " + ("Mariana Torres, gerente de operaciones Norte · 2026" if nombre == "Ejemplo" else "Nombre y puesto: ____________ · Periodo: ______"))
        tabla(ws, 4, cab, [r + [None, None] for r in rows], [28, 22, 18, 10, 9, 10, 12, 13, 9, 13, 11], editable_cols=range(1, 10) if nombre == "Scorecard" else ())
        n = len(rows)
        for i in range(n):
            r = 5 + i
            # igual que la plataforma (lib/domain/scoring.ts): real/satisfactoria si sube, satisfactoria/real si baja; acotado 0–120 %
            ws.cell(r, 10, f'=IF(OR(I{r}="",G{r}=""),"",MAX(0,MIN(1.2,IF(D{r}="Sube",IF(G{r}=0,1,I{r}/G{r}),IF(I{r}=0,1.2,G{r}/I{r})))))').number_format = "0%"
            ws.cell(r, 11, f'=IF(J{r}="","",J{r}*E{r}/100)').number_format = "0.0%"
        rt = 5 + n
        ws.cell(rt, 4, "Total").font = Font(bold=True)
        ws.cell(rt, 5, f"=SUM(E5:E{rt-1})").font = Font(bold=True)
        ws.cell(rt, 11, f"=SUM(K5:K{rt-1})").number_format = "0.0%"
        ws.conditional_formatting.add(f"E{rt}", CellIsRule(operator="equal", formula=["100"], fill=PatternFill("solid", fgColor="E4FAF2")))
        ws.conditional_formatting.add(f"E{rt}", CellIsRule(operator="notEqual", formula=["100"], fill=PatternFill("solid", fgColor="FDE2E3")))
        dv = DataValidation(type="list", formula1='"Sube,Baja"'); ws.add_data_validation(dv); dv.add(f"D5:D{rt-1}")
        ws.cell(rt + 2, 1, "Aprobación · colaborador: ________   jefe directo: ________   fecha: ________")
    wb.save(BASE / "03-align" / "scorecard.xlsx")


# ---------- 04 Execute · calendario y minuta ----------
def cadencia_xlsx():
    wb = Workbook()
    hoja_instrucciones(wb, "Management Cadence · calendario anual y minuta", [
        "En «Calendario» define día y hora de cada sesión para el año. La plataforma puede generarlo sola (Sesiones → Generar calendario).",
        "Antes de cada sesión, revisa el reporte preparado de la plataforma: desviaciones, proyectos en riesgo, compromisos vencidos y datos faltantes.",
        "Durante la sesión usa la hoja «Minuta»: decisiones y compromisos con responsable y fecha.",
        "Al cerrar, captura la minuta en la plataforma (o úsala directamente ahí en modo presentación).",
    ], [
        "Las cinco sesiones tienen fecha en el calendario del año.",
        "Cada sesión realizada tiene minuta.",
        "Cada compromiso tiene responsable y fecha.",
        "Los compromisos vencidos se revisan al abrir la siguiente sesión.",
    ])
    cab = ["Sesión", "Frecuencia", "Duración", "Participantes", "Regla de fecha", "Propósito"]
    rows = [
        ["WTW", "Semanal", "20–30 min", "Líder y su equipo natural", "Lunes 9:00", "Avances, obstáculos y compromisos inmediatos"],
        ["WTM", "Mensual", "60–90 min", "Líder y su equipo natural", "Después del cierre de carga", "Indicadores, desviaciones y acciones correctivas"],
        ["Revisión Vertical (1:1)", "Configurable", "30 min", "Jefe y colaborador", "Mensual por persona", "Desempeño y desarrollo (privada)"],
        ["Strategic Review", "Trimestral", "2–3 h", "Equipo directivo", "Primer día hábil del trimestre siguiente", "Prioridades, iniciativas y recursos"],
        ["Strategy Review", "Anual", "1–2 días", "Dirección y equipo directivo", "Primer día hábil de noviembre", "Decisiones estratégicas, metas y presupuesto"],
    ]
    ws = wb.create_sheet("Calendario"); titulo_hoja(ws, "Cadencia de gestión · Grupo Andes 2027 (ejemplo editable)")
    tabla(ws, 4, cab, rows, [24, 13, 11, 28, 36, 46], editable_cols=(5,))
    cabm = ["#", "Tipo", "Descripción", "Responsable", "Fecha compromiso", "Estado"]
    ej = [
        [1, "Decisión", "Pausar la apertura en Saltillo y mover presupuesto al portal de clientes.", "Patricia Elizondo", "", "Registrada"],
        [2, "Compromiso", "Rentar dos montacargas temporales para CEDIS Monterrey.", "Diego Pérez", "2026-09-30", "Abierto"],
        [3, "Compromiso", "Presentar plan de recuperación de OTIF Norte.", "Mariana Torres", "2026-10-07", "Abierto"],
    ]
    for nombre, rows_ in (("Minuta", [[None] * 6 for _ in range(15)]), ("Ejemplo minuta", ej)):
        ws = wb.create_sheet(nombre)
        titulo_hoja(ws, "Minuta · Sesión: ______  Fecha: ______  Líder: ______" if nombre == "Minuta" else "Minuta · WTM septiembre 2026 · Líder: Jorge Salinas")
        tabla(ws, 4, cabm, rows_, [5, 13, 60, 22, 16, 13], editable_cols=range(1, 7) if nombre == "Minuta" else ())
        dv = DataValidation(type="list", formula1='"Decisión,Compromiso"'); ws.add_data_validation(dv); dv.add("B5:B60")
        dv2 = DataValidation(type="list", formula1='"Abierto,Cumplido,Vencido,Registrada"'); ws.add_data_validation(dv2); dv2.add("F5:F60")
    wb.save(BASE / "04-execute" / "calendario-y-minuta.xlsx")


# ---------- 05 Evolve · Growth Sprint ----------
def growth_xlsx():
    wb = Workbook()
    hoja_instrucciones(wb, "Growth Sprint de 90 días", [
        "Elige 1 o 2 de las seis capacidades de Growth con mayor brecha.",
        "Define 2 o 3 experimentos. Cada uno con hipótesis, indicador, meta y fecha de decisión.",
        "Registra cada experimento como proyecto en la plataforma y su indicador en el catálogo.",
        "En la Strategic Review decide: escalar, ajustar o detener.",
    ], [
        "Cada experimento tiene hipótesis escrita como «Si…, entonces…».",
        "Cada experimento tiene indicador, meta y fecha de decisión.",
        "Hay un dueño por experimento.",
        "La decisión final quedó registrada en la Strategic Review.",
    ])
    caps = "Market Opportunities,Customer Growth,Revenue Optimization,Business Innovation,Profitable Growth,Growth Experiments"
    cab = ["Capacidad", "Experimento", "Hipótesis (Si…, entonces…)", "Indicador", "Línea base", "Meta", "Dueño", "Fecha de decisión", "Resultado", "Decisión"]
    ej = [
        ["Customer Growth", "Plan de cuenta para las 50 más grandes", "Si visitamos cada trimestre a las 50 cuentas más grandes, entonces su venta crece 8 %.", "Venta por cuenta top 50", "$1.2M", "$1.3M", "Luis Ramírez", "2027-03-31", "", ""],
        ["Revenue Optimization", "Control de descuentos fuera de política", "Si los descuentos > 5 % requieren aprobación, entonces el margen bruto sube 0.5 pts.", "Margen bruto", "18.0 %", "18.5 %", "Jorge Salinas", "2027-03-31", "", ""],
        ["Growth Experiments", "Ruta de entrega nocturna", "Si entregamos de noche en zona centro, entonces el OTIF de esa zona sube a 97 %.", "OTIF zona centro", "93 %", "97 %", "Diego Pérez", "2027-02-28", "", ""],
    ]
    for nombre, rows in (("Sprint", [[None] * 10 for _ in range(6)]), ("Ejemplo", ej)):
        ws = wb.create_sheet(nombre); titulo_hoja(ws, "Growth Sprint · " + ("Grupo Andes · Q1 2027" if nombre == "Ejemplo" else "Empresa: ______ · Trimestre: ______"))
        tabla(ws, 4, cab, rows, [20, 30, 48, 22, 11, 11, 16, 14, 14, 12], editable_cols=range(1, 11) if nombre == "Sprint" else (9, 10))
        dv = DataValidation(type="list", formula1=f'"{caps}"'); ws.add_data_validation(dv); dv.add("A5:A40")
        dv2 = DataValidation(type="list", formula1='"Escalar,Ajustar,Detener"'); ws.add_data_validation(dv2); dv2.add("J5:J40")
    wb.save(BASE / "05-evolve" / "growth-sprint.xlsx")



# ---------- utilidades comunes de las plantillas nuevas ----------
def par_hojas(wb, nombre_plantilla, nombre_ejemplo, titulo, sub_plantilla, sub_ejemplo, cab, filas_ej, n_vacias, anchos, listas=None, editable_ej=()):
    """Crea la hoja vacía (amarilla) y la hoja de ejemplo. Devuelve (ws_plantilla, ws_ejemplo, n_filas_plantilla, n_filas_ejemplo)."""
    out = []
    for nombre, rows, ej in ((nombre_plantilla, [[None] * len(cab) for _ in range(n_vacias)], False), (nombre_ejemplo, filas_ej, True)):
        ws = wb.create_sheet(nombre)
        titulo_hoja(ws, titulo, sub_ejemplo if ej else sub_plantilla)
        tabla(ws, 4, cab, rows, anchos, editable_cols=editable_ej if ej else range(1, len(cab) + 1))
        for col, opts in (listas or {}).items():
            dv = DataValidation(type="list", formula1=opts); ws.add_data_validation(dv); dv.add(f"{col}5:{col}200")
        out.append((ws, len(rows)))
    return out


def verde_rojo(ws, rango, verde, rojo=None):
    ws.conditional_formatting.add(rango, CellIsRule(operator="equal", formula=[verde], fill=PatternFill("solid", fgColor="E4FAF2")))
    if rojo:
        ws.conditional_formatting.add(rango, CellIsRule(operator="equal", formula=[rojo], fill=PatternFill("solid", fgColor="FDE2E3")))


def h_docx(doc, t, lvl=1):
    p = doc.add_heading(t, lvl)
    for r in p.runs:
        r.font.color.rgb = RGBColor(0x17, 0x1A, 0x3A)


def nota_docx(doc, t):
    p = doc.add_paragraph(); r = p.add_run(t); r.italic = True; r.font.color.rgb = RGBColor(0x4F, 0x3F, 0xE0)


def tabla_docx(doc, cab, filas):
    t = doc.add_table(rows=1, cols=len(cab)); t.style = "Light Grid Accent 1"
    for i, c in enumerate(cab):
        t.rows[0].cells[i].text = c
    for f in filas:
        cells = t.add_row().cells
        for i, v in enumerate(f):
            cells[i].text = v


# ---------- 04 Execute · semana 5 · captura en la plataforma ----------
def captura_plataforma_xlsx():
    wb = Workbook()
    hoja_instrucciones(wb, "Captura en la plataforma · lista de verificación de la semana 5", [
        "Con el Blueprint firmado, captura en la plataforma en este orden: Estrategia (MEGA y LAE), Catálogo, Alcances, Usuarios y Owners.",
        "Marca cada renglón de «Lista» cuando quede capturado y revisado por una segunda persona. La hoja cuenta el avance sola.",
        "Si un indicador se calcula a partir de otros (por ejemplo, margen = EBITDA entre venta neta), defínelo como «Se calcula» en el Catálogo y no pidas captura manual.",
        "Antes de avisar al cliente, revisa «Pruebas de aceptación»: cada prueba se hace en la plataforma, no en el Excel.",
    ], [
        "MEGA y LAE están en Configuración → Estrategia, con el mismo texto del Blueprint firmado.",
        "Todo indicador del Blueprint existe en el Catálogo con LAE, fórmula, unidad y dirección.",
        "Todo indicador tiene al menos un alcance y un Owner con correo.",
        "Las cuatro pruebas de aceptación salieron bien.",
    ])
    cab = ["#", "Qué se captura", "Dónde (en la plataforma)", "Quién", "Hecho", "Revisado por", "Notas"]
    ej = [
        [1, "MEGA con número y fecha", "Configuración → Estrategia", "Consultor", "Sí", "Patricia Elizondo", "Texto idéntico al Blueprint"],
        [2, "Cuatro LAE con su descripción", "Configuración → Estrategia", "Consultor", "Sí", "Patricia Elizondo", ""],
        [3, "Unidades de negocio y alcances (Nacional, regiones, CEDIS)", "Configuración → Unidades y Alcances", "Consultor", "Sí", "Jorge Salinas", "Tres niveles"],
        [4, "Catálogo: 7 indicadores y 2 proyectos", "Configuración → Catálogo", "Consultor", "Sí", "Jorge Salinas", "Margen EBITDA definido como cálculo"],
        [5, "Metas en tres niveles de los indicadores corporativos", "Configuración → Catálogo", "Consultor", "Sí", "Patricia Elizondo", ""],
        [6, "Usuarios y roles (admin, líder, colaborador)", "Configuración → Usuarios", "Consultor", "Sí", "Ana Garza", "Invitaciones enviadas"],
        [7, "Owner por indicador y alcance", "Catálogo → Alcances del indicador", "Consultor", "No", "", "Falta Owner de NPS en Región Sur"],
        [8, "Relaciones de causa y efecto", "Mapa de alineación", "Consultor", "No", "", "Se captura tras validar con directivos"],
    ]
    cuentas = {"Sí": "Sí", "No": "No"}
    (w1, n1), (w2, n2) = par_hojas(wb, "Lista", "Ejemplo lista", "Captura en la plataforma · semana 5",
        "Empresa: ______ · Fecha: ______", "Grupo Andes · avance a mitad de semana",
        cab, ej, 12, [5, 52, 38, 14, 9, 20, 40], listas={"E": '"Sí,No"'}, editable_ej=())
    # numerar plantilla y poner qué-se-captura base
    base = ["MEGA con número y fecha", "LAE con su descripción", "Unidades de negocio y alcances", "Catálogo de indicadores y proyectos", "Metas en tres niveles", "Usuarios y roles", "Owner por indicador y alcance", "Relaciones de causa y efecto"]
    for i, b in enumerate(base):
        w1.cell(5 + i, 1, i + 1); w1.cell(5 + i, 2, b)
    for ws, n in ((w1, n1), (w2, n2)):
        r = 5 + n + 1
        ws.cell(r, 2, "Avance").font = Font(bold=True)
        c = ws.cell(r, 5, f'=IF(COUNTA(B5:B{4+n})=0,0,COUNTIF(E5:E{4+n},"Sí")/COUNTA(B5:B{4+n}))'); c.number_format = "0%"; c.font = Font(bold=True)
        ws.conditional_formatting.add(f"E{r}", CellIsRule(operator="equal", formula=["1"], fill=PatternFill("solid", fgColor="E4FAF2")))
    cabp = ["Prueba de aceptación", "Cómo se hace", "Resultado esperado", "Resultado", "Notas"]
    pruebas = [
        ["Un Owner puede capturar", "Entra como Owner y captura un valor de su indicador en Carga.", "El valor se guarda y aparece en el tablero.", "Pasó", ""],
        ["Un colaborador ve su Scorecard", "Entra como colaborador y abre Mi Scorecard.", "Ve sus elementos, pesos y metas.", "Pasó", ""],
        ["Un indicador calculado se calcula solo", "Captura el EBITDA y la venta neta; abre el margen.", "El margen aparece sin captura manual.", "Pasó", ""],
        ["Un indicador sin dato aparece como pendiente", "Deja un mes sin captura.", "Aparece «Pendiente», nunca cero.", "Pasó", ""],
    ]
    for nombre, rows, ed in (("Pruebas de aceptación", [[None] * 5 for _ in range(6)], True), ("Ejemplo pruebas", pruebas, False)):
        ws = wb.create_sheet(nombre); titulo_hoja(ws, "Pruebas de aceptación en la plataforma")
        tabla(ws, 4, cabp, rows, [38, 52, 40, 12, 30], editable_cols=range(1, 6) if ed else ())
        dv = DataValidation(type="list", formula1='"Pasó,No pasó"'); ws.add_data_validation(dv); dv.add("D5:D30")
        verde_rojo(ws, "D5:D30", '"Pasó"', '"No pasó"')
    wb.save(BASE / "04-execute" / "captura-en-plataforma.xlsx")


# ---------- 04 Execute · semana 11 · primera carga mensual ----------
def primera_carga_xlsx():
    wb = Workbook()
    hoja_instrucciones(wb, "Primera carga mensual acompañada · seguimiento", [
        "Un día antes de la carga, lista en «Seguimiento» cada indicador y alcance que debe capturarse, con su Owner. No incluyas los indicadores que se calculan solos.",
        "El día de la carga, acompaña a cada Owner en la plataforma (Carga de datos). Marca «Estado» como Cargado, Pendiente o Con duda.",
        "La celda de avance cuenta sola el porcentaje cargado. La meta de la semana 11 es 90 % o más.",
        "Registra en «Dudas y bloqueos» todo lo que frenó la carga: dato inexistente, fuente distinta, Owner equivocado. Cada una lleva responsable y fecha.",
        "Un dato faltante se deja como Pendiente. Nunca se captura cero para que el avance se vea mejor.",
    ], [
        "Al menos 90 % de los indicadores del mes están cargados.",
        "Cada dato pendiente tiene una razón y una fecha de carga.",
        "Cada duda o bloqueo tiene responsable y fecha.",
        "Los Owners saben dónde capturar sin ayuda para el siguiente mes.",
    ])
    cab = ["Indicador", "Alcance", "Owner", "Fuente del dato", "Estado", "Valor", "Fecha de carga", "Observación"]
    ej = [
        ["OTIF", "Nacional", "Jorge Salinas", "Reporte WMS", "Cargado", "94.2 %", "2026-09-03", ""],
        ["OTIF", "Región Norte", "Mariana Torres", "Reporte WMS", "Cargado", "93.1 %", "2026-09-03", ""],
        ["OTIF", "CEDIS Monterrey", "Diego Pérez", "Reporte WMS", "Cargado", "92.4 %", "2026-09-03", ""],
        ["Costo logístico / Venta", "Nacional", "Jorge Salinas", "Contabilidad", "Cargado", "6.2 %", "2026-09-04", ""],
        ["Venta neta", "Nacional", "Ana Garza", "ERP", "Cargado", "$58.0M", "2026-09-04", ""],
        ["EBITDA", "Nacional", "Patricia Elizondo", "Contabilidad", "Cargado", "$8.9M", "2026-09-05", ""],
        ["Rotación operativa", "Nacional", "Luis Ramírez", "Nómina", "Cargado", "3.1 %", "2026-09-04", ""],
        ["Venta a nuevas cuentas", "Nacional", "Ana Garza", "CRM", "Cargado", "$7.2M", "2026-09-05", "Valor estimado a mano; el CRM no marca antigüedad (ver duda 1)"],
        ["NPS de clientes", "Nacional", "Ana Garza", "Encuesta trimestral", "Pendiente", "", "", "Se mide trimestral; toca en septiembre"],
        ["Implementación WMS", "CEDIS Monterrey", "Diego Pérez", "Plan de proyecto", "Cargado", "80 %", "2026-09-05", ""],
    ]
    (w1, n1), (w2, n2) = par_hojas(wb, "Seguimiento", "Ejemplo seguimiento", "Primera carga mensual · seguimiento",
        "Empresa: ______ · Mes: ______", "Grupo Andes · primera carga (septiembre 2026)",
        cab, ej, 40, [26, 18, 20, 22, 12, 11, 14, 42], listas={"E": '"Cargado,Pendiente,Con duda"'}, editable_ej=())
    for ws, n in ((w1, n1), (w2, n2)):
        r = 5 + n + 1
        ws.cell(r, 4, "Avance de carga").font = Font(bold=True)
        c = ws.cell(r, 5, f'=IF(COUNTA(A5:A{4+n})=0,0,COUNTIF(E5:E{4+n},"Cargado")/COUNTA(A5:A{4+n}))'); c.number_format = "0%"; c.font = Font(bold=True)
        ws.cell(r, 6, f'=IF(E{r}>=0.9,"Meta lograda","Falta carga")')
        ws.conditional_formatting.add(f"E{r}", CellIsRule(operator="greaterThanOrEqual", formula=["0.9"], fill=PatternFill("solid", fgColor="E4FAF2")))
        ws.conditional_formatting.add(f"E{r}", CellIsRule(operator="lessThan", formula=["0.9"], fill=PatternFill("solid", fgColor="FDE2E3")))
        verde_rojo(ws, f"E5:E{4+n}", '"Cargado"', '"Con duda"')
    cabd = ["#", "Duda o bloqueo", "Indicador", "Responsable", "Fecha para resolver", "Estado"]
    ejd = [
        [1, "El CRM no distingue cuentas con menos de 12 meses.", "Venta a nuevas cuentas", "Ana Garza", "2026-09-19", "Abierto"],
        [2, "El OTIF de CEDIS Saltillo se calcula con otra definición de «completo».", "OTIF", "Jorge Salinas", "2026-09-12", "Abierto"],
    ]
    for nombre, rows, ed in (("Dudas y bloqueos", [[None] * 6 for _ in range(12)], True), ("Ejemplo dudas", ejd, False)):
        ws = wb.create_sheet(nombre); titulo_hoja(ws, "Dudas y bloqueos de la primera carga")
        tabla(ws, 4, cabd, rows, [5, 64, 26, 20, 18, 12], editable_cols=range(1, 7) if ed else ())
        dv = DataValidation(type="list", formula1='"Abierto,Resuelto"'); ws.add_data_validation(dv); dv.add("F5:F60")
    wb.save(BASE / "04-execute" / "primera-carga.xlsx")


# ---------- 04 Execute · semana 12 · primera WTM ----------
def wtm_docx():
    doc = Document()
    st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(11)
    h_docx(doc, "Primera WTM · preparación, agenda y minuta", 0)
    nota_docx(doc, "métis align · Consultant Toolkit v1.0 · Fase Execute · semana 12")
    h_docx(doc, "Instrucciones")
    for t in [
        "Tres días antes, genera el reporte preparado en la plataforma (Reportes) y envíalo al líder. Revisa la lista «Antes de la sesión».",
        "Conduce la sesión con la agenda de 90 minutos. El consultor facilita; el líder decide.",
        "Cada decisión y cada compromiso se anota con responsable y fecha. Si no tiene fecha, no es compromiso.",
        "Al terminar, captura la minuta en la plataforma (Sesiones) y envíala en las siguientes 24 horas.",
        "Cierra el proyecto con la lista de entrega al final del documento.",
    ]:
        doc.add_paragraph(t, style="List Number")
    h_docx(doc, "Criterio de terminado")
    for t in ["El reporte se leyó antes de la sesión.", "La sesión se dedicó a decidir y no a conciliar cifras.", "La minuta tiene al menos una decisión y los compromisos tienen responsable y fecha.", "La minuta está capturada en la plataforma.", "La siguiente WTM tiene fecha."]:
        doc.add_paragraph("☐ " + t)
    h_docx(doc, "1. Antes de la sesión")
    tabla_docx(doc, ["Revisión", "Qué debe estar listo", "Ejemplo Grupo Andes"], [
        ("Datos del mes", "Al menos 90 % cargado; lo faltante marcado como pendiente", "93 % cargado; falta NPS (trimestral)"),
        ("Desviaciones", "Indicadores en rojo con su causa conocida", "OTIF Norte 93.1 % contra meta de 95 %"),
        ("Proyectos", "Proyectos en riesgo con fecha y dueño", "Implementación WMS: 80 % contra plan de 85 %"),
        ("Compromisos", "Vencidos y por vencer", "Dos abiertos de la WTW del 14 de septiembre"),
        ("Invitados", "Quién debe estar y quién no", "Equipo natural de operaciones y comercial"),
    ])
    h_docx(doc, "2. Agenda de 90 minutos")
    tabla_docx(doc, ["Minutos", "Bloque", "Qué se hace"], [
        ("0–10", "Compromisos anteriores", "Se revisan los vencidos; cada uno se cierra, se mueve con fecha o se cancela"),
        ("10–35", "Indicadores en rojo", "Un indicador a la vez: causa, acción correctiva, responsable, fecha"),
        ("35–60", "Proyectos en riesgo", "Qué impide avanzar y quién lo desbloquea"),
        ("60–80", "Decisiones que requieren al líder", "Se decide en la sesión o se fija una fecha de decisión"),
        ("80–90", "Cierre", "Se leen en voz alta decisiones y compromisos; se fija la siguiente fecha"),
    ])
    h_docx(doc, "3. Minuta")
    nota_docx(doc, "Ejemplo · WTM septiembre 2026 · Líder: Jorge Salinas · Asistieron 7 de 8")
    tabla_docx(doc, ["Tipo", "Descripción", "Responsable", "Fecha"], [
        ("Decisión", "Rentar dos montacargas temporales para CEDIS Monterrey hasta que llegue el WMS.", "Jorge Salinas", "—"),
        ("Compromiso", "Presentar plan de recuperación de OTIF Norte.", "Mariana Torres", "2026-10-07"),
        ("Compromiso", "Unificar la definición de «pedido completo» en todos los CEDIS.", "Jorge Salinas", "2026-09-12"),
        ("Compromiso", "Resolver con el CRM la marca de antigüedad de cuentas.", "Ana Garza", "2026-09-19"),
    ])
    nota_docx(doc, "Minuta en blanco")
    tabla_docx(doc, ["Tipo", "Descripción", "Responsable", "Fecha"], [("", "", "", "") for _ in range(6)])
    h_docx(doc, "4. Entrega del proyecto (semana 12)")
    for t in ["Blueprint firmado.", "Catálogo y mapa completos en la plataforma.", "Scorecards aprobados.", "Calendario del año generado.", "Primera minuta capturada.", "Primera Strategic Review agendada antes de salir."]:
        doc.add_paragraph("☐ " + t)
    doc.save(BASE / "04-execute" / "primera-wtm.docx")


# ---------- 05 Evolve · revisión trimestral ----------
def revision_trimestral_xlsx():
    wb = Workbook()
    hoja_instrucciones(wb, "Strategic Review · hoja de revisión trimestral", [
        "Una semana antes, llena «Indicadores» con el resultado del trimestre (la plataforma lo muestra en Reportes). La hoja calcula el cumplimiento y el semáforo.",
        "Llena «Iniciativas» con el avance real contra el plan. La hoja marca En riesgo si el avance real va 10 puntos o más debajo del plan.",
        "Durante la sesión registra en «Decisiones» una decisión por cada indicador en rojo, cada iniciativa en riesgo y cada experimento del Growth Sprint: Continuar, Ajustar o Detener.",
        "Cierra con «Prioridades»: máximo tres prioridades del siguiente trimestre, cada una con dueño.",
        "Captura las decisiones en la plataforma (Decisiones) en las 24 horas siguientes.",
    ], [
        "Cada indicador en rojo tiene una decisión.",
        "Cada iniciativa en riesgo tiene una decisión.",
        "Las prioridades del siguiente trimestre son tres o menos y tienen dueño.",
        "Las decisiones están capturadas en la plataforma y el Growth Sprint se actualizó.",
    ])
    # Indicadores
    cab = ["Indicador", "LAE", "Dirección", "Mínima", "Satisfactoria", "Real del trimestre", "Cumplimiento", "Semáforo", "Causa / lectura"]
    ej = [
        ["Margen EBITDA", "Crecimiento rentable", "Sube", 11, 12, 12.4, "Sin presión de costos en el trimestre"],
        ["OTIF", "Excelencia operativa", "Sube", 92, 95, 93.5, "Norte y Monterrey por debajo de meta"],
        ["Costo logístico / Venta", "Excelencia operativa", "Baja", 6.5, 6.0, 6.3, "Flete spot por falta de montacargas"],
        ["NPS de clientes", "Experiencia del cliente", "Sube", 40, 50, 46, "Mejora desde 41"],
        ["Rotación operativa", "Talento y cultura", "Baja", 4, 3, 2.8, "Bono por permanencia funcionó"],
        ["Venta a nuevas cuentas (M$)", "Crecimiento rentable", "Sube", 8, 10, 7.2, "Dos cuentas grandes se firmaron en octubre"],
    ]
    filas_ej = [r[:6] + [None, None, r[6]] for r in ej]
    (w1, n1), (w2, n2) = par_hojas(wb, "Indicadores", "Ejemplo indicadores", "Indicadores del trimestre",
        "Empresa: ______ · Trimestre: ______", "Grupo Andes · Q3 2026",
        cab, filas_ej, 12, [28, 24, 11, 10, 14, 17, 14, 12, 44], listas={"C": '"Sube,Baja"'}, editable_ej=(6, 9))
    for ws, n in ((w1, n1), (w2, n2)):
        for i in range(n):
            r = 5 + i
            ws.cell(r, 7, f'=IF(OR(F{r}="",E{r}=""),"",MAX(0,MIN(1.2,IF(C{r}="Sube",IF(E{r}=0,1,F{r}/E{r}),IF(F{r}=0,1.2,E{r}/F{r})))))').number_format = "0%"
            ws.cell(r, 8, f'=IF(F{r}="","",IF(C{r}="Sube",IF(F{r}>=E{r},"Verde",IF(F{r}>=D{r},"Amarillo","Rojo")),IF(F{r}<=E{r},"Verde",IF(F{r}<=D{r},"Amarillo","Rojo"))))')
        rng = f"H5:H{4+n}"
        ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Verde"'], fill=PatternFill("solid", fgColor="E4FAF2")))
        ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Amarillo"'], fill=PatternFill("solid", fgColor="FFF3D6")))
        ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Rojo"'], fill=PatternFill("solid", fgColor="FDE2E3")))
    # Iniciativas
    cabi = ["Iniciativa", "LAE", "Dueño", "Fecha fin", "Avance plan %", "Avance real %", "Estado", "Qué se necesita"]
    eji = [
        ["Implementación WMS", "Excelencia operativa", "Gerente de sistemas", "2027-06-30", 55, 44, None, "Dos servidores y un analista de tiempo completo"],
        ["Portal de clientes", "Experiencia del cliente", "Directora de servicio", "2026-11-30", 70, 72, None, ""],
        ["Plan de cuentas top 50", "Crecimiento rentable", "Luis Ramírez", "2027-03-31", 40, 25, None, "Priorizar visitas del equipo comercial"],
    ]
    (w3, n3), (w4, n4) = par_hojas(wb, "Iniciativas", "Ejemplo iniciativas", "Iniciativas y proyectos",
        "Empresa: ______ · Trimestre: ______", "Grupo Andes · Q3 2026", cabi, eji, 10, [28, 24, 22, 13, 14, 14, 12, 44], editable_ej=(5, 6, 8))
    for ws, n in ((w3, n3), (w4, n4)):
        for i in range(n):
            r = 5 + i
            ws.cell(r, 7, f'=IF(OR(E{r}="",F{r}=""),"",IF(F{r}<=E{r}-10,"En riesgo","En curso"))')
        ws.conditional_formatting.add(f"G5:G{4+n}", CellIsRule(operator="equal", formula=['"En riesgo"'], fill=PatternFill("solid", fgColor="FDE2E3")))
    # Decisiones
    cabd = ["#", "Sobre qué", "Decisión", "Qué se decide", "Responsable", "Fecha", "Estado"]
    ejd = [
        [1, "OTIF", "Ajustar", "Unificar la definición de pedido completo y publicar el OTIF nacional con una sola fuente.", "Jorge Salinas", "2026-10-31", "Abierto"],
        [2, "Implementación WMS", "Ajustar", "Aprobar dos servidores y mover un analista de tiempo completo.", "Patricia Elizondo", "2026-10-15", "Abierto"],
        [3, "Venta a nuevas cuentas y plan de cuentas top 50", "Continuar", "Mantener meta; el equipo comercial agenda las 25 visitas pendientes.", "Luis Ramírez", "2026-11-30", "Abierto"],
        [4, "Apertura en Saltillo", "Detener", "Pausar la apertura y mover presupuesto al portal de clientes.", "Patricia Elizondo", "2026-10-15", "Abierto"],
    ]
    for nombre, rows, ed in (("Decisiones", [[None] * 7 for _ in range(12)], True), ("Ejemplo decisiones", ejd, False)):
        ws = wb.create_sheet(nombre); titulo_hoja(ws, "Decisiones de la Strategic Review")
        tabla(ws, 4, cabd, rows, [5, 28, 13, 64, 20, 13, 12], editable_cols=range(1, 8) if ed else ())
        dv = DataValidation(type="list", formula1='"Continuar,Ajustar,Detener,Nueva"'); ws.add_data_validation(dv); dv.add("C5:C60")
        dv2 = DataValidation(type="list", formula1='"Abierto,Cumplido,Vencido"'); ws.add_data_validation(dv2); dv2.add("G5:G60")
    # Prioridades
    cabp = ["#", "Prioridad del siguiente trimestre", "LAE", "Dueño", "Cómo sabremos que se logró"]
    ejp = [
        [1, "Cerrar la brecha de OTIF en Norte y Monterrey", "Excelencia operativa", "Jorge Salinas", "OTIF nacional de 95 % en diciembre"],
        [2, "Llegar a 10 cuentas nuevas grandes", "Crecimiento rentable", "Ana Garza", "Venta a nuevas cuentas de $10M al mes"],
        [3, "Lanzar la primera fase del portal de clientes", "Experiencia del cliente", "Directora de servicio", "Portal en producción con 20 clientes"],
    ]
    for nombre, rows, ed in (("Prioridades", [[None] * 5 for _ in range(3)], True), ("Ejemplo prioridades", ejp, False)):
        ws = wb.create_sheet(nombre); titulo_hoja(ws, "Máximo tres prioridades")
        tabla(ws, 4, cabp, rows, [5, 52, 26, 22, 50], editable_cols=range(1, 6) if ed else ())
    wb.save(BASE / "05-evolve" / "revision-trimestral.xlsx")


# ---------- 05 Evolve · presentación de la Strategic Review ----------
def strategic_review_pptx():
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)

    def slide(titulo, cuerpo, eyebrow="STRATEGIC REVIEW"):
        s = prs.slides.add_slide(prs.slide_layouts[6])
        bg = s.background.fill; bg.solid(); bg.fore_color.rgb = PRGB(0xFF, 0xFF, 0xFF)
        tb = s.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(11.5), Inches(0.4)).text_frame
        tb.text = eyebrow; p = tb.paragraphs[0]; p.font.size = PPt(12); p.font.color.rgb = PRGB(0x4F, 0x3F, 0xE0); p.font.bold = True
        tb = s.shapes.add_textbox(Inches(0.8), Inches(1.0), Inches(11.5), Inches(1.2)).text_frame
        tb.word_wrap = True; tb.text = titulo; p = tb.paragraphs[0]; p.font.size = PPt(32); p.font.color.rgb = PRGB(0x17, 0x1A, 0x3A)
        tb = s.shapes.add_textbox(Inches(0.8), Inches(2.5), Inches(11.5), Inches(4.5)).text_frame
        tb.word_wrap = True
        for i, line in enumerate(cuerpo):
            p = tb.paragraphs[0] if i == 0 else tb.add_paragraph()
            p.text = line; p.font.size = PPt(18); p.font.color.rgb = PRGB(0x33, 0x36, 0x55); p.space_after = PPt(10)

    slide("Instrucciones de esta plantilla", [
        "1. Llena revision-trimestral.xlsx una semana antes y pega aquí los resultados (diapositivas 3 a 7).",
        "2. La sesión es de 2 a 3 horas con el equipo directivo. No se presenta todo: solo lo que requiere decisión.",
        "3. Cada diapositiva termina con una pregunta de decisión, no con una conclusión.",
        "4. Reemplaza el ejemplo de Grupo Andes con los datos del cliente.",
        "Criterio de terminado: decisiones registradas, tres prioridades o menos con dueño y fecha de la siguiente revisión.",
    ], "CÓMO SE USA")
    slide("Grupo Andes · Strategic Review Q3 2026", ["Equipo directivo · 2 horas y 30 minutos.", "Objetivo: decidir qué continúa, qué se ajusta y qué se detiene."])
    slide("Cómo vamos contra la MEGA", [
        "MEGA: ser el distribuidor #1 del norte de México y llegar a $300M de EBITDA en 2032.",
        "Margen EBITDA 12.4 % (meta 12 %) · OTIF 93.5 % (meta 95 %) · NPS 46 (meta 50).",
        "Pregunta de decisión: ¿seguimos la ruta de este año o cambiamos de énfasis?",
    ])
    slide("Indicadores en rojo y amarillo", [
        "OTIF: 93.5 %, entre la mínima y la satisfactoria. Norte y Monterrey explican la brecha.",
        "Venta a nuevas cuentas: $7.2M contra $10M; dos cuentas grandes se firmaron en octubre.",
        "Pregunta de decisión: ¿qué acción correctiva aprobamos y quién responde?",
    ])
    slide("Iniciativas en riesgo", [
        "Implementación WMS: 44 % real contra 55 % de plan. Requiere dos servidores y un analista.",
        "Plan de cuentas top 50: 25 % real contra 40 % de plan.",
        "Pregunta de decisión: ¿damos los recursos o movemos la fecha?",
    ])
    slide("Growth Sprint · resultados de experimentos", [
        "Control de descuentos: margen bruto de 18.0 % a 18.4 %. Decisión propuesta: escalar.",
        "Ruta nocturna: OTIF de la zona de 93 % a 95 %. Decisión propuesta: ajustar y repetir un trimestre.",
        "Pregunta de decisión: ¿escalamos, ajustamos o detenemos cada experimento?",
    ])
    slide("Decisiones de hoy", [
        "Ajustar: unificar la definición de pedido completo en todos los CEDIS.",
        "Ajustar: aprobar los recursos del WMS.",
        "Detener: apertura en Saltillo; presupuesto al portal de clientes.",
    ])
    slide("Tres prioridades del siguiente trimestre", [
        "1. Cerrar la brecha de OTIF en Norte y Monterrey.",
        "2. Llegar a 10 cuentas nuevas grandes.",
        "3. Primera fase del portal de clientes.",
        "Siguiente Strategic Review: primer día hábil del trimestre siguiente.",
    ])
    prs.save(BASE / "05-evolve" / "strategic-review.pptx")


# ---------- 05 Evolve · Strategy Review anual ----------
def strategy_review_docx():
    doc = Document()
    st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(11)
    h_docx(doc, "Strategy Review anual · guía de sesión y acta", 0)
    nota_docx(doc, "métis align · Consultant Toolkit v1.0 · Fase Evolve · una vez al año")
    h_docx(doc, "Instrucciones")
    for t in [
        "Se hace el primer día hábil de noviembre, con la dirección y el equipo directivo, en uno o dos días.",
        "Antes: reúne las cuatro Strategic Review del año, el cierre de los scorecards y el presupuesto del año siguiente.",
        "Durante: revisa MEGA y LAE, decide qué cambia, fija metas del año siguiente en tres niveles y cierra el presupuesto.",
        "Después: actualiza el catálogo, las metas y los scorecards en la plataforma antes del primero de enero.",
    ]:
        doc.add_paragraph(t, style="List Number")
    h_docx(doc, "Criterio de terminado")
    for t in ["La MEGA se confirmó o se modificó por escrito.", "Cada LAE se mantiene, cambia o se retira con una razón.", "Las metas del año siguiente están en tres niveles y alineadas con el presupuesto.", "Hay una lista de renuncias actualizada.", "Acta firmada por el director general y capturada en la plataforma."]:
        doc.add_paragraph("☐ " + t)
    h_docx(doc, "1. Agenda de dos días")
    tabla_docx(doc, ["Bloque", "Qué se hace", "Resultado"], [
        ("Día 1 · mañana", "Balance del año: MEGA, LAE, cumplimiento de los scorecards", "Lectura compartida de lo que funcionó y lo que no"),
        ("Día 1 · tarde", "Mercado, clientes y competencia; resultado de los Growth Sprint del año", "Oportunidades y amenazas priorizadas"),
        ("Día 2 · mañana", "Decisiones estratégicas: qué cambia en LAE, indicadores e iniciativas; renuncias", "Blueprint actualizado"),
        ("Día 2 · tarde", "Metas del año siguiente y presupuesto; calendario de cadencia", "Metas en tres niveles y presupuesto cerrado"),
    ])
    h_docx(doc, "2. Acta · ejemplo Grupo Andes 2026")
    tabla_docx(doc, ["Tema", "Decisión", "Responsable"], [
        ("MEGA", "Se mantiene: distribuidor #1 del norte y $300M de EBITDA en 2032.", "Patricia Elizondo"),
        ("LAE", "Se mantienen las cuatro. Experiencia del cliente sube de prioridad por el portal.", "Patricia Elizondo"),
        ("Metas 2027", "OTIF satisfactoria de 96 %; Margen EBITDA de 12.5 %; NPS de 55.", "Jorge Salinas"),
        ("Renuncias", "Se agrega: pedidos con entrega fuera del horario pactado sin cargo.", "Ana Garza"),
        ("Presupuesto", "Se aprueban $6M para WMS y portal; se congela apertura de plazas nuevas.", "Patricia Elizondo"),
    ])
    h_docx(doc, "3. Acta en blanco")
    tabla_docx(doc, ["Tema", "Decisión", "Responsable"], [("", "", "") for _ in range(6)])
    h_docx(doc, "4. Después de la sesión")
    for t in ["Actualizar el catálogo y las metas en la plataforma.", "Abrir los scorecards del año siguiente.", "Generar el calendario de cadencia del año siguiente.", "Agendar las cuatro Strategic Review."]:
        doc.add_paragraph("☐ " + t)
    h_docx(doc, "Firma")
    doc.add_paragraph("Director general: ______________________    Fecha: ____________")
    doc.save(BASE / "05-evolve" / "strategy-review-anual.docx")


if __name__ == "__main__":
    for d in ("01-discover", "02-design", "03-align", "04-execute", "05-evolve"):
        (BASE / d).mkdir(exist_ok=True)
    index_xlsx(); discover_pptx(); blueprint_docx(); catalogo_xlsx(); scorecard_xlsx(); cadencia_xlsx(); growth_xlsx()
    captura_plataforma_xlsx(); primera_carga_xlsx(); wtm_docx()
    revision_trimestral_xlsx(); strategic_review_pptx(); strategy_review_docx()
    print("ok")
