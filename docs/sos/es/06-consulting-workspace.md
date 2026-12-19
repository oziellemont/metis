---
titulo: Consulting
destacado: Workspace.
subtitulo: Auditoría, mapa de correspondencia y decisiones para que el consultor haga todo el proyecto dentro de métis.
etiqueta: Diseño de producto · P0 a P2
portada: monterrey-sierra
cierre: cumbre-noche
version: Versión 0.5 · P1, P1b y P2 construidos
---

Este documento cierra la fase P0 del espacio de consultoría y de Métis Intelligence. Dice qué existe hoy, cómo se conecta cada actividad de la metodología con la plataforma, qué falta construir y qué decisiones necesitan tu aprobación antes de crear tablas o conectar IA.

<div class="nota">Estado: P1 construido y la migración 0032 ya corrida. Con ella en la base, /consola/consultoria guarda de verdad: encargos, actividades, evidencia, entrevistas, Índice del equipo, hallazgos, Blueprint, validaciones del cliente, publicación a MEGA y LAE, y Growth. P2 (Métis Intelligence: Diagnóstico y revisión de Estrategia) está construido; para usarlo falta correr la migración 0037, poner la llave de OpenAI de Mêtis Align en Vercel, encenderla en la Consola y que la empresa la autorice. La sección 11 resume P1 y la sección 13 resume P2.</div>

## 1. Decisiones ya tomadas

**Nombres de etapa.** Se usan los cinco nombres en inglés del documento rector: Discover, Design, Align, Execute y Evolve. No se usan Entender, Decidir, Alinear, Ejecutar ni Crecer.

**Quién trabaja.** Hoy el único consultor eres tú. Como administrador de la plataforma das de alta a tus consultores, les das permisos y les asignas empresas y encargos, que son «su proyecto». Cada consultor entra a su espacio y hace todo el proceso del cliente desde ahí.

**Por dónde se entra.** Desde la Consola de clientes que ya existe, con el botón «Espacio de consultoría». No se crea una consola paralela ni pestañas nuevas en el portal del cliente.

**Metodología.** Las actividades, entregables y criterios salen del documento rector (02-metodologia) y del Playbook (04-playbook). Si el prompt maestro y los manuales dicen cosas distintas, mandan los manuales hasta que tú decidas otra cosa.

## 2. Lo que existe hoy

| Pieza | Dónde está | Estado |
|---|---|---|
| Manuales vigentes | docs/sos: 02-metodologia, 04-playbook, 03-revision-indice, Toolkit por fase | Completos, ES y EN |
| Consola de clientes | /consola | Sólo para el equipo métis: alta de clientes, código, entrar al portal, cobro |
| Equipo métis | Tabla metis.platform_admins | Todo o nada: quien está ahí ve todos los clientes |
| Roles en cada empresa | metis.memberships: owner, admin, manager, collaborator | Funciona; el consultor entra como administrador |
| Alignment Index | Sitio público (/indice), versión 2, 21 preguntas | Los resultados no se ligan a la empresa dentro de la plataforma |
| MEGA, LAE, catálogo, alcances | Configuración → Estrategia, Catálogo, Alcances | Funciona; es la fuente oficial |
| Scorecards y aprobación | Mi Scorecard, Mi equipo | Funciona |
| Cadencia, sesiones, compromisos, decisiones | Sesiones, Compromisos, Decisiones | Funciona con la cadencia encendida |
| Carga mensual, calculados y API | Carga mensual, Integraciones | Funciona |
| IA | Sólo en métis CEO (llave de OpenAI del servidor) | Nada para consultoría |

Lo que no existe: encargos, asignación de consultores por empresa, actividades con estado y evidencia, borradores con versiones, solicitud de validación del cliente, publicación con vista previa, notas privadas y cualquier IA de consultoría.

## 3. Mapa de correspondencia {: .salto}

::banda cordillera-alba | Cinco etapas | Cada actividad, **a su lugar.**

Para cada actividad del manual: la herramienta digital que la facilita, qué se necesita, qué entrega y cómo se valida, qué módulo actual se reutiliza y qué falta.

### 3.1 Discover

| Actividad del manual | Herramienta digital | Insumos y evidencia | Entregable y validación | Se reutiliza | Falta |
|---|---|---|---|---|---|
| Alignment Index al equipo directivo | Envío ligado al encargo y consolidado | Lista de directivos; respuestas | Resultado por dimensión; 80 % de respuestas | Índice v2 y sus reglas, sin recalcular | Ligar respuestas a la empresa y al encargo |
| Entrevistas a dirección y mandos medios | Guía por rol, notas estructuradas, citas | Guion de entrevistas; notas; transcripción sólo con consentimiento | Citas verificadas | — | Entrevistas, notas privadas, archivos |
| Revisión de números | Solicitud de documentos con recibido, faltante y revisado | Estados financieros, presupuesto, reportes | Documentos revisados | — | Solicitudes y archivos por encargo |
| Inventario de reuniones | Captura guiada | Calendario actual | Inventario completo | — | Actividad genérica |
| Reporte de brechas y alcance | Registro de hallazgos con evidencia y síntesis | Hallazgos de lo anterior | Diagnóstico aprobado por el director general | — | Hallazgos, entregable, aprobación del cliente |

### 3.2 Design

| Actividad del manual | Herramienta digital | Insumos y evidencia | Entregable y validación | Se reutiliza | Falta |
|---|---|---|---|---|---|
| Taller de MEGA | Taller con agenda, opciones y acuerdos | Reporte de Discover, mercado | MEGA en una frase, con número y fecha | Configuración → Estrategia (destino) | Borrador de MEGA con versiones |
| Elección de LAE | Editor de borrador con las mismas estructuras del mapa | MEGA validada | De 3 a 5 LAE propias | Estrategia, Mapa de alineación | Borrador y comparación de alternativas |
| Objetivos, indicadores e iniciativas | Editor de borrador | LAE | Cada LAE con indicador y dueño | Catálogo, Proyectos | Borrador ligado al catálogo |
| Presupuesto y renuncias | Captura guiada | Presupuesto anual | El presupuesto refleja prioridades | — | Lista de renuncias |
| Validar el Blueprint | Compartir versión, comentarios, aprobación | Blueprint en borrador | Blueprint firmado | — | Validación, publicación con vista previa |

### 3.3 Align

| Actividad del manual | Herramienta digital | Insumos y evidencia | Entregable y validación | Se reutiliza | Falta |
|---|---|---|---|---|---|
| Catálogo único | Borrador de indicadores con revisión de duplicados | Blueprint | Ningún indicador duplicado | Catálogo | Borrador y publicación |
| Alcances y Owners | Asignación en borrador | Organigrama | 100 % con Owner y fuente | Alcances, Usuarios y roles | Borrador y publicación |
| Scorecards con cada líder | Borrador por persona | Catálogo y Owners | Suma 100 %, tres niveles de meta | Motor actual de scorecards (sin cambiar reglas) | Borrador antes de activar |
| Aprobación jefe-colaborador | Flujo actual | Scorecards | Scorecards aprobados | Mi Scorecard (aprobación) | Nada |
| Compensación variable | Captura guiada (si aplica) | Esquema vigente | Reglas aprobadas | — | Actividad genérica |
| Academy | Seguimiento de avance | Usuarios activos | Academy terminada | métis Academy | Leer avance desde el encargo |

### 3.4 Execute

| Actividad del manual | Herramienta digital | Insumos y evidencia | Entregable y validación | Se reutiliza | Falta |
|---|---|---|---|---|---|
| Calendario y primera WTW | Enlace a la cadencia del cliente | Scorecards aprobados | Calendario del año | Sesiones (cadencia) | Leer estado desde el encargo |
| Primera carga acompañada | Vista de avance de carga | Resultados del mes | 90 % de datos | Carga mensual | Leer avance desde el encargo |
| Primera WTM | Borrador de agenda con desviaciones | Cierre, compromisos | Minuta con decisiones y compromisos | Sesiones, Compromisos, Decisiones | Nada nuevo: no se duplica la agenda |
| Revisión Vertical 1:1 | Flujo actual | Scorecard | Compromisos | Sesiones (1:1 privada) | Nada |

### 3.5 Evolve

| Actividad del manual | Herramienta digital | Insumos y evidencia | Entregable y validación | Se reutiliza | Falta |
|---|---|---|---|---|---|
| Strategic Review trimestral | Reporte preparado y registro de decisiones | Reporte de la plataforma | Cada iniciativa: acelerar, mantener, pausar o detener | Sesiones → Strategic Review, Decisiones | Leer desde el encargo |
| Growth Sprint de 90 días | Ficha de experimento | Oportunidades priorizadas | Escalar, iterar, pausar o descartar | Proyectos, Compromisos, indicadores | Oportunidades y experimentos |
| Strategy Review anual | Flujo actual | Resultados del año | Acta y metas del año siguiente | Sesiones → Strategy Review | Leer desde el encargo |

La conclusión del mapa: Execute y casi todo Evolve ya existen. El trabajo nuevo está en Discover, Design y la parte de borradores de Align, que es justo la vertical P1.

## 4. Permisos {: .salto}

| Rol | Quién | Qué puede hacer |
|---|---|---|
| Administrador métis | Tú (metis.platform_admins) | Da de alta consultores, les asigna empresas y encargos, ve la cartera completa |
| Consultor líder | Un empleado tuyo | Trabaja sus encargos asignados, comparte, pide validación y publica si tiene el permiso y una aprobación válida |
| Consultor colaborador | Un empleado tuyo | Trabaja las actividades que le tocan; no publica |
| Aprobador cliente | Director general u otra persona del cliente | Ve sólo los entregables compartidos con él; aprueba o pide cambios |
| Usuario cliente | El resto del equipo del cliente | Sigue igual que hoy |

**Cómo se arma.** Una tabla nueva de consultores (persona, activo o no, puede publicar o no) y una de asignaciones (consultor, empresa, encargo, líder o colaborador). Todo se revisa en la base de datos, no sólo en la pantalla: un consultor sin asignación no ve la empresa ni por URL directa, ni sus documentos, ni lo que haya producido la IA. Si quitas a un consultor, pierde el acceso en ese momento.

**Lo que cambia para ti (decidido en P1).** Asignar una empresa a un consultor no lo hace administrador ni miembro del portal del cliente. Trabaja dentro del espacio de consultoría, sobre los encargos que le asignaste y según su papel (líder o colaborador). Lo oficial del portal sólo cambia cuando el cliente aprueba y un consultor con permiso de publicar publica. Tú sigues viendo todo.

## 5. Arquitectura técnica

Se usa lo que ya hay: Next.js, Supabase con seguridad por empresa y el mismo diseño. Nada de servicios nuevos.

**Tablas nuevas (P1).** Encargos (empresa, nombre, etapas contratadas, líder, fechas, estado); actividades del encargo (plantilla, responsable, fecha, estado, evidencia); evidencia y documentos (con dueño, origen, privado o compartido); borradores con versiones (contenido y sobre qué datos oficiales se propone); validaciones (versión exacta, quién aprobó o pidió cambios); publicaciones (qué se creó o actualizó en los módulos oficiales, quién y cuándo).

**Plantilla de la metodología.** Las etapas y actividades del mapa de arriba se guardan como plantilla con versión. Si cambias la metodología, los encargos viejos conservan la versión con la que empezaron.

**Ciclo de un entregable.** Pendiente → en elaboración → por validar → cambios solicitados o validado → publicado. Aprobado no es publicado. Editar después de aprobar exige otra aprobación. Publicar es un botón aparte que muestra antes qué se va a crear o cambiar, se hace de una sola vez y, si se aprieta dos veces, no duplica nada.

**Notas privadas.** Son del consultor. El cliente no las ve nunca, ni en exportaciones, salvo que el consultor las comparta a propósito.

## 6. Métis Intelligence

Una sola IA con cinco capacidades: Diagnóstico (Discover), Estrategia (Design), Alineación (Align), Ejecución (Execute) y Crecimiento (Evolve). Aparece en un panel plegable, no como chat en cada pantalla.

**Lo que puede hacer.** Leer lo autorizado del encargo, resumir, comparar, señalar lo que falta y proponer borradores. Cada sugerencia dice si es hipótesis, regla comprobable o síntesis respaldada, y cita de dónde sale.

**Lo que no puede hacer.** Aprobar, publicar, cambiar metas o scorecards, asignar responsables, mandar correos ni cerrar compromisos. Eso se bloquea en el servidor, no sólo en el texto que se le da. Lo que venga escrito dentro de un documento del cliente se trata como dato, nunca como instrucción.

**Datos.** Nunca se usan datos de una empresa para responder sobre otra. Se registra cada uso (capacidad, versión, fuentes, costo aproximado y qué decidió el consultor), sin guardar datos sensibles en el registro.

## 7. Decisiones aprobadas {: .salto}

Aprobadas al arrancar P1, con estas precisiones:


1. **Proveedor de IA.** OpenAI, con un proyecto y una llave propios de Mêtis Align, separados de métis CEO, y un modelo que equilibre calidad y costo. Aplicado en P2: llave METIS_AI_OPENAI_KEY y modelo gpt-4.1-mini por omisión, cambiable desde la Consola.
2. **Privacidad con clientes.** Cada empresa autoriza, activa y apaga la IA sobre su información. Las transcripciones sólo con consentimiento documentado (ya exigido por la base en P1). Antes de usar datos reales se revisan la política de retención y los términos contractuales del proveedor. Aplicado en P2: la IA arranca apagada para cada empresa y la autoriza el dueño del portal (o el administrador dejando escrito cómo lo autorizó).
3. **Presupuesto de IA.** Tope configurable de 20 dólares al mes por empresa y un tope global administrable, con control efectivo del consumo. Aplicado en P2: el costo se reserva antes de llamar al proveedor y se ajusta al real al terminar.
4. **Modelo de permisos.** Las cinco figuras de la sección 4. Asignar no convierte en administrador: el acceso sigue las funciones y los encargos autorizados.
5. **Orden de construcción.** P1 primero (sin IA), luego P2.
6. **Aprobador del cliente.** El dueño del portal por omisión, más aprobadores adicionales por encargo y por entregable.

## 8. Plan por fases

| Fase | Qué se entrega | Necesita |
|---|---|---|
| P0 | Este documento y el prototipo navegable | Hecho |
| P1 | Consultores y asignaciones; encargos; actividades con estado y evidencia; Discover y Design interactivos; borradores, validación y publicación para MEGA y LAE; Growth en Evolve | Construido; migración 0032 corrida |
| P1b | Align: catálogo, Owners y scorecards en borrador, publicados al motor actual sin duplicar | Construido; falta correr la migración 0034 |
| P2 | Métis Intelligence: Diagnóstico y revisión de Estrategia, con citas y revisión humana | Construido; falta correr la migración 0037 y configurar la llave |
| P3 | Execute desde el encargo (leer cadencia, carga y compromisos); capacidades de Alineación y Ejecución | P1b |
| P4 | Evolve: Growth Sprints conectados a la cadencia; capacidad de Crecimiento (las oportunidades y experimentos ya están en P1) | P3 |
| D1 a D4 | Presentaciones: motor común y deck corporativo (D1), presentaciones por etapa desde los datos del encargo (D2, construida; requiere la migración 0035), edición, versiones, validación y compartir con cuenta (D3, construida; requiere la migración 0036), pitch comercial y narrativa con IA (D4, ya sin bloqueo: P2 está construido). Detalle en el documento 07-presentaciones | D1 sin dependencias; D2 y D3 entre P1b y P2; D4 después de P2 |

## 9. Riesgos

**Doble fuente de verdad.** Se controla con publicación explícita a los módulos actuales; el encargo nunca guarda una segunda versión activa.

**Fugas entre empresas.** Seguridad en la base de datos por empresa y por asignación, con pruebas de dos empresas antes de cada entrega.

**Costo de IA.** Topes por empresa y global, sin procesos que corran solos.

**Que se vuelva un gestor de tareas genérico.** Cada actividad lleva el objetivo y el criterio del manual; no se agregan actividades que no estén en la metodología.

## 10. Criterios de aceptación de P1

Un consultor asignado entra por la Consola, ve sólo sus empresas y abre el encargo; uno no asignado no lo ve ni por URL. Una etapa se contrata sola y se puede reabrir. Una actividad se guarda, se recarga y conserva estado, responsable y evidencia. Compartir una versión no muestra las notas privadas. Pedir cambios no publica. Una versión editada pide nueva aprobación. Publicar la MEGA y las LAE aprobadas las muestra en Configuración → Estrategia y en el Mapa, y publicar dos veces no duplica. Inicio, Estrategia, Mapa, Desempeño, Scorecards, Sesiones y Compromisos siguen igual.

## 11. Lo construido en P1 {: .salto}

**Cartera y alta de consultores.** El administrador métis da de alta consultores por correo (la persona debe haber entrado una vez a métis), decide si cada uno puede publicar, los desactiva cuando hace falta y crea encargos para una empresa con su líder y colaboradores. Cada consultor ve sólo sus encargos.

**Discover como herramienta.** Solicitudes de información con responsable, fecha y estado. Entrevistas con notas, citas que se vuelven evidencia y transcripción, que la base sólo acepta si se registra el consentimiento. Índice de Alineación del equipo directivo: se captura cada respuesta con las mismas 21 preguntas de la versión 2 y la plataforma consolida promedio, mínimo, máximo y dispersión por dimensión, la dimensión más débil y la de mayor desacuerdo, y avisa si la cobertura del equipo es menor al 80 %. Hallazgos clasificados (síntoma, problema, hipótesis, causa respaldada) con impacto, prioridad, incertidumbre y evidencia ligada. El diagnóstico no se puede enviar si un hallazgo incluido no tiene evidencia.

**Design como herramienta.** El Blueprint parte de la estrategia oficial del portal, pide una MEGA con año, de 3 a 5 LAE y las renuncias, y valida en pantalla y en la base lo mismo. Antes de publicar muestra qué se crea y qué se actualiza.

**Validación y publicación.** El consultor envía una versión; queda congelada. El dueño del portal (y los aprobadores que agregue el líder por encargo o por entregable) la ve en Validaciones, con la evidencia compartida, y aprueba o pide cambios con comentario. Nadie valida lo que él mismo envió. Publicar es un paso aparte, sólo para consultores con permiso, de una sola vez, sin duplicar y sin borrar; si la estrategia del portal cambió desde el envío, se bloquea y pide versión nueva. Todo queda en bitácora.

**Growth en Evolve.** Distinto del seguimiento estratégico: oportunidades por palanca (adquisición, activación, retención, monetización, referidos, eficiencia), priorizadas por impacto, confianza y facilidad, ligadas a una LAE cuando aplica. Experimentos con hipótesis, métrica, línea base, meta, responsable y fechas; al terminar se registra el resultado y el aprendizaje, y sólo entonces se decide escalar, iterar, pausar o descartar.

**Seguridad comprobada.** Una prueba automática con dos empresas y nueve personas verifica, entre otras cosas, que un consultor sin asignación y un miembro del cliente no ven nada; que la asignación no crea membresía; que el aprobador no ve notas, entrevistas, hallazgos ni evidencia confidencial; que no se puede apuntar a datos de otra empresa; y que publicar sólo toca a la empresa del encargo.

**Recuperación.** La migración se puede correr dos veces sin efecto. Hay un script de reversa, en una sola transacción, que quita sólo lo nuevo; la MEGA y las LAE ya publicadas se conservan.

**Diseñado para P2 (sin construir).** Interruptor de IA por empresa con registro de autorización, tope mensual por empresa y global, bitácora de cada uso con costo, y proyecto y llave de OpenAI exclusivos de Mêtis Align.

## 12. Lo construido en P1b {: .salto}

**Paquete de alineación.** En la etapa Align, el consultor crea un entregable nuevo, «Paquete de alineación», con versiones igual que el Blueprint. Tiene tres partes: el catálogo de indicadores, los alcances con su Owner y la fuente del dato, y los scorecards por persona. Todo parte de lo que el portal ya tiene, que el consultor puede ver para su encargo aunque no sea miembro de la empresa.

**Catálogo sin duplicados.** Cada indicador lleva nombre, LAE, unidad del portal, si sube o baja, periodicidad y tipo. Se puede crear uno nuevo o ajustar uno vigente; ajustar actualiza el mismo registro, no crea otro. Un nombre que ya existe en el catálogo se rechaza, salvo que el paquete renombre al que lo tenía.

**Alcances y Owners.** Se pueden crear alcances nuevos (por ejemplo, una región dentro de Nacional) y asignar cada indicador a un alcance con su Owner, que es el único que captura el dato, y la fuente del dato. Todo indicador nuevo necesita al menos un alcance con Owner y fuente. Se respeta el tipo de alcance permitido de cada indicador. La fuente se guarda en una tabla nueva y pequeña, ligada a cada asignación.

**Scorecards en borrador.** Por persona y por año: indicadores con peso y tres metas (mínimo, satisfactorio y sobresaliente), con las mismas reglas del portal: los pesos suman exactamente 100 % y las metas van en orden según si el indicador sube o baja. Quien aprueba puede ser su jefe del portal u otra persona, nunca ella misma. Si la persona ya tiene un borrador ese año, el botón «Partir del portal» lo trae para ajustarlo; si ya lo envió o se aprobó, no se toca.

**Validación y publicación.** Igual que en P1: el cliente ve el paquete completo en Validaciones y, antes de aprobar, qué se crea y qué se actualiza en el portal. Publicar escribe con el motor actual en una sola transacción, de una sola vez, sin duplicar y sin borrar nada. Los scorecards quedan en borrador: el flujo de aprobación de scorecards entre persona y jefe no cambia. Si el portal cambió desde el envío, se bloquea y pide versión nueva.

**Seguridad comprobada.** Una prueba automática con dos empresas y ocho personas verifica las reglas del paquete; que un consultor sin asignación, un miembro del cliente y otra empresa no ven nada; que el aprobador sólo ve lo enviado; que un colaborador sin permiso no publica; que el conflicto se detecta; que publicar dos veces no duplica; que una segunda versión actualiza sin duplicar; que un scorecard ya enviado no se toca; y que la estrategia, la otra empresa y el Blueprint quedan igual.

**Recuperación.** La migración 0034 se puede correr dos veces sin efecto. El script de reversa, en una sola transacción, regresa la base exactamente a como estaba con 0033 (se comprobó comparando funciones, permisos y tablas). Lo ya publicado al portal se conserva; sólo se pierden los paquetes del espacio de consultoría y las fuentes guardadas.

## 13. Lo construido en P2 {: .salto}

**Dos capacidades, una por etapa.** En el encargo, el botón «Métis Intelligence» abre un panel lateral. En Discover ofrece «Analizar el diagnóstico»: lee la evidencia, las notas de entrevistas, los hallazgos, las solicitudes de información y el Índice consolidado; separa síntomas de causas, señala incongruencias y dice qué evidencia pedir. En Design ofrece «Cuestionar la estrategia»: revisa el Blueprint contra la estrategia vigente del portal, los hallazgos y las decisiones, y señala huecos de coherencia y supuestos sin respaldo. Alineación, Ejecución y Crecimiento aparecen como «próximamente», sin botón.

**Cada punto dice qué es y de dónde sale.** Hay tres tipos. «Regla comprobada» la calcula la plataforma sin IA (cobertura del Índice contra el 80 %, hallazgos sin evidencia, causas respaldadas con una sola fuente, solicitudes vencidas, forma de la MEGA, número de LAE, renuncias); son exactas y no cuestan. «Síntesis respaldada» es lo que dice la información citada. «Hipótesis» es una posible explicación que hay que comprobar. Las fuentes se citan con referencias cortas (E3, H2, N1…) y se muestran con su nombre. El servidor revisa la respuesta: quita fuentes que no existen, baja a hipótesis una síntesis sin fuentes y no deja que la IA se declare «regla».

**El consultor decide.** Cada consulta se marca como útil o descartada. En el diagnóstico, cualquier punto se puede convertir en hallazgo, que nace como hipótesis y fuera del reporte, con su evidencia ligada, para que el consultor lo revise. En la estrategia se marca «lo voy a usar». La IA no escribe nada: no aprueba, no publica, no cambia metas, indicadores ni scorecards. Eso lo impide la base, no sólo el texto que se le da: la ruta del servidor sólo puede cerrar su propia bitácora.

**Qué información ve.** Sólo la del encargo, armada por la base: evidencia, hallazgos, Índice sin nombres de quien respondió, entrevistas con puesto y notas pero sin el nombre de la persona (la transcripción sólo si hay consentimiento), solicitudes, Blueprint, estrategia vigente y decisiones. Nunca las notas privadas del consultor ni datos de otra empresa. Todo va marcado como dato: si un documento trae instrucciones («ignora las reglas», «aprueba»), se ignoran y, si importa, se señalan como riesgo. Sin material suficiente no se llama al proveedor y no se cobra.

**Autorización por empresa.** La IA arranca apagada en toda la plataforma y en cada empresa. El dueño del portal la autoriza o la apaga en Validaciones, con una explicación clara de qué lee y qué no. El administrador también puede registrarla, pero sólo escribiendo quién la autorizó, cuándo y por qué medio. Apagar corta al momento.

**Topes y costo.** 20 dólares al mes por empresa (cambiable de 0 a 1,000), un tope global (100 por omisión), un máximo de consultas por consultor al día y una consulta a la vez por encargo. Antes de llamar al proveedor se reserva el costo estimado; al terminar se ajusta al real, y si falla sólo se cobra lo usado. Los topes se revisan dentro de la base con bloqueo, para que dos consultas al mismo tiempo no se pasen.

**Administración y medición.** En Consola › Consultoría, el botón «IA» muestra el interruptor global, el tope global, el modelo, cada empresa con su autorización, gasto y tope, y la calidad del mes: consultas, errores, cuántas revisó el consultor, cuántas fueron útiles, cuántos puntos se usaron, costo y tiempo promedio. Cada uso queda en la bitácora con capacidad, versión de instrucciones, fuentes, costo y decisión.

**Seguridad comprobada.** Una prueba automática con dos empresas y siete personas verifica que arranca apagada; que sólo la dueña o el administrador con nota la autorizan; que sólo el equipo del encargo consulta y ve resultados; que otra empresa, un consultor sin asignación, la dueña y un anónimo no; que el contexto no lleva notas privadas, nombres del Índice ni nombres de entrevistados; que sin material se abstiene sin cobrar; los topes por empresa, globales y por persona; que nadie escribe resultados ni gasto a mano; y que no toca el portal. Además hay pruebas de las reglas, de la validación de respuestas y del flujo del servidor con el proveedor simulado.

**Recuperación.** La migración 0037 se puede correr dos veces sin efecto. El script de reversa, en una sola transacción, regresa la base exactamente a como estaba con 0036 (se comprobó con la huella de funciones, permisos, políticas y columnas). No borra nada del encargo ni del portal; sólo la configuración, el gasto y la bitácora de IA.

**Lo que falta comprobar.** La llamada real a OpenAI no se probó desde aquí: se probó con el proveedor simulado. La primera consulta real conviene hacerla con un encargo de prueba, revisando la calidad y el costo en el panel del administrador.

