---
titulo: Presentaciones
destacado: métis.
subtitulo: Un solo motor para el pitch comercial, los entregables de consultoría y las sesiones de gestión.
etiqueta: Diseño de producto · Propuesta
portada: cumbres-rosa
cierre: cumbre-noche
version: Versión 0.5 · D3: edición, aprobación y compartir
---

Este documento propone cómo agregar a métis una capacidad de presentaciones que sirva para todo el ciclo: el primer pitch a un prospecto, la propuesta comercial, la presentación de cada etapa del encargo y el cierre ante el director general. Antes de proponer revisé el motor de presentaciones que ya usan las sesiones, el sitio metisalign.mx y la plantilla de documentos oficiales. La idea central es no construir una herramienta nueva, sino extender lo que ya existe.

<div class="nota">Estado: D1 en producción, D2 construida (migración 0035, sección 6 ter) D3 construida (migración 0036, sección 6 quater) y D4 construida (requiere correr la migración 0038; ver sección 6 quinquies). Las nueve láminas de ejemplo de la sección 5 son una muestra visual con datos ficticios, hecha fuera de la aplicación. D4 usa la infraestructura de IA de la fase P2 (migración 0037: autorización por empresa, topes y bitácora).</div>

## 1. Lo que ya tenemos y se reutiliza

| Pieza | Dónde está hoy | Qué se aprovecha |
|---|---|---|
| Motor de presentación de sesiones | components/sessions/ReviewDeck.tsx (WTM, Strategic Review, Strategy Review) y WtwDeck.tsx (WTW) | Pantalla completa, barra superior con logo, contador y salir; avance con flechas y teclado; pastillas por lámina; transición entre láminas; tres tonos (portada con foto, blanca, violeta) |
| Piezas de lámina | Kicker, Stat y Row en WtwDeck; Trend, Legend y ElementSlide en ReviewDeck | Encabezado numerado, cifra grande, filas, tendencias y leyendas con la marca |
| Láminas armadas con datos reales | useDeck.ts y useReviewElements.ts | El patrón correcto: los datos salen de la plataforma y se calculan con reglas fijas, no se escriben a mano |
| Textos oficiales | components/site/sitio/contenido.ts (ES y EN) | Las tres prácticas, el enfoque, los retos, las seis capacidades de Growth, los módulos y la firma. Es la fuente del deck corporativo |
| Alignment Index | lib/indice/questions.ts | Las 5 dimensiones con sus colores, las 21 preguntas, los niveles y el cálculo |
| Datos del encargo | Tablas cw_ de la migración 0032 y lib/consulting/rules.ts | Índice consolidado, hallazgos con evidencia, Blueprint aprobado, oportunidades y experimentos con base, meta y resultado |
| Versiones y aprobación | cw_versions y cw_reviews | Una versión enviada queda congelada con su fotografía de datos; el cliente aprueba o pide cambios; todo queda auditado |
| Lenguaje visual | Sitio público y docs/sos/diseno/render.py | Poppins, azul noche, violeta, mucho blanco, fotos de paisaje con velo, PDF con portada y cierre |
| Fotos y logos | app/public/sitio y app/public/brand | Seis fotos de paisaje y las versiones del logo |

**Lo que falta.** No hay un modelo de lámina genérico ni presentaciones guardadas; las láminas de sesiones están escritas en código para cada sesión. No se pueden editar textos ni reordenar. El PDF de hoy es la impresión del navegador. Los leads del Índice público sólo los puede leer el servidor, no la Consola. Y no hay infraestructura de IA.

## 2. Un solo motor {: .salto}

Se crea un motor único de presentaciones que usan las tres familias: comercial, consultoría y gestión. El armazón (pantalla completa, navegación, teclado, transiciones, tonos) se separa del ReviewDeck actual hacia un componente común, y las sesiones lo siguen usando sin cambiar lo que hacen hoy. No se crea una segunda infraestructura.

**Plantillas, no lienzo libre.** Cada lámina es una plantilla con lugares definidos. No es un PowerPoint ni un Canva: el consultor elige plantilla, escribe o ajusta textos y conecta datos; el diseño lo pone el motor. Así todas las presentaciones se ven de nivel consultoría, aunque las haga alguien sin oficio de diseño.

| Plantilla | Para qué sirve |
|---|---|
| Portada | Foto, etiqueta, título con una palabra destacada, audiencia y fecha |
| Idea principal | Una frase grande y un párrafo de apoyo, con fuente |
| Cifra | Un número protagonista con su contexto y fuente |
| Índice | Resultado global y barras por dimensión con mínimo y máximo |
| Barras y comparación | Base, meta y resultado, o comparaciones entre periodos |
| Ruta | Las cinco etapas o cualquier secuencia, con las activas resaltadas |
| Tres columnas | Las tres prácticas, tres LAE, tres opciones |
| Hallazgo | Cita o síntoma, causa respaldada y la evidencia que la sostiene |
| Blueprint | MEGA y LAE aprobadas |
| Experimento | Hipótesis, base, meta, resultado y decisión |
| Lista breve | Hasta cinco puntos, para agenda o siguientes pasos |
| Cierre | Foto, siguiente paso y firma |

**Cómo se guarda una lámina.** Plantilla, más textos editables, más una conexión a datos. La conexión dice de dónde sale cada cifra (por ejemplo, «Índice consolidado del encargo» o «resultado del experimento 2»). Al crear una versión, el motor toma una fotografía de esos datos con su fecha de corte.

**Versiones y fecha de corte.** Una presentación tiene borradores y versiones. Al enviar una versión a aprobación, se congelan sus textos y su fotografía de datos, igual que los entregables de P1. Una versión aprobada no cambia aunque los datos de la plataforma cambien después; cada lámina con datos dice «Datos al 15 de marzo de 2027». Para actualizar hay que crear una nueva versión, que vuelve a pedir aprobación.

**Aprobar y compartir.** Se reutiliza el flujo de validación de P1: el consultor pide aprobación, el aprobador del cliente aprueba o pide cambios en /validaciones. Sólo una versión aprobada se puede compartir con destinatarios autorizados.

**Permisos.** Las presentaciones comerciales son sólo del equipo métis (Consola). Las de consultoría siguen los permisos del encargo: el consultor asignado las ve y edita; uno no asignado no las ve ni por URL. El cliente sólo ve versiones aprobadas y compartidas con él. No se agregan secciones nuevas al portal del cliente: lo compartido aparece donde ya aparece lo que valida.

**Lo privado no sale solo.** Las notas privadas del consultor, la evidencia marcada como privada y las transcripciones nunca se insertan de forma automática en una lámina. Si el consultor quiere usar una cita privada, debe cambiarla a compartida de manera explícita, como ya pasa en P1.

## 3. Qué presentaciones habrá

**Comerciales (Consola → Presentaciones, sólo equipo métis).**

- Deck corporativo oficial: siempre disponible, guardado, se abre sin IA. Sale de los textos oficiales del sitio, así que si cambia el sitio, cambia el deck.
- Pitch personalizado para un prospecto: empresa, industria, contexto, necesidades y objetivos, sin crearle un portal.
- Presentación de soluciones: Strategy, Strategic Alignment y Growth.
- Propuesta comercial: alcance por etapas y siguientes pasos. Sin precios de consultoría en las láminas, como en el sitio, salvo que tú decidas otra cosa para la propuesta.
- Resultado del Alignment Index de un prospecto, si contestó el Índice público y dio su consentimiento.

**De consultoría (dentro de cada encargo).** Una por etapa (Discover, Design, Align, Execute, Evolve) y una de cierre integral. Se arman con lo que ya está capturado en el encargo, sin volver a escribir nada:

| Presentación | De dónde salen las láminas |
|---|---|
| Discover | Índice del equipo directivo consolidado, hallazgos con evidencia compartida, diagnóstico aprobado |
| Design | MEGA y LAE de la versión aprobada del Blueprint, renuncias, criterios cumplidos |
| Align | Catálogo, Owners y scorecards (cuando exista P1b) |
| Execute | Cadencia, carga y compromisos (cuando exista P3) |
| Evolve | Oportunidades priorizadas, experimentos con base, meta, resultado y decisión |
| Cierre integral | Lo aprobado de cada etapa, con el antes y después del Índice |

**De gestión.** Las sesiones WTW, WTM, Strategic Review y Strategy Review siguen igual. Al pasar al motor común ganan, sin esfuerzo extra, el PDF y el formato visual de las plantillas.

## 4. Métis Intelligence en presentaciones {: .salto}

La IA ayuda a escribir, nunca a inventar. Sólo corre cuando el consultor la pide, nunca al abrir una presentación.

**Qué hace.** Propone la narrativa y el orden de las láminas, selecciona los hallazgos más relevantes, sintetiza, redacta conclusiones citando la evidencia que las respalda, escribe notas del presentador y ajusta el tono para la audiencia (consejo, director general, mandos medios).

**Qué no hace.** No inventa cifras, casos, clientes ni afirmaciones. No calcula: cada número y cada gráfica salen de la plataforma con reglas fijas y verificables (el mismo cálculo del Índice, de los indicadores y de los experimentos). Si una conclusión no tiene evidencia, la marca como hipótesis o no la escribe.

**Siempre es borrador.** Lo que genera llega como borrador editable que el consultor revisa. Nada generado se aprueba, se comparte ni se publica sin esa revisión.

**Mismas reglas que P2.** Usa la configuración ya aprobada: IA encendida por empresa con su autorización, tope de 20 dólares al mes por empresa más el tope global, registro de cada uso y proyecto de OpenAI separado. Para prospectos, que no tienen empresa en la plataforma, el consumo se carga al presupuesto del equipo métis.

## 5. Dirección visual

Antes de definir las plantillas revisé el sitio y las presentaciones de sesiones. La dirección es minimalismo editorial: azul noche, blanco, violeta y neutros; Poppins ligera para títulos con una palabra destacada en seminegrita; una idea por lámina; mucho espacio en blanco; gráficas limpias en una sola tinta con el violeta sólo para lo que importa; fotos de paisaje de la marca en portada y cierre. Sin íconos decorativos, sin saturación, sin degradados innecesarios y sin la apariencia genérica de una presentación hecha por IA. Cada lámina con datos lleva su fuente y fecha de corte al pie.

Las láminas siguientes son la muestra (datos de ejemplo de Grupo Andes).

![Portada](../diseno/muestras/plantilla-01.jpg){: .lam}
![Idea principal](../diseno/muestras/plantilla-02.jpg){: .lam}
![Índice](../diseno/muestras/plantilla-03.jpg){: .lam}
![Tres prácticas](../diseno/muestras/plantilla-04.jpg){: .lam}
![Ruta](../diseno/muestras/plantilla-05.jpg){: .lam}
![Hallazgo](../diseno/muestras/plantilla-06.jpg){: .lam}
![Blueprint](../diseno/muestras/plantilla-07.jpg){: .lam}
![Experimento](../diseno/muestras/plantilla-08.jpg){: .lam}
![Cierre](../diseno/muestras/plantilla-09.jpg){: .lam}

## 6. Plan por fases {: .salto}

Se agrega al plan del Consulting Workspace sin mover las prioridades de P1. Cada fase se entrega sola y sirve desde el primer día.

| Fase | Qué se entrega | Base de datos | IA | Necesita |
|---|---|---|---|---|
| D1 | Motor común extraído del de sesiones (sin cambiar sesiones), plantillas base y deck corporativo oficial en Consola → Presentaciones, con pantalla completa y PDF | No | No | Tu visto bueno |
| D2 | Presentaciones de consultoría por etapa y de cierre, armadas desde los datos del encargo, con fotografía de datos y fecha de corte | Sí, una migración | No | D1 y P1 (ya en producción) |
| D3 | Editar textos, reordenar, ocultar láminas, duplicar, versiones, aprobación y compartir la versión aprobada | Sí, en la misma línea que D2 | No | D2 |
| D4 | Ficha de prospecto, pitch y propuesta personalizados; narrativa, síntesis y notas del presentador con Métis Intelligence | Sí | Sí | D3 y P2 (infraestructura de IA, ya construida) |

**Orden sugerido con lo demás.** D1 es pequeño y no toca la base de datos, así que puede ir ya, antes de P1b. D2 y D3 pueden ir entre P1b y P2. D4 va después de P2, porque necesita la infraestructura de IA, los topes y el registro de uso. Toda migración se te presenta antes con sus impactos, pruebas de aislamiento entre empresas y forma de revertir, como en P1.

**Criterios de aceptación de D1.** El deck corporativo se abre desde Consola → Presentaciones sólo para el equipo métis, en pantalla completa, con teclado y sin IA. Sus textos coinciden con los del sitio en español e inglés. Se descarga en PDF con el mismo diseño. WTW, WTM, Strategic Review y Strategy Review se ven y funcionan igual que hoy.

## 6 bis. Lo construido en D1

D1 ya está hecho y se agregó lo que pediste: cuando alguien termina el Índice de Alineación en el sitio, aparece solo en Consola → Prospectos y su presentación se arma sola con lo que contestó.

**Prospectos automáticos.** Un aviso dentro de la base de datos crea o actualiza el prospecto en el mismo instante en que se guarda el resultado del Índice. No depende del código del sitio y, si algo falla, nunca impide que el resultado se guarde. Si la misma persona repite el Índice (mismo correo y misma empresa), no se duplica: se actualiza el resultado, se guarda el anterior y se cuenta cuántas veces lo repitió. Cada prospecto tiene estado (nuevo, contactado, en conversación, propuesta, ganado, perdido), ficha editable, notas internas privadas y altas a mano. Sólo lo ve el administrador de métis: ni clientes ni consultores sin permiso.

**Presentación del prospecto.** Se arma sola, sin IA, con la ficha y el resultado del Índice: portada con el nombre de la empresa, contexto (si lo escribes), lámina del Índice con sus cinco dimensiones y la brecha principal, lectura del resultado y la fase por la que conviene entrar, lo que busca la empresa (si lo escribes), prácticas, método con las etapas sugeridas, Growth y cierre. Sale en el idioma en que la persona contestó el Índice. Si no hay resultado del Índice, esa parte simplemente no aparece y no se inventa ninguna cifra. Las notas internas nunca salen. La lámina del Índice dice quién respondió, cuándo, qué versión del Índice fue y que es la visión de una sola persona, no un diagnóstico de la empresa. No lleva precios.

**Presentación corporativa.** Consola → Presentaciones, en español e inglés, con los mismos textos del sitio. Una prueba automática verifica que sigan idénticos.

**PDF.** En D1 sale con la impresión del navegador, en formato 16:9, una lámina por página. Es el paso simple; el PDF generado por el servidor (decisión 5) queda para una fase posterior.

**Qué no cambió.** Las sesiones (WTW, WTM, Strategic Review) siguen con su propio reproductor, sin tocarlo.

**Un hallazgo que se corrigió.** El formulario del Índice enviaba el puntaje en una columna que la tabla de leads no tiene (la tabla lo guarda en «score»). Ahora lo envía en la columna correcta y, si la tabla no tuviera alguna columna opcional, se guarda igual sin ella. No pude comprobar cómo está hoy producción; conviene revisar en Supabase que la tabla de leads reciba resultados.

**Para activarlo en producción.** Hay que correr la migración 0033 (crea la tabla de prospectos y el aviso, y copia los leads que ya existan). Mientras no se corra, la página de Prospectos avisa que falta y la presentación corporativa funciona igual.

**Animación y lámina de plataforma (versión 0.3).** Todas las láminas entran con movimiento suave: los títulos aparecen en orden, las barras crecen, el puntaje del Índice cuenta hasta su valor y la ruta del método se dibuja paso a paso. Se agregó una lámina «Plataforma mêtis», en las dos presentaciones y en los dos idiomas, que en una sola vista muestra cinco pantallas principales (estrategia y despliegue, scorecards por persona, un dato con un dueño, ritmo de gestión y compensación conectada) cambiando solas cada seis segundos, cada una con un aviso de lo que la plataforma hace automáticamente. Usa datos de ejemplo y lo dice en la lámina. El resto de los módulos se nombra al pie. Al pasar el cursor se detiene y se puede elegir una pantalla. El PDF sale sin movimiento, con la primera pantalla, y si el equipo tiene activado «reducir movimiento» las animaciones no se muestran.

## 6 ter. Lo construido en D2

**Dónde está.** Dentro de cada encargo, en cada etapa, hay una sección «Presentaciones» con dos grupos: la presentación de esa etapa y la presentación de cierre del encargo. Cada una se crea con un botón («Crear con los datos de hoy») y se puede presentar en pantalla completa o bajar en PDF, con el mismo motor y el mismo diseño de D1.

**Una fotografía con fecha de corte.** Al crearla, la base de datos toma una fotografía de los datos del encargo en ese momento y la guarda. Esa fotografía ya no cambia aunque después cambien los hallazgos, el Blueprint o los indicadores. Para actualizar se crea otra versión (v2, v3…) y las anteriores se conservan, para poder mostrar cómo se veía el encargo en cada fecha. Nadie puede editar una versión guardada; sólo el consultor líder puede borrarla.

**Qué lleva cada etapa.** Discover: el Índice del equipo directivo consolidado con las mismas reglas del Índice público, los hallazgos incluidos en el diagnóstico y la evidencia que los respalda. Design: la MEGA, las LAE y la lista de renuncias. Align: resumen del paquete, catálogo de indicadores y scorecards por persona. Evolve: oportunidades ordenadas por prioridad (impacto × confianza × facilidad) y experimentos con línea base, meta, resultado y decisión. Todas llevan la ruta del método con la etapa marcada, el avance de actividades, las decisiones tomadas y, al final, el siguiente paso contratado. La de cierre junta todo. Cada lámina con datos dice al pie «Datos al…» con la fecha de corte.

**Lo privado no sale.** La fotografía la arma la base, no la pantalla, y nunca incluye notas del consultor, notas o transcripciones de entrevistas, evidencia marcada como privada (sólo se cuenta), hallazgos no incluidos ni el nombre o puesto de quien respondió el Índice. Del Blueprint y del paquete de alineación sólo toma la última versión aprobada o publicada por el cliente; si todavía no hay, la lámina lo dice en lugar de mostrar un borrador.

**Quién las ve.** Sólo el equipo asignado al encargo y el administrador de la plataforma. Validarlas y compartirlas con el cliente se agregó en D3 (sección 6 quater). Las listas largas se recortan a seis elementos por lámina y el pie avisa cuántos hay en total.

**Para activarlo en producción.** Hay que correr la migración 0035 en Supabase. Sólo agrega una tabla y funciones nuevas; no cambia nada de lo existente ni toca el portal del cliente. Mientras no se corra, la sección avisa «Falta correr la migración 0035» y lo demás del encargo funciona igual. La prueba de aislamiento está en app/supabase/tests/decks_test.sql y la reversa en docs/sql/0035_revertir.sql.

## 6 quater. Lo construido en D3

**Editar sin perder las cifras.** Cada versión de una presentación de consultoría se puede ajustar mientras es borrador: cambiar la etiqueta, el título, el subtítulo o el párrafo de cada lámina, cambiar el orden de las láminas y ocultar las que no se quieran mostrar. Las cifras, las listas, las barras y el pie «Datos al…» no se editan: siguen saliendo de la fotografía de datos de esa versión. La portada siempre va primero y el cierre siempre al final; ninguna de las dos se oculta. No hay lienzo libre, sólo las plantillas cerradas del motor. El editor muestra cada lámina tal como se verá, marca las que cambiaron y permite volver al texto original.

**Duplicar.** «Duplicar» crea la versión siguiente con la misma fotografía, la misma fecha de corte y los mismos ajustes, como borrador. Sirve para corregir algo de una versión ya enviada o aprobada sin tocarla. Para traer datos nuevos se sigue usando «Nueva versión con los datos de hoy».

**Validación del cliente.** Igual que los entregables de P1: el consultor envía la versión más reciente a validar; el dueño del portal, o los aprobadores que el líder haya dado de alta en el encargo, la ven en Validaciones, la pueden presentar y bajar en PDF, y la aprueban o piden cambios con un comentario obligatorio. Quien envía no puede validar. Mientras está en validación no se edita; si el cliente pide cambios, el consultor ve el comentario, la edita y la vuelve a enviar. Una versión aprobada queda fija para siempre. El aviso de Inicio del cliente también cuenta las presentaciones por validar.

**Compartir con cuenta.** Se aplicó la recomendación de la decisión 4: para clientes se comparte con cuenta, no con enlace. Sólo el consultor líder comparte, sólo una versión aprobada y sólo con personas activas de la empresa del cliente. Quien la recibe la ve al entrar a métis, en Validaciones, y puede presentarla o bajarla en PDF; no ve borradores, otras versiones ni los comentarios de validación. El líder puede quitar el acceso en cualquier momento, y si la persona se da de baja de la empresa deja de verla. El enlace con vencimiento para pitches comerciales queda para D4.

**Qué no se puede.** Nadie edita a mano la fotografía, los textos o el estado: todo pasa por funciones de la base que revisan permisos y formato. Lo enviado o aprobado no se borra; el líder sólo borra borradores o versiones con cambios solicitados. Todo queda en la bitácora del encargo: guardar, duplicar, enviar, aprobar, pedir cambios, compartir y quitar acceso.

**Para activarlo en producción.** Hay que correr la migración 0036 en Supabase. Agrega columnas a la tabla de presentaciones (las de D2 quedan como borradores sin ajustes y se ven igual), dos tablas nuevas y funciones nuevas; reemplaza las dos reglas de lectura y borrado de presentaciones. No toca P1, el portal del cliente ni métis CEO. Mientras no se corra, la sección avisa «Falta correr la migración 0036» y se puede seguir creando, presentando y bajando en PDF como en D2. La prueba de aislamiento está en app/supabase/tests/decks_d3_test.sql y la reversa en docs/sql/0036_revertir.sql.

## 6 quinquies. Lo construido en D4

**Versiones guardadas de pitch y propuesta.** En la ficha de cada prospecto (Consola › Prospectos) hay una sección nueva, «Versiones guardadas». «Guardar pitch» y «Nueva propuesta» toman la ficha como está ese día y la congelan con su fecha de corte, igual que las versiones de consultoría. La fotografía no lleva el correo, el consentimiento ni las notas internas. La ficha puede seguir cambiando sin mover lo ya guardado. El pitch en vivo de D1 sigue arriba, sin cambios.

**La propuesta comercial.** Es una presentación nueva con portada, contexto, lo que buscan, alcance propuesto (la ruta de cinco etapas con las elegidas encendidas), qué incluye cada etapa (su pregunta y su criterio de «listo», tomados del método mêtis), siguientes pasos y cierre. Si no se eligen etapas, se encienden las que sugiere el resultado del Índice y el pie lo aclara. Los siguientes pasos los escribe el equipo, hasta seis. No lleva precios (decisión 6 sigue abierta).

**Editar, notas del presentador y audiencia.** Se edita con el mismo editor de D3: textos, orden y láminas ocultas; las cifras no. Cada lámina tiene ahora notas del presentador, privadas: no salen en el PDF ni en el enlace. Se elige la audiencia (consejo, director general o mandos medios). Las presentaciones de consultoría también tienen ya notas del presentador.

**Métis Intelligence como borrador.** El botón «IA: proponer borrador» manda las láminas de esa versión al modelo y recibe narrativa, orden, láminas que conviene ocultar, textos y notas para la audiencia elegida. Nada cambia hasta que la persona lo revisa, elige qué aplicar (textos, notas, orden, ocultar) y guarda. Cualquier texto, nota o narrativa que traiga una cifra que no está ya en la presentación se descarta y se avisa. La IA no recibe el correo, las notas internas ni precios, y no puede tocar portada, cierre, cifras, listas ni pies de fuente. Para prospectos se paga del presupuesto del equipo mêtis, con su propio interruptor (apagado al inicio) y tope mensual (20 dólares) en Consola › Consultoría › Métis Intelligence, sin cobrar a ninguna empresa. En consultoría usa la autorización y el tope de la empresa (P2). Una consulta a la vez por versión, mismo límite diario por persona y bitácora de cada uso con su costo real.

**Revisada y enlace con vencimiento.** Se aplicó la decisión 4 para pitches: «Marcar como revisada» congela la versión; sólo una versión revisada se puede mandar por enlace. «Crear enlace» pide los días de vigencia (14 por omisión, de 1 a 30) y, opcional, para quién es. El enlace se muestra una sola vez para copiarlo: la base sólo guarda su huella, no el enlace. Quien lo abre ve esa versión en metisalign.mx/presentacion/…, la puede presentar y bajar en PDF, sin iniciar sesión, sin notas del presentador y sin datos de contacto. La página no se indexa en buscadores. Cada enlace cuenta sus vistas y su última fecha, se puede revocar en cualquier momento y hay máximo cinco activos por versión.

**Qué no se puede.** Sólo el administrador mêtis ve y usa todo esto (lo decide la base). Una versión revisada no se edita ni se borra; para cambiarla se duplica. Nadie escribe resultados de la IA ni gasto a mano: sólo el servidor con la llave de servicio. Todo queda en la bitácora: crear, guardar, duplicar, revisar, crear y revocar enlaces y cada uso de la IA con su decisión.

**Para activarlo en producción.** Hay que correr la migración 0038 en Supabase. Crea seis tablas nuevas y sus funciones; no cambia tablas existentes, ni P1, ni el portal del cliente, ni métis CEO. Mientras no se corra, la sección avisa «Falta correr la migración 0038» y el pitch en vivo funciona como hoy. Para la IA hacen falta además la llave de OpenAI en Vercel (METIS_AI_OPENAI_KEY y METIS_AI_ENABLED=1, las mismas de P2), la IA encendida para toda la plataforma y el interruptor de pitches. La prueba de aislamiento está en app/supabase/tests/decks_d4_test.sql y la reversa en docs/sql/0038_revertir.sql.

## 7. Decisiones que necesito de ti

1. **Empezar por D1.** El deck corporativo oficial y el motor común, sin base de datos ni IA.
2. **Ficha de prospecto.** Propongo un registro ligero de prospecto en la Consola (empresa, industria, contexto, necesidades, objetivos), separado de los clientes, que nunca crea un portal. Si después se vuelve cliente, sus datos pasan al alta.
3. **Uso de los leads del Índice.** Mostrar en un pitch el resultado del Índice que un prospecto contestó en el sitio, sólo si dio su consentimiento y sólo para el equipo métis.
4. **Cómo se comparte.** (Aplicado: con cuenta para clientes en D3 y enlace con vencimiento para pitches en D4.) Propongo compartir con cuenta (el destinatario entra a métis, como el aprobador de P1). La alternativa es un enlace con vencimiento, más práctico para prospectos pero menos controlado. Mi recomendación: cuenta para clientes y enlace con vencimiento sólo para pitches comerciales.
5. **PDF.** (Pendiente: por ahora sigue saliendo de la impresión del navegador, también en el enlace.) Propongo que el PDF lo genere el servidor con el mismo diseño de las láminas, en lugar de la impresión del navegador, para que se vea igual en cualquier equipo.
6. **Precios en la propuesta comercial.** (Pendiente: la propuesta de D4 se construyó sin precios.) El sitio no muestra precios de consultoría. Confirmar si la propuesta comercial los lleva o si van en un documento aparte.

## 8. Riesgos

**Que se vuelva un editor genérico.** Se controla con plantillas cerradas y sin lienzo libre.

**Cifras que cambian después de aprobar.** Se controla con la fotografía de datos y la fecha de corte por versión.

**Fugas de información privada.** Lo privado nunca entra solo; las presentaciones siguen los permisos del encargo y la seguridad por empresa de la base de datos.

**Romper las sesiones.** El motor común se extrae sin cambiar su comportamiento, con pruebas antes y después.
