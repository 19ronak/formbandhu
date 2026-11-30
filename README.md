# FormBandhu — A Configurable Multilingual Framework for Guided Public-Service Application Processing

**Academic Event:** University of Mumbai — Aavishkar 2026–27 (Engineering and Technology)  
**Geographical Focus:** Maharashtra, India  
**Status:** Working full-stack functional prototype + controlled demonstration bridge (not affiliated with or connected to live Maharashtra government portals)

---

## 1. Project Overview
FormBandhu is a multilingual public-service application preparation framework supporting **English**, **Hindi**, and **Marathi**. Rather than hardcoding separate web forms for each scheme or admission process, FormBandhu uses **one configurable, versioned template engine** that renders distinct workflows, conditional questions, server/client validation rules, document checklists, and destination portal field mappings from structured JSON templates.

Once an applicant validates and saves an application in their account, FormBandhu provides a **user-approved, short-lived, single-use transfer code** (`FB-XXXX-XXXX`). A companion **Manifest V3 Chrome Extension** retrieves only the user-approved subset of fields and populates a **separate Demonstration Test Portal** (`/test-portal.html`) while leaving human verification and manual submission strictly under applicant control.

---

## 2. Problem Statement
Applicants preparing scholarship, admission, and certificate applications across Maharashtra routinely face three recurring barriers:
1. Complex, fragmented instructions and eligibility terminology that are difficult to understand across regional languages.
2. Discovering missing or mismatched documents only late in the submission process.
3. Re-typing identical personal, academic, and address details manually across multiple portals—yet building separate hardcoded websites per government scheme is unmaintainable.

---

## 3. Proposed Solution & Research Contribution
FormBandhu investigates two practical mechanisms:
1. **A Reusable, Versioned, Multilingual Template Engine**: A single React + TypeScript renderer (`src/components/ConfigurableFormEngine.tsx`) and matching server-side validator (`server/validation.ts`) driven entirely by `ServiceTemplateSchema` definitions (`src/types/template.ts`) stored in SQLite (`service_templates`, `template_versions`).
2. **A User-Approved Browser-Assisted Transfer Bridge**: Instead of collecting portal passwords or auto-submitting forms, the user approves exact fields to transfer, receives a 10-minute single-use code bound to one destination portal ID, and uses the Chrome extension to populate compatible DOM fields on the separate Test Portal.

---

## 4. Objectives
- Support English, Hindi, and Marathi across navigation, engine UI, validation feedback, and template guidance while preserving user input on language switch.
- Load genuinely distinct workflows—**Maharashtra Post-Matric Scholarship Prep**, **Maharashtra College Admission Prep (CAP vs. Non-CAP)**, and **Age/Nationality/Domicile Prep (Configuration Demo)**—through the same engine.
- Provide authenticated save/resume, private document storage, and user-isolated records.
- Demonstrate end-to-end transfer via a Manifest V3 Chrome extension into an independent Test Portal with separate storage.
- Assist with printed physical forms via upload preview, optional Gemini Vision extraction, and honest manual correction fallback.
- Enforce server-side RBAC, ownership isolation, and template versioning.

---

## 5. System Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                                 APPLICANT BROWSER                                 |
|                                                                                   |
|  +----------------------------------+       +----------------------------------+  |
|  | FormBandhu Main App (React SPA)  |       | Separate Test Portal             |  |
|  | / (catalogue, engine, vault,     |       | /test-portal.html                |  |
|  |   physical-form, admin)          |       | (independent intake + math check)|  |
|  +----------------+-----------------+       +-----------------+----------------+  |
|                   | HTTPS / Cookie + CSRF / Bearer            ^                   |
|                   v                                           | DOM populate      |
|                   |                         +-----------------+----------------+  |
|                   |                         | Chrome Extension (MV3)           |  |
|                   |                         | /chrome-extension/               |  |
|                   |                         | Redeems FB-XXXX-XXXX (10m, 1x)   |  |
|                   |                         +-----------------+----------------+  |
+-------------------|-------------------------------------------|-------------------+
                    |                                           | POST /api/transfers/redeem
                    v                                           v
+-----------------------------------------------------------------------------------+
|                        NODE.JS + EXPRESS API SERVER (server.ts)                   |
|                                                                                   |
|  +--------------------+   +--------------------+   +---------------------------+  |
|  | Auth & RBAC Layer  |   | Configurable Engine|   | Transfer & Portal Routes  |  |
|  | scrypt + sessions  |   | Validation Engine  |   | Atomic 1x code redemption |  |
|  | (server/auth.ts)   |   | (server/validation)|   | Test portal /submit route |  |
|  +---------+----------+   +---------+----------+   +-------------+-------------+  |
|            |                        |                            |                |
|            +------------------------+----------------------------+                |
|                                     |                                             |
|  +----------------------------------v------------------------------------------+  |
|  | SQLite WAL Database (data/formbandhu.db) & Private Vault (private_uploads/) |  |
|  | - FormBandhu Tables: users, sessions, service_templates, template_versions, |  |
|  |   applications, uploaded_documents, transfer_requests, audit_events         |  |
|  | - Separate Test Portal Table: test_portal_submissions                       |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | Physical-Form Assistant (/api/physical-form/analyze)                        |  |
|  | Magic-byte validation -> Optional @google/genai (gemini-4-hydrogen) OCR     |  |
|  | -> Honest manual editor fallback if GEMINI_API_KEY is missing/unreadable    |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+

  [FUTURE SCOPE — NOT CONNECTED IN PROTOTYPE]
  FormBandhu Backend  ---(Requires formal government MoU, API specs & authorization)--->  Official MahaDBT / CET Cell / Aaple Sarkar APIs
```

---

## 6. Data-Flow Diagram (DFD)

```
[Applicant]
   |
   |-- (1) Auth (Register/Login) --> [Auth Middleware] --> [users, sessions]
   |-- (2) Select Service ---------> [Template API] -----> [service_templates, template_versions]
   |-- (3) Fill & Validate --------> [Common Engine] ----> [applications (JSON + template_version)]
   |-- (4) Upload Sample Docs -----> [Magic-Byte Check] -> [data/private_uploads/ + uploaded_documents]
   |-- (5) Approve Transfer -------> [Transfer API] -----> [transfer_requests (SHA-256 code hash, scope, TTL)]
   |                                        |
   |                                  (FB-XXXX-XXXX)
   v                                        |
[Chrome Extension Popup] -------------------+
   |-- POST /api/transfers/redeem (code + active portalId)
   |-- Receives scoped mappings + approved payload (status -> redeemed)
   |-- Injects values into #tp_* / #adm_* inputs; never clicks Submit
   v
[Separate Test Portal (/test-portal.html)]
   |-- Applicant reviews fields, solves simulated math challenge, ticks declaration, clicks Submit
   |-- POST /api/test-portal/submit --> [test_portal_submissions] --> Returns DEMO-MH-2026-XXXXXX
   v
[Applicant returns to FormBandhu]
   |-- POST /api/applications/:id/verify-demo-reference
   |-- Matches test_portal_submissions -> Updates application status to demo_submission_confirmed
```

---

## 7. Database Structure & Entity Relationship Diagram (ERD)

FormBandhu uses SQLite in WAL mode (`server/db.ts`) with foreign keys enforced:

```
users (id PK, email UNIQUE, password_hash, role, preferred_language, is_demo_account)
  |-- 1:1 --> user_profiles (user_id PK/FK, dob, phone, district, taluka, address_line, education_level)
  |-- 1:N --> sessions (token_hash PK, user_id FK, expires_at)
  |-- 1:N --> password_resets (id PK, user_id FK, token_hash, expires_at, used)
  |-- 1:N --> applications (id PK, user_id FK, template_id FK, template_version, status, form_data_json, submission_reference, portal_record_id)
  |-- 1:N --> uploaded_documents (id PK, user_id FK, application_id FK, requirement_id, stored_filename, mime_type, sha256)
  |-- 1:N --> transfer_requests (id PK, code_hash UNIQUE, user_id FK, application_id FK, destination_portal_id, approved_scope_json, approved_payload_json, status, expires_at)

service_categories (id PK, slug, name_en/hi/mr, description_en/hi/mr)
  |-- 1:N --> service_templates (id PK, slug, category_id FK, active_version, status)
                |-- 1:N --> template_versions (id PK, template_id FK, version, schema_json, official_source_url, academic_year, last_verified_date)

portal_adapters (id PK, portal_name, portal_path, field_mappings_json, is_active)
test_portal_submissions (id PK, reference_number UNIQUE, transfer_id, portal_id, submitted_data_json, verification_method, status, submitted_at)
audit_events (id PK, user_id, actor_role, event_type, resource_type, resource_id, details_json, created_at)
app_settings (key PK, value, updated_at)
```

---

## 8. Technology Stack
- **Main Web Application & Test Portal:** React 19, TypeScript, Tailwind CSS v4, Lucide icons, Vite 8 (multi-page build: `index.html` and `test-portal.html`)
- **Backend API:** Node.js (`v22`), Express 4, Multer (memory upload + magic-byte checks), JSZip (extension packaging)
- **Database & File Vault:** SQLite (`better-sqlite3`, WAL mode) + private local filesystem vault (`data/private_uploads/`) outside static web roots
- **Browser Extension:** Chrome Extension Manifest V3 (`chrome-extension/`)
- **Optional Physical-Form Extraction:** `@google/genai` (`gemini-4-hydrogen`) invoked strictly server-side when `GEMINI_API_KEY` is configured

> **Architecture Note:** Instead of Firebase Starter Auth + Firestore client SDK, FormBandhu uses a unified Node.js + Express + SQLite backend so email/password `scrypt` authentication, atomic single-use transfer code redemption by the Chrome extension, magic-byte file storage isolation, and the separate `test_portal_submissions` table all run reliably with zero paid cloud dependencies or manual console provisioning.

---

## 9. Configurable Template-Engine Explanation & Workflows

### Engine Contract (`src/types/template.ts` + `src/components/ConfigurableFormEngine.tsx`)
Every service is defined declaratively as a `ServiceTemplateSchema`:
- `officialSource`: Official portal name, URL, academic year, `lastVerifiedDate`, `verifiedPoints`, and `pendingConfirmationPoints`.
- `sections[]`: Ordered steps containing `fields[]` (`text`, `textarea`, `number`, `date`, `email`, `tel`, `select`, `multiselect`, `radio`, `checkbox`, `address`) with `en`/`hi`/`mr` labels, explanations, examples, `validation` rules, and `showWhen` conditional expressions (`equals`, `notEquals`, `includes`, `isTruthy`).
- `documentChecklist[]`: Required and conditional synthetic document upload slots.
- `destinationPortal`: Portal ID, path, and `fieldMappings[]` (`sourceField` -> `targetSelector`).

### Application Workflow Diagram
```
[Select Template] -> [Step-by-step Engine Sections + Conditional Fields]
       -> [Checklist & Private Sample Uploads] -> [Server & Client Validation]
       -> [Human Review] -> [Save / Resume Draft] -> [Approve Field Scope & Generate Code]
       -> [Chrome Extension Autofill on Test Portal] -> [Manual Verification & Submit]
       -> [Verify DEMO-MH-2026-* Receipt in FormBandhu]
```

### Three Distinct Templates Loaded by the Same Engine
1. **Maharashtra Post-Matric Scholarship Preparation** (`maharashtra-scholarship`, ref: `https://mahadbt.maharashtra.gov.in/`): Fresh vs. Renewal (conditionally triggers `previousMahaDbtId`), Maharashtra district & domicile check, current academic level/institution/marks, Day Scholar vs. Hosteller (conditionally triggers hostel category and hostel certificate requirement).
2. **Maharashtra College Admission Preparation** (`maharashtra-college-admission`, ref: `https://cetcell.mahacet.org/`): Explicitly separates **CET Cell CAP Professional Route**, **General Degree / Autonomous College (Non-CAP)**, and **Direct Second-Year Lateral Entry**. Conditional entrance exam name/percentile and CET scorecard checklist appear only when applicable.
3. **Age, Nationality & Domicile Certificate Prep** (`aaple-sarkar-domicile-prep`, ref: `https://aaplesarkar.mahaonline.gov.in/`): Configuration extensibility demo proving a new citizen-service template loads without extra frontend or backend code.

### Adding a New Service via Configuration
An authenticated administrator can publish a new template JSON via **Admin (`/admin`) -> Publish / Increment Version** (`POST /api/admin/templates`), or append a template to `src/data/seedTemplates.ts`. Existing drafts stay pinned to the `template_version` they were created with (`TC-15`).

---

## 10. Chrome Extension Transfer Workflow & Security

```
[FormBandhu App]                     [Backend API]                    [Chrome Extension + Test Portal]
   |                                       |                                        |
   |-- POST /api/transfers/create -------->|                                        |
   |   (appId + approvedFields[])          |-- Generates 8-char FB-XXXX-XXXX        |
   |                                       |-- Stores SHA-256 hash, 10m expiry,     |
   |<-- Returns FB-XXXX-XXXX once ---------|   bound portalId & approved payload    |
   |                                                                                |
   |   Applicant opens /test-portal.html in desktop Chrome                          |
   |                                                                                |
   |                                       |<-- POST /api/transfers/redeem ---------|
   |                                       |    { transferCode, destinationPortalId}|
   |                                       |-- Atomic SQLite txn checks:            |
   |                                       |   exists, unused, unrevoked, <10m,     |
   |                                       |   exact portalId match                 |
   |                                       |-- Marks status='redeemed'              |
   |                                       |-- Returns scoped mappings & payload -->|
   |                                                                                |
   |                                       Content script sets values + dispatches  |
   |                                       input/change events; NEVER clicks Submit |
```

- **Minimal Permissions (`chrome-extension/manifest.json`)**: Uses only `activeTab` and `scripting`, with `host_permissions` and `content_scripts` restricted to `http://localhost:3000/*`, `http://127.0.0.1:3000/*`, and `https://*.run.app/*`.
- **Does NOT** capture passwords, read OTPs, bypass CAPTCHAs, or auto-submit forms.

---

## 11. Security & Privacy Controls
- **Passwords:** Per-user 16-byte random salt + `crypto.scryptSync` + constant-time `crypto.timingSafeEqual`.
- **Sessions:** Cryptographically random 32-byte tokens stored only as SHA-256 hashes in `sessions`; sent via `HttpOnly` cookie (with `SameSite=None; Secure; Partitioned` over HTTPS) plus in-memory header support, CSRF `Origin`/`X-Requested-With` check on cookie-authenticated mutations, and zero token persistence in `localStorage`.
- **RBAC & Admin Bootstrap:** Registration strictly ignores any client-supplied `role` and forces `'applicant'`. Admin endpoints require verified `role === 'admin'`. First-run admin claim (`/api/admin/claim`) is locked once claimed or gated by `ADMIN_BOOTSTRAP_PASSCODE`.
- **IDOR Prevention:** Every application, document, and transfer query filters by `user_id = req.user.id` on the server.
- **File Vault Security:** `multer` memory limit (5 MB), server-side magic-byte inspection (`%PDF-`, JPEG `FF D8 FF`, PNG `89 50 4E 47`), UUID-based server filenames stored outside public directories, and `Cache-Control: private, no-store`.
- **Synthetic Data Rule:** Users are instructed never to upload real Aadhaar, PAN, or bank credentials; demo account `demo.applicant@example.test` uses strictly synthetic data and cannot be elevated to admin.

---

## 12. Official Source References
- **MahaDBT (Maharashtra Scholarships):** https://mahadbt.maharashtra.gov.in/
- **Maharashtra State CET Cell (CAP Admissions):** https://cetcell.mahacet.org/
- **Aaple Sarkar (Citizen Services Reference):** https://aaplesarkar.mahaonline.gov.in/

---

## 13. Installation, Local Development & Deployment

### Prerequisites
- Node.js `v22+` and `npm`

### Environment Configuration (`.env`)
Copy `.env.example` to `.env`:
```bash
GEMINI_API_KEY=""               # Optional: enables server-side Physical-Form OCR/explanation via gemini-4-hydrogen
ADMIN_BOOTSTRAP_PASSCODE=""     # Optional: passcode required to claim admin role on /admin
PORT=3000                       # Server port (default: 3000)
```

### Local Development & Production Commands
```bash
npm install
npm run dev       # Starts Express + Vite middleware on http://localhost:3000
npm run build     # Builds main app (dist/index.html) & test portal (dist/test-portal.html)
npm start         # Runs production server (NODE_ENV=production node server.ts)
npm run lint      # Runs TypeScript type checking (tsc --noEmit)
```

### Chrome Extension Installation (Desktop Google Chrome)
1. Download the extension ZIP from `/extension` inside FormBandhu (`GET /api/extension/download`) and extract it, **or** select the `/chrome-extension` folder directly.
2. Open `chrome://extensions` in desktop Google Chrome.
3. Enable **Developer mode** (top-right).
4. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
5. Open `/test-portal.html`, generate a transfer code inside FormBandhu, click the **FormBandhu Portal Assistant** toolbar icon, and run **Fetch & Populate**.

> **Note:** The extension is packaged for unpacked developer-mode demonstration and is **not** published on the Chrome Web Store (which requires separate developer registration, review, and fees). Desktop Chrome extensions do not run on Android Chrome.

---

## 14. Testing Instructions
Run the automated 16-case end-to-end and security verification suite against an isolated temporary SQLite database:
```bash
npm run build
npm run lint
npx tsx tests/verify_e2e.ts
```
See `TESTING_REPORT.md` for full test case tables, expected vs. actual results, and manual boundary notes.

---

## 15. Feature-Completion Checklist

### Main Application & Multilingual Support
- [x] Landing page, About/Architecture, Catalogue, Help/FAQ, Privacy & Profile pages
- [x] Real registration, login, logout, password change, account deletion, synthetic demo login + reset
- [x] English, Hindi, and Marathi UI + template switching while preserving entered form values and current step
- [x] Responsive desktop/tablet/mobile layout

### Configurable Engine & Workflows
- [x] Shared schema-driven engine (`ConfigurableFormEngine.tsx` + `server/validation.ts`)
- [x] Maharashtra Scholarship workflow (`maharashtra-scholarship`)
- [x] Maharashtra College Admission workflow (`maharashtra-college-admission`, CAP vs. Non-CAP)
- [x] Third extensibility template (`aaple-sarkar-domicile-prep`)
- [x] Conditional questions (`showWhen`), server + client validation, save/resume, template version pinning

### Documents, Transfer Bridge & Test Portal
- [x] Private document vault with magic-byte checks and per-user download access control
- [x] Separate Test Portal (`/test-portal.html`) with independent `test_portal_submissions` table and `DEMO-MH-2026-*` receipts
- [x] Chrome Extension MV3 package (`/chrome-extension/` + `.zip` endpoint) with single-use, 10-minute, portal-bound codes and zero auto-submit
- [x] Receipt verification back in FormBandhu (`demo_submission_confirmed`)

### Physical-Form Assistant & Admin
- [x] Upload + preview + optional Gemini Vision extraction + honest fallback to manual field editor
- [x] Protected `/admin` workspace with template version publishing, status toggles, and audit events

---

## 16. Known Limitations & Future Scope
1. **No Live Government Integration:** FormBandhu does not connect to or submit to live MahaDBT, CET Cell, or Aaple Sarkar servers; doing so in production requires formal departmental MoUs, API access, and legal authorization.
2. **Desktop Chrome Extension Distribution:** Unpacked installation in desktop Chrome only (not Chrome Web Store published; not supported on Android Chrome).
3. **Outbound Email Not Attached:** Password reset records hashed tokens server-side and discloses honestly that SMTP delivery is not configured in this prototype.
4. **Physical-Form OCR Dependency:** Automated extraction requires a valid `GEMINI_API_KEY` and clearly printed forms; handwritten recognition is not promised.
5. **Single-Node SQLite Storage:** Local SQLite WAL + disk uploads work well for prototype/single-instance hosting; multi-region horizontal scaling would require migrating to managed PostgreSQL/Firestore and object storage.
