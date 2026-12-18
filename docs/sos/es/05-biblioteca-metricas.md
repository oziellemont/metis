---
titulo: Biblioteca de
destacado: métricas.
subtitulo: Diseño técnico para alimentar indicadores de forma manual, conectada o calculada.
etiqueta: Diseño técnico
portada: monterrey-huasteca
cierre: cumbre-noche
version: Versión 1.0 · Diciembre 2026
---

Hoy la plataforma sólo tiene captura manual de resultados (Carga mensual). Este documento describe cómo crecer hacia datos conectados y calculados sin perder las reglas que ya funcionan.

<div class="nota">Estado: Etapas 1 y 2 construidas (carga manual con historial y cierre de periodo, e indicadores calculados); la migración 0029 de los calculados se prueba primero en el ambiente de pruebas. Etapas 3 a 5 [Diseñado, no implementado]. Nada se presentará como disponible hasta que funcione de verdad, y ninguna integración se simula.</div>

## 1. Objetivo

Que cada indicador pueda alimentarse de tres formas: captura manual (lo que existe hoy), conexión a una fuente externa o cálculo a partir de otros indicadores. Se conservan las reglas actuales: un dato tiene un Owner por alcance y un faltante nunca cuenta como cero.

## 2. Tipos de actualización

<div class="ciclo c3">
<div><span>Hoy</span><b>Manual</b><i>El Owner lo captura en Carga mensual.</i></div>
<div><span>Etapas 3 a 5</span><b>Conectado</b><i>Se lee de Excel, Google Sheets o una API.</i></div>
<div><span>Etapa 2</span><b>Calculado</b><i>Fórmula sobre otros indicadores.</i></div>
</div>

| Tipo | Cómo se obtiene el dato | Quién responde | Estado hoy |
|---|---|---|---|
| Manual | El Owner lo captura en Carga mensual | Owner | Construido |
| Conectado | Excel en OneDrive o SharePoint, Google Sheets o API | Owner valida; el sistema lee | No construido |
| Calculado | Fórmula sobre otros indicadores (suma, promedio, resta, razón o porcentaje); se define en Configuración → Catálogo y se recalcula solo | Administrador define la fórmula | Construido (etapa 2) |

## 3. Roles

<strong>Owner.</strong> Responsable del dato en un alcance; lo captura o lo valida.

<strong>Contributor.</strong> Aporta un componente (por ejemplo, una región en un total nacional) sin poder cerrar el periodo.

<strong>Consulta.</strong> Los demás usuarios sólo consultan.

## 4. Modelo de datos propuesto

<strong>metric_sources.</strong> Fuente de cada indicador por alcance: tipo (manual, conectado, calculado), proveedor, referencia (archivo, hoja, celda o rango, o URL), frecuencia, última lectura y estado de sincronización con su mensaje de error.

<strong>metric_formulas.</strong> Expresión y lista de indicadores de entrada.

<strong>result_history.</strong> Valor anterior, valor nuevo, origen (manual, sincronización o cálculo), usuario y fecha. Toda modificación queda auditada.

<strong>period_closes.</strong> Año, mes, quién cerró y cuándo. Un periodo cerrado no acepta cambios sin reabrirlo (sólo administrador, con motivo).

<strong>Credenciales.</strong> Las de Microsoft y Google se guardan cifradas del lado del servidor, nunca en el navegador; una por empresa.

<strong>Aislamiento.</strong> Todas las tablas llevan la empresa y políticas de acceso por empresa, igual que las actuales.

## 5. Reglas

1. Un dato conectado que falla no se reemplaza por cero ni por el valor anterior: queda «Pendiente» con el error visible para el Owner.
2. Un calculado con alguna entrada faltante queda «Pendiente».
3. El cierre de periodo congela los valores y su historial.
4. Cambiar un valor después del cierre requiere reabrir el periodo y deja registro.
5. Un indicador calculado no se captura a mano; su historial muestra «Cálculo automático». Una división entre cero o una entrada faltante dan «Pendiente», nunca cero.

## 6. Etapas

| Etapa | Qué incluye | Requiere |
|---|---|---|
| 1 | Historial y auditoría de la carga manual; cierre de periodo | Sólo migración, sin terceros |
| 2 | Indicadores calculados: suma, promedio, resta, razón y porcentaje; se recalculan en la base de datos al cambiar una entrada, un faltante deja «Pendiente» y un mes cerrado no se recalcula | Migración 0029 (construida; reversa en `docs/sql/0029_revertir.sql`) |
| 3 | Google Sheets: lectura de una celda o rango con permiso del usuario | Registrar la aplicación con Google |
| 4 | Excel en OneDrive y SharePoint | Registrar la aplicación con Microsoft |
| 5 | API genérica: el cliente envía resultados con una llave propia | Migración y llaves por empresa |

Cada etapa se prueba primero en el ambiente de pruebas, con su script de reversa, y pasa a producción sólo con aprobación.
