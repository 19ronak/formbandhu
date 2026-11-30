# FormBandhu — Verification & Testing Report

**Project:** FormBandhu (*A Configurable Multilingual Framework for Guided Public-Service Application Processing*)  
**Test Execution Environment:** Node.js `v22.23.5`, Express + SQLite (`better-sqlite3`), Vite `v8.3.0`, TypeScript `tsc --noEmit`  
**Automated Suite:** `tests/verify_e2e.ts` executed against live production `node server.ts` on an isolated temporary SQLite database (`FORMBANDHU_DATA_DIR`).

---

## 1. Build, Type-Check & Compilation Verification

| Check | Command | Expected Result | Observed Result | Status |
|---|---|---|---|---|
| Production bundle | `npm run build` (`vite build`) | Bundles `index.html` and `test-portal.html` cleanly | Build succeeded (`dist/index.html`, `dist/test-portal.html`) | **PASS** |
| Static type-check | `npm run lint` (`tsc --noEmit`) | Zero TypeScript errors across client, shared templates, and server | Exited `0` with zero diagnostics | **PASS** |
| Node 22 server startup | `node server.ts` | Server boots and listens cleanly | Logged `FormBandhu server running on http://0.0.0.0:3199` | **PASS** |

---

## 2. Functional, Security & End-to-End Test Cases (Actually Executed)

| Test Case ID | Feature | Test Scenario | Expected Result | Actual Result | Pass / Fail | Known Issue / Next Action |
|---|---|---|---|---|---|---|
| **TC-01** | Multi-Page Public Serving | Request `GET /`, `/catalogue` (nested SPA refresh), and `/test-portal.html` in production mode | Main app, nested SPA route, and separate Test Portal return HTTP 200 HTML | `GET /` (`200`), `GET /catalogue` (`200`), `GET /test-portal.html` (`200`) | **PASS** | None |
| **TC-02** | Service Catalogue & Templates | Request `GET /api/categories` and `GET /api/templates` | Returns seeded categories and 3 active templates | Loaded 3+ categories and 3 active templates (`maharashtra-scholarship`, `maharashtra-college-admission`, `aaple-sarkar-domicile-prep`) | **PASS** | None |
| **TC-03** | Chrome Extension Packaging | Request `GET /api/extension/download` and inspect ZIP entries | Valid MV3 zip with `manifest.json`, `popup.html`, `popup.js`, `content.js`, icons | Valid `14,183`-byte ZIP with `manifest_version: 3` and all assets | **PASS** | Desktop Chrome unpacked load requires manual developer-mode browser step |
| **TC-04** | Registration & Privilege Escalation Defense | `POST /api/auth/register` with injected `role: "admin"` | Server ignores client role and creates `applicant` | Created `asha.patil@example.test` with forced `role: "applicant"` (`201`) | **PASS** | None |
| **TC-05** | Auth, Logout & Session Invalidation | Bad password login; logout; reuse invalidated token; re-login | Bad password `401`; post-logout `/api/auth/me` `401`; valid login `200` | Bad login `401`, token rejected `401` after logout, re-login `200` | **PASS** | None |
| **TC-06** | Password Recovery & Rotation | `POST /api/auth/forgot-password` and `POST /api/auth/change-password` | Non-enumerating response (`emailDeliveryConfigured: false`), no leaked token; old password rejected after rotation | Forgot-password returned `200` with `emailDeliveryConfigured: false`; rotated password; old password rejected (`401`) | **PASS** | Outbound SMTP is not attached in free-tier prototype |
| **TC-07** | Synthetic Demo Account & Reset | `POST /api/auth/demo-login` followed by `POST /api/auth/demo-reset` | Logs in as synthetic non-admin demo applicant and restores clean draft | Logged in `demo.applicant@example.test` (`role: applicant`) and reset (`200`) | **PASS** | None |
| **TC-08** | Configurable Engine (Scholarship & Conditional Logic) | Create scholarship draft; submit `renewal` without conditional `previousMahaDbtId`; submit valid data | Missing conditional field rejected (`400`); valid conditional payload saved (`200`) on `templateVersion: 1` | Rejected missing `previousMahaDbtId` (`400`); saved valid app `app-09473b785c7e` (`200`) | **PASS** | None |
| **TC-09** | Configurable Engine (Admission CAP vs Non-CAP & Domicile) | Load Admission & Domicile templates via same engine; omit `entranceScore` on CAP route vs non-CAP | CAP route rejects missing `entranceScore` (`400`); non-CAP passes without CET (`200`); Domicile passes (`200`) | CAP missing CET returned `400`; non-CAP admission and domicile validated (`200`) | **PASS** | None |
| **TC-10** | Private Document Vault & Magic-Byte Check | Upload `.exe` header (`MZ...`) renamed `.pdf`; upload valid PNG; download as owner | Spoofed file rejected (`400`); PNG stored privately (`201`) and served with `Cache-Control: private, no-store` | Rejected spoofed `.pdf` (`400`); uploaded & downloaded `doc-4f9af4d96cbf` (`200`) | **PASS** | No antivirus daemon installed; relies on magic-byte + size limits |
| **TC-11** | IDOR & Cross-User Isolation | Unauthenticated request and User B accessing User A's application and document | Unauthenticated `401`; User B `GET`/`PUT`/`DELETE` app & doc download return `404` | Unauth `401`; all 4 cross-user requests blocked with `404` | **PASS** | None |
| **TC-12** | Secure Transfer Bridge (Single-Use, Portal-Bound, Revocable) | Create transfer code; redeem on wrong portal; redeem bogus code; redeem once; reuse; revoke second code | Wrong portal `400`; bogus `404`; valid redeem `200` with 8 scoped selectors; reuse `409`; revoked `410` | `FB-P4VS-CPEB` bound to `test-scholarship-portal`, redeemed once (`200`), reuse `409`, revoked `410` | **PASS** | None |
| **TC-13** | Independent Test Portal & Receipt Verification | Submit with unchecked declaration/wrong math; submit valid form; lookup receipt; verify in FormBandhu | Invalid `400`; valid `201` generating `DEMO-MH-2026-*`; lookup `200`; FormBandhu status `demo_submission_confirmed` | Invalid `400`; stored `DEMO-MH-2026-E2F1C3` (`201`); verified `demo_submission_confirmed` | **PASS** | None |
| **TC-14** | Physical-Form Assistant Honest Fallback | Upload invalid file signature; submit field notes with `GEMINI_API_KEY` unset | Invalid file `400`; missing key returns `503` with `extractionAvailable: false` | Invalid file `400`; returned `503` (`extractionAvailable: false`) without fake OCR | **PASS** | Live Gemini Vision OCR requires `GEMINI_API_KEY` configured in runtime env |
| **TC-15** | Admin RBAC, First-Run Claim & Template Versioning | Applicant requests `/api/admin/overview`; User B claims admin; User A attempts hijack; publish v2 template | Applicant `403`; first claim `200`; second claim `403`; v2 published while existing v1 draft stays on `templateVersion: 1` | Applicant `403`; User B claimed admin; User A blocked (`403`); published v2 while existing app kept `v1` | **PASS** | None |
| **TC-16** | Account & Data Deletion | User A calls `DELETE /api/auth/account` and re-checks `/api/auth/me` | Account and private uploads deleted; session immediately invalidated (`401`) | Account deleted (`200`); subsequent `/api/auth/me` returned `401` | **PASS** | None |

---

## 3. Manual / Environment-Dependent Checks & Honest Boundaries

1. **Desktop Chrome Unpacked Extension Load (`chrome://extensions`)**:
   - The extension package (`chrome-extension/`) was verified programmatically inside the generated ZIP (`TC-03`), its DOM selectors (`#tp_*`, `#adm_*`) were cross-checked against `src/test-portal/TestPortalApp.tsx`, and its backend contract (`POST /api/transfers/redeem`) was verified end-to-end (`TC-12`).
   - Interactive loading inside a local desktop Google Chrome browser (`Load unpacked`) cannot be executed from a headless Linux build container and must be demonstrated in desktop Chrome by an evaluator.
2. **Physical-Form Gemini Vision Extraction**:
   - Server route `POST /api/physical-form/analyze` was verified with invalid signature rejection and honest `503` fallback when `GEMINI_API_KEY` is absent (`TC-14`). Live Gemini OCR accuracy depends on a valid `GEMINI_API_KEY` and clearly printed scan legibility.
3. **Real Government Portals**:
   - No submissions were executed against live `mahadbt.maharashtra.gov.in`, `cetcell.mahacet.org`, or `aaplesarkar.mahaonline.gov.in` portals; all submission tests ran exclusively against the separate controlled FormBandhu Test Portal (`test-portal.html`).
