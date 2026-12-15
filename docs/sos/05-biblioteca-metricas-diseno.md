# Biblioteca de métricas · diseño técnico

Estado: **[Diseñado, no implementado]**. Hoy la plataforma sólo tiene carga manual de resultados (Carga mensual). Nada de lo descrito aquí se presentará como disponible hasta que funcione de verdad, y ninguna integración se simula.

## 1. Objetivo

Que cada indicador pueda alimentarse de tres formas: captura manual (lo que existe hoy), conexión a una fuente externa, o cálculo a partir de otros indicadores. Se conservan las reglas actuales: un dato tiene un Owner por alcance y un faltante nunca cuenta como cero.

## 2. Tipos de actualización

| Tipo | Cómo se obtiene el dato | Quién responde | Estado hoy |
|---|---|---|---|
| Manual | El Owner lo captura en Carga mensual | Owner | Construido |
| Conectado | Se lee de Excel en OneDrive o SharePoint, de Google Sheets o de una API | Owner (valida); sistema (lee) | No construido |
| Calculado | Fórmula sobre otros indicadores (por ejemplo, suma de regiones o razón entre dos) | Owner de la fórmula | No construido |

## 3. Roles

**Owner**: responsable del dato en un alcance; captura o valida. **Contributor**: aporta un componente (por ejemplo, una región en un total nacional) sin poder cerrar el periodo. Los demás usuarios sólo consultan.

## 4. Modelo de datos propuesto (schema `metis`)

- `metric_sources`: id, tenant_id, element_scope_id, tipo (`manual` | `connected` | `calculated`), proveedor (`onedrive` | `sharepoint` | `gsheets` | `api`), referencia (archivo, hoja, celda o rango, o URL), frecuencia, última lectura, estado de sincronización (`ok` | `error` | `pendiente`), mensaje de error.
- `metric_formulas`: id, tenant_id, element_scope_id, expresión, lista de element_scope_id de entrada.
- `result_history`: id, result_id, valor anterior, valor nuevo, origen (`manual` | `sync` | `calc`), usuario, fecha. Toda modificación queda auditada.
- `period_closes`: tenant_id, año, mes, cerrado_por, fecha. Un periodo cerrado no acepta cambios sin reabrirlo (sólo administrador, con motivo).
- Credenciales de Microsoft y Google: guardadas cifradas del lado del servidor, nunca en el navegador; un token por empresa.
- Todas las tablas con `tenant_id` y políticas RLS para aislar empresas, igual que las actuales.

## 5. Reglas

Un dato conectado que falla no se reemplaza por cero ni por el valor anterior: queda «Pendiente» con el error visible para el Owner. Un calculado con alguna entrada faltante queda «Pendiente». El cierre de periodo congela los valores y su historial. Cambiar un valor después del cierre requiere reabrir y deja registro.

## 6. Etapas

1. Historial y auditoría de la carga manual, y cierre de periodo (sólo migración, sin terceros).
2. Calculados.
3. Google Sheets (lectura de una celda o rango con permiso del usuario).
4. Excel en OneDrive y SharePoint (Microsoft Graph).
5. API genérica (el cliente envía resultados con una llave propia).

Cada etapa: migración en metis-pruebas primero, script de reversa en `docs/sql/`, aprobación de Oziel antes de producción. Las etapas 3 y 4 requieren registrar la aplicación con Google y Microsoft (credenciales que debe dar el dueño de la cuenta).
