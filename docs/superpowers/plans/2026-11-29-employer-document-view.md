# Employer Document View, Honest Undo, Replace Progress — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On registration step 3, let employers open their uploaded requirement files in a preview dialog, make Undo honest when the server delete fails, and show progress while a file is replaced.

**Architecture:** One new employer-auth route streams the employer's own document inline; the frontend fetches it as a blob into a new `DocumentPreviewDialog`. `DocumentUploadZone` gets a View button and replace-progress UI; `Step3DocumentUpload` stops swallowing delete failures and feeds upload progress.

**Tech Stack:** Laravel 11 + PHPUnit (sqlite, tables built in `tests/Feature/EmployerRegistrationStep3Test.php`); React + Vitest + Testing Library; axios (`src/services/api.js`); shadcn `Dialog` (`@/components/ui/dialog`).

**Spec:** `docs/superpowers/specs/2026-11-29-employer-document-view-design.md`

## Global Constraints

- Uploads stay instant on pick; no preview-then-confirm. Dashboard banner (`PendingVerificationBanner`), `alert()` messages and the Mayor's Permit expiry order are unchanged.
- View route: `GET /api/employer/register/document/{documentType}/view`, only the logged-in employer's own document; 404 otherwise. Headers: `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`.
- Failed delete copy: `We couldn't remove {label}. Please try again.`
- Replace copy: `Uploading {file name}… {NN}%`.
- Frontend tests run from `C:\Users\jaime\i-peso-capstone-system\i-peso-frontend` in PowerShell (capital C).

## Review Focus

1. A replace that fails must leave the old file name on the card (today it switches to the new name before the upload finishes) — test in Task 3.
2. A delete that 404s (already gone) clears the card; any other failure keeps it — test in Task 3.
3. View on a file whose stored path is missing returns 404 and the dialog shows "We couldn't open this file." instead of a blank frame — tests in Tasks 1 and 2.
4. Closing the preview dialog revokes the blob URL (no leak across repeated views) — test in Task 2.
5. Another employer's document type with the same name is never streamed — test in Task 1.

---

### Task 1: Backend — employer views their own document

**Files:**
- Modify: `i-peso-backend/app/Http/Controllers/Api/EmployerRegistrationController.php` (new `viewDocument`, beside `deleteDocument`)
- Modify: `i-peso-backend/routes/api.php:127` (next to the delete route)
- Test: `i-peso-backend/tests/Feature/EmployerRegistrationStep3Test.php`

**Interfaces:**
- Produces: `GET /api/employer/register/document/{documentType}/view` → file stream or 404.

- [ ] **Step 1: Write the failing tests**
  - `test_employer_can_view_their_own_uploaded_document`: `Storage::fake('local')`, put `employer_documents/permit.pdf`; document row (`mayors_permit`, that path, `mime_type` `application/pdf`) for the acting employer → 200, `Content-Disposition` `inline`, `Cache-Control` contains `no-store`, `X-Content-Type-Options` `nosniff`.
  - `test_employer_cannot_view_another_employers_document_or_a_missing_one`: other employer has `mayors_permit` with a stored file; acting employer has none → 404. Acting employer row whose file is missing on disk → 404.
- [ ] **Step 2: Run** `php artisan test --filter=EmployerRegistrationStep3Test` (in `i-peso-backend`) → the 2 new tests FAIL.
- [ ] **Step 3: Implement** `public function viewDocument(Request $request, string $documentType): StreamedResponse` — `$this->authenticatedEmployer($request)->documents()->where('document_type', $documentType)->latest('document_id')->first()`; 404 if none; locate the file on `documentDisk()` then fall back to `public` (same order as `deleteStoredDocument`); 404 if neither has it; `Storage::disk($disk)->response($path, $document->original_filename ?? 'document', [headers])`. Route: `Route::get('/register/document/{documentType}/view', [EmployerRegistrationController::class, 'viewDocument']);`
- [ ] **Step 4: Run** same command → all PASS.
- [ ] **Step 5: Commit** — `feat(employer): let employers view their own uploaded requirement`

---

### Task 2: Frontend — preview dialog and View button

**Files:**
- Create: `i-peso-frontend/src/pages/employer/components/DocumentPreviewDialog.jsx`
- Modify: `i-peso-frontend/src/services/employerService.js` (add `viewDocument`)
- Modify: `i-peso-frontend/src/pages/employer/components/DocumentUploadZone.jsx` (View button)
- Test: `i-peso-frontend/src/pages/employer/components/__tests__/DocumentPreviewDialog.test.jsx`

**Interfaces:**
- Produces: `employerService.viewDocument(documentType: string): Promise<Blob>` — `GET /employer/register/document/{type}/view`, `responseType: 'blob'`.
- Produces: `<DocumentPreviewDialog open documentType label fileName onClose />` — fetches on open; PDF (`blob.type === 'application/pdf'`) in `<iframe title="{label} preview">`, images in `<img alt="{label}">`; loading text "Opening file…"; error text "We couldn't open this file."; link "Open in new tab" (`href` = blob URL, `target="_blank"`, `rel="noreferrer"`); revokes the blob URL on close/unmount.
- Produces: `DocumentUploadZone` renders a `View` button (aria-label `View {label}`) on uploaded cards, opening the dialog.

- [ ] **Step 1: Write the failing tests** (mock `@/services/employerService`; stub `URL.createObjectURL` → `'blob:doc'`, `URL.revokeObjectURL`):
  - PDF blob → iframe titled `Mayor's Permit preview` with `src` `blob:doc`; "Open in new tab" link `href` `blob:doc`.
  - image/png blob → img with alt `Mayor's Permit`.
  - `viewDocument` rejects → "We couldn't open this file." and no iframe.
  - closing (rerender `open={false}` or click Close) calls `URL.revokeObjectURL('blob:doc')`.
  - `DocumentUploadZone` with `isUploaded` → clicking `View Mayor's Permit` calls `viewDocument('mayors_permit')`.
- [ ] **Step 2: Run** `npx vitest run src/pages/employer/components` → FAIL (module missing).
- [ ] **Step 3: Implement** the three units above.
- [ ] **Step 4: Run** same → PASS; `npx eslint src/pages/employer/components src/services/employerService.js` → clean.
- [ ] **Step 5: Commit** — `feat(employer): preview uploaded requirements before submitting`

---

### Task 3: Frontend — honest Undo and replace progress

**Files:**
- Modify: `i-peso-frontend/src/services/employerService.js` (`uploadDocument(documentType, file, expirationDate = null, onProgress)`)
- Modify: `i-peso-frontend/src/pages/employer/steps/Step3DocumentUpload.jsx` (`handleDocumentUpload`, `handleDocumentDelete`)
- Modify: `i-peso-frontend/src/pages/employer/components/DocumentUploadZone.jsx` (`progress` prop, keep old name until saved)
- Test: `i-peso-frontend/src/pages/employer/steps/__tests__/Step3DocumentUpload.test.jsx`

**Interfaces:**
- Consumes: Task 2's `DocumentUploadZone`.
- Produces: `uploadDocument(..., onProgress?: (percent: number) => void)` via axios `onUploadProgress` (`Math.round(loaded * 100 / total)`).
- Produces: `DocumentUploadZone` props `progress?: number`, `pendingFileName?: string` — while `loading` on an uploaded card, shows `Uploading {pendingFileName}… {progress}%` and a progressbar (`role="progressbar"`, `aria-valuenow`).

- [ ] **Step 1: Write the failing tests** (mock `getRequiredDocuments` → company type set, `required_documents: ['mayors_permit','bir_certificate']`, `uploaded_documents: ['bir_certificate']`, `documents_meta.bir_certificate.original_filename: 'bir-old.pdf'`):
  - `deleteDocument` rejects with `{ response: { status: 500 } }` → after Undo the BIR card still shows `bir-old.pdf` and "We couldn't remove BIR Certificate of Registration (Form 2303). Please try again." is shown.
  - `deleteDocument` rejects with `{ response: { status: 404 } }` → card returns to the empty state.
  - replace: `uploadDocument` calls `onProgress(45)` then stays pending → card shows `Uploading bir-new.pdf… 45%`; resolve → shows `bir-new.pdf`.
  - replace fails (`uploadDocument` rejects) → card still shows `bir-old.pdf`.
- [ ] **Step 2: Run** `npx vitest run src/pages/employer/steps` → FAIL.
- [ ] **Step 3: Implement** — `handleDocumentDelete`: only clear on success or `err.response?.status === 404`, else set the copy above; `handleDocumentUpload`: track `progress[documentType]` and `pending[documentType] = file.name`, clear both in `finally`; `DocumentUploadZone`: drop the early `setFileName(file.name)` in `processFile` (name comes from `fileMeta` after save).
- [ ] **Step 4: Run** same → PASS; eslint on changed files → clean.
- [ ] **Step 5: Commit** — `fix(employer): honest undo and upload progress on requirement cards`

---

### Task 4: Verify

- [ ] `php artisan test` (in `i-peso-backend`) → all PASS.
- [ ] `npx vitest run` (from `C:\…\i-peso-frontend`) → all PASS; `npm run build` → succeeds.
- [ ] Report; push only when asked.
