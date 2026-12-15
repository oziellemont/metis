# Propuesta de navegación — mêtis Align (6 secciones)

Estado: **propuesta para aprobación**. No se ha movido nada en la plataforma. Todas las rutas actuales se conservan (los enlaces guardados y las notificaciones siguen funcionando); sólo cambia cómo se agrupan en el menú.

## 1. Menú actual (inventario)

| Grupo actual | Opción | Ruta | Quién la ve |
|---|---|---|---|
| (arriba) | mêtis Academy | /academy, /academy/[id] | Todos (obligatoria al inicio) |
| Mi espacio | Inicio | /inicio | Todos |
| Mi espacio | Mi Scorecard | /scorecard | Todos |
| Mi espacio | Carga mensual | /carga | Todos (sólo carga lo que le toca como Owner) |
| Mi espacio | Sesiones | /sesiones, /sesiones/[id] | Todos (la dirección ve además las trimestrales y anuales) |
| Mi espacio | Compromisos | /compromisos | Todos |
| Mi espacio | Mapa de alineación | /mapa | Todos |
| Mi espacio | Indicadores | /indicadores | Todos |
| Mi espacio | Proyectos | /proyectos | Todos |
| Mi espacio | Mi equipo | /equipo, /equipo/[id] | Todos (vacío si no tiene reportes) |
| Mi espacio | Reportes | /reportes | Todos |
| Configuración | Estrategia (MEGA y LAE) | /config/estrategia | Administrador y líder (sólo el administrador edita) |
| Configuración | Catálogo de elementos | /config/catalogo | Administrador y líder |
| Configuración | Alcances | /config/alcances | Administrador y líder |
| Configuración | Unidades de medida | /config/unidades | Administrador y líder |
| Configuración | Usuarios y roles | /config/usuarios | Administrador y líder (sólo el administrador cambia roles) |
| Configuración | Notificaciones | /config/notificaciones | Administrador y líder |
| mêtis | Consola de clientes | /consola | Sólo equipo mêtis |

Problema: 10 opciones planas en «Mi espacio», sin relación visible con las fases del método (Diseñar, Alinear, Ejecutar) y con la estrategia escondida dentro de «Configuración».

## 2. Menú propuesto

| Sección | Contiene | Rutas | Comentario |
|---|---|---|---|
| **Inicio** | Resumen personal, pendientes | /inicio | Sin cambios |
| **Estrategia** | MEGA y LAE (lectura para todos), Mapa de alineación, Indicadores | /config/estrategia, /mapa, /indicadores | La estrategia deja de estar escondida en Configuración; todos la consultan, sólo el administrador la edita (igual que hoy) |
| **Desempeño** | Mi Scorecard, Carga mensual, Reportes | /scorecard, /carga, /reportes | «Carga mensual» queda como pestaña dentro de Desempeño y conserva su contador rojo |
| **Ejecución** | Sesiones, Compromisos, Proyectos, Decisiones | /sesiones, /compromisos, /proyectos, /sesiones#decisiones | Decisiones es la bitácora que ya existe dentro de Sesiones; sólo se le da acceso directo |
| **Mi equipo** | Equipo y detalle por persona | /equipo, /equipo/[id] | Se oculta si la persona no tiene reportes directos |
| **Academy** | Cursos y avance | /academy | Se mantiene el bloqueo inicial |

**Área secundaria «Configuración»** (icono de engrane, al pie del menú, sólo administrador y líder): Catálogo de elementos, Alcances, Unidades de medida, Usuarios y roles, Notificaciones. **Consola de clientes** sigue apareciendo sólo para el equipo mêtis.

## 3. Reglas que no cambian

1. Ninguna ruta se borra ni se renombra.
2. Los permisos son los mismos: la visibilidad de Configuración sigue siendo administrador o líder; las acciones de borrar, cambiar roles y editar la MEGA siguen siendo sólo del administrador.
3. Los contadores (carga pendiente, sesiones por aprobar o vencidas, compromisos vencidos) se muestran en la sección que los contiene y en la opción interna.
4. El buscador global sigue encontrando todas las páginas.
5. En celular el menú es el mismo, en un panel lateral.

## 4. Cómo se implementaría (después de aprobar)

Un solo cambio en el menú lateral (`Shell.tsx`): secciones plegables con sus opciones dentro y una barra de pestañas en la parte superior de Desempeño y Ejecución. No requiere migraciones de base de datos. Se prueba en el demo con los 8 usuarios (administrador, líderes y colaboradores) antes de publicar.
