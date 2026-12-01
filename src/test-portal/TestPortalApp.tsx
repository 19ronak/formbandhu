import React, { useEffect, useMemo, useState } from 'react';

type PortalMode = 'scholarship' | 'admission';

interface ReceiptData {
  recordId: string;
  referenceNumber: string;
  portalId: string;
  status: string;
  submittedAt: string;
  notice: string;
}

interface LookupRecord {
  id: string;
  referenceNumber: string;
  portalId: string;
  applicantName: string;
  courseOrRoute: string;
  verificationMethod: string;
  status: string;
  submittedAt: string;
}

function getInitialMode(): PortalMode {
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'admission' ? 'admission' : 'scholarship';
}

export default function TestPortalApp() {
  const [mode, setMode] = useState<PortalMode>(getInitialMode);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('formbandhu_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const portalId = mode === 'admission' ? 'test-admission-portal' : 'test-scholarship-portal';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem('formbandhu_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  // Scholarship fields
  const [tpScheme, setTpScheme] = useState('');
  const [tpApplicationType, setTpApplicationType] = useState('fresh');
  const [tpFullName, setTpFullName] = useState('');
  const [tpDob, setTpDob] = useState('');
  const [tpEmail, setTpEmail] = useState('');
  const [tpPhone, setTpPhone] = useState('');
  const [tpDistrict, setTpDistrict] = useState('');
  const [tpAddress, setTpAddress] = useState('');
  const [tpInstitution, setTpInstitution] = useState('');
  const [tpCourse, setTpCourse] = useState('');
  const [tpAcademicYear, setTpAcademicYear] = useState('');
  const [tpPrevMarks, setTpPrevMarks] = useState('');
  const [tpHostelStatus, setTpHostelStatus] = useState('Day Scholar');

  // Admission fields
  const [admRoute, setAdmRoute] = useState('cet_cap_professional');
  const [admFullName, setAdmFullName] = useState('');
  const [admDob, setAdmDob] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admPhone, setAdmPhone] = useState('');
  const [admDistrict, setAdmDistrict] = useState('');
  const [admBoard, setAdmBoard] = useState('');
  const [admPassingYear, setAdmPassingYear] = useState('');
  const [admPercentage, setAdmPercentage] = useState('');
  const [admCetScore, setAdmCetScore] = useState('');
  const [admPrefCollege1, setAdmPrefCollege1] = useState('');
  const [admPrefBranch, setAdmPrefBranch] = useState('');

  // Shared portal controls
  const [transferId, setTransferId] = useState('');
  const [extensionBanner, setExtensionBanner] = useState<string | null>(null);
  const [manualDeclaration, setManualDeclaration] = useState(false);
  const [verificationAnswer, setVerificationAnswer] = useState('');
  const [challengeSeed, setChallengeSeed] = useState(() => ({
    a: 14,
    b: 9,
  }));
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  // Receipt lookup
  const [lookupRef, setLookupRef] = useState('');
  const [lookupResult, setLookupResult] = useState<LookupRecord | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const challenge = useMemo(
    () => ({
      prompt: `${challengeSeed.a} + ${challengeSeed.b}`,
      expected: String(challengeSeed.a + challengeSeed.b),
    }),
    [challengeSeed],
  );

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        filledCount: number;
        missingCount: number;
        transferId?: string;
      };
      if (detail?.transferId) {
        setTransferId(detail.transferId);
      }
      setExtensionBanner(
        `Chrome Extension populated ${detail?.filledCount ?? 0} fields (${detail?.missingCount ?? 0} missing). Please review every field below, complete the simulated verification, and submit manually.`,
      );
    };
    window.addEventListener('formbandhu:populated', handler);
    return () => window.removeEventListener('formbandhu:populated', handler);
  }, []);

  const switchMode = (next: PortalMode) => {
    setMode(next);
    setReceipt(null);
    setErrorMsg(null);
    setExtensionBanner(null);
    setManualDeclaration(false);
    setVerificationAnswer('');
    const url = new URL(window.location.href);
    url.searchParams.set('mode', next);
    window.history.replaceState({}, '', url.toString());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const fields =
      mode === 'scholarship'
        ? {
            schemeName: tpScheme,
            applicationType: tpApplicationType,
            fullName: tpFullName,
            dob: tpDob,
            email: tpEmail,
            phone: tpPhone,
            district: tpDistrict,
            address: tpAddress,
            institutionName: tpInstitution,
            courseName: tpCourse,
            academicYear: tpAcademicYear,
            previousMarksPercent: tpPrevMarks,
            hostelStatus: tpHostelStatus,
          }
        : {
            admissionRoute: admRoute,
            fullName: admFullName,
            dob: admDob,
            email: admEmail,
            phone: admPhone,
            district: admDistrict,
            qualifyingBoard: admBoard,
            passingYear: admPassingYear,
            qualifyingPercentage: admPercentage,
            entranceScore: admCetScore,
            preferredInstitution1: admPrefCollege1,
            preferredBranch: admPrefBranch,
          };

    try {
      const res = await fetch('/api/test-portal/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalId,
          fields,
          verificationChallenge: challenge,
          verificationAnswer,
          manualDeclaration,
          transferId: transferId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Submission rejected by demonstration portal.');
      } else {
        setReceipt(data);
        setChallengeSeed({
          a: Math.floor(10 + Math.random() * 20),
          b: Math.floor(2 + Math.random() * 15),
        });
      }
    } catch {
      setErrorMsg('Network error communicating with the Test Portal submission endpoint.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    if (!lookupRef.trim()) return;
    try {
      const res = await fetch(`/api/test-portal/submissions/${encodeURIComponent(lookupRef.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || 'Record not found.');
      } else {
        setLookupResult(data.submission);
      }
    } catch {
      setLookupError('Unable to reach Test Portal lookup endpoint.');
    }
  };

  const copyReference = async () => {
    if (!receipt?.referenceNumber) return;
    try {
      await navigator.clipboard.writeText(receipt.referenceNumber);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans">
      {/* Machine-readable metadata for FormBandhu Chrome extension portal verification */}
      <div id="fb-portal-meta" data-portal-id={portalId} className="hidden" />

      {/* Mandatory non-government disclosure banner */}
      <div className="bg-amber-900 text-amber-50 px-4 py-2.5 text-center text-sm font-medium">
        Demonstration portal — not an official government website. No government logos, no live MahaDBT or CET Cell connection.
      </div>

      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Independent Destination Test Portal
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Portal ID: <span className="font-mono text-slate-800">{portalId}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex bg-slate-100 p-1 rounded border border-slate-200">
              <button
                type="button"
                onClick={() => switchMode('scholarship')}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  mode === 'scholarship' ? 'bg-white text-slate-900 border border-slate-300' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Scholarship Intake
              </button>
              <button
                type="button"
                onClick={() => switchMode('admission')}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  mode === 'admission' ? 'bg-white text-slate-900 border border-slate-300' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Admission Intake
              </button>
            </div>
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded hover:bg-slate-50 whitespace-nowrap"
            >
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </button>
            <a
              href="/"
              className="px-3 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 bg-blue-50 rounded hover:bg-blue-100 whitespace-nowrap"
            >
              Return to FormBandhu
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          {extensionBanner && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded text-sm text-emerald-900" role="status">
              <p className="font-semibold">Autofill Completed by FormBandhu Chrome Extension</p>
              <p className="mt-1 text-emerald-800">{extensionBanner}</p>
            </div>
          )}

          {receipt ? (
            <section className="bg-white border border-slate-200 rounded p-6 space-y-5">
              <div>
                <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                  Step Completed · Receipt Generated
                </p>
                <h2 className="text-xl font-semibold text-slate-900 mt-1">
                  Your Test Portal Submission Receipt
                </h2>
                <p className="text-sm text-slate-600 mt-1.5">{receipt.notice}</p>
              </div>

              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded space-y-2.5">
                <p className="text-xs font-semibold text-emerald-900 uppercase tracking-wide">
                  Copy This Receipt Code Back to FormBandhu (Step 4)
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-2xl font-mono font-bold tracking-wider text-slate-900 tabular-nums">
                    {receipt.referenceNumber}
                  </p>
                  <button
                    type="button"
                    onClick={copyReference}
                    className="px-4 py-2 text-sm font-medium bg-blue-700 text-white rounded hover:bg-blue-800"
                  >
                    {copiedRef ? 'Receipt Code Copied!' : 'Copy Receipt Code'}
                  </button>
                </div>
                <p className="text-xs text-emerald-900 leading-relaxed">
                  Go back to your FormBandhu tab, open Step 4, and paste this <span className="font-mono font-semibold">{receipt.referenceNumber}</span> code into the &ldquo;Save Test Portal Receipt&rdquo; box to confirm your status.
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Test Portal Record ID</dt>
                  <dd className="font-mono text-slate-800 mt-0.5">{receipt.recordId}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Portal Endpoint</dt>
                  <dd className="font-mono text-slate-800 mt-0.5">{receipt.portalId}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Submitted At</dt>
                  <dd className="font-mono text-slate-800 mt-0.5 tabular-nums">
                    {new Date(receipt.submittedAt).toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Status</dt>
                  <dd className="font-medium text-emerald-700 mt-0.5">Submitted on Test Portal</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setManualDeclaration(false);
                    setVerificationAnswer('');
                  }}
                  className="px-4 py-2 text-sm font-medium bg-white text-slate-700 border border-slate-300 rounded hover:bg-slate-50"
                >
                  Prepare Another Demo Submission
                </button>
              </div>
            </section>
          ) : (
            <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded p-6 space-y-6">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  {mode === 'scholarship'
                    ? 'Scholarship Destination Intake Form (Demo)'
                    : 'College Admission Destination Intake Form (Demo)'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Open the FormBandhu Portal Assistant extension in desktop Chrome and redeem your single-use transfer code to populate these fields, or edit them directly before submitting.
                </p>
              </div>

              <input id="tp_transfer_id" type="hidden" value={transferId} onChange={(e) => setTransferId(e.target.value)} />

              {mode === 'scholarship' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="tp_scheme" className="block text-sm font-medium text-slate-800 mb-1">
                      Scholarship Scheme *
                    </label>
                    <select
                      id="tp_scheme"
                      value={tpScheme}
                      onChange={(e) => setTpScheme(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
                    >
                      <option value="">Select scheme</option>
                      <option value="goi_post_matric">Government of India Post-Matric Scholarship</option>
                      <option value="post_matric_freeship">Post-Matric Tuition Fee and Examination Fee (Freeship)</option>
                      <option value="shahu_maharaj_shishyavrutti">Rajarshi Chhatrapati Shahu Maharaj Shikshan Shulkh Shishyavrutti</option>
                      <option value="state_open_merit">State Government Open Merit Scholarship</option>
                      <option value="post_matric_pwd">Post-Matric Scholarship for Persons with Disability</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="tp_application_type" className="block text-sm font-medium text-slate-800 mb-1">
                      Application Type *
                    </label>
                    <select
                      id="tp_application_type"
                      value={tpApplicationType}
                      onChange={(e) => setTpApplicationType(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
                    >
                      <option value="fresh">Fresh Application</option>
                      <option value="renewal">Renewal Application</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="tp_full_name" className="block text-sm font-medium text-slate-800 mb-1">
                      Applicant Full Name *
                    </label>
                    <input
                      id="tp_full_name"
                      type="text"
                      value={tpFullName}
                      onChange={(e) => setTpFullName(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_dob" className="block text-sm font-medium text-slate-800 mb-1">
                      Date of Birth
                    </label>
                    <input
                      id="tp_dob"
                      type="date"
                      value={tpDob}
                      onChange={(e) => setTpDob(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_email" className="block text-sm font-medium text-slate-800 mb-1">
                      Email Address *
                    </label>
                    <input
                      id="tp_email"
                      type="email"
                      value={tpEmail}
                      onChange={(e) => setTpEmail(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_phone" className="block text-sm font-medium text-slate-800 mb-1">
                      Mobile Number *
                    </label>
                    <input
                      id="tp_phone"
                      type="tel"
                      value={tpPhone}
                      onChange={(e) => setTpPhone(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_district" className="block text-sm font-medium text-slate-800 mb-1">
                      Maharashtra District *
                    </label>
                    <input
                      id="tp_district"
                      type="text"
                      value={tpDistrict}
                      onChange={(e) => setTpDistrict(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="tp_address" className="block text-sm font-medium text-slate-800 mb-1">
                      Correspondence Address
                    </label>
                    <textarea
                      id="tp_address"
                      rows={2}
                      value={tpAddress}
                      onChange={(e) => setTpAddress(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_institution" className="block text-sm font-medium text-slate-800 mb-1">
                      Institution Name *
                    </label>
                    <input
                      id="tp_institution"
                      type="text"
                      value={tpInstitution}
                      onChange={(e) => setTpInstitution(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_course" className="block text-sm font-medium text-slate-800 mb-1">
                      Course Name *
                    </label>
                    <input
                      id="tp_course"
                      type="text"
                      value={tpCourse}
                      onChange={(e) => setTpCourse(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_academic_year" className="block text-sm font-medium text-slate-800 mb-1">
                      Current Study Year
                    </label>
                    <input
                      id="tp_academic_year"
                      type="text"
                      value={tpAcademicYear}
                      onChange={(e) => setTpAcademicYear(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_prev_marks" className="block text-sm font-medium text-slate-800 mb-1">
                      Previous Exam Percentage (%)
                    </label>
                    <input
                      id="tp_prev_marks"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={tpPrevMarks}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (raw === '' || /^\d*\.?\d*$/.test(raw)) {
                          setTpPrevMarks(raw);
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="tp_hostel_status" className="block text-sm font-medium text-slate-800 mb-1">
                      Hosteller / Day Scholar
                    </label>
                    <select
                      id="tp_hostel_status"
                      value={tpHostelStatus}
                      onChange={(e) => setTpHostelStatus(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
                    >
                      <option value="Day Scholar">Day Scholar</option>
                      <option value="Hosteller">Hosteller</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="adm_route" className="block text-sm font-medium text-slate-800 mb-1">
                      Admission Route *
                    </label>
                    <select
                      id="adm_route"
                      value={admRoute}
                      onChange={(e) => setAdmRoute(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
                    >
                      <option value="cet_cap_professional">Professional Course via CET Cell CAP</option>
                      <option value="general_institutional">General Degree / Autonomous College (Non-CAP)</option>
                      <option value="direct_second_year">Direct Second-Year Lateral Entry</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="adm_full_name" className="block text-sm font-medium text-slate-800 mb-1">
                      Candidate Full Name *
                    </label>
                    <input
                      id="adm_full_name"
                      type="text"
                      value={admFullName}
                      onChange={(e) => setAdmFullName(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_dob" className="block text-sm font-medium text-slate-800 mb-1">
                      Date of Birth
                    </label>
                    <input
                      id="adm_dob"
                      type="date"
                      value={admDob}
                      onChange={(e) => setAdmDob(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_email" className="block text-sm font-medium text-slate-800 mb-1">
                      Candidate Email *
                    </label>
                    <input
                      id="adm_email"
                      type="email"
                      value={admEmail}
                      onChange={(e) => setAdmEmail(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_phone" className="block text-sm font-medium text-slate-800 mb-1">
                      Mobile Number *
                    </label>
                    <input
                      id="adm_phone"
                      type="tel"
                      value={admPhone}
                      onChange={(e) => setAdmPhone(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_district" className="block text-sm font-medium text-slate-800 mb-1">
                      Home District *
                    </label>
                    <input
                      id="adm_district"
                      type="text"
                      value={admDistrict}
                      onChange={(e) => setAdmDistrict(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_board" className="block text-sm font-medium text-slate-800 mb-1">
                      Qualifying Board / University *
                    </label>
                    <input
                      id="adm_board"
                      type="text"
                      value={admBoard}
                      onChange={(e) => setAdmBoard(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_passing_year" className="block text-sm font-medium text-slate-800 mb-1">
                      Passing Year
                    </label>
                    <input
                      id="adm_passing_year"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={admPassingYear}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (raw === '' || /^\d{0,4}$/.test(raw)) {
                          setAdmPassingYear(raw);
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_percentage" className="block text-sm font-medium text-slate-800 mb-1">
                      Qualifying Aggregate %
                    </label>
                    <input
                      id="adm_percentage"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={admPercentage}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (raw === '' || /^\d*\.?\d*$/.test(raw)) {
                          setAdmPercentage(raw);
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_cet_score" className="block text-sm font-medium text-slate-800 mb-1">
                      CET / Entrance Percentile
                    </label>
                    <input
                      id="adm_cet_score"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={admCetScore}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (raw === '' || /^\d*\.?\d*$/.test(raw)) {
                          setAdmCetScore(raw);
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_pref_college_1" className="block text-sm font-medium text-slate-800 mb-1">
                      First Choice Institution
                    </label>
                    <input
                      id="adm_pref_college_1"
                      type="text"
                      value={admPrefCollege1}
                      onChange={(e) => setAdmPrefCollege1(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_pref_branch" className="block text-sm font-medium text-slate-800 mb-1">
                      Preferred Course / Branch *
                    </label>
                    <input
                      id="adm_pref_branch"
                      type="text"
                      value={admPrefBranch}
                      onChange={(e) => setAdmPrefBranch(e.target.value)}
                      required
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                    />
                  </div>
                </div>
              )}

              {/* Simulated Manual Verification */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded space-y-3">
                <p className="text-sm font-semibold text-slate-900">
                  Simulated Human Verification Step (Manual Only)
                </p>
                <p className="text-xs text-slate-600">
                  Browser extensions never bypass CAPTCHA or OTP. Complete this simulated check manually before submitting.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-3 py-1.5 bg-white border border-slate-300 rounded font-mono text-sm font-semibold">
                    Solve: {challenge.prompt} = ?
                  </span>
                  <input
                    type="text"
                    aria-label="Verification answer"
                    placeholder="Enter answer"
                    value={verificationAnswer}
                    onChange={(e) => setVerificationAnswer(e.target.value)}
                    required
                    className="w-36 px-3 py-1.5 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>
                <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={manualDeclaration}
                    onChange={(e) => setManualDeclaration(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300"
                  />
                  <span>
                    I have manually reviewed all populated fields and understand this is a synthetic demonstration submission.
                  </span>
                </label>
              </div>

              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800" role="alert">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-blue-700 text-white text-sm font-medium rounded hover:bg-blue-800 disabled:opacity-60"
                >
                  {submitting ? 'Submitting Demo Record...' : 'Submit Demo Application Manually'}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="space-y-6">
          <div className="bg-white border border-slate-200 rounded p-5">
            <h3 className="text-sm font-semibold text-slate-900">Verify Independent Storage</h3>
            <p className="text-xs text-slate-600 mt-1">
              Look up any generated demo reference number directly from the separate Test Portal table.
            </p>
            <form onSubmit={handleLookup} className="mt-3 space-y-2.5">
              <input
                type="text"
                placeholder="DEMO-MH-2026-XXXXXX"
                value={lookupRef}
                onChange={(e) => setLookupRef(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded text-xs font-mono"
              />
              <button
                type="submit"
                className="w-full px-3 py-2 bg-slate-800 text-white text-xs font-medium rounded hover:bg-slate-900"
              >
                Lookup Demo Receipt
              </button>
            </form>
            {lookupError && <p className="mt-2 text-xs text-red-700">{lookupError}</p>}
            {lookupResult && (
              <dl className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded text-xs space-y-1.5">
                <div>
                  <dt className="text-slate-500">Reference</dt>
                  <dd className="font-mono font-semibold text-slate-900">{lookupResult.referenceNumber}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Applicant</dt>
                  <dd className="text-slate-800">{lookupResult.applicantName}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Portal</dt>
                  <dd className="font-mono text-slate-800">{lookupResult.portalId}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Status</dt>
                  <dd className="text-emerald-700 font-medium">{lookupResult.status}</dd>
                </div>
              </dl>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded p-5 text-xs text-slate-600 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">How Extension Transfer Works Here</h3>
            <ol className="list-decimal list-inside space-y-1.5">
              <li>Prepare and validate an application inside FormBandhu.</li>
              <li>Generate a short-lived, single-use transfer code.</li>
              <li>Click the FormBandhu Portal Assistant extension icon in Chrome while viewing this page.</li>
              <li>Paste the transfer code and click Fetch &amp; Populate.</li>
              <li>Review every field, complete the manual math check, and click Submit.</li>
            </ol>
          </div>
        </aside>
      </main>
    </div>
  );
}
