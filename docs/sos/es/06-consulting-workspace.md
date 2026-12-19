---
titulo: Consulting
destacado: Workspace.
subtitulo: Auditoría, mapa de correspondencia y decisiones para que el consultor haga todo el proyecto dentro de métis.
etiqueta: Diseño de producto · P0
portada: monterrey-sierra
cierre: cumbre-noche
version: Versión 0.1 · Para aprobación
---

Este documento cierra la fase P0 del espacio de consultoría y de Métis Intelligence. Dice qué existe hoy, cómo se conecta cada actividad de la metodología con la plataforma, qué falta construir y qué decisiones necesitan tu aprobación antes de crear tablas o conectar IA.

<div class="nota">Estado: prototipo navegable con datos ficticios en /consola/consultoria, sólo para el equipo métis. No guarda nada, no tiene IA conectada y no toca los portales de los clientes. Todo lo demás de este documento está [Diseñado, no implementado].</div>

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

**Lo que cambia para ti.** Hoy, al entrar a un portal desde la Consola, quedas como administrador de esa empresa. Se propone que tus consultores entren igual, pero sólo a las empresas que les asignaste. Tú sigues viendo todo.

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

## 7. Lo que necesita tu aprobación {: .salto}

1. **Proveedor de IA.** Propuesta: usar la llave de OpenAI que ya existe en el servidor, con un modelo de costo bajo para empezar. Alternativa: otro proveedor, que implica contratar.
2. **Privacidad con clientes.** Propuesta: una cláusula en el contrato de consultoría que autorice procesar documentos del cliente con IA, sin entrenamiento con sus datos, y que cada empresa se pueda apagar. Las transcripciones de entrevistas sólo con consentimiento escrito.
3. **Presupuesto de IA.** Propuesta: un tope mensual por empresa (por ejemplo, 20 dólares) y uno global; al llegar al tope la IA se pausa y avisa.
4. **Modelo de permisos.** Las cinco figuras de la sección 4, y que tus consultores entren como administradores sólo de sus empresas asignadas.
5. **Orden de construcción.** P1 primero (sin IA), luego P2.
6. **Aprobador del cliente.** Propuesta: el dueño del portal del cliente es el aprobador por omisión; se pueden agregar otros por encargo.

## 8. Plan por fases

| Fase | Qué se entrega | Necesita |
|---|---|---|
| P0 | Este documento y el prototipo navegable | Hecho |
| P1 | Consultores y asignaciones; encargos; actividades con estado y evidencia; borradores, validación y publicación para MEGA y LAE; recorrido completo Discover → Design con Grupo Andes de prueba | Migraciones, que tú corres |
| P1b | Align: catálogo, Owners y scorecards en borrador, publicados al motor actual sin duplicar | P1 |
| P2 | Métis Intelligence: Diagnóstico y revisión de Estrategia, con citas y revisión humana | Decisiones 1 a 3 |
| P3 | Execute desde el encargo (leer cadencia, carga y compromisos); capacidades de Alineación y Ejecución | P1b |
| P4 | Evolve: oportunidades, Growth Sprints y experimentos; capacidad de Crecimiento | P3 |

## 9. Riesgos

**Doble fuente de verdad.** Se controla con publicación explícita a los módulos actuales; el encargo nunca guarda una segunda versión activa.

**Fugas entre empresas.** Seguridad en la base de datos por empresa y por asignación, con pruebas de dos empresas antes de cada entrega.

**Costo de IA.** Topes por empresa y global, sin procesos que corran solos.

**Que se vuelva un gestor de tareas genérico.** Cada actividad lleva el objetivo y el criterio del manual; no se agregan actividades que no estén en la metodología.

## 10. Criterios de aceptación de P1

Un consultor asignado entra por la Consola, ve sólo sus empresas y abre el encargo; uno no asignado no lo ve ni por URL. Una etapa se contrata sola y se puede reabrir. Una actividad se guarda, se recarga y conserva estado, responsable y evidencia. Compartir una versión no muestra las notas privadas. Pedir cambios no publica. Una versión editada pide nueva aprobación. Publicar la MEGA y las LAE aprobadas las muestra en Configuración → Estrategia y en el Mapa, y publicar dos veces no duplica. Inicio, Estrategia, Mapa, Desempeño, Scorecards, Sesiones y Compromisos siguen igual.
