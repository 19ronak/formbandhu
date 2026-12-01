# Security Summary

FormBandhu has been hardened across client validation, server-side API validation, file upload inspection, session management, and document serving:

1. **Strict Document Upload Validation & Payload Blocking**:
   - All uploaded application documents and physical-form scans are verified using magic-byte file signatures (`%PDF-`, JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`), file structure markers (`%%EOF`, JPEG `FF D9`, PNG `IHDR`/`IEND`), and `unpdf` structural parsing.
   - Empty (0-byte), truncated (<32 bytes), oversized (>5 MB / template limit), double-extension (`doc.pdf.exe`), dangerous-extension (`.exe`, `.js`, `.svg`, `.html`, `.zip`, etc.), and spoofed MIME/extension files are rejected with HTTP 400.
   - PDFs containing active content keywords (`/JavaScript`, `/JS`, `/Launch`, `/OpenAction`, `/AA`, `/RichMedia`, `/EmbeddedFile`) are rejected before storage.
   - Uploads are restricted to template-defined allowed types, applicable conditional document requirements (`showWhen`), and single-file-per-slot enforcement (`409 Conflict` unless explicit `replace=true` replaces the old file cleanly).
   - Document category verification inspects extracted PDF text against expected document keywords and rejects mismatched or unrelated PDFs (for example, uploading a PAN PDF to an Income Certificate slot returns HTTP 400). Image/scanned uploads without extractable text are honestly marked `manual_review_needed` rather than falsely claiming verification.

2. **Private Document Serving & Access Control**:
   - Uploaded documents are stored in a private server directory (`UPLOAD_DIR`) outside `public/` and `dist/` with UUID-generated filenames, never trusting user-supplied filenames.
   - `GET /api/documents/:docId/download` enforces owner authentication (`user_id` check returning 404 to non-owners) and serves files with `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, and sanitized `Content-Disposition: attachment`.

3. **Server-Side Input, Cross-Field, Profile & Portal Validation**:
   - `src/lib/engine.ts` and `server/validation.ts` share strict validation across all templates, enforcing option allowlists, semantic formats (names, non-future valid calendar DOBs, age bounds, 10-digit Indian mobile numbers, 6-digit PIN codes, email, PAN, IFSC, Verhoeff-validated Aadhaar, bank account lengths), script/HTML tag rejection (`<script>`, `javascript:`, inline event handlers), symbol-spam rejection, and bounded numeric inputs.
   - Cross-field and scheme-specific rules enforce exact DOB-to-age consistency, Maharashtra residence duration `<=` age, distinct college preferences (`preferredInstitution1 !== preferredInstitution2`), lateral-entry Diploma prerequisite, passing year `>= birthYear + 13`, and mandatory document completion before `ready_to_transfer`, transfer-code creation, or receipt confirmation.
   - `PUT /api/auth/profile`, `POST /api/auth/register`, `POST /api/test-portal/submit`, and `POST /api/physical-form/analyze` validate all inputs server-side, and `POST /api/auth/change-password` revokes all other active sessions for the account.

4. **Sensitive Field Masking & Prototype Disclosure**:
   - Review, receipt confirmation, and exported PDFs mask sensitive identifiers (`pan`, `aadhaar`, `bank_account`) while preserving user-visible workflow continuity.
   - A clear prototype disclaimer banner is displayed across all core pages, alongside an accessible submission confirmation modal (`role="dialog"`) explicitly stating that FormBandhu is a demonstration prototype and does not submit data to government authorities.

## PoC Verification

All 19 automated end-to-end and security test cases in `tests/verify_e2e.ts` were executed against a production server instance (`NODE_ENV=production`, isolated temporary SQLite + upload directory on port 3197) and passed (`19/19`):

- **Document Upload Security (`TC-10`, `TC-17`)**: Confirmed HTTP 400 rejection for an executable disguised as `.pdf`, 0-byte empty file, `doc.pdf.exe` double extension, PDF with `/OpenAction` `/JavaScript`, truncated PDF missing `%%EOF`, PAN PDF uploaded to an Income requirement, and unrelated PDF text. Confirmed valid PNG stores privately with status `manual_review_needed`, valid PDFs match with `content_matched`, duplicate uploads return 409 without `replace=true`, `replace=true` deletes the previous file, and download headers include `Cache-Control: private, no-store` and `Content-Security-Policy: default-src 'none'; sandbox`.
- **Field, Cross-Field & Mandatory Document Enforcement (`TC-08`, `TC-09`, `TC-18`, `TC-19`)**: Confirmed HTTP 400 rejection for tampered select options, digit/script-injected names, future DOBs, invalid mobile/PIN/PAN/email/marks/income values, CET score omission on CAP route, missing `diploma` on `direct_second_year`, duplicate institution preferences, age mismatch and `yearsInMaharashtra > age` on Domicile, missing documents on `/api/transfers/create`, invalid profile updates, and invalid Test Portal submissions.
- **Auth, Isolation, Transfer Bridge, Receipt Modal Flow & RBAC (`TC-01`..`TC-07`, `TC-11`..`TC-16`, `TC-19`)**: Verified non-enumerating password reset, password rotation, owner-only document/application isolation (401/404), portal-bound single-use transfer codes (400/409/410), receipt confirmation (`POST /api/applications/:id/verify-submission-code` -> `demo_submission_confirmed`), admin claim lockouts (403), template version preservation, and account deletion cleanup.
