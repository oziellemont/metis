# mêtis align · Strategic Operating System — Plan de trabajo

Fecha: hoy · Responsable de ejecución: SuperNinja · Aprobación: Oziel Leal Montemayor

Este plan traduce la especificación «MÊTIS ALIGN — STRATEGIC OPERATING SYSTEM» (secciones 1 a 14) en trabajo concreto. La regla que lo guía es la que pide la propia especificación: primero auditar lo que ya existe, no duplicar ni tirar trabajo anterior, y publicar solo lo que pase revisión. Nada que solo esté diseñado se presenta como implementado.

## 1. Lo que ya existe (auditoría inicial)

La auditoría encontró una base amplia. En metodología ya están el Índice de Alineación con cinco dimensiones y veinte preguntas (`docs/indice-de-alineacion.md`), la guía de lenguaje y la terminología oficial español–inglés (`docs/align/`), el registro de decisiones del proyecto (`docs/decisiones.md`) y el núcleo del Growth Engine del simulador (`docs/growth/`), que pertenece a mêtis CEO y no a la consultoría. En el sitio público ya están las tres prácticas (Strategy, Strategic Alignment y Growth) con sus servicios en `components/site/sitio/contenido.ts`, la firma «Strategy by design. Alignment by people. Growth by execution.» en el pie y las páginas Soluciones, Plataforma, Índice y Contacto en español e inglés. En la plataforma ya funcionan Inicio, Mi Scorecard, Carga mensual, Sesiones (WTW, WTM y Revisión Vertical 1:1 privada), Compromisos, Mapa de alineación con causa y efecto, Indicadores, Proyectos, Mi equipo, Reportes, la configuración (Estrategia, Catálogo, Alcances, Unidades, Usuarios, Notificaciones) y Academy con cinco módulos.

La cadencia completa de la sección 7 queda construida con el cambio de hoy (PR #218): Strategic Review trimestral, Strategy Review anual, registro de decisiones, reporte preparado automático (indicadores y tendencia, desviaciones, proyectos en riesgo, compromisos vencidos, efecto en cadena y datos faltantes que nunca cuentan como cero), recordatorios de lo que falta agendar y calendario automático sin duplicados. Funciona en producción solo después de aplicar la migración 0025, primero en metis-pruebas.

Huecos principales detectados: no existe un documento rector de metodología (la «fuente de verdad»), las cinco fases (Discover, Design, Align, Execute, Evolve) no están escritas como tales, las siete herramientas no tienen ficha, ejemplo ni plantilla, no hay Toolkit del consultor ni Playbook, el posicionamiento «Strategic Operating System» no aparece aún en el sitio, Growth en el sitio no presenta las seis capacidades, la navegación de la plataforma tiene once entradas planas más seis de configuración, y siguen pendientes los ajustes de experiencia de la sección 10. Las métricas conectadas a Excel, Google Sheets o API no existen hoy y no se simularán.

## 2. Prioridades y orden

| Prioridad | Bloque | Qué se entrega | ¿Hoy? |
|---|---|---|---|
| P1 | Fundamentos | Methodology & Operating Framework v1.0, 5 fases, 7 herramientas, Management Cadence, Growth Engine (6 capacidades), revisión del Índice y del modelo de madurez | Sí, en documento (Markdown + PDF con marca) |
| P1 | Toolkit | Archivos editables por fase (Word, Excel, PowerPoint) con instrucciones, ejemplo y criterio de terminado, y Consultant Playbook | Completo: las cinco fases (Discover a Evolve) |
| P2 | Sitio | Nuevo posicionamiento ES/EN, sección de método (5 fases y 7 herramientas), Growth con 6 capacidades | Sí, con PR, revisión y capturas |
| P3 | Plataforma UX | Ajustes de la sección 10 | Sí, los que no tocan base de datos |
| P3 | Navegación | Seis secciones (Inicio, Estrategia, Desempeño, Ejecución, Mi equipo, Academy) y configuración aparte | Inventario y propuesta hoy; cambio después de tu visto bueno |
| P4 | Métricas | Biblioteca de métricas: manual, conectada y calculada, con historial, auditoría y cierre de periodo | Etapas 1 (historial y cierre), 2 (calculados) y 5 (API con llaves por empresa, migración 0030) construidas; etapas 3 y 4 esperan el registro de la aplicación con Google y Microsoft |
| P5 | Consulting Workspace | Espacio de consultoría y Métis Intelligence: encargos por empresa, ruta Discover–Evolve, actividades, validación y publicación | P0 y P1 en producción (migración 0032 corrida). Sigue P1b |
| P5 | Presentaciones | Motor único para pitch comercial, entregables de consultoría y sesiones; deck corporativo, versiones, PDF y narrativa con IA bajo demanda | Propuesta en el documento 07-presentaciones; D1 espera tu visto bueno |

## 3. Detalle por entregable

**E1 · Posicionamiento (sección 1).** Se sustituye el mensaje principal del sitio por «El sistema de gestión que conecta la estrategia, las personas y el crecimiento» y su texto de apoyo, y en inglés por «The operating system for strategy, people, and growth». Se mantienen las tres prácticas y la firma. No se afirma haber inventado la categoría. Criterio de terminado: textos en ambos idiomas revisados contra la terminología oficial, capturas de escritorio y celular, pruebas verdes.

**E2 · Methodology & Operating Framework v1.0 (sección 2).** Documento rector en `docs/sos/` con: principios, el ciclo de cinco fases con las personas al centro, relación entre consultoría y plataforma, glosario (reutiliza la terminología existente), referencias (sección 12) y diagramas propios. Se entrega en Markdown y en PDF con la marca (tinta, índigo, menta). Criterio: cada concepto remite a dónde vive en la plataforma o se marca como «diseñado, no implementado».

**E3 · Las cinco fases (sección 3).** Una ficha por fase con propósito, fundamentos, actividades, participantes, insumos, herramientas, entregables, duración, criterios de aceptación, riesgos, ejemplo (Grupo Andes, la empresa de la demo) y relación con la plataforma.

**E4 · Las siete herramientas (sección 4).** Alignment Index, Strategy Blueprint, Alignment Map, Performance Scorecard, Management Cadence, Growth Engine y Academy. Cada una con ficha metodológica, instrucciones, ejemplo completo, plantilla y criterios de calidad. El Alignment Index y el Alignment Map reutilizan lo ya construido.

**E5 · Consultant Toolkit y Playbook (sección 5).** Archivos editables reales organizados por fase (documentos, hojas de cálculo y presentaciones), cada uno con instrucciones, ejemplo y criterio de terminado. El Playbook explica cómo conducir un proyecto de punta a punta. La ruta de formación de consultores queda descrita como plan futuro, sin certificación comercial.

**E6 · Growth Engine (sección 6).** Seis capacidades (Market Opportunities, Customer Growth, Revenue Optimization, Business Innovation, Profitable Growth, Growth Experiments) documentadas y presentadas en la sección Growth del sitio. No se agregan menús nuevos a la plataforma.

**E7 · Management Cadence (sección 7).** Documento de las cinco sesiones con propósito, participantes, duración, agenda, información requerida, preguntas de reflexión, decisiones esperadas, compromisos, criterio de cierre y seguimiento. La funcionalidad ya está en el PR #218; el documento describe exactamente lo que hace.

**E8 · Biblioteca de métricas (sección 8).** Diseño técnico: Cascade como referencia; tres formas de actualización; Owner/Contributor; estado de sincronización, historial, auditoría, cierre de periodo y aislamiento por empresa. Hoy existen la carga manual con historial y cierre de periodo, y los indicadores calculados. Las conexiones se construyen después y nunca se simulan.

**E9 · Navegación y experiencia por rol (sección 9).** Inventario de todas las rutas y permisos y mapa de la estructura nueva: Desempeño absorbe Carga mensual; Ejecución agrupa Sesiones, Compromisos, Proyectos y Decisiones; Estrategia agrupa Mapa, MEGA/LAE e Indicadores; configuración en un área secundaria. Todas las rutas actuales siguen funcionando. Se construye después de tu visto bueno sobre el mapa.

**E10 · Ajustes de experiencia (sección 10).** Cambios que se pueden hacer hoy sin base de datos:
- «Todo cargado» solo cuando sí hay algo asignado; si no hay asignaciones, decir «Sin asignaciones».
- «Alineación de la organización» pasa a llamarse «Avance de aprobación de scorecards».
- La alerta de vencimiento no aparece si no hay nada que actualizar.
- Nombres reales en lugar de identificadores.
- Singular y plural en los mensajes.
- Estado y aviso para sesiones vencidas.
- Tablas anchas con desplazamiento y columnas fijas.
- Distinguir «pendiente», «no aplica», «desactualizado» y «sin resultado».

**Revisión del Índice y del modelo de madurez (sección 11).** Documento de brechas antes de cambiar cualquier cosa. No se reemplaza nada y no se afirma validación científica. Hecho: brechas 1 y 5 (texto) y la versión 2 del Índice (pregunta 21 sobre conversaciones 1 a 1 y versión guardada con cada respuesta, migración 0031).

## 4. Calendario de hoy

| Bloque | Trabajo | Resultado verificable |
|---|---|---|
| 1 | Cerrar PR #218 (cadencia) y verificar producción | Despliegue en verde; migración lista para metis-pruebas |
| 2 | E10, ajustes de experiencia | PR con capturas antes y después |
| 3 | E1 y E6 en el sitio (posicionamiento y Growth) | PR con capturas ES/EN, escritorio y celular |
| 4 | E2, E3, E7 y E11 | Documento rector y fichas en Markdown y PDF |
| 5 | E4 y E5 (núcleo) | Fichas de herramientas y primeros archivos editables del Toolkit |
| 6 | E8 y E9 (diseño) | Inventario de rutas, mapa de navegación y diseño de la biblioteca de métricas, para tu aprobación |

## 5. Lo que necesita tu aprobación

1. Aplicar la migración 0025 en metis-pruebas y, después de probar, en producción.
2. El mapa de navegación de seis secciones antes de moverlo en la plataforma.
3. La biblioteca de métricas conectadas: requiere migraciones y credenciales de Microsoft y Google. Va por etapas, primero en pruebas.
4. Los textos finales del sitio (te los muestro con capturas antes de publicar).

## 6. Riesgos y cómo se controlan

El volumen de la sección 5 (archivos por fase) no cabe completo en un día con calidad. Por eso se entrega primero el núcleo, con ejemplo completo, y el resto mañana. Las integraciones de la sección 8 dependen de permisos externos y no se presentan como listas hasta que funcionen de verdad. El cambio de navegación toca a todos los usuarios, así que se diseña y aprueba antes de construirlo. Cada cambio sigue el flujo de siempre: rama, revisión automática, publicación y verificación, con reversa disponible.
