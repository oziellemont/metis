---
titulo: Metric
destacado: library.
subtitulo: Technical design for feeding KPIs manually, through connections, or by calculation.
etiqueta: Technical design
portada: monterrey-huasteca
cierre: cumbre-noche
version: Version 1.0 · December 2026
---

Today the platform only supports manual data entry (Monthly data entry). This document describes how to grow toward connected and calculated data without losing the rules that already work.

<div class="nota">Status: Stages 1, 2 and 5 are built (manual entry with history and period close, calculated KPIs, and a results API with per-company keys). Stages 3 and 4 [Designed, not implemented]: they need the app to be registered with Google and Microsoft. Nothing will be presented as available until it actually works, and no integration is simulated.</div>

## 1. Objective

Every KPI can be fed in three ways: manual entry (what exists today), a connection to an external source, or a calculation from other KPIs. Current rules are kept: each data point has one KPI owner per scope, and missing data never counts as zero.

## 2. Update types

<div class="ciclo c3">
<div><span>Today</span><b>Manual</b><i>The KPI owner enters it in Monthly data entry.</i></div>
<div><span>Stages 3 to 5</span><b>Connected</b><i>Read from Excel, Google Sheets, or an API.</i></div>
<div><span>Stage 2</span><b>Calculated</b><i>A formula over other KPIs.</i></div>
</div>

| Type | How the data is obtained | Who is accountable | Status today |
|---|---|---|---|
| Manual | The KPI owner enters it in Monthly data entry | KPI owner | Built |
| Connected | Excel in OneDrive or SharePoint, Google Sheets, or API | KPI owner validates; the system reads | API built (migration 0030); Excel and Google Sheets not built |
| Calculated | Formula over other KPIs (sum, average, difference, ratio or percentage); defined in Settings → Catalog and recalculated automatically | Administrator defines the formula | Built (stage 2) |

## 3. Roles

<strong>KPI owner.</strong> Accountable for the data in a scope; enters or validates it.

<strong>Contributor.</strong> Provides a component (for example, one region in a national total) but cannot close the period.

<strong>Viewer.</strong> All other users can only view.

## 4. Proposed data model

<strong>metric_sources.</strong> The source of each KPI per scope: type (manual, connected, calculated), provider, reference (file, sheet, cell or range, or URL), frequency, last read, and sync status with its error message.

<strong>metric_formulas.</strong> Expression and list of input KPIs.

<strong>result_history.</strong> Previous value, new value, origin (manual, sync, or calculation), user, and date. Every change is audited.

<strong>period_closes.</strong> Year, month, who closed it, and when. A closed period accepts no changes unless reopened (administrator only, with a reason).

<strong>Credentials.</strong> Microsoft and Google credentials are stored encrypted on the server, never in the browser; one per company.

<strong>Isolation.</strong> Every table carries the company and company-level access policies, like the current ones.

## 5. Rules

1. A connected data point that fails is not replaced by zero or by the previous value: it stays "Pending" with the error visible to the KPI owner.
2. A calculated KPI with any missing input stays "Pending".
3. Closing a period freezes its values and history.
4. Changing a value after close requires reopening the period and leaves a record.
5. A calculated KPI is never entered by hand; its history shows "Automatic calculation". A division by zero or a missing input gives "Pending", never zero.

## 6. Stages

| Stage | What it includes | Requires |
|---|---|---|
| 1 | History and audit of manual entry; period close | Migration only, no third parties |
| 2 | Calculated KPIs: sum, average, difference, ratio and percentage; recalculated in the database when an input changes, a missing input leaves "Pending", and a closed month is not recalculated | Migration 0029 (built; revert in `docs/sql/0029_revertir.sql`) |
| 3 | Google Sheets: read a cell or range with the user's permission | Register the app with Google |
| 4 | Excel in OneDrive and SharePoint | Register the app with Microsoft |
| 5 | Generic API: the client sends results with its own key. An admin creates and revokes keys in Settings → Integrations; the database stores only the key fingerprint. `GET /api/v1/resultados` lists what the key may send and `POST` accepts up to 500 results; each row is validated (closed month, calculated KPI, other company) and the history labels it "Integration (API)" | Migration 0030 (built; rollback in `docs/sql/0030_revertir.sql`) |

Each stage is tested first on a local database with its automated test and reversal script, and goes to production only with approval.
