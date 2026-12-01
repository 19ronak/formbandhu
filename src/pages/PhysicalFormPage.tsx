import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Compass, FileText, RefreshCw, Trash2, Upload } from 'lucide-react';
import { PrototypeDisclaimerBanner } from '../components/PrototypeDisclaimerBanner.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface ExtractedField {
  fieldName: string;
  printedInstruction: string;
  plainExplanation: string;
  syntheticExample: string;
  uncertain: boolean;
}

interface PhysicalFormAnalysis {
  formTitle?: string;
  overallSummary?: string;
  extractionConfidenceNote?: string;
  rawExtractedText?: string;
  fields?: ExtractedField[];
}

interface PhysicalFormPageProps {
  onNavigate: (path: string) => void;
}

export function PhysicalFormPage({ onNavigate }: PhysicalFormPageProps) {
  const { user } = useAuth();
  const { language, t } = useLanguage();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [manualFormName, setManualFormName] = useState('');
  const [manualText, setManualText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PhysicalFormAnalysis | null>(null);
  const manualTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inFlightRef = useRef(false);

  const handleFileChange = (file: File | null) => {
    setError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size === 0) {
      setError(t.physicalForm.emptyFileError);
      setSelectedFile(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
      setError(t.physicalForm.unsupportedExtError);
      setSelectedFile(null);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError(t.physicalForm.oversizeFileError);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (file.type.startsWith('image/') || file.type === 'application/pdf') {
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const clearSelectedFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFile(null);
  };

  const runAnalysis = async (options?: { manualOnly?: boolean }) => {
    if (inFlightRef.current) return;

    const useManualOnly = Boolean(options?.manualOnly);
    const trimmedManual = manualText.trim();
    const fileToSend = useManualOnly ? null : selectedFile;

    if (!fileToSend && !trimmedManual) {
      setError(t.physicalForm.missingInputError);
      return;
    }
    if (!user) {
      onNavigate('/login');
      return;
    }

    inFlightRef.current = true;
    setAnalyzing(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('language', language);
      if (manualFormName.trim()) {
        form.append('formName', manualFormName.trim());
      }
      if (trimmedManual) {
        form.append('manualText', trimmedManual);
      }
      if (fileToSend) {
        form.append('formFile', fileToSend);
      }

      const res = await apiFetch<{
        extractionAvailable: boolean;
        analysis: PhysicalFormAnalysis;
      }>('/api/physical-form/analyze', {
        method: 'POST',
        body: form,
      });

      setAnalysis(res.analysis);
    } catch (err) {
      const msg = (err as Error).message || '';
      if (msg.toLowerCase().includes('failed to fetch') || msg.toLowerCase().includes('networkerror')) {
        setError(t.physicalForm.networkError);
      } else {
        setError(msg || t.physicalForm.networkError);
      }
    } finally {
      inFlightRef.current = false;
      setAnalyzing(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAnalysis();
  };

  const uiCopy = useMemo(() => {
    if (language === 'hi') {
      return {
        exampleLabel: 'उदाहरण',
        uploadedSectionTitle: 'फ़ॉर्म से पढ़े गए सभी रकाने',
        totalFieldsLabel: 'कुल रकाने मिले',
        emptyTitle: 'सभी रकाने देखने के लिए फ़ॉर्म अपलोड करें',
        emptyBody:
          'बाईं ओर अपने कागजी फ़ॉर्म की फ़ोटो या PDF अपलोड करें (या मुद्रित रकानों का पाठ लिखें) और बटन दबाएँ। फॉर्मबंधु हर एक रकाने को सरल हिंदी में समझाएगा।',
        signInNote: 'अपलोड की गई फ़ोटो या PDF को पढ़ने और सभी रकानों के निर्देश देखने के लिए पहले साइन इन करें।',
        manualGuideHeading: 'मैन्युअल फ़ॉर्म भरने का मार्गदर्शन (बिना AI के उपयोगी)',
        manualGuideSteps: [
          'पूरा नाम आधार कार्ड या 10वीं (SSC) की अंकतालिका के अनुसार बिल्कुल समान क्रम (पहला नाम / पिता का नाम / उपनाम) में लिखें।',
          'जन्म तिथि (DD/MM/YYYY), लिंग और 6 अंकों का पिन कोड दस्तावेज़ों से मिलाकर भरें।',
          'पते, वार्षिक आय, जाति श्रेणी और बैंक IFSC कोड के लिए केवल मूल प्रमाणपत्र या पासबुक देखें।',
          'पासपोर्ट फ़ोटो और हस्ताक्षर निर्धारित बॉक्स के अंदर स्पष्ट रूप से लगाएँ; बिना सत्यापित किए कांट-छांट न करें।',
        ],
      };
    }
    if (language === 'mr') {
      return {
        exampleLabel: 'उदाहरण',
        uploadedSectionTitle: 'फॉर्ममधून वाचलेले सर्व रकाने',
        totalFieldsLabel: 'एकूण रकाने सापडले',
        emptyTitle: 'सर्व रकाने पाहण्यासाठी फॉर्म अपलोड करा',
        emptyBody:
          'डावीकडे तुमच्या कागदी फॉर्मचा फोटो किंवा PDF अपलोड करा (किंवा छापील रकान्यांचा मजकूर लिहा) आणि बटण दाबा. फॉर्मबंधू प्रत्येक रकाना सोप्या मराठीत समजावून दाखवेल.',
        signInNote: 'अपलोड केलेला फोटो किंवा PDF वाचण्यासाठी आणि सर्व रकान्यांच्या सूचना पाहण्यासाठी आधी साइन इन करा.',
        manualGuideHeading: 'मॅन्युअल फॉर्म भरण्याचे मार्गदर्शन (AI शिवाय उपयुक्त)',
        manualGuideSteps: [
          'पूर्ण नाव आधार कार्ड किंवा 10वी (SSC) गुणपत्रिकेनुसार अचूक क्रमाने (स्वतःचे नाव / वडिलांचे नाव / आडनाव) लिहा.',
          'जन्मतारीख (DD/MM/YYYY), लिंग आणि 6 अंकी पिन कोड मूळ कागदपत्रांवरून तपासून भरा.',
          'पत्ता, वार्षिक उत्पन्न, जात प्रवर्ग आणि बँक IFSC कोड मूळ प्रमाणपत्र किंवा पासबुक पाहूनच लिहा.',
          'पासपोर्ट फोटो आणि स्वाक्षरी ठरलेल्या चौकटीत स्पष्टपणे करा; खाडाखोड टाळा.',
        ],
      };
    }
    return {
      exampleLabel: 'Example',
      uploadedSectionTitle: 'All Fields Read From Your Uploaded Form',
      totalFieldsLabel: 'Total fields found',
      emptyTitle: 'Upload a Form Image or PDF to See All Fields',
      emptyBody:
        'Upload a photo or PDF of any paper form on the left (or type printed headings below) and click Read Uploaded File & Show All Fields. FormBandhu will explain every single box step by step with examples.',
      signInNote: 'Please sign in first so we can securely read your uploaded image or PDF and show all fields.',
      manualGuideHeading: 'Manual Form-Filling Guide (Works Without AI)',
      manualGuideSteps: [
        'Write your full name in the exact sequence (First Name / Middle or Father Name / Surname) shown on your Aadhaar or 10th (SSC) marksheet.',
        'Cross-check Date of Birth, Gender, and your 6-digit Indian PIN code against your official documents before writing in ink.',
        'Verify address lines, annual family income, caste/category, and bank IFSC code directly from your certificate and passbook.',
        'Paste a recent passport photo inside the photo box and sign cleanly within the signature box without overwriting.',
      ],
    };
  }, [language]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900">{t.physicalForm.title}</h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">{t.physicalForm.subtitle}</p>
      </div>

      <PrototypeDisclaimerBanner />

      <div className="p-3.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
        <div className="space-y-0.5 min-w-0">
          <p className="font-medium">{t.physicalForm.manualModeNotice}</p>
          <p>{t.physicalForm.disclaimer}</p>
        </div>
      </div>

      {!user && (
        <div className="p-4 bg-white border border-slate-200 rounded flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-slate-700">{uiCopy.signInNote}</p>
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="px-4 py-2 text-sm font-medium bg-blue-700 text-white rounded hover:bg-blue-800"
          >
            {t.nav.signIn}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Panel: Upload Image or PDF + Manual Printed Text + Analyze Button */}
        <form onSubmit={handleAnalyze} className="lg:col-span-4 bg-white border border-slate-200 rounded p-5 sm:p-6 space-y-5 min-w-0">
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              {t.physicalForm.uploadLabel}
            </label>
            <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded p-5 sm:p-6 bg-slate-50 cursor-pointer hover:bg-slate-100 text-center">
              <Upload className="w-5 h-5 text-slate-500 mb-2" />
              <span className="text-xs font-medium text-slate-800 break-all">
                {selectedFile ? selectedFile.name : t.physicalForm.chooseFilePrompt}
              </span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                className="sr-only"
              />
            </label>
          </div>

          {previewUrl && selectedFile && (
            <div className="border border-slate-200 rounded p-3 bg-slate-50 space-y-2 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <p className="text-xs font-medium text-slate-700 break-all min-w-0">
                  {t.physicalForm.previewLabel} ({selectedFile.name})
                </p>
                <button
                  type="button"
                  onClick={clearSelectedFile}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 hover:underline shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{t.physicalForm.clearFileBtn}</span>
                </button>
              </div>
              {selectedFile.type.startsWith('image/') ? (
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="max-h-56 w-auto max-w-full rounded border border-slate-200"
                />
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <FileText className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>
                    {t.physicalForm.pdfReadyLabel} ({Math.round(selectedFile.size / 1024)} KB)
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="space-y-3 pt-1 border-t border-slate-200">
            <div>
              <label htmlFor="pf-form-name" className="block text-xs font-medium text-slate-700 mb-1">
                {t.physicalForm.manualFormNameLabel}
              </label>
              <input
                id="pf-form-name"
                type="text"
                value={manualFormName}
                onChange={(e) => setManualFormName(e.target.value)}
                placeholder={t.physicalForm.manualFormNamePlaceholder}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
            </div>

            <div>
              <label htmlFor="pf-manual-text" className="block text-xs font-medium text-slate-700 mb-1">
                {t.physicalForm.manualLabel}
              </label>
              <textarea
                id="pf-manual-text"
                ref={manualTextareaRef}
                rows={4}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder={t.physicalForm.manualPlaceholder}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800 break-words" role="alert">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <button
              type="submit"
              disabled={analyzing || (!selectedFile && !manualText.trim())}
              className="w-full py-2.5 px-4 bg-blue-700 text-white text-sm font-medium rounded hover:bg-blue-800 disabled:opacity-60"
            >
              {analyzing
                ? t.physicalForm.analyzing
                : selectedFile
                  ? t.physicalForm.analyzeBtn
                  : t.physicalForm.analyzeManualBtn}
            </button>
          </div>
        </form>

        {/* Right Panel: ALL Extracted Fields, Fallback Recovery, or Empty Intro */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {error && (
            <section className="bg-amber-50 border border-amber-200 rounded p-5 space-y-3" aria-live="polite">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <h2 className="text-sm font-semibold text-amber-900">{t.physicalForm.manualFallbackTitle}</h2>
                  <p className="text-xs text-amber-900 leading-relaxed">{t.physicalForm.manualFallbackBody}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {selectedFile && (
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => runAnalysis()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-amber-300 text-amber-900 rounded hover:bg-amber-100 disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{t.physicalForm.tryAgainBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => {
                    if (manualText.trim()) {
                      runAnalysis({ manualOnly: true });
                    } else {
                      manualTextareaRef.current?.focus();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded hover:bg-blue-800 disabled:opacity-60"
                >
                  <span>{t.physicalForm.analyzeManualBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/catalogue')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded hover:bg-slate-50"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{t.physicalForm.browseGuidedBtn}</span>
                </button>
              </div>
            </section>
          )}

          {analysis ? (
            <section className="bg-white border border-slate-200 rounded p-5 sm:p-6 space-y-5 min-w-0">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="text-xs font-medium text-emerald-700 uppercase tracking-wide">
                    {uiCopy.uploadedSectionTitle}
                  </p>
                  <h2 className="text-xl font-semibold text-slate-900 break-words">
                    {analysis.formTitle || t.physicalForm.uploadedFormDetailsFallback}
                  </h2>
                  {analysis.overallSummary && (
                    <p className="text-sm text-slate-700 leading-relaxed break-words">{analysis.overallSummary}</p>
                  )}
                  {analysis.extractionConfidenceNote && (
                    <p className="text-xs text-slate-600 pt-1">
                      <span className="font-semibold text-slate-800">{t.physicalForm.confidenceNoteLabel}: </span>
                      {analysis.extractionConfidenceNote}
                    </p>
                  )}
                </div>
                {Array.isArray(analysis.fields) && analysis.fields.length > 0 && (
                  <span className="text-xs font-medium bg-slate-100 border border-slate-200 text-slate-800 px-2.5 py-1 rounded shrink-0">
                    {uiCopy.totalFieldsLabel}: {analysis.fields.length}
                  </span>
                )}
              </div>

              {Array.isArray(analysis.fields) && analysis.fields.length > 0 ? (
                <div className="space-y-4">
                  {analysis.fields.map((fld, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded space-y-2.5 min-w-0">
                      <p className="font-semibold text-base text-slate-900 break-words">
                        {idx + 1}. {fld.fieldName}
                      </p>
                      {fld.uncertain && (
                        <p className="text-xs font-medium text-amber-800">{t.physicalForm.uncertainBadge}</p>
                      )}
                      {fld.printedInstruction && (
                        <p className="text-xs text-slate-500 break-words">
                          {t.physicalForm.printedLabelPrefix}: {fld.printedInstruction}
                        </p>
                      )}
                      <p className="text-sm text-slate-700 leading-relaxed break-words">{fld.plainExplanation}</p>
                      {fld.syntheticExample && (
                        <p className="text-xs text-slate-600 break-words">
                          <span className="font-semibold text-slate-800">{uiCopy.exampleLabel}: </span>
                          <span className="font-mono bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-900 inline-block mt-0.5 break-all">
                            {fld.syntheticExample}
                          </span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-600">{t.physicalForm.noFieldsReadError}</p>
              )}

              {analysis.rawExtractedText && (
                <details className="border border-slate-200 rounded p-3 bg-slate-50 text-xs">
                  <summary className="font-medium text-slate-700 cursor-pointer">
                    {t.physicalForm.rawTextToggleLabel}
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap break-words text-slate-600 font-mono text-[11px]">
                    {analysis.rawExtractedText}
                  </pre>
                </details>
              )}
            </section>
          ) : (
            <section className="bg-white border border-slate-200 rounded p-6 sm:p-8 text-center space-y-2">
              <h2 className="text-lg font-semibold text-slate-900">{uiCopy.emptyTitle}</h2>
              <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">{uiCopy.emptyBody}</p>
            </section>
          )}

          <section className="bg-white border border-slate-200 rounded p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">{uiCopy.manualGuideHeading}</h3>
              <button
                type="button"
                onClick={() => onNavigate('/catalogue')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{t.physicalForm.browseGuidedBtn}</span>
              </button>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-700 leading-relaxed">
              {uiCopy.manualGuideSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
