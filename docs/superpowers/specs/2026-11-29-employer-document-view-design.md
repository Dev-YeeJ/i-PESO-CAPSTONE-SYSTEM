# Employer requirements upload: View, honest Undo, replace progress — design

Date: 2026-11-29 · Size: small change (short design)

## Intent
On registration step 3 (Step3DocumentUpload), employers can't open a file they uploaded,
Undo can claim a file was removed when the server still has it, and replacing a file shows
no progress. Let them check what they uploaded before submitting, and make the card always
tell the truth about what PESO has.

## Goals
- **View**: every uploaded card gets a View button that opens the employer's own file in a
  preview dialog on the same page.
- **Fix #3**: Undo only clears the card once the server confirms the delete (or says the
  file is already gone). On any other failure the card stays as uploaded and shows an error.
- **Fix #6**: replacing a file shows "Uploading <new file name>… NN%" on the card; the old
  file name stays until the new one is saved, and stays if the upload fails.

## Non-goals
- No preview-then-confirm: uploads stay instant on pick.
- Dashboard re-upload banner (PendingVerificationBanner) unchanged.
- `alert()` messages and the Mayor's Permit expiry-date order (#4, #5) unchanged.

## Approaches (chosen: A)
- **A. Preview dialog on the same page** — chosen. Fetch the file as a blob, show it in a
  dialog (PDF in an embedded viewer, image as an image), with "Open in new tab".
- B. Open in a new tab — browsers often block tabs opened after a fetch; leaves the wizard.

## Backend
- `GET /api/employer/register/document/{documentType}/view` (EmployerRegistrationController,
  employer-auth group next to the delete route): streams the logged-in employer's own latest
  document of that type inline (`Content-Disposition: inline`, `X-Content-Type-Options:
  nosniff`, `Cache-Control: private, no-store`), using the same disk lookup as delete.
  404 when they have no such document or the file is missing. Never another employer's file.

## Frontend
- `employerService.viewDocument(documentType) → Blob`; `uploadDocument` gains an optional
  `onProgress(percent)` (axios `onUploadProgress`).
- `DocumentPreviewDialog` (new, `pages/employer/components/`): title = document label,
  file name; PDF via `<iframe>` of the blob URL, images via `<img>`; loading and "couldn't
  open this file" states; "Open in new tab" link; revokes the blob URL on close.
- `DocumentUploadZone`: View button beside Undo / Change File; during a replace, shows the
  new file name with a progress bar; reverts to the old name on failure.
- `Step3DocumentUpload`: `handleDocumentDelete` keeps the card on failure (except 404) and
  shows "We couldn't remove <label>. Please try again."; passes progress to the zone.

## Testing
- Backend: own document streams inline with the headers; another employer's / missing
  type → 404.
- Frontend: View opens the dialog with the file; failed delete keeps the card and shows the
  error, 404 delete clears it; replace shows progress and the new name, failed replace
  keeps the old name.
