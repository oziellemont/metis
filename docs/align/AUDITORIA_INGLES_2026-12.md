# Auditoría lingüística del inglés — mêtis align (diciembre 2026)

Estándar aplicado: inglés corporativo estadounidense, estilo editorial de firmas de estrategia (McKinsey, Bain, BCG, Strategy&) y plataformas de ejecución (Cascade, WorkBoard, Quantive, Asana). Referencias normativas internas: `METIS_ALIGN_LANGUAGE_GUIDELINES.md` y `METIS_ALIGN_TERMINOLOGY.md`.

## 1. Resumen ejecutivo

**Alcance revisado e implementado:** el sitio público en inglés (`/en`, `/en/solutions`, `/en/platform`, `/en/contact`), el mêtis Alignment Index en inglés (`/en/alignment-index`: 5 dimensiones, 20 preguntas con 80 opciones, 4 niveles, recomendaciones por brecha, pantalla de resultados y PDF que se imprime desde el navegador), el encabezado, el pie de página, el formulario de contacto, la animación del hero, la ruta de implementación y los metadatos SEO y sociales de cada página en inglés.

**Cifras (aproximadas, por diff):** se revisaron unas 600 cadenas en inglés del sitio público y del Índice y se reescribieron unas 500 (frases completas, viñetas, etiquetas, opciones, alt y aria). La mayor parte de lo que se conservó son etiquetas cortas que ya eran correctas (Strategy, Objectives, People, Back, Next, Name, Company, Industry, City, nombres de planes y precios).

**Clasificación de los hallazgos:**
- Incorrecto o calco del español: big goal, lines of action, management rhythm, monthly close, accountable person, variable pay, follow-up sessions, employee/collaborator con el sentido de «colaborador», minimum/outstanding goals, Write to us, I have a code.
- Poco natural: «Strategy that turns into growth», «The problem is it doesn’t cascade», «Everyone knows what their work contributes to», «Pricing that grows with you».
- Inconsistente: Alignment Index, Index y Diagnostic se mezclaban; lo mismo pasaba con metrics y KPIs, rhythm y cadence, session y review, y Quote y Custom quote.
- Faltante: había metadatos en inglés incompletos, porque las keywords y el twitter:title salían en español.
- Ambiguo: «Performance and consequences».

**Inconsistencias de terminología resueltas:** 14. La lista completa está en la sección 3.

**Archivos modificados:**
- 14 de código: `contenido.ts`, `idioma.ts`, `Encabezado.tsx`, `Pie.tsx`, `FormularioContacto.tsx`, `paginas/Inicio.tsx`, `paginas/Soluciones.tsx`, `paginas/Plataforma.tsx`, `paginas/Contacto.tsx`, `HeroStory.tsx`, `RutaImplementacion.tsx`, `IndiceWizard.tsx`, `lib/indice/questions.en.ts` y `app/en/alignment-index/page.tsx`.
- 1 de pruebas: `lib/contacto.test.ts`.
- 3 documentos nuevos: esta auditoría, la guía editorial y el glosario.

**Qué no se tocó:**
- Ningún texto en español.
- Ningún precio ni lógica de cobro.
- El algoritmo de calificación del Índice. La calificación sigue calculándose con `questions.ts`; `questions.en.ts` sólo aporta el texto.
- El diseño.
- No se agregaron funciones nuevas ni se prometen funciones inexistentes.

**Pruebas automáticas nuevas** (en el bloque «inglés con estándar editorial»):
- Ninguna de las traducciones literales prohibidas aparece en los bloques `en:`.
- Los titulares prioritarios aprobados están presentes.
- Todas las páginas en inglés usan `metaEn`.
- Los nombres de planes y los precios en MXN siguen intactos.
- Los documentos de referencia existen.

**QA visual:** se hizo en escritorio (1440 px), tableta (820 px) y móvil (390 px). No hubo desbordamiento horizontal, ni textos cortados, ni español filtrado en las páginas en inglés, ni errores de consola. El flujo completo del Índice en inglés funciona hasta el resultado. Las páginas en español no presentan regresiones.

## 2. Tabla de cambios

| Página o módulo | Texto anterior | Texto corregido | Motivo | Estado |
|---|---|---|---|---|
| Inicio · hero | Strategy that turns into **growth.** | Turning strategy into **growth.** | Poco natural; texto aprobado | Implementado |
| Inicio · hero | We design the strategy with you, bring it into every person’s work and sustain the rhythm that turns it into results, month after month. | We work with you to define your strategy, embed it across your organization, and establish the management cadence that turns it into measurable results. | Calco; texto aprobado | Implementado |
| Inicio · botón | Measure your Alignment Index | Measure your alignment | Texto aprobado | Implementado |
| Inicio · problema | A company that grows without a shared strategy ends up pulling in different directions. | When a company grows without a shared strategy, its teams end up pulling in different directions. | Poco natural | Implementado |
| Inicio · problema | …and the annual plan stays in a drawer. | …and the annual plan ends up on a shelf. | Modismo español | Implementado |
| Inicio · reto | The strategy exists. The problem is it doesn’t cascade. | The strategy is there. The challenge is execution. | Poco natural; texto aprobado | Implementado |
| Inicio · reto | …what each employee does on Monday morning drift apart. | …the gap widens between the board’s vision and what each team member does on Monday morning. | Sintaxis forzada | Implementado |
| Inicio · áreas | Three practices, one goal: a strategy that gets delivered. | Three practices. One goal: turning strategy into results. | Texto aprobado | Implementado |
| Inicio · formas | Two ways to work together | Two ways to work with us | Texto aprobado | Implementado |
| Inicio · formas | Expert judgment to decide. Technology to sustain it. | Expert guidance for better decisions. Technology to sustain execution. | Texto aprobado | Implementado |
| Inicio · consultoría | We design and guide the strategy | We design your strategy and guide its execution | Ambiguo | Implementado |
| Inicio · plataforma | Strategy, alive in the day-to-day | Bringing strategy to life every day | Texto aprobado | Implementado |
| Inicio · plataforma | Objectives, metrics, individual scorecards and follow-up sessions… one person accountable for every number. | Objectives, KPIs, individual scorecards, and performance reviews in one platform, with a single source of truth and one owner for… | Glosario (follow-up sessions, accountable person) | Implementado |
| Inicio · Índice | How aligned is your company with its strategy? | How aligned is your organization with its strategy? | Glosario | Implementado |
| Inicio · Índice | Measure my alignment | Measure your alignment | Consistencia | Implementado |
| Inicio · cierre | Let’s talk about where you want to take your company. | Let’s talk about where you want to take your business. | Texto aprobado | Implementado |
| Inicio · cierre | Write to us | Contact us | Calco de «Escríbenos» | Implementado |
| Plataforma · hero | Strategy, in the work **of every person.** | Connect your strategy **to the people who make it happen.** | Texto aprobado (peso regular + negrita) | Implementado |
| Plataforma · hero | Objectives, metrics, scorecards and follow-up sessions connected in one place, so the whole company pulls in the same direction. | Connect objectives, KPIs, scorecards, and performance reviews in one platform to align your entire organization around a shared strategy. | Texto aprobado | Implementado |
| Plataforma · botón | See pricing | View pricing | Texto aprobado | Implementado |
| Plataforma · cómo funciona | One thread, from strategy to results. | One connected journey from strategy to results. | Poco natural | Implementado |
| Plataforma · vista | Everyone knows what their work contributes to. | Everyone understands how their work contributes to the bigger picture. | Sintaxis forzada | Implementado |
| Plataforma · módulos | Everything your strategy management needs, connected. | Everything you need to manage and execute your strategy, connected. | Poco natural | Implementado |
| Plataforma · precios | Pricing that grows with you. | Pricing that scales with your business. | Estándar SaaS | Implementado |
| Plataforma · precios | MXN per employee with a scorecard per month, annual plan | MXN per employee with a scorecard, per month, billed annually | Estándar SaaS | Implementado |
| Plataforma · precios | Initial setup: | One-time setup fee: | Estándar SaaS | Implementado |
| Plataforma · precios | Quote | Custom quote | Ambiguo | Implementado |
| Plataforma · nota | Prices… before VAT… The initial setup is 100% credited… | Prices… excluding VAT… The setup fee is fully credited… | Estándar financiero | Implementado |
| Plataforma · cierre | Let’s talk about your company | Talk to our team | CTA estándar | Implementado |
| Plataforma · pasos | The big goal and its lines of action. | Your strategic ambition and priorities. | Calco (MEGA, líneas de acción) | Implementado |
| Plataforma · pasos | Monthly close and decisions in every session. | Monthly performance reviews and decisions at every meeting. | Calco (cierre mensual) | Implementado |
| Plataforma · principios | One number, one source | One metric. One owner. | Glosario | Implementado |
| Plataforma · principios | Private by design | Privacy by design | Término establecido | Implementado |
| Soluciones · hero | Strategy that turns into decisions and results. | Strategy that drives decisions and delivers results. | Texto aprobado | Implementado |
| Soluciones · enfoque | A proven method, adapted to your company. | A proven methodology, tailored to your organization. | Texto aprobado | Implementado |
| Soluciones · implementación | From strategy to the first monthly close in twelve weeks. | From strategy to your first monthly performance review in twelve weeks. | Glosario | Implementado |
| Soluciones · continuo | Ongoing partnership | Ongoing strategic advisory | Texto aprobado | Implementado |
| Áreas · Strategy | A clear strategy, chosen and written down. | A clear, deliberate, and well-defined strategy. | Poco natural | Implementado |
| Áreas · Strategy | Long-term big goal and purpose | Long-term strategic ambition and purpose | Calco (MEGA) | Implementado |
| Áreas · Strategy | Strategic architecture: lines of action, objectives and initiatives | Strategic architecture: priorities, objectives, and initiatives | Calco | Implementado |
| Áreas · Strategy | Annual planning connected to the budget | Annual planning aligned with budgeting | Poco natural | Implementado |
| Áreas · Alignment | Strategy, in every person’s work. | Strategy, embedded in every role. | Poco natural | Implementado |
| Áreas · Alignment | Metric design with one accountable person and one source | KPI design with one owner and a single source of truth | Glosario | Implementado |
| Áreas · Alignment | Scorecards with minimum, target and outstanding goals | Scorecards with threshold, target, and stretch goals | Glosario | Implementado |
| Áreas · Alignment | Variable pay linked to the strategy | Strategy-linked incentive compensation | Glosario | Implementado |
| Áreas · Alignment | Governance of metrics and the monthly close | KPI governance and monthly performance reporting | Calco | Implementado |
| Áreas · Growth | Growth that holds month after month. | Sustainable growth, month after month. | Poco natural | Implementado |
| Áreas · Growth | A fractional strategist at your leadership table | A fractional strategy advisor on your leadership team | Poco natural | Implementado |
| Áreas · Growth | Management rhythm: weekly and monthly sessions | Management cadence: weekly progress reviews and monthly performance reviews | Glosario | Implementado |
| Retos | Disconnected goals / One number, five versions / Performance by perception | Misaligned objectives / One metric, five versions of the truth / Performance assessed by perception rather than data | Poco natural | Implementado |
| Módulos | Strategy and cascade / Individual scorecards / One number, one source / Management rhythm / Connected compensation | Strategy and execution / Individual performance scorecards / One metric. One owner. / Management cadence / Strategy-linked compensation | Glosario | Implementado |
| Encabezado | Already a client? Sign in to your platform | Already a client? Log in to the platform | Consistencia con «Client login» | Implementado |
| Encabezado · aria | Main | Main navigation / Mobile navigation | Accesibilidad | Implementado |
| Pie | Strategy, Strategic Alignment & Growth consulting, with our own platform so the strategy reaches every person’s work. | Strategy, strategic alignment, and growth consulting, backed by our own platform to connect your strategy to the people who make it happen. | Mayúsculas y calco | Implementado |
| Pie | I have a code | I have an invite code | Ambiguo | Implementado |
| Contacto · formulario | We received your message. / We’ll reply within two business days to the email you shared. | Your message has been received. / We’ll respond within two business days at the email address you provided. | Registro corporativo | Implementado |
| Contacto · formulario | Number of employees | Company size | Estándar de formularios B2B | Implementado |
| Contacto · página | (sin variante para el Índice) | Let’s review your Alignment Index. / Let’s talk about your business. | Texto aprobado | Implementado |
| Índice · etiqueta | Alignment Index | mêtis Alignment Index | Nombre oficial del producto | Implementado |
| Índice · datos | Free / no commitment | Free / no obligation | Modismo | Implementado |
| Índice · sección | What it measures | What we measure | Texto aprobado | Implementado |
| Índice · dimensión 2 | Cascade and accountability | Strategy cascading and accountability | Glosario | Implementado |
| Índice · dimensión 3 | One number, one source | Single source of truth | Glosario | Implementado |
| Índice · dimensión 4 | Management rhythm | Management cadence | Glosario | Implementado |
| Índice · dimensión 5 | Performance and consequences | Performance and accountability | Ambiguo | Implementado |
| Índice · pregunta 1 | Does the company have a big, ambitious 5–10 year goal that is written down, measurable and dated? | Does the organization have a long-term strategic ambition (an ambitious 5–10 year goal) that is written down, measurable, and time-bound? | Calco (MEGA) | Implementado |
| Índice · pregunta 2 | Is that big goal translated into 3 to 5 strategic lines of action specific to the business…? | Is that ambition broken down into 3 to 5 business-specific strategic priorities…? | Calco | Implementado |
| Índice · preguntas 3 a 20 | Varias (metrics, accountable person, monthly close, bonus, sessions) | KPIs, owner, monthly performance review, incentive compensation, performance reviews | Glosario | Implementado |
| Índice · lead | Role / CEO, Strategy, Planning… | Job title / CEO, Head of Strategy, Planning Director… | Estándar de formularios | Implementado |
| Índice · resultado | Book a free review | Schedule a complimentary review | Registro corporativo | Implementado |
| Índice · resultado | Where you are strong and where the gap opens. | Where you are strong, and where the gaps are. | Poco natural | Implementado |
| Índice · resultado | Your index is N points above the benchmark. | Your score is N points above the benchmark. | Consistencia | Implementado |
| Índice · niveles | (cuatro niveles anteriores) | Aligned and in rhythm / Aligned, but effort-intensive / Building the foundation / Disconnected | Glosario | Implementado |
| Hero animado | (rótulos de la animación) | Strategic ambition · #1 in Northern Mexico by 2032 / Owner: Diego / Stretch · Target · Threshold / September performance review | Glosario | Implementado |
| Metadatos EN | keywords y twitter:title en español | Metadatos completos en inglés (`metaEn`) | Faltante | Implementado |

## 3. Inconsistencias de terminología resueltas

1. big goal → strategic ambition
2. lines of action → strategic priorities
3. metrics → KPIs, cuando se refiere a indicadores formales
4. management rhythm → management cadence
5. follow-up / monthly sessions → performance reviews
6. monthly close → monthly performance review / reporting
7. accountable person → owner
8. one number, one source → single source of truth / One metric. One owner.
9. minimum / outstanding → threshold / stretch
10. variable pay / bonus → incentive compensation
11. employees / collaborators (sentido de «colaborador») → team members
12. area → department
13. Alignment Index / Index / Diagnostic → mêtis Alignment Index (nombre oficial)
14. Quote → Custom quote

## 4. Módulos pendientes (NO revisados ni implementados)

No se marca como terminado nada que no se haya revisado.

| Módulo | Situación | Estado |
|---|---|---|
| Plataforma de clientes (`src/app/(app)/*`: tablero, objetivos, KPIs, scorecards, sesiones, compensación, administración) | Sólo existe en español y no tiene arquitectura de idiomas. Son unos 50 archivos y unas 900 cadenas. | Pendiente |
| Inicio de sesión, `entrar`, `unirme` | Sólo en español | Pendiente |
| Aviso de privacidad y términos (`legal`) | Sólo en español; la traducción legal requiere revisión jurídica | Pendiente |
| Correos de la plataforma | Sólo en español | Pendiente |
| mêtis Academy (contenido de lecciones) | Sólo en español | Pendiente |

Para la plataforma se recomienda un proyecto aparte de internacionalización con estos elementos:
- Diccionarios por idioma (`messages/es.json` y `messages/en.json`) y una librería del tipo next-intl.
- La preferencia de idioma guardada por usuario.
- Formatos de fecha, número y moneda según el idioma.
- Una prueba que impida cadenas visibles sin traducir.

El glosario de `METIS_ALIGN_TERMINOLOGY.md` ya sirve como base para ese proyecto.

## 5. Limitaciones

- No hubo revisión de un hablante nativo. Se recomienda una lectura final por un editor nativo de EE. UU. antes de campañas en inglés.
- El Índice no envía correos automáticos al visitante. El PDF se imprime desde el navegador y ya sale con el texto en inglés.
- El correo interno de contacto llega a mêtis en español con un marcador de idioma. Es intencional.
- El HTML que entrega el servidor declara `lang="es-MX"` y el idioma se corrige en el navegador al cargar las páginas en inglés. Los metadatos SEO sí salen en inglés desde el servidor.
- Las respuestas guardadas del formulario y del Índice conservan sus valores internos en español para no alterar reportes ni la calificación.

## 6. Tagline (aprobado e implementado)

> **Strategy by design. Alignment by people. Growth by execution.**

La frase sigue la estructura de las tres áreas de práctica (Strategy, Strategic Alignment, Growth) y funciona como firma de marca. Opciones de uso propuestas:

1. En el pie de página, como firma de marca. Implementado: aparece en inglés tanto en la versión en inglés como en la versión en español (decisión de Oziel), y el pie ya no lleva la descripción de la firma.
2. En el cierre de la página de Soluciones, antes del botón de propuesta.
3. En presentaciones, propuestas y firmas de correo, fuera del sitio.

No se recomienda usarla en el hero, porque competiría con el titular aprobado «Turning strategy into growth.».

**Decisión:** Oziel aprobó la opción 1. La frase se muestra solo en el pie de página de las páginas en inglés, debajo de la descripción de la firma. El pie en español no cambia.
