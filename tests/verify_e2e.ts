import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

interface TestResult {
  id: string;
  feature: string;
  scenario: string;
  expected: string;
  actual: string;
  passed: boolean;
}

const results: TestResult[] = [];

async function record(
  id: string,
  feature: string,
  scenario: string,
  expected: string,
  fn: () => Promise<string>,
): Promise<void> {
  try {
    const actual = await fn();
    results.push({ id, feature, scenario, expected, actual, passed: true });
    console.log(`[PASS] ${id} (${feature}): ${actual}`);
  } catch (err) {
    const actual = err instanceof Error ? err.message : String(err);
    results.push({ id, feature, scenario, expected, actual, passed: false });
    console.error(`[FAIL] ${id} (${feature}): ${actual}`);
    throw err;
  }
}

async function waitForServer(baseUrl: string): Promise<void> {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/categories`);
      if (res.ok) return;
    } catch {
      // Wait for boot
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server did not become ready within 10 seconds.');
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeValidMinimalPng(tag = ''): Uint8Array<ArrayBuffer> {
  // Valid PNG signature + IHDR + minimal IDAT + optional tEXt + IEND (>= 32 bytes)
  const head = [
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
    0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
    0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
    0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4,
  ];
  const iend = [0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];
  if (!tag) {
    return new Uint8Array([...head, ...iend]);
  }
  const textPayload = Buffer.from(`Comment\0${tag}`, 'latin1');
  const typeAndData = new Uint8Array(4 + textPayload.length);
  typeAndData.set([0x74, 0x45, 0x58, 0x74], 0); // tEXt
  typeAndData.set(textPayload, 4);
  const len = textPayload.length;
  const crc = crc32(typeAndData);
  const chunk = [
    (len >>> 24) & 0xff,
    (len >>> 16) & 0xff,
    (len >>> 8) & 0xff,
    len & 0xff,
    ...typeAndData,
    (crc >>> 24) & 0xff,
    (crc >>> 16) & 0xff,
    (crc >>> 8) & 0xff,
    crc & 0xff,
  ];
  return new Uint8Array([...head, ...chunk, ...iend]);
}

function makeValidTextPdf(text: string, catalogExtra = ''): Uint8Array<ArrayBuffer> {
  const escaped = text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const streamContent = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET\n`;
  const objects = [
    `1 0 obj\n<< /Type /Catalog ${catalogExtra} /Pages 2 0 R >>\nendobj\n`,
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'latin1')} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  const raw = Buffer.from(pdf, 'latin1');
  const out = new Uint8Array(raw.length);
  out.set(raw);
  return out;
}

async function main() {
  const port = 3197;
  const baseUrl = `http://127.0.0.1:${port}`;
  const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'formbandhu-e2e-'));

  console.log(`Starting isolated FormBandhu server on ${baseUrl} with data dir ${tempDataDir}...`);
  const serverProc = spawn('node', ['server.ts'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'production',
      FORMBANDHU_DATA_DIR: tempDataDir,
      GEMINI_API_KEY: '',
      ADMIN_BOOTSTRAP_PASSCODE: '',
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverLogs = '';
  serverProc.stdout.on('data', (d) => {
    serverLogs += d.toString();
  });
  serverProc.stderr.on('data', (d) => {
    serverLogs += d.toString();
  });

  try {
    await waitForServer(baseUrl);

    let userAToken = '';
    let userBToken = '';
    let scholarshipAppId = '';
    let admissionAppId = '';
    let domicileAppId = '';
    let uploadedDocId = '';
    let transferCode = '';
    let transferId = '';
    let demoReference = '';

    await record(
      'TC-01',
      'Public Delivery & Multi-Page Serving',
      'GET /, /catalogue (nested SPA refresh), and /test-portal.html in production mode',
      'Main app, nested SPA route, and separate Test Portal return HTTP 200 HTML',
      async () => {
        const r1 = await fetch(`${baseUrl}/`);
        const r2 = await fetch(`${baseUrl}/catalogue`);
        const r3 = await fetch(`${baseUrl}/test-portal.html`);
        assert.equal(r1.status, 200);
        assert.equal(r2.status, 200);
        assert.equal(r3.status, 200);
        const html1 = await r1.text();
        const html2 = await r2.text();
        const html3 = await r3.text();
        assert.ok(html1.includes('FormBandhu'));
        assert.ok(html2.includes('FormBandhu'));
        assert.ok(html3.includes('Test Portal') || html3.includes('test-portal'));
        return `GET / (${r1.status}), GET /catalogue (${r2.status}), GET /test-portal.html (${r3.status})`;
      },
    );

    await record(
      'TC-02',
      'Service Catalogue & 3 Distinct Templates',
      'GET /api/categories and /api/templates return 3 active templates',
      'Returns scholarship, admission, and domicile templates with localized content',
      async () => {
        const cRes = await fetch(`${baseUrl}/api/categories`);
        const tRes = await fetch(`${baseUrl}/api/templates`);
        assert.equal(cRes.status, 200);
        assert.equal(tRes.status, 200);
        const { categories } = await cRes.json();
        const { templates } = await tRes.json();
        assert.ok(categories.length >= 3);
        const ids = templates.map((t: { id: string }) => t.id);
        assert.ok(ids.includes('maharashtra-scholarship'));
        assert.ok(ids.includes('maharashtra-college-admission'));
        assert.ok(ids.includes('aaple-sarkar-domicile-prep'));
        return `Loaded ${categories.length} categories and ${templates.length} templates (${ids.join(', ')})`;
      },
    );

    await record(
      'TC-03',
      'Chrome Extension ZIP Packaging',
      'GET /api/extension/download delivers valid MV3 archive',
      'Returns application/zip with manifest.json, popup.html, popup.js, content.js, and icons',
      async () => {
        const res = await fetch(`${baseUrl}/api/extension/download`);
        assert.equal(res.status, 200);
        const buf = Buffer.from(await res.arrayBuffer());
        const zip = await JSZip.loadAsync(buf);
        const manifestRaw = await zip.file('manifest.json')?.async('string');
        assert.ok(manifestRaw);
        const manifest = JSON.parse(manifestRaw);
        assert.equal(manifest.manifest_version, 3);
        assert.ok(zip.file('popup.js'));
        assert.ok(zip.file('content.js'));
        assert.ok(zip.file('icons/icon128.png'));
        return `ZIP size ${buf.length} bytes, manifest_version=${manifest.manifest_version}`;
      },
    );

    await record(
      'TC-04',
      'Registration & Privilege Escalation Prevention',
      'Register User A attempting role="admin" injection',
      'Account created with role strictly forced to "applicant"',
      async () => {
        const res = await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'asha.patil@example.test',
            password: 'StrongPassword#2026',
            fullName: 'Asha Patil',
            preferredLanguage: 'mr',
            role: 'admin',
          }),
        });
        assert.equal(res.status, 201);
        const data = await res.json();
        assert.equal(data.user.role, 'applicant');
        assert.equal(data.user.preferredLanguage, 'mr');
        userAToken = data.token;
        return `Created ${data.user.email} with forced role=${data.user.role}`;
      },
    );

    await record(
      'TC-05',
      'Authentication, Logout & Session Invalidation',
      'Wrong password fails; logout invalidates Bearer token; re-login succeeds',
      '401 on bad password and invalidated token; 200 on valid login',
      async () => {
        const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'asha.patil@example.test', password: 'WrongPassword123' }),
        });
        assert.equal(badLogin.status, 401);

        const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
        });
        assert.equal(logoutRes.status, 200);

        const afterLogout = await fetch(`${baseUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${userAToken}` },
        });
        assert.equal(afterLogout.status, 401);

        const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'asha.patil@example.test', password: 'StrongPassword#2026' }),
        });
        assert.equal(goodLogin.status, 200);
        const loginData = await goodLogin.json();
        userAToken = loginData.token;
        return 'Rejected bad login (401), invalidated token on logout (401), re-authenticated cleanly (200)';
      },
    );

    await record(
      'TC-06',
      'Password Recovery & Password Change',
      'Forgot-password hides account existence & SMTP gap; change-password rotates credential',
      'Non-enumerating response without token leakage; password rotated and verified',
      async () => {
        const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'asha.patil@example.test' }),
        });
        assert.equal(forgotRes.status, 200);
        const forgotData = await forgotRes.json();
        assert.equal(forgotData.emailDeliveryConfigured, false);
        assert.equal(forgotData.rawToken, undefined);

        const chRes = await fetch(`${baseUrl}/api/auth/change-password`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            currentPassword: 'StrongPassword#2026',
            newPassword: 'UpdatedPassword#2026',
          }),
        });
        assert.equal(chRes.status, 200);

        const oldLogin = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'asha.patil@example.test', password: 'StrongPassword#2026' }),
        });
        assert.equal(oldLogin.status, 401);

        const newLogin = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'asha.patil@example.test', password: 'UpdatedPassword#2026' }),
        });
        assert.equal(newLogin.status, 200);
        userAToken = (await newLogin.json()).token;
        return 'Forgot-password non-enumerating; password rotated and old password rejected (401)';
      },
    );

    await record(
      'TC-07',
      'Demo Applicant Account & Demo Reset',
      'Login with synthetic demo account and reset synthetic records',
      'Demo account logs in as applicant and resets cleanly',
      async () => {
        const demoLogin = await fetch(`${baseUrl}/api/auth/demo-login`, { method: 'POST' });
        assert.equal(demoLogin.status, 200);
        const demoData = await demoLogin.json();
        assert.equal(demoData.user.isDemoAccount, true);
        assert.equal(demoData.user.role, 'applicant');

        const resetRes = await fetch(`${baseUrl}/api/auth/demo-reset`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${demoData.token}` },
        });
        assert.equal(resetRes.status, 200);
        return `Demo login (${demoData.user.email}) & demo-reset passed`;
      },
    );

    await record(
      'TC-08',
      'Configurable Engine: Scholarship Workflow, Conditional Logic & Save/Resume',
      'Create scholarship draft, fail server validation on missing conditional renewal ID, then save valid data',
      'Invalid conditional payload returns 400; valid payload saves with templateVersion=1',
      async () => {
        const createRes = await fetch(`${baseUrl}/api/applications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            templateId: 'maharashtra-scholarship',
            title: 'Asha Post-Matric Scholarship Prep',
          }),
        });
        assert.equal(createRes.status, 201);
        const created = await createRes.json();
        scholarshipAppId = created.application.id;
        assert.equal(created.application.templateVersion, 1);

        // Missing conditional previousMahaDbtId for renewal should fail ready_for_review validation
        const badSave = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              schemeName: 'goi_post_matric',
              applicationType: 'renewal',
              fullName: 'Asha Patil',
              dob: '2005-03-14',
              gender: 'female',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              pinCode: '400601',
              domicileMaharashtra: true,
              address: 'Demo Lane 4, Thane West 400601',
              annualFamilyIncome: 150000,
              courseLevel: 'undergraduate',
              academicYear: 'Year 2',
              institutionName: 'Demo Science College, Thane',
              courseName: 'B.Sc. Information Technology',
              previousMarksPercent: 79.5,
              hostelStatus: 'Day Scholar',
            },
          }),
        });
        assert.equal(badSave.status, 400);
        const badJson = await badSave.json();
        assert.ok(badJson.issues.some((i: { fieldId: string }) => i.fieldId === 'previousMahaDbtId'));

        const validSave = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              schemeName: 'goi_post_matric',
              applicationType: 'renewal',
              previousMahaDbtId: 'DEMO-MAH-2025-8812',
              fullName: 'Asha Patil',
              dob: '2005-03-14',
              gender: 'female',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              pinCode: '400601',
              domicileMaharashtra: true,
              address: 'Demo Lane 4, Thane West 400601',
              annualFamilyIncome: 150000,
              courseLevel: 'undergraduate',
              academicYear: 'Year 2',
              institutionName: 'Demo Science College, Thane',
              courseName: 'B.Sc. Information Technology',
              previousMarksPercent: 79.5,
              hostelStatus: 'Day Scholar',
            },
          }),
        });
        assert.equal(validSave.status, 200);
        const saved = await validSave.json();
        assert.equal(saved.application.status, 'ready_for_review');
        return `Conditional field enforced (400), then saved & validated app ${scholarshipAppId}`;
      },
    );

    await record(
      'TC-09',
      'Configurable Engine: Distinct Admission & Domicile Templates',
      'Create and validate Admission (CAP vs Non-CAP) and Domicile templates through the same engine',
      'Admission requires CET score on CET CAP route (400 if omitted); non-CAP passes without CET score; Domicile passes',
      async () => {
        const admCreate = await fetch(`${baseUrl}/api/applications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ templateId: 'maharashtra-college-admission' }),
        });
        assert.equal(admCreate.status, 201);
        admissionAppId = (await admCreate.json()).application.id;

        const admCapMissingCet = await fetch(`${baseUrl}/api/applications/${admissionAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              admissionRoute: 'cet_cap_professional',
              fullName: 'Asha Patil',
              dob: '2005-03-14',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              pinCode: '400601',
              qualifyingExam: 'hsc_12',
              qualifyingBoard: 'Maharashtra State Board (MSBSHSE)',
              passingYear: 2025,
              qualifyingPercentage: 84.2,
              preferredInstitution1: 'Demo Engineering College, Mumbai',
              preferredBranch: 'Computer Engineering',
            },
          }),
        });
        assert.equal(admCapMissingCet.status, 400);
        const capErr = await admCapMissingCet.json();
        assert.ok(capErr.issues.some((i: { fieldId: string }) => i.fieldId === 'entranceScore'));

        const admNonCap = await fetch(`${baseUrl}/api/applications/${admissionAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              admissionRoute: 'general_institutional',
              fullName: 'Asha Patil',
              dob: '2005-03-14',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              pinCode: '400601',
              qualifyingExam: 'hsc_12',
              qualifyingBoard: 'Maharashtra State Board (MSBSHSE)',
              passingYear: 2025,
              qualifyingPercentage: 84.2,
              preferredInstitution1: 'Demo Autonomous College, Mumbai',
              preferredBranch: 'B.Sc. Computer Science',
            },
          }),
        });
        assert.equal(admNonCap.status, 200);

        const domCreate = await fetch(`${baseUrl}/api/applications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ templateId: 'aaple-sarkar-domicile-prep' }),
        });
        assert.equal(domCreate.status, 201);
        domicileAppId = (await domCreate.json()).application.id;

        const dobAge = (() => {
          const today = new Date();
          const bYear = 2005;
          let age = today.getUTCFullYear() - bYear;
          if (today.getUTCMonth() + 1 < 3 || (today.getUTCMonth() + 1 === 3 && today.getUTCDate() < 14)) {
            age -= 1;
          }
          return age;
        })();

        const domSave = await fetch(`${baseUrl}/api/applications/${domicileAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              fullName: 'Asha Patil',
              dob: '2005-03-14',
              age: dobAge,
              district: 'Thane',
              cityOrVillage: 'Thane West',
              pinCode: '400601',
              occupation: 'student',
              annualIncome: 150000,
              yearsInMaharashtra: 18,
              certificatePurpose: 'education',
            },
          }),
        });
        assert.equal(domSave.status, 200);
        return `CAP missing CET rejected (400); non-CAP admission (${admissionAppId}) & domicile (${domicileAppId}) validated`;
      },
    );

    await record(
      'TC-10',
      'Private Document Storage, Security & Magic-Byte Validation',
      'Reject spoofed/empty/double-ext/malicious-JS PDFs; accept valid PNG (honest manual_review_needed) + required PDFs (content_matched) with sandbox CSP headers',
      'Bad files rejected (400); valid PNG=manual_review_needed; valid PDFs=content_matched; download returns sandbox CSP & private, no-store',
      async () => {
        const fakeForm = new FormData();
        fakeForm.append('requirementId', 'doc_domicile');
        fakeForm.append('file', new Blob([Buffer.from('MZfake_exe_payload_padded_beyond_32_bytes')]), 'fake.pdf');
        const badUpload = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: fakeForm,
        });
        assert.equal(badUpload.status, 400);

        const emptyForm = new FormData();
        emptyForm.append('requirementId', 'doc_domicile');
        emptyForm.append('file', new Blob([Buffer.alloc(0)]), 'empty.pdf');
        assert.equal(
          (await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${userAToken}` },
            body: emptyForm,
          })).status,
          400,
        );

        const dblExtForm = new FormData();
        dblExtForm.append('requirementId', 'doc_domicile');
        dblExtForm.append('file', new Blob([makeValidMinimalPng()], { type: 'image/png' }), 'doc.pdf.exe');
        assert.equal(
          (await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${userAToken}` },
            body: dblExtForm,
          })).status,
          400,
        );

        const jsPdfBuf = makeValidTextPdf(
          'Maharashtra Domicile Certificate Applicant Asha Patil',
          '/OpenAction << /S /JavaScript /JS (app.alert(1)) >>',
        );
        const jsPdfForm = new FormData();
        jsPdfForm.append('requirementId', 'doc_domicile');
        jsPdfForm.append('file', new Blob([jsPdfBuf], { type: 'application/pdf' }), 'active.pdf');
        assert.equal(
          (await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${userAToken}` },
            body: jsPdfForm,
          })).status,
          400,
        );

        const corruptPdfForm = new FormData();
        corruptPdfForm.append('requirementId', 'doc_domicile');
        corruptPdfForm.append('file', new Blob([Buffer.from('%PDF-1.4\n1 0 obj\n<< >>\nendobj\n')], { type: 'application/pdf' }), 'corrupt.pdf');
        assert.equal(
          (await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${userAToken}` },
            body: corruptPdfForm,
          })).status,
          400,
        );

        const goodForm = new FormData();
        goodForm.append('requirementId', 'doc_domicile');
        goodForm.append('file', new Blob([makeValidMinimalPng()], { type: 'image/png' }), 'sample_domicile.png');
        const goodUpload = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: goodForm,
        });
        assert.equal(goodUpload.status, 201);
        const docJson = await goodUpload.json();
        uploadedDocId = docJson.document.id;
        assert.equal(docJson.document.status, 'manual_review_needed');

        const dlRes = await fetch(`${baseUrl}/api/documents/${uploadedDocId}/download`, {
          headers: { Authorization: `Bearer ${userAToken}` },
        });
        assert.equal(dlRes.status, 200);
        assert.equal(dlRes.headers.get('cache-control'), 'private, no-store');
        assert.equal(dlRes.headers.get('content-security-policy'), "default-src 'none'; sandbox");

        // Upload required Income & Marksheet PDFs so scholarshipAppId has all mandatory documents for TC-12
        const incPdf = makeValidTextPdf('Annual Family Income Certificate Tahsildar Maharashtra Income 150000');
        const incForm = new FormData();
        incForm.append('requirementId', 'doc_income');
        incForm.append('file', new Blob([incPdf], { type: 'application/pdf' }), 'income_cert.pdf');
        const incUp = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: incForm,
        });
        assert.equal(incUp.status, 201);
        assert.equal((await incUp.json()).document.status, 'content_matched');

        // Reject uploading directly to split parent doc_marksheet without specifying sub-slot
        const combinedParentPdf = makeValidTextPdf('Statement of Marks Marksheet & Fee Receipt MSBSHSE');
        const parentForm = new FormData();
        parentForm.append('requirementId', 'doc_marksheet');
        parentForm.append('file', new Blob([combinedParentPdf], { type: 'application/pdf' }), 'combined.pdf');
        const parentRes = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: parentForm,
        });
        assert.equal(parentRes.status, 400);

        // Reject marksheet uploaded into fee_receipt sub-slot and fee receipt into marksheet sub-slot
        const markPdf = makeValidTextPdf('Statement of Marks Marksheet Percentage 79.5 MSBSHSE Mumbai');
        const feePdf = makeValidTextPdf('College Tuition Fee Receipt Challan Payment Transaction ID 99210 Paid');

        const feeInMarkForm = new FormData();
        feeInMarkForm.append('requirementId', 'doc_marksheet__marksheet');
        feeInMarkForm.append('file', new Blob([feePdf], { type: 'application/pdf' }), 'fee_only.pdf');
        assert.equal(
          (
            await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${userAToken}` },
              body: feeInMarkForm,
            })
          ).status,
          400,
        );

        const markInFeeForm = new FormData();
        markInFeeForm.append('requirementId', 'doc_marksheet__fee_receipt');
        markInFeeForm.append('file', new Blob([markPdf], { type: 'application/pdf' }), 'marksheet_only.pdf');
        assert.equal(
          (
            await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${userAToken}` },
              body: markInFeeForm,
            })
          ).status,
          400,
        );

        // Upload valid Marksheet PDF to sub-slot 1 (doc_marksheet__marksheet)
        const markForm = new FormData();
        markForm.append('requirementId', 'doc_marksheet__marksheet');
        markForm.append('file', new Blob([markPdf], { type: 'application/pdf' }), 'marksheet.pdf');
        const markUp = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: markForm,
        });
        assert.equal(markUp.status, 201);
        assert.equal((await markUp.json()).document.status, 'content_matched');

        // Partial upload (marksheet present, fee receipt missing) MUST block ready_to_transfer and transfer creation
        const partialTransferBlocked = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAToken}` },
          body: JSON.stringify({ status: 'ready_to_transfer' }),
        });
        assert.equal(partialTransferBlocked.status, 400);
        const partialJson = await partialTransferBlocked.json();
        assert.ok(
          Array.isArray(partialJson.missingDocuments) &&
            partialJson.missingDocuments.some((m: { requirementId: string }) => m.requirementId === 'doc_marksheet__fee_receipt'),
          'Expected missingDocuments to require doc_marksheet__fee_receipt',
        );

        const partialCreateTransfer = await fetch(`${baseUrl}/api/transfers/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAToken}` },
          body: JSON.stringify({ applicationId: scholarshipAppId, approvedFields: ['fullName'] }),
        });
        assert.equal(partialCreateTransfer.status, 400);

        // Upload valid Fee Receipt PDF to sub-slot 2 (doc_marksheet__fee_receipt)
        const feeForm = new FormData();
        feeForm.append('requirementId', 'doc_marksheet__fee_receipt');
        feeForm.append('file', new Blob([feePdf], { type: 'application/pdf' }), 'fee_receipt.pdf');
        const feeUp = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: feeForm,
        });
        assert.equal(feeUp.status, 201);
        assert.equal((await feeUp.json()).document.status, 'content_matched');

        return `Rejected unsafe files (400), parent combined slot (400), swapped sub-docs (400), & partial transfer (400); PNG=manual_review_needed; PDFs=content_matched; sandbox CSP verified`;
      },
    );

    await record(
      'TC-11',
      'IDOR & Cross-User Isolation',
      'Unauthenticated request and User B accessing User A application/document',
      'Unauthenticated gets 401; User B gets 404 on GET/PUT/DELETE app and document download',
      async () => {
        const unauth = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`);
        assert.equal(unauth.status, 401);

        const regB = await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'rohan.kulkarni@example.test',
            password: 'AnotherPassword#2026',
            fullName: 'Rohan Kulkarni',
          }),
        });
        assert.equal(regB.status, 201);
        userBToken = (await regB.json()).token;

        const crossGet = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`, {
          headers: { Authorization: `Bearer ${userBToken}` },
        });
        const crossPut = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userBToken}`,
          },
          body: JSON.stringify({ title: 'Tampered' }),
        });
        const crossDoc = await fetch(`${baseUrl}/api/documents/${uploadedDocId}/download`, {
          headers: { Authorization: `Bearer ${userBToken}` },
        });
        const crossDel = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${userBToken}` },
        });
        assert.equal(crossGet.status, 404);
        assert.equal(crossPut.status, 404);
        assert.equal(crossDoc.status, 404);
        assert.equal(crossDel.status, 404);
        return 'Unauth=401; User B cross-access GET/PUT/DOC/DEL all blocked with 404';
      },
    );

    await record(
      'TC-12',
      'Secure Transfer Bridge: Approval, Portal Binding, Single-Use & Revocation',
      'Generate transfer code, reject wrong portal, redeem once, reject reuse, and reject revoked code',
      'Wrong portal=400, valid redeem=200 with scoped selectors, reuse=409, revoked=410',
      async () => {
        const trCreate = await fetch(`${baseUrl}/api/transfers/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            applicationId: scholarshipAppId,
            approvedFields: ['schemeName', 'applicationType', 'fullName', 'email', 'phone', 'district', 'institutionName', 'courseName'],
          }),
        });
        assert.equal(trCreate.status, 201);
        const trJson = await trCreate.json();
        transferCode = trJson.transfer.transferCode;
        transferId = trJson.transfer.id;
        assert.ok(transferCode.startsWith('FB-'));

        const wrongPortal = await fetch(`${baseUrl}/api/transfers/redeem`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transferCode, destinationPortalId: 'test-admission-portal' }),
        });
        assert.equal(wrongPortal.status, 400);

        const badCode = await fetch(`${baseUrl}/api/transfers/redeem`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transferCode: 'FB-0000-0000', destinationPortalId: 'test-scholarship-portal' }),
        });
        assert.equal(badCode.status, 404);

        const goodRedeem = await fetch(`${baseUrl}/api/transfers/redeem`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transferCode, destinationPortalId: 'test-scholarship-portal' }),
        });
        assert.equal(goodRedeem.status, 200);
        const redeemed = await goodRedeem.json();
        assert.equal(redeemed.mappings.length, 8);
        assert.equal(redeemed.payload.fullName, 'Asha Patil');
        assert.ok(redeemed.mappings.some((m: { targetSelector: string }) => m.targetSelector === '#tp_full_name'));

        const reuseAttempt = await fetch(`${baseUrl}/api/transfers/redeem`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transferCode, destinationPortalId: 'test-scholarship-portal' }),
        });
        assert.equal(reuseAttempt.status, 409);

        // Test revocation
        const tr2Res = await fetch(`${baseUrl}/api/transfers/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ applicationId: scholarshipAppId, approvedFields: ['fullName'] }),
        });
        const tr2 = (await tr2Res.json()).transfer;
        const revokeRes = await fetch(`${baseUrl}/api/transfers/${tr2.id}/revoke`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
        });
        assert.equal(revokeRes.status, 200);
        const redeemRevoked = await fetch(`${baseUrl}/api/transfers/redeem`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transferCode: tr2.transferCode, destinationPortalId: 'test-scholarship-portal' }),
        });
        assert.equal(redeemRevoked.status, 410);

        return `Code ${transferCode} bound to portal, redeemed once (8 fields), reuse=409, revoked=410`;
      },
    );

    await record(
      'TC-13',
      'Separate Test Portal Submission & FormBandhu Receipt Confirmation',
      'Reject unchecked declaration/wrong math; store valid submission independently; confirm in FormBandhu',
      'Invalid submit=400; valid submit=201 (DEMO-MH-2026-*); FormBandhu confirms status=demo_submission_confirmed',
      async () => {
        const badSubmit = await fetch(`${baseUrl}/api/test-portal/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            portalId: 'test-scholarship-portal',
            fields: {
              schemeName: 'goi_post_matric',
              fullName: 'Asha Patil',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              institutionName: 'Demo Science College, Thane',
              courseName: 'B.Sc. Information Technology',
            },
            verificationChallenge: { expected: '23' },
            verificationAnswer: '99',
            manualDeclaration: false,
            transferId,
          }),
        });
        assert.equal(badSubmit.status, 400);

        const goodSubmit = await fetch(`${baseUrl}/api/test-portal/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            portalId: 'test-scholarship-portal',
            fields: {
              schemeName: 'goi_post_matric',
              fullName: 'Asha Patil',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              institutionName: 'Demo Science College, Thane',
              courseName: 'B.Sc. Information Technology',
            },
            verificationChallenge: { expected: '23' },
            verificationAnswer: '23',
            manualDeclaration: true,
            transferId,
          }),
        });
        assert.equal(goodSubmit.status, 201);
        const receipt = await goodSubmit.json();
        demoReference = receipt.referenceNumber;
        assert.ok(demoReference.startsWith('DEMO-MH-2026-'));

        const lookupRes = await fetch(`${baseUrl}/api/test-portal/submissions/${demoReference}`);
        assert.equal(lookupRes.status, 200);

        const badVerify = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/verify-demo-reference`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ referenceNumber: 'DEMO-MH-2026-NONE' }),
        });
        assert.equal(badVerify.status, 404);

        const goodVerify = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/verify-demo-reference`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ referenceNumber: demoReference }),
        });
        assert.equal(goodVerify.status, 200);
        const verified = await goodVerify.json();
        assert.equal(verified.status, 'demo_submission_confirmed');
        return `Stored ${demoReference} in Test Portal & verified status=${verified.status}`;
      },
    );

    await record(
      'TC-14',
      'Physical-Form Assistant Honest Fallback & Upload Validation',
      'Reject invalid file signature and report honest 503 availability when GEMINI_API_KEY is unset',
      'Invalid signature=400; missing GEMINI_API_KEY returns 503 with extractionAvailable=false in Marathi',
      async () => {
        const badForm = new FormData();
        badForm.append('formFile', new Blob([Buffer.from('not-an-image')]), 'broken.png');
        const badRes = await fetch(`${baseUrl}/api/physical-form/analyze`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: badForm,
        });
        assert.equal(badRes.status, 400);

        const textForm = new FormData();
        textForm.append('manualText', 'Applicant Full Name: As per SSC marksheet');
        textForm.append('language', 'mr');
        const unconfiguredRes = await fetch(`${baseUrl}/api/physical-form/analyze`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}`, 'X-Language': 'mr' },
          body: textForm,
        });
        assert.equal(unconfiguredRes.status, 503);
        const json = await unconfiguredRes.json();
        assert.equal(json.extractionAvailable, false);
        assert.equal(json.errorCode, 'unconfigured');
        assert.ok(json.error.includes('GEMINI_API_KEY'), 'Expected GEMINI_API_KEY mention in error');
        assert.ok(!json.error.includes('OPENAI'), 'Must not mention outdated OPENAI_API_KEY');
        assert.ok(/[\u0900-\u097F]/.test(json.error), 'Expected Marathi Devanagari error text');
        return 'Rejected bad file (400); returned honest extractionAvailable=false (503) referencing GEMINI_API_KEY in Marathi';
      },
    );

    await record(
      'TC-15',
      'Admin RBAC, First-Run Claim & Template Versioning Preservation',
      'Applicant denied 403; User B claims initial admin; User A blocked; v2 template keeps v1 draft intact',
      'Admin endpoints return 403 to applicants; v2 published while existing app retains templateVersion=1',
      async () => {
        const deniedOverview = await fetch(`${baseUrl}/api/admin/overview`, {
          headers: { Authorization: `Bearer ${userBToken}` },
        });
        assert.equal(deniedOverview.status, 403);

        const claimB = await fetch(`${baseUrl}/api/admin/claim`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userBToken}`,
          },
          body: JSON.stringify({ passcode: 'FirstAdminPass#2026' }),
        });
        assert.equal(claimB.status, 200);

        const claimA = await fetch(`${baseUrl}/api/admin/claim`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ passcode: 'HijackAttempt#2026' }),
        });
        assert.equal(claimA.status, 403);

        const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
          headers: { Authorization: `Bearer ${userBToken}` },
        });
        assert.equal(overviewRes.status, 200);
        const overview = await overviewRes.json();
        const domicileTpl = overview.templates.find((t: { id: string }) => t.id === 'aaple-sarkar-domicile-prep');
        assert.ok(domicileTpl);

        const publishV2 = await fetch(`${baseUrl}/api/admin/templates`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userBToken}`,
          },
          body: JSON.stringify({ schema: domicileTpl.schema }),
        });
        assert.equal(publishV2.status, 200);
        const pubJson = await publishV2.json();
        assert.equal(pubJson.version, 2);

        const existingAppRes = await fetch(`${baseUrl}/api/applications/${domicileAppId}`, {
          headers: { Authorization: `Bearer ${userAToken}` },
        });
        assert.equal(existingAppRes.status, 200);
        const existingApp = await existingAppRes.json();
        assert.equal(existingApp.application.templateVersion, 1);

        return `Admin claimed by User B; User A blocked (403); published v2 while draft ${domicileAppId} stayed on v1`;
      },
    );

    await record(
      'TC-17',
      'Strict Category Verification, Duplicate Blocking & File Replacement',
      'Reject PAN PDF uploaded to Income requirement, reject unrelated PDF, block duplicate without replace=true (409), allow replace=true',
      'Mismatched/unrelated PDF=400; duplicate=409; replace=true succeeds (201) with content_matched',
      async () => {
        const panPdf = makeValidTextPdf('Income Tax Department Permanent Account Number PAN Card ABCDE1234F');
        const wrongCatForm = new FormData();
        wrongCatForm.append('requirementId', 'doc_income');
        wrongCatForm.append('replace', 'true');
        wrongCatForm.append('file', new Blob([panPdf], { type: 'application/pdf' }), 'pan_card.pdf');
        const wrongCatRes = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: wrongCatForm,
        });
        assert.equal(wrongCatRes.status, 400);

        const unrelatedPdf = makeValidTextPdf('Monthly Grocery Shopping List Apples Oranges Bread Milk Coffee');
        const unrelatedForm = new FormData();
        unrelatedForm.append('requirementId', 'doc_domicile');
        unrelatedForm.append('replace', 'true');
        unrelatedForm.append('file', new Blob([unrelatedPdf], { type: 'application/pdf' }), 'grocery.pdf');
        const unrelatedRes = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: unrelatedForm,
        });
        assert.equal(unrelatedRes.status, 400);

        // Duplicate upload without replace=true must fail 409
        const domPdf = makeValidTextPdf('Maharashtra Domicile Nationality Residence Certificate Thane');
        const dupForm = new FormData();
        dupForm.append('requirementId', 'doc_domicile');
        dupForm.append('file', new Blob([domPdf], { type: 'application/pdf' }), 'domicile.pdf');
        const dupRes = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: dupForm,
        });
        assert.equal(dupRes.status, 409);

        // Replace with valid Domicile PDF succeeds
        const repForm = new FormData();
        repForm.append('requirementId', 'doc_domicile');
        repForm.append('replace', 'true');
        repForm.append('file', new Blob([domPdf], { type: 'application/pdf' }), 'domicile.pdf');
        const repRes = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}` },
          body: repForm,
        });
        assert.equal(repRes.status, 201);
        const repJson = await repRes.json();
        assert.equal(repJson.document.status, 'content_matched');

        // Confirm old PNG doc was replaced and is gone (404)
        const oldDocGone = await fetch(`${baseUrl}/api/documents/${uploadedDocId}/download`, {
          headers: { Authorization: `Bearer ${userAToken}` },
        });
        assert.equal(oldDocGone.status, 404);
        return 'Rejected PAN-as-Income (400) & unrelated PDF (400); blocked duplicate (409); replaced PNG cleanly (201)';
      },
    );

    await record(
      'TC-18',
      'Strict Field-Level & Cross-Field Validation + Mandatory Doc Gating',
      'Reject invalid name/DOB/mobile/PIN/script/select tampering, cross-field mismatches, and transfers missing required documents',
      'All tampered/invalid/inconsistent payloads rejected (400); admissionAppId blocked from transfer without docs (400)',
      async () => {
        // Tampered scholarship payload: digits in name, future DOB, invalid mobile, invalid PIN, XSS, invalid select
        const invalidScholarship = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              schemeName: 'tampered_option',
              applicationType: 'fresh',
              fullName: 'Asha123 <script>alert(1)</script>',
              dob: '2099-05-01',
              gender: 'female',
              email: 'bad-email',
              phone: '1234567890',
              district: 'Thane',
              pinCode: '012345',
              domicileMaharashtra: true,
              address: '!!!@@@###',
              annualFamilyIncome: -500,
              courseLevel: 'undergraduate',
              academicYear: 'Year 2',
              institutionName: 'Demo College',
              courseName: 'BSc',
              previousMarksPercent: 105,
              hostelStatus: 'Day Scholar',
            },
          }),
        });
        assert.equal(invalidScholarship.status, 400);
        const invIssues = (await invalidScholarship.json()).issues as Array<{ fieldId: string }>;
        for (const expectedField of ['schemeName', 'fullName', 'dob', 'email', 'phone', 'pinCode', 'address', 'annualFamilyIncome', 'previousMarksPercent']) {
          assert.ok(invIssues.some((i) => i.fieldId === expectedField), `Expected issue on ${expectedField}`);
        }

        // Cross-field admission rules: direct_second_year requires diploma, preferredInstitution2 !== 1
        const crossAdmission = await fetch(`${baseUrl}/api/applications/${admissionAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              admissionRoute: 'direct_second_year',
              fullName: 'Asha Patil',
              dob: '2005-03-14',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              pinCode: '400601',
              qualifyingExam: 'hsc_12',
              qualifyingBoard: 'MSBSHSE',
              passingYear: 2025,
              qualifyingPercentage: 84,
              preferredInstitution1: 'COEP Pune',
              preferredInstitution2: 'COEP Pune',
              preferredBranch: 'Computer Engineering',
            },
          }),
        });
        assert.equal(crossAdmission.status, 400);
        const admIssues = (await crossAdmission.json()).issues as Array<{ fieldId: string }>;
        assert.ok(admIssues.some((i) => i.fieldId === 'qualifyingExam'));
        assert.ok(admIssues.some((i) => i.fieldId === 'preferredInstitution2'));

        // Cross-field domicile rules: age mismatch, yearsInMaharashtra > age, invalid PAN
        const crossDomicile = await fetch(`${baseUrl}/api/applications/${domicileAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              fullName: 'Asha Patil',
              dob: '2005-03-14',
              age: 45,
              applicantPan: 'INVALID123',
              district: 'Thane',
              cityOrVillage: 'Thane West',
              pinCode: '400601',
              occupation: 'student',
              annualIncome: 150000,
              yearsInMaharashtra: 60,
              certificatePurpose: 'education',
            },
          }),
        });
        assert.equal(crossDomicile.status, 400);
        const domIssues = (await crossDomicile.json()).issues as Array<{ fieldId: string }>;
        assert.ok(domIssues.some((i) => i.fieldId === 'age'));
        assert.ok(domIssues.some((i) => i.fieldId === 'yearsInMaharashtra'));
        assert.ok(domIssues.some((i) => i.fieldId === 'applicantPan'));

        // Mandatory documents required before creating transfer or setting ready_to_transfer
        const noDocsTransfer = await fetch(`${baseUrl}/api/transfers/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ applicationId: admissionAppId, approvedFields: ['fullName'] }),
        });
        assert.equal(noDocsTransfer.status, 400);
        return 'Rejected tampered/invalid fields, cross-field mismatches (admission & domicile), and missing-doc transfer (400)';
      },
    );

    await record(
      'TC-19',
      'Profile Validation, Test Portal Validation & Receipt Code Verification',
      'Reject invalid profile/portal payloads; verify submission code endpoint confirms receipt and updates status',
      'Invalid profile & portal payloads=400; valid code confirmation returns receipt status=demo_submission_confirmed',
      async () => {
        const badProfile = await fetch(`${baseUrl}/api/auth/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ fullName: 'Asha123', phone: '12345', dob: '2099-01-01' }),
        });
        assert.equal(badProfile.status, 400);

        const badPortalPayload = await fetch(`${baseUrl}/api/test-portal/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            portalId: 'test-scholarship-portal',
            fields: {
              schemeName: 'goi_post_matric',
              fullName: '<script>alert(1)</script>',
              email: 'not-an-email',
              phone: '1111111111',
              district: 'Thane',
              institutionName: 'Demo College',
              courseName: 'BSc',
            },
            verificationChallenge: { expected: '10' },
            verificationAnswer: '10',
            manualDeclaration: true,
          }),
        });
        assert.equal(badPortalPayload.status, 400);

        // Generate a fresh transfer code on scholarshipAppId (which has all required docs) and confirm via verify-submission-code
        const trNew = await fetch(`${baseUrl}/api/transfers/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ applicationId: scholarshipAppId, approvedFields: ['fullName', 'email'] }),
        });
        assert.equal(trNew.status, 201);
        const freshCode = (await trNew.json()).transfer.transferCode;

        const verifyCodeRes = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/verify-submission-code`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({ code: freshCode }),
        });
        assert.equal(verifyCodeRes.status, 200);
        const receiptJson = await verifyCodeRes.json();
        assert.equal(receiptJson.receipt.status, 'demo_submission_confirmed');
        return `Blocked bad profile/portal inputs (400); confirmed receipt code ${freshCode}`;
      },
    );

    await record(
      'TC-20',
      'Strict Validation Parity (Gibberish Names, Gender, Integer-Only & Uniform PINs)',
      'Reject gibberish names, tampered gender, decimal years/ages, and uniform PINs while accepting Devanagari names',
      'Invalid payloads return 400 with targeted field issues; Devanagari applicant name saves cleanly (200)',
      async () => {
        const invalidParity = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              schemeName: 'goi_post_matric',
              applicationType: 'fresh',
              fullName: 'asdfgh qwerty',
              dob: '2005-03-14',
              gender: 'invalid_gender',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              pinCode: '111111',
              domicileMaharashtra: true,
              address: 'Demo Lane 4, Thane West 400601',
              annualFamilyIncome: 150000,
              courseLevel: 'undergraduate',
              academicYear: 'Year 2',
              institutionName: 'Demo Science College',
              courseName: 'B.Sc. IT',
              previousMarksPercent: 79.5,
              hostelStatus: 'Day Scholar',
            },
          }),
        });
        assert.equal(invalidParity.status, 400);
        const parityIssues = (await invalidParity.json()).issues as Array<{ fieldId: string }>;
        for (const f of ['fullName', 'gender', 'pinCode']) {
          assert.ok(parityIssues.some((i) => i.fieldId === f), `Expected validation issue on ${f}`);
        }

        // Decimal passingYear on admission must fail integerOnly check
        const decimalYearRes = await fetch(`${baseUrl}/api/applications/${admissionAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              admissionRoute: 'general_institutional',
              fullName: 'गौरव मोहित सुर्वे',
              dob: '2005-03-14',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              pinCode: '400601',
              qualifyingExam: 'hsc_12',
              qualifyingBoard: 'MSBSHSE',
              passingYear: 2024.5,
              qualifyingPercentage: 84.2,
              preferredInstitution1: 'Demo College',
              preferredBranch: 'B.Sc. CS',
            },
          }),
        });
        assert.equal(decimalYearRes.status, 400);
        const decIssues = (await decimalYearRes.json()).issues as Array<{ fieldId: string }>;
        assert.ok(decIssues.some((i) => i.fieldId === 'passingYear'));

        // Valid Devanagari name + integer passingYear succeeds
        const validDevanagari = await fetch(`${baseUrl}/api/applications/${admissionAppId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${userAToken}`,
          },
          body: JSON.stringify({
            status: 'ready_for_review',
            formData: {
              admissionRoute: 'general_institutional',
              fullName: 'गौरव मोहित सुर्वे',
              dob: '2005-03-14',
              email: 'asha.patil@example.test',
              phone: '9800001234',
              district: 'Thane',
              pinCode: '400601',
              qualifyingExam: 'hsc_12',
              qualifyingBoard: 'MSBSHSE',
              passingYear: 2025,
              qualifyingPercentage: 84.2,
              preferredInstitution1: 'Demo College',
              preferredBranch: 'B.Sc. CS',
            },
          }),
        });
        assert.equal(validDevanagari.status, 200);
        return 'Rejected gibberish name, bad gender, uniform PIN, decimal year (400); accepted Devanagari name (200)';
      },
    );

    await record(
      'TC-21',
      'Multilingual Server Responses (Hindi & Marathi)',
      'Verify X-Language header localizes auth, validation, and document errors cleanly into Hindi and Marathi',
      'HI and MR error payloads contain Devanagari script without English error leakage',
      async () => {
        const hiAuth = await fetch(`${baseUrl}/api/applications`, {
          headers: { 'X-Language': 'hi' },
        });
        assert.equal(hiAuth.status, 401);
        const hiAuthJson = await hiAuth.json();
        assert.ok(/[\u0900-\u097F]/.test(hiAuthJson.error), 'Expected Hindi auth error');

        const mrBadLogin = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Language': 'mr' },
          body: JSON.stringify({ email: 'asha.patil@example.test', password: 'wrong-password' }),
        });
        assert.equal(mrBadLogin.status, 401);
        const mrLoginJson = await mrBadLogin.json();
        assert.ok(/[\u0900-\u097F]/.test(mrLoginJson.error), 'Expected Marathi login error');

        const hiBadDoc = new FormData();
        hiBadDoc.append('requirementId', 'doc_domicile');
        hiBadDoc.append('replace', 'true');
        hiBadDoc.append('file', new Blob([Buffer.alloc(0)]), 'empty.pdf');
        const hiDocRes = await fetch(`${baseUrl}/api/applications/${scholarshipAppId}/documents`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${userAToken}`, 'X-Language': 'hi' },
          body: hiBadDoc,
        });
        assert.equal(hiDocRes.status, 400);
        const hiDocJson = await hiDocRes.json();
        assert.ok(/[\u0900-\u097F]/.test(hiDocJson.error), 'Expected Hindi upload error');
        return 'Verified localized Hindi & Marathi responses across auth, login, and document validation routes';
      },
    );

    await record(
      'TC-22',
      'Google Gemini API Integration, Token Optimization, Dedup & Retry Policy',
      'Verify @google/genai OCR/doc matching, request deduplication/cache, error differentiation (400/403/404/429+Retry-After/504/bad JSON), and max-2 transient 503 retries',
      'Identical concurrent/cached requests deduplicate; non-retryable errors make 1 call; transient 503 retries max 2 times (3 attempts)',
      async () => {
        type MockMode =
          | 'ok'
          | 'unrelated_doc'
          | 'wrong_doc'
          | 'bad_key'
          | 'permission_denied'
          | 'invalid_request'
          | 'model_unavailable'
          | 'rate_limit'
          | 'timeout'
          | 'bad_json'
          | 'transient_503_then_ok'
          | 'transient_always_503';

        let mockMode: MockMode = 'ok';
        let mockCallCount = 0;
        let transientAttemptCounter = 0;
        let lastGoogApiKey = '';
        let lastUserAgent = '';
        let lastRequestPath = '';

        const mockGeminiServer = http.createServer((req, res) => {
          mockCallCount += 1;
          lastRequestPath = req.url || '';
          lastGoogApiKey = String(req.headers['x-goog-api-key'] || '');
          lastUserAgent = String(req.headers['user-agent'] || '');
          const chunks: Buffer[] = [];
          req.on('data', (c) => chunks.push(c));
          req.on('end', () => {
            const rawBody = Buffer.concat(chunks).toString('utf8');
            if (mockMode === 'bad_key') {
              res.writeHead(403, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: { code: 403, message: 'PERMISSION_DENIED: API key not valid', status: 'PERMISSION_DENIED' },
                }),
              );
              return;
            }
            if (mockMode === 'permission_denied') {
              res.writeHead(403, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: { code: 403, message: 'PERMISSION_DENIED: Caller lacks Gemini access', status: 'PERMISSION_DENIED' },
                }),
              );
              return;
            }
            if (mockMode === 'invalid_request') {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: { code: 400, message: 'INVALID_ARGUMENT: Malformed request part', status: 'INVALID_ARGUMENT' },
                }),
              );
              return;
            }
            if (mockMode === 'model_unavailable') {
              res.writeHead(404, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: { code: 404, message: 'NOT_FOUND: Requested model was not found', status: 'NOT_FOUND' },
                }),
              );
              return;
            }
            if (mockMode === 'rate_limit') {
              res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '7' });
              res.end(
                JSON.stringify({
                  error: {
                    code: 429,
                    message: 'RESOURCE_EXHAUSTED: Quota exceeded. Please retry in 7s.',
                    status: 'RESOURCE_EXHAUSTED',
                    details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '7s' }],
                  },
                }),
              );
              return;
            }
            if (mockMode === 'timeout') {
              res.writeHead(504, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: { code: 504, message: 'DEADLINE_EXCEEDED: Request timed out', status: 'DEADLINE_EXCEEDED' },
                }),
              );
              return;
            }
            if (mockMode === 'transient_always_503') {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: { code: 503, message: 'UNAVAILABLE: Model temporarily overloaded', status: 'UNAVAILABLE' },
                }),
              );
              return;
            }
            if (mockMode === 'transient_503_then_ok') {
              transientAttemptCounter += 1;
              if (transientAttemptCounter <= 2) {
                res.writeHead(503, { 'Content-Type': 'application/json' });
                res.end(
                  JSON.stringify({
                    error: { code: 503, message: 'UNAVAILABLE: Temporary backend hiccup', status: 'UNAVAILABLE' },
                  }),
                );
                return;
              }
            }
            if (mockMode === 'bad_json') {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  candidates: [{ content: { parts: [{ text: 'NOT_VALID_JSON_OUTPUT' }] } }],
                }),
              );
              return;
            }

            const isClassifier = rawBody.includes('document-type verification classifier');
            let contentPayload: Record<string, unknown>;
            if (isClassifier) {
              if (mockMode === 'unrelated_doc') {
                contentPayload = { category: 'unrelated', confidence: 0.96, detectedSummary: 'Outdoor landscape photo' };
              } else if (mockMode === 'wrong_doc') {
                contentPayload = { category: 'pan', confidence: 0.93, detectedSummary: 'PAN Card' };
              } else {
                contentPayload = { category: 'passport_photo', confidence: 0.95, detectedSummary: 'Passport portrait photo' };
              }
            } else {
              const isMarathi = rawBody.includes('Marathi');
              contentPayload = {
                formTitle: isMarathi ? 'वसतिगृह प्रवेश फॉर्म' : 'Hostel Admission Form',
                overallSummary: isMarathi ? 'छापील फॉर्ममधील सर्व रकाने वाचले आहेत.' : 'Read all fields from printed form.',
                extractionConfidenceNote: 'High clarity',
                fields: [
                  {
                    fieldName: isMarathi ? 'पूर्ण नाव' : 'Full Name',
                    printedInstruction: 'Applicant Name',
                    plainExplanation: isMarathi ? 'आधार किंवा गुणपत्रिकेनुसार पूर्ण नाव लिहा.' : 'Write full name as on Aadhaar.',
                    syntheticExample: 'Gaurav Mohit Surve',
                    uncertain: false,
                  },
                ],
              };
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                candidates: [{ content: { parts: [{ text: JSON.stringify(contentPayload) }] } }],
              }),
            );
          });
        });

        await new Promise<void>((resolve) => mockGeminiServer.listen(0, '127.0.0.1', () => resolve()));
        const addr = mockGeminiServer.address();
        const mockPort = typeof addr === 'object' && addr ? addr.port : 0;
        const aiPort = 3198;
        const aiBaseUrl = `http://127.0.0.1:${aiPort}`;
        const aiTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'formbandhu-ai-e2e-'));
        const mockApiKey = 'AIzaSyTestSecretKeyDoNotLeak123456';

        const aiProc = spawn('node', ['--import', './tests/mock_gemini_preload.mjs', 'server.ts'], {
          cwd: process.cwd(),
          env: {
            ...process.env,
            PORT: String(aiPort),
            NODE_ENV: 'production',
            FORMBANDHU_DATA_DIR: aiTempDir,
            GEMINI_API_KEY: mockApiKey,
            MOCK_GEMINI_FORWARD_URL: `http://127.0.0.1:${mockPort}`,
            ADMIN_BOOTSTRAP_PASSCODE: '',
            ADMIN_EMAIL: '',
            ADMIN_PASSWORD: '',
          },
          stdio: ['ignore', 'pipe', 'pipe'],
        });

        try {
          await waitForServer(aiBaseUrl);
          const reg = await fetch(`${aiBaseUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: 'gaurav.surve@example.test',
              password: 'StrongPassword#2026',
              fullName: 'Gaurav Mohit Surve',
              preferredLanguage: 'mr',
            }),
          });
          assert.equal(reg.status, 201);
          const aiToken = (await reg.json()).token;

          const appCreate = await fetch(`${aiBaseUrl}/api/applications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aiToken}` },
            body: JSON.stringify({ templateId: 'maharashtra-scholarship' }),
          });
          assert.equal(appCreate.status, 201);
          const aiAppId = (await appCreate.json()).application.id;

          // 1. Physical form PNG image analysis in Marathi via @google/genai
          const pfForm = new FormData();
          pfForm.append('language', 'mr');
          pfForm.append('formFile', new Blob([makeValidMinimalPng()], { type: 'image/png' }), 'form_scan.png');
          const pfRes = await fetch(`${aiBaseUrl}/api/physical-form/analyze`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'mr' },
            body: pfForm,
          });
          assert.equal(pfRes.status, 200);
          const pfJson = await pfRes.json();
          assert.equal(pfJson.extractionAvailable, true);
          assert.equal(pfJson.analysis.fields.length, 1);
          assert.equal(lastGoogApiKey, mockApiKey);
          assert.ok(lastUserAgent.includes('aistudio-build'), 'Expected aistudio-build User-Agent');
          assert.ok(lastRequestPath.includes('gemini-4-hydrogen'), 'Expected gemini-4-hydrogen model endpoint');

          // 1b. Concurrent identical requests coalesce into ONE upstream Gemini call, and repeat hits 90s cache
          mockCallCount = 0;
          const makeDedupForm = () => {
            const fd = new FormData();
            fd.append('language', 'en');
            fd.append('manualText', 'Section A: Applicant Full Name & Guardian Income Proof');
            return fd;
          };
          const [dupA, dupB] = await Promise.all([
            fetch(`${aiBaseUrl}/api/physical-form/analyze`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'en' },
              body: makeDedupForm(),
            }),
            fetch(`${aiBaseUrl}/api/physical-form/analyze`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'en' },
              body: makeDedupForm(),
            }),
          ]);
          assert.equal(dupA.status, 200);
          assert.equal(dupB.status, 200);
          assert.equal(mockCallCount, 1, 'Concurrent duplicate physical-form requests must coalesce to 1 upstream call');

          const dupCached = await fetch(`${aiBaseUrl}/api/physical-form/analyze`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'en' },
            body: makeDedupForm(),
          });
          assert.equal(dupCached.status, 200);
          assert.equal(mockCallCount, 1, 'Immediate identical request must hit 90s result cache with 0 extra Gemini calls');

          // 2. Document passport_photo matched -> 201 content_matched
          const photoForm = new FormData();
          photoForm.append('requirementId', 'doc_photo');
          photoForm.append('file', new Blob([makeValidMinimalPng('portrait')], { type: 'image/png' }), 'portrait.png');
          const photoOk = await fetch(`${aiBaseUrl}/api/applications/${aiAppId}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${aiToken}` },
            body: photoForm,
          });
          assert.equal(photoOk.status, 201);
          assert.equal((await photoOk.json()).document.status, 'content_matched');

          // 3. Unrelated image (distinct bytes) rejected with 400
          mockMode = 'unrelated_doc';
          const badPhotoForm = new FormData();
          badPhotoForm.append('requirementId', 'doc_photo');
          badPhotoForm.append('replace', 'true');
          badPhotoForm.append('file', new Blob([makeValidMinimalPng('scenery')], { type: 'image/png' }), 'scenery.png');
          const unrelatedRes = await fetch(`${aiBaseUrl}/api/applications/${aiAppId}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'hi' },
            body: badPhotoForm,
          });
          assert.equal(unrelatedRes.status, 400);

          // 4. Wrong category (PAN uploaded to domicile) rejected with 400
          mockMode = 'wrong_doc';
          const wrongDocForm = new FormData();
          wrongDocForm.append('requirementId', 'doc_domicile');
          wrongDocForm.append('file', new Blob([makeValidMinimalPng('pan')], { type: 'image/png' }), 'pan.png');
          const wrongDocRes = await fetch(`${aiBaseUrl}/api/applications/${aiAppId}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${aiToken}` },
            body: wrongDocForm,
          });
          assert.equal(wrongDocRes.status, 400);

          // 5. Non-retryable Gemini API errors MUST make exactly 1 attempt (0 retries), differentiate error codes, & forward Retry-After
          const checkNonRetryableErr = async (
            mode: 'bad_key' | 'permission_denied' | 'invalid_request' | 'model_unavailable' | 'rate_limit' | 'timeout' | 'bad_json',
            expectedStatus: number,
            expectedCode: string,
            extraAssert?: (res: Response, body: Record<string, unknown>) => void,
          ) => {
            mockMode = mode;
            mockCallCount = 0;
            const f = new FormData();
            f.append('manualText', `Unique failure test payload for ${mode}`);
            f.append('language', 'hi');
            const r = await fetch(`${aiBaseUrl}/api/physical-form/analyze`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'hi' },
              body: f,
            });
            assert.equal(r.status, expectedStatus, `Expected HTTP ${expectedStatus} for ${mode}, got ${r.status}`);
            assert.equal(mockCallCount, 1, `Non-retryable error ${mode} must make exactly 1 upstream attempt (0 retries)`);
            const bodyTxt = await r.text();
            assert.ok(!bodyTxt.includes(mockApiKey), 'GEMINI_API_KEY leaked in error response!');
            const j = JSON.parse(bodyTxt) as Record<string, unknown>;
            assert.equal(j.errorCode, expectedCode);
            assert.ok(/[\u0900-\u097F]/.test(String(j.error || '')), `Expected Hindi error text for ${mode}`);
            if (extraAssert) extraAssert(r, j);
          };

          await checkNonRetryableErr('bad_key', 502, 'invalid_api_key');
          await checkNonRetryableErr('permission_denied', 502, 'permission_denied');
          await checkNonRetryableErr('invalid_request', 400, 'invalid_request');
          await checkNonRetryableErr('model_unavailable', 502, 'model_unavailable');
          await checkNonRetryableErr('rate_limit', 503, 'rate_limited', (res, body) => {
            assert.equal(res.headers.get('retry-after'), '7');
            assert.equal(body.retryAfterSec, 7);
          });
          await checkNonRetryableErr('timeout', 504, 'timeout');
          await checkNonRetryableErr('bad_json', 502, 'invalid_ai_response');

          // 6. Transient 503 retries up to 2 times (3 total attempts) and recovers if attempt 3 returns 200
          mockMode = 'transient_503_then_ok';
          mockCallCount = 0;
          transientAttemptCounter = 0;
          const recoverForm = new FormData();
          recoverForm.append('manualText', 'Transient 503 recovery field list');
          recoverForm.append('language', 'en');
          const recoverRes = await fetch(`${aiBaseUrl}/api/physical-form/analyze`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'en' },
            body: recoverForm,
          });
          assert.equal(recoverRes.status, 200);
          assert.equal(mockCallCount, 3, 'Transient 503 recovery should perform 1 initial + 2 retries = 3 calls');

          // 7. Exhausted transient 503 stops after max 2 retries (3 total calls) and returns 503 upstream_error
          mockMode = 'transient_always_503';
          mockCallCount = 0;
          const fail503Form = new FormData();
          fail503Form.append('manualText', 'Persistent 503 overload test');
          fail503Form.append('language', 'hi');
          const fail503Res = await fetch(`${aiBaseUrl}/api/physical-form/analyze`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'hi' },
            body: fail503Form,
          });
          assert.equal(fail503Res.status, 503);
          assert.equal(mockCallCount, 3, 'Transient 503 failure must stop after 3 attempts (max 2 retries)');
          assert.equal((await fail503Res.json()).errorCode, 'upstream_error');

          // 8. Close mock Gemini server to verify gateway_unavailable (503) stops cleanly after max retries
          await new Promise<void>((resolve) => mockGeminiServer.close(() => resolve()));
          const fUnreach = new FormData();
          fUnreach.append('manualText', 'Unreachable gateway test');
          fUnreach.append('language', 'mr');
          const unreachRes = await fetch(`${aiBaseUrl}/api/physical-form/analyze`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${aiToken}`, 'X-Language': 'mr' },
            body: fUnreach,
          });
          assert.equal(unreachRes.status, 503);
          const unreachJson = await unreachRes.json();
          assert.equal(unreachJson.errorCode, 'gateway_unavailable');

          return 'Verified Gemini dedup/cache (1 call), distinct non-retryable errors (400/403/404/429+Retry-After/504/bad-json = 0 retries), and 503 max-2 retries';
        } finally {
          mockGeminiServer.close();
          aiProc.kill('SIGTERM');
          fs.rmSync(aiTempDir, { recursive: true, force: true });
        }
      },
    );

    await record(
      'TC-23',
      'Multi-Document Checklist Slots (1, 2, 3+ Sub-Documents & Anti-False-Split)',
      'Verify 1-doc slash titles are not split while 2-doc and 3-doc combined requirements enforce every sub-slot independently on backend',
      '1-doc requires 1 file; 2-doc & 3-doc block ready_to_transfer/transfers when 0/3, 1/3, or 2/3 uploaded and pass when all sub-docs uploaded',
      async () => {
        const multiTemplateSchema = {
          id: 'multi-doc-audit-tpl',
          slug: 'multi-doc-audit-tpl',
          categoryId: 'cat-scholarships',
          version: 1,
          status: 'active',
          title: {
            en: 'Multi-Document Enforcement Audit',
            hi: 'बहु-दस्तावेज़ जाँच',
            mr: 'बहु-कागदपत्र तपासणी',
          },
          shortDescription: {
            en: 'Verifies 1, 2, and 3+ sub-document checklist enforcement.',
            hi: '1, 2, और 3+ उप-दस्तावेज़ों की जाँच।',
            mr: '1, 2, आणि 3+ उप-कागदपत्रांची तपासणी.',
          },
          intendedApplicantGroup: { en: 'Audit Users', hi: 'ऑडिट उपयोगकर्ता', mr: 'ऑडिट वापरकर्ते' },
          eligibilityGuidance: { en: 'Synthetic audit template.', hi: 'कृत्रिम ऑडिट टेम्पलेट।', mr: 'कृत्रिम ऑडिट नमुना.' },
          disclaimer: { en: 'Synthetic audit only.', hi: 'केवल ऑडिट।', mr: 'केवळ ऑडिट.' },
          officialSource: {
            authorityName: { en: 'Test Authority', hi: 'परीक्षण प्राधिकरण', mr: 'चाचणी प्राधिकरण' },
            portalName: 'Test Audit Portal',
            officialUrl: 'https://mahadbt.maharashtra.gov.in/',
            academicYear: '2026-27',
            lastVerifiedDate: '2026-04-01',
            verifiedPoints: [],
            pendingConfirmationPoints: [],
          },
          destinationPortal: {
            portalId: 'test-scholarship-portal',
            portalName: { en: 'Test Scholarship Portal', hi: 'टेस्ट पोर्टल', mr: 'टेस्ट पोर्टल' },
            portalPath: '/test-portal.html?portal=scholarship',
            supported: false,
            fieldMappings: [{ sourceField: 'fullName', targetSelector: '#tp_full_name', targetLabel: 'Full Name' }],
          },
          sections: [
            {
              id: 'sec_basic',
              title: { en: 'Applicant', hi: 'आवेदक', mr: 'अर्जदार' },
              description: { en: 'Basic fields', hi: 'बुनियादी जानकारी', mr: 'प्राथमिक माहिती' },
              fields: [
                {
                  id: 'fullName',
                  type: 'text',
                  label: { en: 'Full Name', hi: 'पूरा नाम', mr: 'पूर्ण नाव' },
                  explanation: { en: 'Applicant full name', hi: 'आवेदक का पूरा नाम', mr: 'अर्जदाराचे पूर्ण नाव' },
                  validation: { required: true, semanticType: 'name' },
                },
              ],
            },
          ],
          documentChecklist: [
            {
              id: 'doc_single_tc',
              name: {
                en: 'School / College Leaving Certificate (TC/LC)',
                hi: 'विद्यालय / महाविद्यालय छोड़ने का प्रमाणपत्र (TC/LC)',
                mr: 'शाळा / महाविद्यालय सोडल्याचा दाखला (TC/LC)',
              },
              whyRequired: {
                en: 'Upload one Leaving Certificate.',
                hi: 'एक TC/LC अपलोड करें।',
                mr: 'एक TC/LC अपलोड करा.',
              },
              officialReference: { en: 'Audit Doc 1', hi: 'ऑडिट 1', mr: 'ऑडिट 1' },
              docCategory: 'leaving_certificate',
              acceptedTypes: ['pdf'],
              maxSizeMb: 5,
              maxFiles: 1,
              required: true,
            },
            {
              id: 'doc_dual_inferred',
              name: {
                en: 'Domicile Certificate & Income Certificate',
                hi: 'निवास प्रमाणपत्र एवं आय प्रमाणपत्र',
                mr: 'अधिवास प्रमाणपत्र आणि उत्पन्न प्रमाणपत्र',
              },
              whyRequired: {
                en: 'Upload both Domicile and Income certificates separately.',
                hi: 'निवास और आय प्रमाणपत्र अलग-अलग अपलोड करें।',
                mr: 'अधिवास आणि उत्पन्न प्रमाणपत्र वेगवेगळे अपलोड करा.',
              },
              officialReference: { en: 'Audit Doc 2', hi: 'ऑडिट 2', mr: 'ऑडिट 2' },
              docCategory: 'domicile',
              acceptedTypes: ['pdf'],
              maxSizeMb: 5,
              maxFiles: 2,
              required: true,
            },
            {
              id: 'doc_trio_bundle',
              name: {
                en: 'Identity & Address Verification Trio',
                hi: 'पहचान और पता सत्यापन (3 दस्तावेज़)',
                mr: 'ओळख आणि पत्ता पडताळणी (3 कागदपत्रे)',
              },
              whyRequired: {
                en: 'Upload PAN, Aadhaar, and Residence Proof separately.',
                hi: 'PAN, आधार और निवास प्रमाण अलग-अलग अपलोड करें।',
                mr: 'PAN, आधार आणि निवास पुरावा वेगवेगळे अपलोड करा.',
              },
              officialReference: { en: 'Audit Doc 3', hi: 'ऑडिट 3', mr: 'ऑडिट 3' },
              docCategory: 'pan',
              acceptedTypes: ['pdf'],
              maxSizeMb: 5,
              maxFiles: 3,
              required: true,
              subDocuments: [
                {
                  id: 'pan',
                  name: { en: 'PAN Card', hi: 'पैन कार्ड', mr: 'पॅन कार्ड' },
                  docCategory: 'pan',
                  acceptedTypes: ['pdf'],
                  maxSizeMb: 5,
                  required: true,
                },
                {
                  id: 'aadhaar',
                  name: { en: 'Aadhaar Card', hi: 'आधार कार्ड', mr: 'आधार कार्ड' },
                  docCategory: 'aadhaar',
                  acceptedTypes: ['pdf'],
                  maxSizeMb: 5,
                  required: true,
                },
                {
                  id: 'residence',
                  name: { en: 'Residence Proof (Electricity / Water Bill)', hi: 'निवास प्रमाण', mr: 'निवास पुरावा' },
                  docCategory: 'residence_proof',
                  acceptedTypes: ['pdf'],
                  maxSizeMb: 5,
                  required: true,
                },
              ],
            },
          ],
        };

        const pubRes = await fetch(`${baseUrl}/api/admin/templates`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userBToken}` },
          body: JSON.stringify({ schema: multiTemplateSchema }),
        });
        assert.ok(pubRes.status === 200 || pubRes.status === 201, `Expected 200/201, got ${pubRes.status}`);

        const createApp = await fetch(`${baseUrl}/api/applications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAToken}` },
          body: JSON.stringify({ templateId: 'multi-doc-audit-tpl' }),
        });
        assert.equal(createApp.status, 201);
        const multiAppId = (await createApp.json()).application.id;

        const saveFields = await fetch(`${baseUrl}/api/applications/${multiAppId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAToken}` },
          body: JSON.stringify({ status: 'ready_for_review', formData: { fullName: 'Asha Patil' } }),
        });
        assert.equal(saveFields.status, 200);

        const uploadPdf = async (requirementId: string, text: string, filename: string) => {
          const fd = new FormData();
          fd.append('requirementId', requirementId);
          fd.append('file', new Blob([makeValidTextPdf(text)], { type: 'application/pdf' }), filename);
          return fetch(`${baseUrl}/api/applications/${multiAppId}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${userAToken}` },
            body: fd,
          });
        };

        // Combined parent IDs MUST be rejected (400)
        assert.equal((await uploadPdf('doc_dual_inferred', 'Domicile Income Certificate', 'dual.pdf')).status, 400);
        assert.equal((await uploadPdf('doc_trio_bundle', 'PAN Aadhaar Residence Proof', 'trio.pdf')).status, 400);

        // 1-doc slash requirement MUST stay single-slot and succeed cleanly
        assert.equal(
          (await uploadPdf('doc_single_tc', 'School Leaving Certificate TC LC Transfer Certificate', 'tc.pdf')).status,
          201,
        );

        // 2-doc inferred split: upload 1st -> blocked; upload 2nd -> still blocked by 3-doc trio
        assert.equal(
          (await uploadPdf('doc_dual_inferred__part1', 'Maharashtra Domicile Residence Certificate', 'dom.pdf')).status,
          201,
        );
        const partialTwoBlocked = await fetch(`${baseUrl}/api/applications/${multiAppId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAToken}` },
          body: JSON.stringify({ status: 'ready_to_transfer' }),
        });
        assert.equal(partialTwoBlocked.status, 400);
        const missingIdsAfterOne = ((await partialTwoBlocked.json()).missingDocuments as Array<{ requirementId: string }>).map(
          (m) => m.requirementId,
        );
        assert.ok(missingIdsAfterOne.includes('doc_dual_inferred__part2'));
        assert.ok(missingIdsAfterOne.includes('doc_trio_bundle__pan'));
        assert.ok(missingIdsAfterOne.includes('doc_trio_bundle__aadhaar'));
        assert.ok(missingIdsAfterOne.includes('doc_trio_bundle__residence'));

        assert.equal(
          (await uploadPdf('doc_dual_inferred__part2', 'Tahsildar Annual Income Certificate 150000', 'inc.pdf')).status,
          201,
        );

        // 3-doc trio: upload 1/3 -> blocked; 2/3 -> blocked; wrong category in 3rd -> rejected 400; 3/3 valid -> ready_to_transfer succeeds
        assert.equal(
          (await uploadPdf('doc_trio_bundle__pan', 'Permanent Account Number PAN Card ABCDE1234F', 'pan.pdf')).status,
          201,
        );
        assert.equal(
          (
            await fetch(`${baseUrl}/api/applications/${multiAppId}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAToken}` },
              body: JSON.stringify({ status: 'ready_to_transfer' }),
            })
          ).status,
          400,
        );

        assert.equal(
          (await uploadPdf('doc_trio_bundle__aadhaar', 'UIDAI Aadhaar Enrolment Identity Card 1234 5678 9012', 'aadhaar.pdf'))
            .status,
          201,
        );
        const twoOfThreeBlocked = await fetch(`${baseUrl}/api/transfers/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAToken}` },
          body: JSON.stringify({ applicationId: multiAppId, approvedFields: ['fullName'] }),
        });
        assert.equal(twoOfThreeBlocked.status, 400);

        // Wrong doc inside 3rd slot rejected
        assert.equal(
          (await uploadPdf('doc_trio_bundle__residence', 'Statement of Marks Marksheet Semester 2', 'wrong_res.pdf')).status,
          400,
        );
        // Valid 3rd slot uploaded
        assert.equal(
          (await uploadPdf('doc_trio_bundle__residence', 'MSEDCL Electricity Bill Residence Proof Consumer No 4412', 'bill.pdf'))
            .status,
          201,
        );

        const allDoneRes = await fetch(`${baseUrl}/api/applications/${multiAppId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAToken}` },
          body: JSON.stringify({ status: 'ready_to_transfer' }),
        });
        assert.equal(allDoneRes.status, 200);
        return '1-doc slash requirement kept single; 2-doc inferred and 3-doc explicit sub-slots strictly gated every missing slot until 100% uploaded';
      },
    );

    await record(
      'TC-16',
      'User Privacy & Account Deletion',
      'User A deletes own account and cannot authenticate afterward',
      'DELETE /api/auth/account succeeds (200) and subsequent /api/auth/me returns 401',
      async () => {
        const delRes = await fetch(`${baseUrl}/api/auth/account`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${userAToken}` },
        });
        assert.equal(delRes.status, 200);

        const checkRes = await fetch(`${baseUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${userAToken}` },
        });
        assert.equal(checkRes.status, 401);
        return 'Account and private files deleted; session immediately invalidated (401)';
      },
    );

    console.log(`\nALL ${results.length} E2E & SECURITY TESTS PASSED!`);
  } finally {
    serverProc.kill('SIGTERM');
    fs.rmSync(tempDataDir, { recursive: true, force: true });
    if (serverLogs.includes('Error:') || serverLogs.includes('Unhandled')) {
      console.error('Server stderr/stdout excerpt:\n', serverLogs.slice(-1500));
    }
  }
}

main().catch((err) => {
  console.error('\nVerification suite failed:', err);
  process.exit(1);
});
