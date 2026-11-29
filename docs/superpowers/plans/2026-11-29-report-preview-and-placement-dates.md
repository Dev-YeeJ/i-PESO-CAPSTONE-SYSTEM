# Admin Report Preview + Placement Dates — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Preview button beside every admin report export that shows the exact file before saving it, and show placement report Birth Date / Date Hired as `November 3, 2026` everywhere.

**Architecture:** One shared `ReportPreviewDialog` (PDF viewer / CSV table / fallback) driven by a `useReportPreview()` hook and a `PreviewReportButton` wrapper. Each page passes the same loader function and filename its Export already uses. Placement dates are formatted server-side for CSV/PDF and client-side on screen.

**Tech Stack:** React + Vitest/Testing Library, shadcn `Dialog`, lucide icons; Laravel + PHPUnit; jsPDF (Labor Analytics full report).

**Spec:** `docs/superpowers/specs/2026-11-29-report-preview-and-placement-dates-design.md`

## Global Constraints

- Export buttons keep one-click download; Preview is an extra button (user chose (b)).
- Preview shows the exact blob the export call returns; Download inside saves that same blob (no second fetch).
- CSV preview: first **200** rows, note `Showing 200 of {N} rows` when longer.
- Copy: `Preview`, `Preparing preview…`, `We couldn't prepare this report.`, `Try again`, `Download`, `Preview isn't available for this file type.`
- Date format: `November 3, 2026` (PHP `F j, Y`).
- Unchanged: single-chart menus, Labor Analytics ZIP, hiring activity report preview.
- Frontend tests from `C:\Users\jaime\i-peso-capstone-system\i-peso-frontend` (capital C) in PowerShell.

## Review Focus

1. CSV fields with quoted commas, quotes and line breaks (addresses, names) must stay in their own cells — test in Task 2.
2. A date-only value like `2026-11-03` must not shift a day in the Philippines timezone when formatted on screen — test in Task 1.
3. A loader that fails (server error) shows the error with Try again, and Try again re-runs the loader — test in Task 2.
4. Opening Preview twice in a row (different reports) must show the second report, not a stale first — test in Task 2.
5. A CSV with a BOM (`\uFEFF`) header must not show a stray character in the first column name — test in Task 2.

---

### Task 1: Placement report dates

**Files:**
- Modify: `i-peso-backend/app/Http/Controllers/Api/Admin/AdminPlacementReportController.php` (`exportCsv` dates; `exportPdf` `$date` closure → `F j, Y`)
- Create: `i-peso-frontend/src/utils/formatLongDate.js`
- Modify: `i-peso-frontend/src/pages/admin/4-government-dole/dole-reporting/AdminPlacementReportPage.jsx:164-166` (format `birth_date`, `date_hired` cells)
- Test: `i-peso-backend/tests/Feature/` placement report test file (find the one hitting `/admin/placement-reports/{id}/export`; else create `AdminPlacementReportExportTest.php`), `i-peso-frontend/src/utils/__tests__/formatLongDate.test.js`

**Interfaces:**
- Produces: `formatLongDate(value: string|null): string` — `'2026-11-03'` or `'2026-11-03T00:00:00.000000Z'` → `'November 3, 2026'`; null/'' → `''`; uses the date part only (no timezone shift).

- [ ] **Step 1: Failing tests** — backend: CSV body contains `November 3, 2026` for a record with `birth_date`/`date_hired` 2026-11-03 and not `2026-11-03`; frontend: `formatLongDate('2026-11-03')`, `formatLongDate('2026-11-03T00:00:00.000000Z')` → `November 3, 2026`; `formatLongDate(null)` → `''`.
- [ ] **Step 2: Run** — `php artisan test --filter=<that test>` and `npx vitest run src/utils/__tests__/formatLongDate.test.js` → FAIL.
- [ ] **Step 3: Implement** — CSV: date fields via `optional($record->{$f})->format('F j, Y')`; PDF closure `format('F j, Y')`; page cells use `formatLongDate` for those two keys.
- [ ] **Step 4: Run** same → PASS.
- [ ] **Step 5: Commit** — `fix(placement): formal readable dates on screen, CSV and PDF`

---

### Task 2: Shared report preview

**Files:**
- Create: `i-peso-frontend/src/components/reports/ReportPreviewDialog.jsx`
- Create: `i-peso-frontend/src/components/reports/PreviewReportButton.jsx`
- Create: `i-peso-frontend/src/hooks/useReportPreview.jsx`
- Create: `i-peso-frontend/src/utils/parseCsv.js`
- Test: `i-peso-frontend/src/components/reports/__tests__/ReportPreviewDialog.test.jsx`, `i-peso-frontend/src/utils/__tests__/parseCsv.test.js`

**Interfaces:**
- Produces: `parseCsv(text: string): string[][]` — RFC 4180 (quoted commas, `""` escapes, CRLF/LF, line breaks in quotes), strips a leading BOM.
- Produces: `<ReportPreviewDialog open title filename load onClose />` — `load: () => Promise<Blob>`; runs `load` on each opening (fresh body per opening); PDF if `blob.type === 'application/pdf'` or filename ends `.pdf`; CSV if type `text/csv`/`application/vnd.ms-excel` or filename ends `.csv`; Download saves the loaded blob as `filename`.
- Produces: `useReportPreview() → { openPreview({ title, filename, load }), previewDialog }` — for `PageHeader` action arrays.
- Produces: `<PreviewReportButton title filename load size? variant? label? />` — renders an eye-icon `Preview` button (default label) and its dialog.

- [ ] **Step 1: Failing tests** (stub `URL.createObjectURL` → `'blob:r'`, `revokeObjectURL`; spy on anchor `click` to capture `download`):
  - parseCsv: `'a,"b, c","say ""hi"""\r\n1,"line\nbreak",3'` → `[['a','b, c','say "hi"'],['1','line\nbreak','3']]`; `'\uFEFFName,Age\nAna,30'` → first header `Name`.
  - PDF blob → iframe `title="{title} preview"` with `src` `blob:r`.
  - CSV of header + 250 rows → 200 body rows and text `Showing 200 of 250 rows`.
  - load rejects → `We couldn't prepare this report.`; click `Try again` → `load` called twice.
  - `application/zip` blob → `Preview isn't available for this file type.` and a Download button.
  - Download → anchor `download` equals `filename`, `load` called once.
  - PreviewReportButton: open with loader A, close, rerender with loader B, open → B's content shown.
- [ ] **Step 2: Run** `npx vitest run src/components/reports src/utils/__tests__/parseCsv.test.js` → FAIL.
- [ ] **Step 3: Implement** the four units.
- [ ] **Step 4: Run** same → PASS; eslint on new files → clean.
- [ ] **Step 5: Commit** — `feat(reports): shared preview for report downloads`

---

### Task 3: Preview on report detail pages

**Files:**
- Modify: `AdminPlacementReportPage.jsx:177-183` — `PreviewReportButton` beside Export CSV (`exportPlacementReport(d.id)`, `placement-report-{id}.csv`) and Export PDF (`exportPlacementReportPdf(d.id)`, `placement-report-{id}.pdf`)
- Modify: `DOLEReportingPage.jsx` — Preview beside the table's "View PDF" (row) and the "Download PDF" button (`adminService.exportSprsPdf(id)`, `sprs-{id}.pdf`)
- Modify: `5-system-reports/labor-analytics/AnalyticsDetailPage.jsx:54-55` — header actions via `useReportPreview` for CSV and PDF (`adminService.exportReport(id, format)`, `analytics-report-{id}.{format}`)
- Modify: `_components/DownloadNSRPButton.jsx` — extract `loadNsrpPdf()` (returns `{ blob, filename }`); add a Preview button beside Download using it
- Test: `i-peso-frontend/src/pages/admin/2-constituent-crm/job-seekers/__tests__/JobSeekerDetailPage.test.jsx` (NSRP Preview opens the PDF), new `.../dole-reporting/__tests__/AdminPlacementReportPage.test.jsx` (detail shows `November 3, 2026`; Preview CSV opens table)

**Interfaces:** Consumes Task 2's `PreviewReportButton`, `useReportPreview`; Task 1's `formatLongDate`.

- [ ] **Step 1: Failing tests** as listed above.
- [ ] **Step 2: Run** those two files → FAIL.
- [ ] **Step 3: Implement** the four pages.
- [ ] **Step 4: Run** → PASS; eslint on changed files → clean.
- [ ] **Step 5: Commit** — `feat(reports): preview placement, SPRS, analytics and NSRP reports`

---

### Task 4: Preview on list exports and job fairs

**Files:**
- Modify: `EmployersListPage.jsx:213`, `JobSeekersListPage.jsx:238` — `useReportPreview` action `Preview CSV` with the same params and filename as `handleExport`
- Modify: `ActivityLogsPage.jsx:114` — `Preview CSV` with `exportActivityLogs(filters)`, `activity-log-{date}.csv`
- Modify: `JobFairsListPage.jsx:212-213`, `JobFairCheckInPage.jsx:235-236`, `JobFairDetailPage.jsx:287, 381-382, 459` — Preview beside attendance PDF/CSV, Announcement PDF, RO1-JF Form 3, same loader/filename as each `blobDownload` call
- Test: `i-peso-frontend/src/components/reports/__tests__/` — none new (behaviour covered in Task 2); verification by lint + build + suite

**Interfaces:** Consumes Task 2.

- [ ] **Step 1:** Add the Preview buttons/actions.
- [ ] **Step 2: Run** `npx eslint` on the six files → clean; `npx vitest run src/pages/admin` → PASS.
- [ ] **Step 3: Commit** — `feat(reports): preview directory, activity log and job fair exports`

---

### Task 5: Labor Analytics full report preview

**Files:**
- Modify: `i-peso-frontend/src/utils/chartReportExport.jsx` — `downloadAllCharts({ ..., deliver = 'save' })`; `deliver: 'blob'` returns the PDF `Blob` (`pdf.output('blob')`) instead of saving
- Modify: `i-peso-frontend/src/components/reports/DownloadAllCharts.jsx` — add a `Preview full report (PDF)` option opening `ReportPreviewDialog` with a loader calling `downloadAllCharts({ ..., format: 'pdf', deliver: 'blob' })`
- Test: `src/utils/__tests__/chartReportExport.test.jsx` (deliver `'blob'` returns a Blob and saves nothing), `src/components/reports/__tests__/DownloadMenus.test.jsx` (option opens the preview)

- [ ] **Step 1: Failing tests** as listed.
- [ ] **Step 2: Run** those two files → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS; eslint → clean.
- [ ] **Step 5: Commit** — `feat(reports): preview the labor analytics full report`

---

### Task 6: Verify

- [ ] `php artisan test` → all PASS. `npx vitest run` → all PASS. `npm run build` → OK.
- [ ] Report; push only when asked.
