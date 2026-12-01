import React, { useMemo } from 'react';
import { useLanguage } from '../context/LanguageContext.tsx';

interface AboutPageProps {
  onNavigate: (path: string) => void;
}

export function AboutAndArchitecturePage({ onNavigate }: AboutPageProps) {
  const { language, t } = useLanguage();

  const diagramCopy = useMemo(() => {
    if (language === 'hi') {
      return {
        browserTitle: 'आवेदक ब्राउज़र',
        browserSub: 'EN / HI / MR इंटरफ़ेस',
        engineTitle: 'कॉमन ऐप इंजन',
        engineSub: 'संस्करणित टेम्पलेट पढ़ता है',
        backendTitle: 'Node / Express बैकएंड',
        backendSub: 'प्रमाणीकरण, भूमिका, जांच',
        storageTitle: 'SQLite + निजी संग्रह',
        storageSub: 'आवेदन, टेम्पलेट, फ़ाइलें',
        step4Title: 'चरण 4 अनुमोदन',
        step4Sub: 'कोड बनाएँ (FB-*)',
        verifyTitle: 'कोड सत्यापन',
        verifySub: 'कोड जांचें व सहेजें',
        receiptTitle: 'विवरण व रसीद',
        receiptSub: 'सारांश + PDF प्रिंट',
        historyTitle: 'फ़ॉर्म इतिहास',
        historySub: 'स्थिति व ऑडिट रिकॉर्ड',
        pfTitle: 'भौतिक फ़ॉर्म सहायक (पृथक कार्यप्रवाह)',
        pfSub1: 'फ़ोटो / PDF अपलोड करें → स्वचालित / मैन्युअल पाठ',
        pfSub2: '→ EN / HI / MR में रकाने-वार सरल निर्देश देखें',
        futureTitle: 'भविष्य के आधिकारिक सरकारी API (लागू नहीं)',
        futureSub1: 'महाडीबीटी / सीईटी सेल से औपचारिक अनुमति,',
        futureSub2: 'विधिक स्वीकृति व आधिकारिक मानक आवश्यक',
      };
    }
    if (language === 'mr') {
      return {
        browserTitle: 'अर्जदार ब्राउझर',
        browserSub: 'EN / HI / MR इंटरफेस',
        engineTitle: 'कॉमन ॲप इंजिन',
        engineSub: 'आवृत्ती-नियंत्रित टेम्पलेट वाचते',
        backendTitle: 'Node / Express सर्व्हर',
        backendSub: 'प्रमाणीकरण, भूमिका, तपासणी',
        storageTitle: 'SQLite + खाजगी संग्रह',
        storageSub: 'अर्ज, टेम्पलेट, फाइल्स',
        step4Title: 'टप्पा 4 मंजुरी',
        step4Sub: 'कोड तयार करा (FB-*)',
        verifyTitle: 'कोड पडताळणी',
        verifySub: 'कोड तपासते व जतन करते',
        receiptTitle: 'तपशील व पावती',
        receiptSub: 'संपूर्ण सारांश + प्रिंट',
        historyTitle: 'फॉर्म इतिहास',
        historySub: 'स्थिती व नोंद इतिहास',
        pfTitle: 'छापील फॉर्म सहाय्यक (स्वतंत्र कार्यप्रवाह)',
        pfSub1: 'फोटो / PDF अपलोड करा → स्वयंचलित / मॅन्युअल मजकूर',
        pfSub2: '→ EN / HI / MR मध्ये रकानानिहाय सूचना पहा',
        futureTitle: 'भविष्यातील अधिकृत सरकारी API (लागू नाही)',
        futureSub1: 'महाडीबीटी / सीईटी सेलची औपचारिक परवानगी,',
        futureSub2: 'कायदेशीर मान्यता व अधिकृत मानके आवश्यक',
      };
    }
    return {
      browserTitle: 'Applicant Browser',
      browserSub: 'EN / HI / MR UI',
      engineTitle: 'Common App Engine',
      engineSub: 'Reads Versioned Templates',
      backendTitle: 'Node / Express Backend',
      backendSub: 'Auth, RBAC, Validation',
      storageTitle: 'SQLite + Private Vault',
      storageSub: 'Apps, Templates, Files',
      step4Title: 'Step 4 Approval',
      step4Sub: 'Generate Code (FB-*)',
      verifyTitle: 'Code Verification',
      verifySub: 'Validates Code & Saves',
      receiptTitle: 'Details & Receipt',
      receiptSub: 'Full Summary + Print',
      historyTitle: 'Form History',
      historySub: 'Status & Audit Trail',
      pfTitle: 'Physical-Form Assistant (Separate Workflow)',
      pfSub1: 'Upload Image / PDF → OCR or Manual Notes',
      pfSub2: '→ View Field-by-Field Instructions in EN / HI / MR',
      futureTitle: 'Future Official Government APIs (Not Implemented)',
      futureSub1: 'Requires formal MahaDBT / CET Cell permission,',
      futureSub2: 'legal approval & official specifications',
    };
  }, [language]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-slate-500">
          {t.about.kicker}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900">
          {t.about.title}
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          {t.about.subtitle}
        </p>
      </div>

      {/* System Architecture Diagram */}
      <section className="bg-white border border-slate-200 rounded p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">{t.about.diagramHeading}</h2>
        <p className="text-sm text-slate-600">
          {t.about.diagramSubtitle}
        </p>

        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 920 396"
            className="w-full min-w-[720px] h-auto border border-slate-200 rounded bg-slate-50"
            role="img"
            aria-label={t.about.diagramAria}
          >
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
              </marker>
            </defs>

            {/* Row 1: Main Web App */}
            <rect x="24" y="28" width="160" height="64" rx="6" fill="#ffffff" stroke="#cbd5e1" />
            <text x="104" y="55" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">{diagramCopy.browserTitle}</text>
            <text x="104" y="74" textAnchor="middle" fontSize="11" fill="#475569">{diagramCopy.browserSub}</text>

            <line x1="184" y1="60" x2="232" y2="60" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="236" y="28" width="180" height="64" rx="6" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1.5" />
            <text x="326" y="55" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">{diagramCopy.engineTitle}</text>
            <text x="326" y="74" textAnchor="middle" fontSize="11" fill="#1e40af">{diagramCopy.engineSub}</text>

            <line x1="416" y1="60" x2="464" y2="60" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="468" y="28" width="190" height="64" rx="6" fill="#ffffff" stroke="#cbd5e1" />
            <text x="563" y="55" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">{diagramCopy.backendTitle}</text>
            <text x="563" y="74" textAnchor="middle" fontSize="11" fill="#475569">{diagramCopy.backendSub}</text>

            <line x1="658" y1="60" x2="704" y2="60" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="708" y="28" width="188" height="64" rx="6" fill="#ffffff" stroke="#cbd5e1" />
            <text x="802" y="55" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">{diagramCopy.storageTitle}</text>
            <text x="802" y="74" textAnchor="middle" fontSize="11" fill="#475569">{diagramCopy.storageSub}</text>

            {/* Row 2: Code & Receipt Flow */}
            <rect x="24" y="148" width="180" height="68" rx="6" fill="#ffffff" stroke="#cbd5e1" />
            <text x="114" y="176" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">{diagramCopy.step4Title}</text>
            <text x="114" y="195" textAnchor="middle" fontSize="11" fill="#475569">{diagramCopy.step4Sub}</text>

            <line x1="204" y1="182" x2="254" y2="182" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="258" y="148" width="190" height="68" rx="6" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1.5" />
            <text x="353" y="176" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">{diagramCopy.verifyTitle}</text>
            <text x="353" y="195" textAnchor="middle" fontSize="11" fill="#1e40af">{diagramCopy.verifySub}</text>

            <line x1="448" y1="182" x2="496" y2="182" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="500" y="148" width="185" height="68" rx="6" fill="#ffffff" stroke="#cbd5e1" />
            <text x="592" y="176" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">{diagramCopy.receiptTitle}</text>
            <text x="592" y="195" textAnchor="middle" fontSize="11" fill="#475569">{diagramCopy.receiptSub}</text>

            <line x1="685" y1="182" x2="725" y2="182" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow)" />

            <rect x="729" y="148" width="167" height="68" rx="6" fill="#ffffff" stroke="#cbd5e1" />
            <text x="812" y="176" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">{diagramCopy.historyTitle}</text>
            <text x="812" y="195" textAnchor="middle" fontSize="11" fill="#475569">{diagramCopy.historySub}</text>

            {/* Row 3: Physical Form & Future Scope */}
            <rect x="24" y="268" width="424" height="92" rx="6" fill="#ffffff" stroke="#cbd5e1" />
            <text x="236" y="296" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0f172a">
              {diagramCopy.pfTitle}
            </text>
            <text x="236" y="318" textAnchor="middle" fontSize="11" fill="#475569">
              {diagramCopy.pfSub1}
            </text>
            <text x="236" y="338" textAnchor="middle" fontSize="11" fill="#475569">
              {diagramCopy.pfSub2}
            </text>

            <rect x="472" y="268" width="424" height="92" rx="6" fill="#f8fafc" stroke="#94a3b8" strokeDasharray="6 4" />
            <text x="684" y="296" textAnchor="middle" fontSize="13" fontWeight="600" fill="#475569">
              {diagramCopy.futureTitle}
            </text>
            <text x="684" y="318" textAnchor="middle" fontSize="11" fill="#64748b">
              {diagramCopy.futureSub1}
            </text>
            <text x="684" y="338" textAnchor="middle" fontSize="11" fill="#64748b">
              {diagramCopy.futureSub2}
            </text>
          </svg>
        </div>
      </section>

      {/* Research Contribution & Evaluation Metrics */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded p-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">{t.about.objectivesHeading}</h2>
          <ul className="list-disc list-inside text-sm text-slate-700 space-y-1.5">
            {t.about.objectives.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded p-6 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">{t.about.methodologyHeading}</h2>
          <p className="text-sm text-slate-600">{t.about.methodologySubtitle}</p>
          <ul className="list-disc list-inside text-sm text-slate-700 space-y-1.5">
            {t.about.methodologyPoints.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/catalogue')}
              className="px-4 py-2 text-sm font-medium bg-blue-700 text-white rounded hover:bg-blue-800"
            >
              {t.about.inspectCatalogueBtn}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
