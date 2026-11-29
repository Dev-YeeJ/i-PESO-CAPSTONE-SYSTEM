# Admin report preview + placement report dates — design

Date: 2026-11-29 · Size: medium (one shared component, the same small change on ~10 pages)

## Intent
Admins download reports without seeing them first. Add a **Preview** button next to each
report export so they can check the exact file before saving it. Also show Birth Date and
Date Hired on the placement report in one formal, readable format everywhere.

## Goals
- A **Preview** button beside every admin report export listed below. It opens the exact
  file the Export button would download; a **Download** button inside saves that same file.
- Placement report Birth Date / Date Hired read **`November 3, 2026`** on screen, in the CSV
  and in the PDF.

## Non-goals / anti-goals
- Export buttons keep downloading in one click (preview is optional — user chose (b)).
- Single-chart download menus, the Labor Analytics ZIP, and the hiring activity report
  (already has a preview) are unchanged.
- No new backend report endpoints. A preview that can differ from the downloaded file is
  the failure to avoid.

## Approaches (chosen: A)
- **A. Preview the exact file** — chosen. Fetch the same blob Export fetches and show it in
  one shared dialog; Download saves that blob (no second fetch).
- B. Per-report preview endpoints + on-screen layouts — ~10 routes/layouts, can drift from
  the real file.

## Shared piece
`src/components/reports/ReportPreviewDialog.jsx` — props `{ open, title, filename, load, onClose }`
where `load: () => Promise<Blob>` is the page's existing export call.
- PDF (`application/pdf` or `.pdf`) → embedded viewer (`<iframe>` of a blob URL).
- CSV / the job-fair "Excel" export (it is CSV) → table; first **200** rows, with
  "Showing 200 of N rows" when longer. Quoted fields with commas/newlines parse correctly.
- Anything else → "Preview isn't available for this file type." + Download.
- States: "Preparing preview…", "We couldn't prepare this report." (with Try again).
- **Download** saves the loaded blob under `filename`; blob URL revoked on close.
- Each page adds a `Preview` button (eye icon, outline/ghost) beside its Export button.

## Where Preview goes (one per export)
| Page | Exports previewed |
|---|---|
| DOLE Reporting → Placement report detail | CSV, PDF |
| DOLE Reporting | SPRS PDF |
| System Reports → Analytics report detail | CSV, PDF |
| Constituent CRM → Job seeker detail | NSRP PDF |
| Constituent CRM → Employers list | CSV |
| Constituent CRM → Job seekers list | CSV |
| System Reports → Activity logs | CSV (current filters) |
| Job fairs list / detail / check-in | Attendance PDF, attendance Excel (CSV) |
| Job fair detail | Invitation letter PDF, results (ROI Form 3 PDF) |
| Labor Analytics → Download all | Full report (PDF) |

Labor Analytics: `downloadAllCharts` gains a way to return the PDF as a Blob instead of
saving it, so the dialog can show it.

## Placement report dates
- Format: `November 3, 2026` (`F j, Y`; no leading zero, full month).
- Screen: the records table formats `birth_date` / `date_hired` from the date part only
  (no timezone shift); empty stays empty.
- CSV export and PDF: same format server-side (`Carbon::format('F j, Y')`); PDF changes from
  `Nov 03, 2026`.

## Testing
- Dialog: PDF → viewer; CSV → table incl. quoted commas; 250-row CSV shows 200 + note;
  failed load → error + Try again; Download saves the same blob with the filename; unknown
  type → message + Download.
- Each page: Preview button present and opens the dialog with that page's export call.
- Dates: screen shows `November 3, 2026`; CSV and PDF data use the same format.

## Left to the builder
Button placement/variant within each page's existing toolbar; dialog sizing.
