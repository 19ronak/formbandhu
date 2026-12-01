import React, { useEffect, useMemo, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PrototypeDisclaimerBanner } from './PrototypeDisclaimerBanner.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { pickText } from '../i18n/translations.ts';
import { apiFetch } from '../lib/api.ts';
import {
  evaluateConditions,
  maskSensitiveValue,
  resolveDocumentSlots,
  validateRequiredDocuments,
  validateTemplateForm,
  type ClientValidationIssue,
  type DocumentChecklistIssue,
  type ResolvedDocumentSlot,
} from '../lib/engine.ts';
import type {
  ApplicationRecord,
  ServiceTemplateSchema,
  TemplateField,
  TransferRequestRecord,
  UploadedDocumentRecord,
} from '../types/template.ts';

interface EngineProps {
  application: ApplicationRecord;
  template: ServiceTemplateSchema;
  initialDocuments: UploadedDocumentRecord[];
  initialTransfers: TransferRequestRecord[];
  onApplicationUpdated: (app: ApplicationRecord) => void;
  onGoToDashboard?: () => void;
}

type EngineStep = 'form' | 'documents' | 'review' | 'transfer';

export function ConfigurableFormEngine({
  application,
  template,
  initialDocuments,
  initialTransfers,
  onApplicationUpdated,
  onGoToDashboard,
}: EngineProps) {
  const { language, t } = useLanguage();

  const [step, setStep] = useState<EngineStep>('form');
  const [title, setTitle] = useState(application.title);
  const [formData, setFormData] = useState<Record<string, unknown>>(application.formData || {});
  const [documents, setDocuments] = useState<UploadedDocumentRecord[]>(initialDocuments);
  const [transfers, setTransfers] = useState<TransferRequestRecord[]>(initialTransfers);
  const [issues, setIssues] = useState<ClientValidationIssue[]>([]);
  const [missingDocs, setMissingDocs] = useState<DocumentChecklistIssue[]>([]);
  const [docErrorsByReq, setDocErrorsByReq] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadingReqId, setUploadingReqId] = useState<string | null>(null);
  const inFlightUploadSlotsRef = useRef<Set<string>>(new Set());

  // Transfer approval state
  const mappableFields = template.destinationPortal.fieldMappings || [];
  const [approvedFields, setApprovedFields] = useState<string[]>(() =>
    mappableFields.map((m) => m.sourceField),
  );
  const [activeTransferCode, setActiveTransferCode] = useState<{
    transferCode: string;
    expiresAt: string;
    portalPath: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [approvingTransfer, setApprovingTransfer] = useState(false);

  // Receipt verification & details display
  const [demoRefInput, setDemoRefInput] = useState(application.submissionReference || '');
  const [verifyingReceipt, setVerifyingReceipt] = useState(false);
  const [receiptMsg, setReceiptMsg] = useState<string | null>(null);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    code: string;
    transferId: string;
    status: string;
    confirmedAt: string;
    approvedScope: string[];
    approvedPayload: Record<string, unknown>;
  } | null>(null);

  const visibleSections = useMemo(
    () => template.sections.filter((sec) => evaluateConditions(sec.showWhen, formData)),
    [template.sections, formData],
  );

  const visibleDocs = useMemo(
    () => template.documentChecklist.filter((doc) => evaluateConditions(doc.showWhen, formData)),
    [template.documentChecklist, formData],
  );

  useEffect(() => {
    setSaveNotice(null);
  }, [language]);

  const updateField = (fieldId: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [fieldId]: value }));
    setIssues((prev) => prev.filter((item) => item.fieldId !== fieldId));
  };

  const jumpToField = (fieldId: string) => {
    setStep('form');
    window.setTimeout(() => {
      const groupEl = document.getElementById(`field-group-${fieldId}`);
      if (groupEl) {
        groupEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const directInput = document.getElementById(`field-${fieldId}`) as HTMLElement | null;
      const radioInput = document.querySelector(`input[name="field-${fieldId}"]`) as HTMLElement | null;
      const fallbackInput = groupEl?.querySelector('input, select, textarea') as HTMLElement | null;
      const target = directInput || radioInput || fallbackInput;
      if (target && typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
      }
    }, 50);
  };

  const jumpToDocRequirement = (requirementId: string) => {
    setStep('documents');
    window.setTimeout(() => {
      const el = document.getElementById(`doc-req-${requirementId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const handleSave = async (nextStatus?: ApplicationRecord['status']) => {
    setSaving(true);
    setErrorMsg(null);
    setSaveNotice(null);
    try {
      const payload: Record<string, unknown> = { title, formData };
      if (nextStatus) payload.status = nextStatus;

      const data = await apiFetch<{ application: ApplicationRecord }>(
        `/api/applications/${application.id}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
      );
      onApplicationUpdated(data.application);
      setSaveNotice(t.engine.savedBanner);
      return true;
    } catch (err) {
      const e = err as Error & {
        issues?: ClientValidationIssue[];
        missingDocuments?: DocumentChecklistIssue[];
      };
      setErrorMsg(e.message);
      if (e.issues && e.issues.length > 0) {
        setIssues(e.issues);
        jumpToField(e.issues[0].fieldId);
      } else if (e.missingDocuments && e.missingDocuments.length > 0) {
        setMissingDocs(e.missingDocuments);
        jumpToDocRequirement(e.missingDocuments[0].requirementId);
      }
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleValidateAndAdvance = async (targetStep: EngineStep) => {
    setErrorMsg(null);
    const foundIssues = validateTemplateForm(template, formData);
    setIssues(foundIssues);
    if (foundIssues.length > 0) {
      setErrorMsg(t.engine.validationErrorsTitle);
      jumpToField(foundIssues[0].fieldId);
      return;
    }

    if (targetStep === 'review' || targetStep === 'transfer') {
      const missing = validateRequiredDocuments(template, formData, documents);
      setMissingDocs(missing);
      if (missing.length > 0) {
        setErrorMsg(t.engine.docMissingBanner);
        jumpToDocRequirement(missing[0].requirementId);
        return;
      }
    } else {
      setMissingDocs([]);
    }

    const desiredStatus: ApplicationRecord['status'] | undefined =
      targetStep === 'review' || targetStep === 'transfer' ? 'ready_for_review' : undefined;
    const ok = await handleSave(desiredStatus);
    if (ok) {
      setStep(targetStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCompletePracticeForm = async () => {
    setErrorMsg(null);
    const foundIssues = validateTemplateForm(template, formData);
    setIssues(foundIssues);
    if (foundIssues.length > 0) {
      setErrorMsg(t.engine.validationErrorsTitle);
      jumpToField(foundIssues[0].fieldId);
      return;
    }
    const missing = validateRequiredDocuments(template, formData, documents);
    setMissingDocs(missing);
    if (missing.length > 0) {
      setErrorMsg(t.engine.docMissingBanner);
      jumpToDocRequirement(missing[0].requirementId);
      return;
    }
    const ok = await handleSave('user_reported_submitted');
    if (ok) {
      setShowCompletionModal(true);
    }
  };

  const inspectFileClientSide = async (slot: ResolvedDocumentSlot, file: File): Promise<string | null> => {
    if (file.size === 0) {
      return t.engine.clientFileEmpty.replace('{name}', file.name);
    }
    if (file.size > slot.maxSizeMb * 1024 * 1024) {
      return t.engine.clientFileTooLarge
        .replace('{name}', file.name)
        .replace('{max}', String(slot.maxSizeMb));
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const canonicalExt = ext === 'jpeg' ? 'jpg' : ext;
    if (!slot.acceptedTypes.includes(canonicalExt as 'pdf' | 'jpg' | 'png')) {
      return t.engine.clientFileBadExt
        .replace('{ext}', ext)
        .replace('{allowed}', slot.acceptedTypes.join(', ').toUpperCase());
    }
    const headerBuf = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (headerBuf.length < 8) {
      return t.engine.clientFileCorrupt.replace('{name}', file.name);
    }
    const isPdf = headerBuf[0] === 0x25 && headerBuf[1] === 0x50 && headerBuf[2] === 0x44 && headerBuf[3] === 0x46 && headerBuf[4] === 0x2d;
    const isJpg = headerBuf[0] === 0xff && headerBuf[1] === 0xd8 && headerBuf[2] === 0xff;
    const isPng =
      headerBuf[0] === 0x89 && headerBuf[1] === 0x50 && headerBuf[2] === 0x4e && headerBuf[3] === 0x47 &&
      headerBuf[4] === 0x0d && headerBuf[5] === 0x0a && headerBuf[6] === 0x1a && headerBuf[7] === 0x0a;

    if ((canonicalExt === 'pdf' && !isPdf) || (canonicalExt === 'jpg' && !isJpg) || (canonicalExt === 'png' && !isPng)) {
      return t.engine.clientFileBadSignature
        .replace('{name}', file.name)
        .replace('{ext}', canonicalExt.toUpperCase());
    }
    return null;
  };

  const handleFileUpload = async (slot: ResolvedDocumentSlot, file: File, replaceExisting = false) => {
    if (inFlightUploadSlotsRef.current.has(slot.slotId)) return;

    setErrorMsg(null);
    setDocErrorsByReq((prev) => {
      const next = { ...prev };
      delete next[slot.slotId];
      return next;
    });

    const clientCheckErr = await inspectFileClientSide(slot, file);
    if (clientCheckErr) {
      setDocErrorsByReq((prev) => ({ ...prev, [slot.slotId]: clientCheckErr }));
      setErrorMsg(clientCheckErr);
      return;
    }

    inFlightUploadSlotsRef.current.add(slot.slotId);
    setUploadingReqId(slot.slotId);
    try {
      const body = new FormData();
      body.append('requirementId', slot.slotId);
      if (replaceExisting) body.append('replace', 'true');
      body.append('file', file);

      const data = await apiFetch<{ document: UploadedDocumentRecord }>(
        `/api/applications/${application.id}/documents`,
        {
          method: 'POST',
          body,
        },
      );
      setDocuments((prev) =>
        replaceExisting
          ? [data.document, ...prev.filter((d) => d.requirementId !== slot.slotId)]
          : [data.document, ...prev],
      );
      setMissingDocs((prev) => prev.filter((m) => m.requirementId !== slot.slotId));
    } catch (err) {
      const msg = (err as Error).message;
      setDocErrorsByReq((prev) => ({ ...prev, [slot.slotId]: msg }));
      setErrorMsg(msg);
    } finally {
      inFlightUploadSlotsRef.current.delete(slot.slotId);
      setUploadingReqId(null);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/api/documents/${docId}`, { method: 'DELETE' });
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const handleApproveTransfer = async () => {
    setErrorMsg(null);
    const foundIssues = validateTemplateForm(template, formData);
    if (foundIssues.length > 0) {
      setIssues(foundIssues);
      setErrorMsg(t.engine.validationErrorsTitle);
      jumpToField(foundIssues[0].fieldId);
      return;
    }

    const missing = validateRequiredDocuments(template, formData, documents);
    setMissingDocs(missing);
    if (missing.length > 0) {
      setErrorMsg(t.engine.docMissingBanner);
      jumpToDocRequirement(missing[0].requirementId);
      return;
    }

    setApprovingTransfer(true);
    try {
      await apiFetch(`/api/applications/${application.id}`, {
        method: 'PUT',
        body: JSON.stringify({ title, formData, status: 'ready_to_transfer' }),
      });

      const res = await apiFetch<{
        transfer: {
          id: string;
          transferCode: string;
          destinationPortalId: string;
          portalPath: string;
          approvedScope: string[];
          expiresAt: string;
        };
      }>('/api/transfers/create', {
        method: 'POST',
        body: JSON.stringify({
          applicationId: application.id,
          approvedFields,
        }),
      });

      setActiveTransferCode({
        transferCode: res.transfer.transferCode,
        expiresAt: res.transfer.expiresAt,
        portalPath: res.transfer.portalPath,
      });

      const refreshed = await apiFetch<{
        application: ApplicationRecord;
        transfers: TransferRequestRecord[];
      }>(`/api/applications/${application.id}`);
      onApplicationUpdated(refreshed.application);
      setTransfers(refreshed.transfers);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setApprovingTransfer(false);
    }
  };

  const handleRevokeTransfer = async (transferId: string) => {
    try {
      await apiFetch(`/api/transfers/${transferId}/revoke`, { method: 'POST' });
      setTransfers((prev) =>
        prev.map((tr) => (tr.id === transferId ? { ...tr, status: 'revoked' } : tr)),
      );
      setActiveTransferCode(null);
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const handleVerifyReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setReceiptMsg(null);

    const cleaned = demoRefInput.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg(t.engine.enterCodeError);
      return;
    }

    setVerifyingReceipt(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        receipt: {
          code: string;
          transferId: string;
          status: ApplicationRecord['status'];
          confirmedAt: string;
          approvedScope: string[];
          approvedPayload: Record<string, unknown>;
        };
      }>(`/api/applications/${application.id}/verify-submission-code`, {
        method: 'POST',
        body: JSON.stringify({ code: cleaned }),
      });

      setConfirmedReceipt(res.receipt);
      setTransfers((prev) =>
        prev.map((tr) =>
          tr.id === res.receipt.transferId ? { ...tr, status: 'redeemed' } : tr,
        ),
      );
      onApplicationUpdated({
        ...application,
        status: res.receipt.status,
        submissionReference: res.receipt.code,
      });
      setReceiptMsg(
        `${t.engine.confirmedToastPrefix}${res.receipt.code}${t.engine.confirmedToastSuffix}`,
      );
      setShowCompletionModal(true);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setVerifyingReceipt(false);
    }
  };

  const getDocumentStatusLabel = (status: UploadedDocumentRecord['status']): string => {
    if (status === 'content_matched') return t.engine.docContentMatched;
    if (status === 'extraction_failed') return t.engine.docExtractionFailed;
    return t.engine.docManualReview;
  };

  const getTransferStatusLabel = (status: TransferRequestRecord['status']): string => {
    if (status === 'redeemed') return t.common.portalStatusRedeemed;
    if (status === 'expired') return t.common.portalStatusExpired;
    if (status === 'revoked') return t.common.portalStatusRevoked;
    return t.common.portalStatusPending;
  };

  const handleDownloadReceiptPdf = () => {
    if (!confirmedReceipt) return;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const locale = language === 'hi' ? 'hi-IN' : language === 'mr' ? 'mr-IN' : 'en-IN';
    const confirmedAtText = new Date(confirmedReceipt.confirmedAt).toLocaleString(locale);
    const serviceTitle = pickText(template.title, language);

    type PdfBlock =
      | { kind: 'title'; text: string }
      | { kind: 'meta'; text: string }
      | { kind: 'divider' }
      | { kind: 'heading'; text: string }
      | { kind: 'row'; text: string }
      | { kind: 'footer'; text: string };

    const blocks: PdfBlock[] = [
      { kind: 'title', text: t.engine.pdfTitle },
      { kind: 'meta', text: `${t.engine.pdfServiceForm}: ${serviceTitle}` },
      { kind: 'meta', text: `${t.engine.pdfAppTitle}: ${title}` },
      { kind: 'meta', text: `${t.engine.receiptCodeShort}: ${confirmedReceipt.code}` },
      { kind: 'meta', text: `${t.engine.confirmedAtLabel}: ${confirmedAtText}` },
      { kind: 'meta', text: t.engine.pdfStatusConfirmed },
      { kind: 'divider' },
    ];

    for (const section of visibleSections) {
      const visibleFields = section.fields.filter((f) => evaluateConditions(f.showWhen, formData));
      if (visibleFields.length === 0) continue;

      blocks.push({ kind: 'heading', text: pickText(section.title, language) });
      for (const field of visibleFields) {
        const raw = formData[field.id];
        let displayVal = '-';
        if (typeof raw === 'boolean') displayVal = raw ? t.common.yes : t.common.no;
        else if (Array.isArray(raw)) displayVal = raw.join(', ') || '-';
        else if (raw !== undefined && raw !== null && raw !== '') {
          if (field.options) {
            const match = field.options.find((o) => o.value === String(raw));
            displayVal = match ? pickText(match.label, language) : String(raw);
          } else {
            displayVal = maskSensitiveValue(field.id, field.validation?.semanticType, raw);
          }
        }
        const labelStr = `${pickText(field.reviewLabel || field.label, language)}:`;
        blocks.push({ kind: 'row', text: `${labelStr} ${displayVal}` });
      }
    }

    blocks.push({ kind: 'heading', text: `${t.engine.attachedDocsHeading} (${documents.length})` });
    if (documents.length === 0) {
      blocks.push({ kind: 'row', text: t.engine.noDocsAttached });
    } else {
      for (const d of documents) {
        blocks.push({ kind: 'row', text: `- ${d.originalName} (${d.mimeType}) · ${getDocumentStatusLabel(d.status)}` });
      }
    }
    blocks.push({ kind: 'footer', text: t.engine.pdfFooterNote });

    const needsUnicodeCanvas =
      language === 'hi' ||
      language === 'mr' ||
      blocks.some((b) => 'text' in b && /[^\u0000-\u00ff]/.test(b.text));

    if (needsUnicodeCanvas && typeof document !== 'undefined') {
      // Render Devanagari / Unicode text crisply onto high-DPI A4 canvases to avoid Helvetica mojibake
      const pageW = 1240;
      const pageH = 1754;
      const padX = 88;
      const topY = 92;
      const bottomLimit = pageH - 88;
      const maxTextW = pageW - padX * 2;
      const fontFamily = '"Noto Sans Devanagari", "Kohinoor Devanagari", system-ui, -apple-system, sans-serif';

      const makePageCanvas = () => {
        const canvas = document.createElement('canvas');
        canvas.width = pageW;
        canvas.height = pageH;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageW, pageH);
        return { canvas, ctx };
      };

      const pages: HTMLCanvasElement[] = [];
      let current = makePageCanvas();
      pages.push(current.canvas);
      let cursorY = topY;

      const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] => {
        const words = text.split(/\s+/);
        const lines: string[] = [];
        let line = '';
        for (const w of words) {
          const candidate = line ? `${line} ${w}` : w;
          if (ctx.measureText(candidate).width <= maxW) {
            line = candidate;
          } else {
            if (line) lines.push(line);
            if (ctx.measureText(w).width > maxW) {
              let chunk = '';
              for (const ch of w) {
                if (ctx.measureText(chunk + ch).width > maxW && chunk) {
                  lines.push(chunk);
                  chunk = ch;
                } else {
                  chunk += ch;
                }
              }
              line = chunk;
            } else {
              line = w;
            }
          }
        }
        if (line) lines.push(line);
        return lines.length > 0 ? lines : [''];
      };

      const ensurePageSpace = (neededPx: number) => {
        if (cursorY + neededPx > bottomLimit) {
          current = makePageCanvas();
          pages.push(current.canvas);
          cursorY = topY;
        }
      };

      for (const blk of blocks) {
        if (blk.kind === 'divider') {
          ensurePageSpace(24);
          current.ctx.strokeStyle = '#cbd5e1';
          current.ctx.lineWidth = 2;
          current.ctx.beginPath();
          current.ctx.moveTo(padX, cursorY);
          current.ctx.lineTo(pageW - padX, cursorY);
          current.ctx.stroke();
          cursorY += 28;
          continue;
        }

        const styleMap = {
          title: { font: `700 34px ${fontFamily}`, color: '#0f172a', lineH: 46, gapAfter: 10 },
          meta: { font: `400 22px ${fontFamily}`, color: '#334155', lineH: 32, gapAfter: 4 },
          heading: { font: `700 25px ${fontFamily}`, color: '#0f172a', lineH: 36, gapAfter: 8 },
          row: { font: `400 21px ${fontFamily}`, color: '#1e293b', lineH: 31, gapAfter: 6 },
          footer: { font: `400 18px ${fontFamily}`, color: '#64748b', lineH: 26, gapAfter: 6 },
        }[blk.kind];

        if (blk.kind === 'heading') cursorY += 12;
        if (blk.kind === 'footer') cursorY += 16;

        current.ctx.font = styleMap.font;
        const lines = wrapText(current.ctx, blk.text, maxTextW);
        ensurePageSpace(lines.length * styleMap.lineH + styleMap.gapAfter);

        current.ctx.font = styleMap.font;
        current.ctx.fillStyle = styleMap.color;
        for (const ln of lines) {
          current.ctx.fillText(ln, padX, cursorY);
          cursorY += styleMap.lineH;
        }
        cursorY += styleMap.gapAfter;
      }

      pages.forEach((cv, idx) => {
        if (idx > 0) doc.addPage();
        const imgData = cv.toDataURL('image/png');
        doc.addImage(imgData, 'PNG', 0, 0, 210, 297);
      });

      doc.save(`FormBandhu-Receipt-${confirmedReceipt.code}.pdf`);
      return;
    }

    // Pure Latin-1 / English selectable text PDF
    const margin = 16;
    const maxWidth = 178;
    let y = 18;
    const ensureSpace = (needed = 10) => {
      if (y + needed > 280) {
        doc.addPage();
        y = 18;
      }
    };

    for (const blk of blocks) {
      if (blk.kind === 'divider') {
        doc.setDrawColor(180);
        doc.line(margin, y, margin + maxWidth, y);
        y += 7;
        continue;
      }
      if (blk.kind === 'title') {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.setTextColor(15);
        doc.text(blk.text, margin, y);
        y += 7;
      } else if (blk.kind === 'meta') {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(70);
        const wrapped = doc.splitTextToSize(blk.text, maxWidth);
        ensureSpace(wrapped.length * 4.8 + 2);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 4.8 + 0.5;
      } else if (blk.kind === 'heading') {
        y += 2;
        ensureSpace(12);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(20);
        doc.text(blk.text, margin, y);
        y += 6;
      } else if (blk.kind === 'row') {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(25);
        const wrapped = doc.splitTextToSize(blk.text, maxWidth);
        ensureSpace(wrapped.length * 4.8 + 2);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 4.8 + 1.5;
      } else if (blk.kind === 'footer') {
        y += 4;
        ensureSpace(10);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100);
        const wrapped = doc.splitTextToSize(blk.text, maxWidth);
        doc.text(wrapped, margin, y);
      }
    }

    doc.save(`FormBandhu-Receipt-${confirmedReceipt.code}.pdf`);
  };

  const issueByField = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of issues) {
      map.set(item.fieldId, item.message[language] || item.message.en);
    }
    return map;
  }, [issues, language]);

  const renderField = (field: TemplateField) => {
    const val = formData[field.id];
    const fieldError = issueByField.get(field.id);
    const labelText = pickText(field.label, language);
    const helpText = pickText(field.explanation, language);
    const exampleText = field.example ? pickText(field.example, language) : '';
    const placeholderText = field.placeholder ? pickText(field.placeholder, language) : '';
    const isRequired = Boolean(field.validation?.required);
    const spanClass = field.width === 'full' ? 'sm:col-span-2' : 'sm:col-span-1';

    return (
      <div
        key={field.id}
        id={`field-group-${field.id}`}
        className={`${spanClass} p-4 rounded border space-y-2.5 transition-colors ${
          fieldError ? 'border-red-500 bg-red-50/40' : 'border-slate-200 bg-slate-50/40'
        }`}
      >
        {field.type !== 'checkbox' && (
          <label htmlFor={`field-${field.id}`} className="block text-sm font-semibold text-slate-900">
            {labelText}
            {isRequired && (
              <span className="ml-1.5 text-xs font-normal text-red-700">
                * ({t.common.requiredFieldMark})
              </span>
            )}
          </label>
        )}

        {(field.type === 'text' ||
          field.type === 'email' ||
          field.type === 'tel' ||
          field.type === 'date') && (
          <input
            id={`field-${field.id}`}
            type={field.type}
            value={val === undefined || val === null ? '' : String(val)}
            placeholder={placeholderText}
            onChange={(e) => updateField(field.id, e.target.value)}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={`help-${field.id}`}
            className={`w-full px-3 py-2 text-sm bg-white border rounded ${
              fieldError ? 'border-red-500' : 'border-slate-300'
            }`}
          />
        )}

        {field.type === 'number' && (
          <input
            id={`field-${field.id}`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={val === undefined || val === null ? '' : String(val)}
            placeholder={placeholderText}
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (raw === '') {
                updateField(field.id, '');
                return;
              }
              if (!/^\d*\.?\d*$/.test(raw)) {
                return;
              }
              updateField(field.id, raw);
            }}
            onBlur={() => {
              const str = val === undefined || val === null ? '' : String(val).trim();
              if (str === '' || str === '.') {
                updateField(field.id, '');
                return;
              }
              const parsed = Number(str);
              if (Number.isFinite(parsed) && parsed >= 0) {
                updateField(field.id, parsed);
              }
            }}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={`help-${field.id}`}
            className={`w-full px-3 py-2 text-sm bg-white border rounded tabular-nums ${
              fieldError ? 'border-red-500' : 'border-slate-300'
            }`}
          />
        )}

        {(field.type === 'textarea' || field.type === 'address') && (
          <textarea
            id={`field-${field.id}`}
            rows={field.type === 'address' ? 2 : 3}
            value={val === undefined || val === null ? '' : String(val)}
            placeholder={placeholderText}
            onChange={(e) => updateField(field.id, e.target.value)}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={`help-${field.id}`}
            className={`w-full px-3 py-2 text-sm bg-white border rounded ${
              fieldError ? 'border-red-500' : 'border-slate-300'
            }`}
          />
        )}

        {field.type === 'select' && (
          <select
            id={`field-${field.id}`}
            value={val === undefined || val === null ? '' : String(val)}
            onChange={(e) => updateField(field.id, e.target.value)}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={`help-${field.id}`}
            className={`w-full px-3 py-2 text-sm bg-white border rounded ${
              fieldError ? 'border-red-500' : 'border-slate-300'
            }`}
          >
            <option value="">-- {labelText} --</option>
            {(field.options || []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {pickText(opt.label, language)}
              </option>
            ))}
          </select>
        )}

        {field.type === 'multiselect' && (
          <div className="space-y-1.5 p-3 bg-slate-50 border border-slate-200 rounded">
            {(field.options || []).map((opt) => {
              const selectedArr = Array.isArray(val) ? (val as string[]) : [];
              const checked = selectedArr.includes(opt.value);
              return (
                <label key={opt.value} className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...selectedArr, opt.value]
                        : selectedArr.filter((v) => v !== opt.value);
                      updateField(field.id, next);
                    }}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>{pickText(opt.label, language)}</span>
                </label>
              );
            })}
          </div>
        )}

        {field.type === 'radio' && (
          <div className="space-y-2 pt-1" role="radiogroup" aria-labelledby={`field-${field.id}`}>
            {(field.options || []).map((opt) => (
              <label
                key={opt.value}
                className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded text-sm text-slate-800 cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="radio"
                  name={`field-${field.id}`}
                  value={opt.value}
                  checked={val === opt.value}
                  onChange={() => updateField(field.id, opt.value)}
                  className="mt-0.5 h-4 w-4 border-slate-300 text-blue-700"
                />
                <span>{pickText(opt.label, language)}</span>
              </label>
            ))}
          </div>
        )}

        {field.type === 'checkbox' && (
          <label className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded text-sm text-slate-900 cursor-pointer">
            <input
              id={`field-${field.id}`}
              type="checkbox"
              checked={val === true}
              onChange={(e) => updateField(field.id, e.target.checked)}
              aria-describedby={`help-${field.id}`}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>
              {labelText}
              {isRequired && <span className="ml-1 text-xs text-red-700">*</span>}
            </span>
          </label>
        )}

        <div id={`help-${field.id}`} className="text-xs text-slate-600 leading-relaxed space-y-1 pt-0.5">
          <p>
            <span className="font-semibold text-slate-800">{t.engine.fieldHelpLabel}:</span> {helpText}
          </p>
          {exampleText && (
            <p className="text-slate-600">
              <span className="font-semibold text-slate-700">{t.engine.exampleLabel}:</span>{' '}
              <span className="font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-800">
                {exampleText}
              </span>
            </p>
          )}
        </div>

        {fieldError && (
          <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5 pt-0.5" role="alert">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{fieldError}</span>
          </p>
        )}
      </div>
    );
  };

  const steps: { id: EngineStep; label: string }[] = [
    { id: 'form', label: t.engine.stepForm },
    { id: 'documents', label: t.engine.stepDocuments },
    { id: 'review', label: t.engine.stepReview },
    { id: 'transfer', label: t.engine.stepTransfer },
  ];

  return (
    <div className="space-y-6">
      {/* Template Header & Official Reference Banner */}
      <div className="bg-white border border-slate-200 rounded p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{pickText(template.officialSource.authorityName, language)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">v{template.version}</span>
              <span aria-hidden="true">·</span>
              <span>
                {t.common.lastVerified}: <span className="font-mono">{template.officialSource.lastVerifiedDate}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-800">
                {t.statuses[application.status] || application.status}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">
              {pickText(template.title, language)}
            </h1>
            <p className="text-sm text-slate-600">{pickText(template.eligibilityGuidance, language)}</p>
          </div>

          <a
            href={template.officialSource.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 whitespace-nowrap shrink-0"
          >
            <span>{t.common.officialPortalLink}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="mt-4 space-y-2.5">
          <PrototypeDisclaimerBanner />
          <div className="p-3 bg-slate-50 border border-slate-200 rounded text-xs text-slate-700 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
            <span>{pickText(template.disclaimer, language)}</span>
          </div>
        </div>

        {/* Stepper */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label={t.common.ariaWorkflowSteps}>
          {steps.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={step === s.id}
              onClick={() => {
                if (s.id === 'form' || s.id === 'documents') {
                  setStep(s.id);
                } else {
                  handleValidateAndAdvance(s.id);
                }
              }}
              className={`px-3 py-2 text-xs sm:text-sm font-medium rounded border text-left leading-snug break-words ${
                step === s.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded text-sm text-red-900 space-y-2" role="alert">
          <p className="font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </p>
          {issues.length > 0 && (
            <ul className="list-disc list-inside text-xs space-y-1 pl-1">
              {issues.map((iss) => (
                <li key={iss.fieldId}>
                  <button
                    type="button"
                    onClick={() => jumpToField(iss.fieldId)}
                    className="underline hover:text-red-700 text-left"
                  >
                    {iss.message[language] || iss.message.en}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {saveNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-sm text-emerald-900 flex items-center gap-2" role="status">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* STEP 1: GUIDED FORM */}
      {step === 'form' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded p-5">
            <label htmlFor="app-title" className="block text-sm font-medium text-slate-900 mb-1">
              {t.engine.draftLabelTitle}
            </label>
            <input
              id="app-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full max-w-xl px-3 py-2 text-sm border border-slate-300 rounded"
            />
          </div>

          {visibleSections.map((section) => {
            const visibleFields = section.fields.filter((f) => evaluateConditions(f.showWhen, formData));
            if (visibleFields.length === 0) return null;

            return (
              <section key={section.id} className="bg-white border border-slate-200 rounded p-5 sm:p-6 space-y-5">
                <div className="border-b border-slate-200 pb-3">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {pickText(section.title, language)}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    {pickText(section.description, language)}
                  </p>
                  {section.guidanceNote && (
                    <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded px-3 py-2 mt-2.5">
                      {pickText(section.guidanceNote, language)}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {visibleFields.map((field) => renderField(field))}
                </div>
              </section>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded p-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? t.common.saving : t.engine.saveDraftBtn}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleValidateAndAdvance('documents')}
              className="px-5 py-2 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-60"
            >
              {t.engine.validateAndContinue}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: DYNAMIC DOCUMENT CHECKLIST & UPLOAD */}
      {step === 'documents' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">{t.engine.stepDocuments}</h2>
            <p className="text-sm text-slate-600 mt-1">{t.engine.acceptedFormats}</p>

            {visibleDocs.length === 0 ? (
              <p className="mt-4 text-sm text-slate-600">{t.engine.noConditionalChecklist}</p>
            ) : (
              <div className="mt-5 divide-y divide-slate-200">
                {visibleDocs.map((reqItem) => {
                  const slots = resolveDocumentSlots(reqItem);
                  const isMultiSlot = slots.length > 1;

                  if (!isMultiSlot) {
                    const slot = slots[0];
                    const uploadedForItem = documents.filter((d) => d.requirementId === slot.slotId);
                    const isMissing = missingDocs.some((m) => m.requirementId === slot.slotId);
                    const reqError = docErrorsByReq[slot.slotId];
                    const hasExisting = uploadedForItem.length > 0;
                    const acceptAttr = slot.acceptedTypes
                      .map((ext) => (ext === 'jpg' ? '.jpg,.jpeg' : `.${ext}`))
                      .join(',');

                    return (
                      <div
                        key={reqItem.id}
                        id={`doc-req-${slot.slotId}`}
                        className={`py-5 first:pt-0 last:pb-0 space-y-3 ${
                          isMissing || reqError ? 'bg-red-50/40 -mx-3 px-3 rounded' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-1 max-w-2xl min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className={slot.required ? 'font-semibold text-red-700' : ''}>
                                {slot.required ? t.common.requiredFieldMark : t.common.optional}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono uppercase">{slot.acceptedTypes.join(', ')}</span>
                              <span aria-hidden="true">·</span>
                              <span>{t.engine.maxSizeMbRule.replace('{n}', String(slot.maxSizeMb))}</span>
                              <span aria-hidden="true">·</span>
                              <span>{t.engine.docSingleFileRule}</span>
                            </div>
                            <h3 className="text-base font-semibold text-slate-900">
                              {pickText(slot.name, language)}
                            </h3>
                            <p className="text-sm text-slate-600">{pickText(slot.whyRequired, language)}</p>
                            <p className="text-xs text-slate-500">
                              {t.common.reference}: {pickText(slot.officialReference, language)}
                            </p>
                          </div>

                          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded cursor-pointer hover:bg-blue-100 whitespace-nowrap shrink-0">
                            {hasExisting ? <RefreshCw className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
                            <span>
                              {uploadingReqId === slot.slotId
                                ? t.engine.checkingAndUploading
                                : hasExisting
                                  ? t.engine.replaceFileBtn
                                  : t.engine.uploadFileBtn}
                            </span>
                            <input
                              type="file"
                              accept={acceptAttr}
                              disabled={uploadingReqId === slot.slotId}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleFileUpload(slot, file, hasExisting);
                                e.target.value = '';
                              }}
                              className="sr-only"
                            />
                          </label>
                        </div>

                        {reqError && (
                          <p className="text-xs font-semibold text-red-700 flex items-start gap-1.5" role="alert">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{reqError}</span>
                          </p>
                        )}

                        {isMissing && !reqError && (
                          <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5" role="alert">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.common.requiredFieldMark}: {pickText(slot.name, language)}</span>
                          </p>
                        )}

                        {uploadedForItem.length > 0 && (
                          <ul className="space-y-2 pt-1">
                            {uploadedForItem.map((doc) => {
                              const isMatched = doc.status === 'content_matched';
                              return (
                                <li
                                  key={doc.id}
                                  className="flex flex-wrap items-start justify-between gap-3 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded text-xs"
                                >
                                  <div className="space-y-1 min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                                      {isMatched ? (
                                        <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                                      ) : (
                                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                                      )}
                                      <span className="font-medium text-slate-900 break-all">{doc.originalName}</span>
                                      <span className="text-slate-500 font-mono">
                                        ({Math.round(doc.sizeBytes / 1024)} KB)
                                      </span>
                                      <span className={`font-medium ${isMatched ? 'text-emerald-700' : 'text-amber-800'}`}>
                                        · {getDocumentStatusLabel(doc.status)}
                                      </span>
                                    </div>
                                    {doc.verificationNote && (
                                      <p className="text-[11px] text-slate-600 pl-6 break-words">{doc.verificationNote}</p>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    <a
                                      href={`/api/documents/${doc.id}/download`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-700 hover:underline font-medium"
                                    >
                                      {t.common.preview}
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteDocument(doc.id)}
                                      className="text-red-700 hover:underline inline-flex items-center gap-1"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>{t.common.delete}</span>
                                    </button>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  }

                  const requiredSlots = slots.filter((s) => s.required);
                  const completedSlots = requiredSlots.filter((s) =>
                    documents.some((d) => d.requirementId === s.slotId),
                  ).length;
                  const anySlotMissing = slots.some((s) => missingDocs.some((m) => m.requirementId === s.slotId));
                  const legacyDocs = documents.filter((d) => d.requirementId === reqItem.id);

                  return (
                    <div
                      key={reqItem.id}
                      id={`doc-req-${reqItem.id}`}
                      className={`py-5 first:pt-0 last:pb-0 space-y-3.5 ${
                        anySlotMissing ? 'bg-red-50/30 -mx-3 px-3 rounded' : ''
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className={reqItem.required ? 'font-semibold text-red-700' : ''}>
                            {reqItem.required ? t.common.requiredFieldMark : t.common.optional}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700">
                            {t.engine.multiDocRule.replace('{n}', String(slots.length))}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-medium ${
                              completedSlots === requiredSlots.length ? 'text-emerald-700' : 'text-amber-800'
                            }`}
                          >
                            {t.engine.multiDocProgress
                              .replace('{done}', String(completedSlots))
                              .replace('{total}', String(requiredSlots.length))}
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {pickText(reqItem.name, language)}
                        </h3>
                        <p className="text-sm text-slate-600">{pickText(reqItem.whyRequired, language)}</p>
                        <p className="text-xs text-slate-500">
                          {t.common.reference}: {pickText(reqItem.officialReference, language)}
                        </p>
                      </div>

                      <div className="space-y-3 pl-0 sm:pl-3 border-l-2 border-slate-200">
                        {slots.map((slot, slotIdx) => {
                          const uploadedForSlot = documents.filter((d) => d.requirementId === slot.slotId);
                          const isSlotMissing = missingDocs.some((m) => m.requirementId === slot.slotId);
                          const slotError = docErrorsByReq[slot.slotId];
                          const hasExisting = uploadedForSlot.length > 0;
                          const acceptAttr = slot.acceptedTypes
                            .map((ext) => (ext === 'jpg' ? '.jpg,.jpeg' : `.${ext}`))
                            .join(',');

                          return (
                            <div
                              key={slot.slotId}
                              id={`doc-req-${slot.slotId}`}
                              className={`p-3.5 rounded border space-y-2.5 ${
                                isSlotMissing || slotError
                                  ? 'border-red-300 bg-red-50/50'
                                  : hasExisting
                                    ? 'border-emerald-200 bg-emerald-50/20'
                                    : 'border-slate-200 bg-slate-50/50'
                              }`}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                    <span className={slot.required ? 'font-semibold text-red-700' : ''}>
                                      {slot.required ? t.common.requiredFieldMark : t.common.optional}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono uppercase">{slot.acceptedTypes.join(', ')}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{t.engine.maxSizeMbRule.replace('{n}', String(slot.maxSizeMb))}</span>
                                  </div>
                                  <h4 className="text-sm font-semibold text-slate-900">
                                    {slotIdx + 1}. {pickText(slot.name, language)}
                                  </h4>
                                  <p className="text-xs text-slate-600">{pickText(slot.whyRequired, language)}</p>
                                </div>

                                <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded cursor-pointer hover:bg-blue-100 whitespace-nowrap shrink-0">
                                  {hasExisting ? (
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  ) : (
                                    <Upload className="w-3.5 h-3.5" />
                                  )}
                                  <span>
                                    {uploadingReqId === slot.slotId
                                      ? t.engine.checkingAndUploading
                                      : hasExisting
                                        ? t.engine.replaceFileBtn
                                        : t.engine.uploadFileBtn}
                                  </span>
                                  <input
                                    type="file"
                                    accept={acceptAttr}
                                    disabled={uploadingReqId === slot.slotId}
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) handleFileUpload(slot, file, hasExisting);
                                      e.target.value = '';
                                    }}
                                    className="sr-only"
                                  />
                                </label>
                              </div>

                              {slotError && (
                                <p className="text-xs font-semibold text-red-700 flex items-start gap-1.5" role="alert">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span>{slotError}</span>
                                </p>
                              )}

                              {isSlotMissing && !slotError && (
                                <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5" role="alert">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{t.common.requiredFieldMark}: {pickText(slot.name, language)}</span>
                                </p>
                              )}

                              {uploadedForSlot.length > 0 && (
                                <ul className="space-y-1.5">
                                  {uploadedForSlot.map((doc) => {
                                    const isMatched = doc.status === 'content_matched';
                                    return (
                                      <li
                                        key={doc.id}
                                        className="flex flex-wrap items-start justify-between gap-3 px-3 py-2 bg-white border border-slate-200 rounded text-xs"
                                      >
                                        <div className="space-y-1 min-w-0 flex-1">
                                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                                            {isMatched ? (
                                              <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                                            ) : (
                                              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                                            )}
                                            <span className="font-medium text-slate-900 break-all">
                                              {doc.originalName}
                                            </span>
                                            <span className="text-slate-500 font-mono">
                                              ({Math.round(doc.sizeBytes / 1024)} KB)
                                            </span>
                                            <span
                                              className={`font-medium ${
                                                isMatched ? 'text-emerald-700' : 'text-amber-800'
                                              }`}
                                            >
                                              · {getDocumentStatusLabel(doc.status)}
                                            </span>
                                          </div>
                                          {doc.verificationNote && (
                                            <p className="text-[11px] text-slate-600 pl-6 break-words">
                                              {doc.verificationNote}
                                            </p>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-3 shrink-0">
                                          <a
                                            href={`/api/documents/${doc.id}/download`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-blue-700 hover:underline font-medium"
                                          >
                                            {t.common.preview}
                                          </a>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteDocument(doc.id)}
                                            className="text-red-700 hover:underline inline-flex items-center gap-1"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>{t.common.delete}</span>
                                          </button>
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          );
                        })}

                        {legacyDocs.length > 0 && (
                          <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900 space-y-2">
                            <p>{t.engine.legacyCombinedDocNote}</p>
                            {legacyDocs.map((doc) => (
                              <div key={doc.id} className="flex items-center justify-between gap-2">
                                <span className="font-mono break-all">{doc.originalName}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDocument(doc.id)}
                                  className="text-red-700 hover:underline shrink-0"
                                >
                                  {t.common.delete}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between bg-white border border-slate-200 rounded p-4">
            <button
              type="button"
              onClick={() => setStep('form')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            >
              {t.common.back}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleValidateAndAdvance('review')}
              className="px-5 py-2 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-60"
            >
              {t.common.next}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: REVIEW & VALIDATE */}
      {step === 'review' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{t.engine.reviewTitle}</h2>
                <p className="text-sm text-slate-600 mt-0.5">{t.engine.reviewSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setStep('form')}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-50"
              >
                {t.common.edit}
              </button>
            </div>

            {visibleSections.map((section) => {
              const visibleFields = section.fields.filter((f) => evaluateConditions(f.showWhen, formData));
              if (visibleFields.length === 0) return null;

              return (
                <div key={section.id} className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {pickText(section.title, language)}
                  </h3>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-200 rounded text-sm">
                    {visibleFields.map((field) => {
                      const raw = formData[field.id];
                      let displayVal = '—';
                      if (typeof raw === 'boolean') displayVal = raw ? t.common.yes : t.common.no;
                      else if (Array.isArray(raw)) displayVal = raw.join(', ') || '—';
                      else if (raw !== undefined && raw !== null && raw !== '') {
                        if (field.options) {
                          const match = field.options.find((o) => o.value === String(raw));
                          displayVal = match ? pickText(match.label, language) : String(raw);
                        } else {
                          displayVal = maskSensitiveValue(field.id, field.validation?.semanticType, raw);
                        }
                      }
                      return (
                        <div key={field.id} className="min-w-0">
                          <dt className="text-xs text-slate-500">
                            {pickText(field.reviewLabel || field.label, language)}
                          </dt>
                          <dd className="text-slate-900 font-medium mt-0.5 break-words">{displayVal}</dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              );
            })}

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {t.engine.uploadedDocsCount} ({documents.length})
              </h3>
              {documents.length === 0 ? (
                <p className="text-xs text-amber-800">{t.engine.noFilesYet}</p>
              ) : (
                <ul className="text-xs text-slate-700 list-disc list-inside space-y-1">
                  {documents.map((d) => (
                    <li key={d.id} className="break-all">
                      {d.originalName} — <span className="font-mono">{d.mimeType}</span> (
                      {getDocumentStatusLabel(d.status)})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between bg-white border border-slate-200 rounded p-4">
            <button
              type="button"
              onClick={() => setStep('documents')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            >
              {t.common.back}
            </button>
            {template.destinationPortal.supported ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleValidateAndAdvance('transfer')}
                className="px-5 py-2 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-60"
              >
                {t.engine.stepTransfer}
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleCompletePracticeForm}
                className="px-5 py-2 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-60"
              >
                {saving ? t.common.saving : t.engine.completePracticeBtn}
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 4: GENERATE SUBMISSION CODE & VIEW RECEIPT */}
      {step === 'transfer' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded p-5 sm:p-6 space-y-5">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-lg font-semibold text-slate-900">{t.engine.transferTitle}</h2>
              <p className="text-sm text-slate-600 mt-1">{t.engine.transferSubtitle}</p>
            </div>

            {!template.destinationPortal.supported ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded text-sm text-slate-700">
                {t.engine.unsupportedTransferNote}
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-700">
                    {pickText(template.destinationPortal.portalName, language)}
                  </p>
                  <p className="text-sm font-medium text-slate-900">{t.engine.selectFieldsLabel}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {mappableFields.map((mapping) => {
                      const checked = approvedFields.includes(mapping.sourceField);
                      const val = formData[mapping.sourceField];
                      return (
                        <label
                          key={mapping.sourceField}
                          className="flex items-start gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setApprovedFields((prev) =>
                                e.target.checked
                                  ? [...prev, mapping.sourceField]
                                  : prev.filter((f) => f !== mapping.sourceField),
                              );
                            }}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900">{mapping.targetLabel}</p>
                            <p className="text-slate-600 truncate">
                              {t.engine.fieldValueLabel}:{' '}
                              {val !== undefined && val !== '' ? String(val) : t.engine.emptyValueLabel}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={approvingTransfer || approvedFields.length === 0}
                    onClick={handleApproveTransfer}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{approvingTransfer ? t.engine.generatingCode : t.engine.approveTransferBtn}</span>
                  </button>
                </div>

                {activeTransferCode && (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded space-y-3" role="status">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-emerald-800">{t.engine.transferCodeLabel}</p>
                        <p className="text-2xl font-mono font-bold tracking-wider text-slate-900 mt-0.5 break-all">
                          {activeTransferCode.transferCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(activeTransferCode.transferCode);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-emerald-300 text-emerald-900 rounded hover:bg-emerald-100"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedCode ? t.engine.copiedBtn : t.engine.copyCodeBtn}</span>
                      </button>
                    </div>
                    <p className="text-xs text-emerald-900 leading-relaxed">
                      {t.engine.expiresLabel}:{' '}
                      <span className="font-mono tabular-nums">
                        {new Date(activeTransferCode.expiresAt).toLocaleTimeString()}
                      </span>{' '}
                      · {t.engine.expireCopyHint}
                    </p>
                  </div>
                )}

                {transfers.length > 0 && (
                  <div className="pt-2">
                    <h3 className="text-sm font-semibold text-slate-900 mb-2">{t.engine.formHistoryTitle}</h3>
                    <div className="overflow-x-auto border border-slate-200 rounded">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-2 font-medium">{t.engine.colPortal}</th>
                            <th className="px-3 py-2 font-medium">{t.engine.colStatus}</th>
                            <th className="px-3 py-2 font-medium">{t.engine.colCreated}</th>
                            <th className="px-3 py-2 font-medium text-right">{t.engine.colAction}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {transfers.map((tr) => (
                            <tr key={tr.id}>
                              <td className="px-3 py-2">
                                {tr.destinationPortalId === 'test-admission-portal'
                                  ? t.engine.admissionPortalName
                                  : t.engine.scholarshipPortalName}
                              </td>
                              <td className="px-3 py-2">{getTransferStatusLabel(tr.status)}</td>
                              <td className="px-3 py-2 font-mono tabular-nums">
                                {new Date(tr.createdAt).toLocaleString()}
                              </td>
                              <td className="px-3 py-2 text-right">
                                {tr.status === 'pending' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeTransfer(tr.id)}
                                    className="text-red-700 hover:underline"
                                  >
                                    {t.engine.revokeBtn}
                                  </button>
                                ) : (
                                  '—'
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Verify Generated Code -> Show Full Application Details & Receipt */}
          {template.destinationPortal.supported && (
            <section className="bg-white border border-slate-200 rounded p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900">{t.engine.verifyReceiptTitle}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{t.engine.verifyReceiptBody}</p>
              </div>
              <form onSubmit={handleVerifyReceipt} className="flex flex-wrap items-center gap-3 pt-1">
                <input
                  type="text"
                  placeholder="FB-XXXX-XXXX"
                  value={demoRefInput}
                  onChange={(e) => setDemoRefInput(e.target.value)}
                  className="w-full sm:w-64 px-3 py-2 border border-slate-300 rounded text-sm font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={verifyingReceipt}
                  className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded hover:bg-slate-800 disabled:opacity-60"
                >
                  {verifyingReceipt ? t.engine.checkingCode : t.engine.verifyReceiptBtn}
                </button>
              </form>
              {receiptMsg && (
                <p className="text-sm text-emerald-800 font-medium" role="status">
                  {receiptMsg}
                </p>
              )}

              {confirmedReceipt && (
                <div className="mt-4 border-2 border-emerald-300 bg-emerald-50/50 rounded p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-emerald-200 pb-4">
                    <div className="space-y-1 min-w-0">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 uppercase tracking-wide">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{t.engine.officialReceiptHeading}</span>
                      </div>
                      <h4 className="text-lg font-semibold text-slate-900 break-words">{title}</h4>
                      <p className="text-xs text-slate-600">
                        {pickText(template.title, language)} · {t.engine.confirmedAtLabel}{' '}
                        <span className="font-mono">{new Date(confirmedReceipt.confirmedAt).toLocaleString()}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="sm:text-right">
                        <p className="text-[11px] font-medium text-slate-500 uppercase">{t.engine.receiptCodeShort}</p>
                        <p className="text-base font-mono font-bold text-slate-900 break-all">{confirmedReceipt.code}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleDownloadReceiptPdf}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-blue-700 text-white rounded hover:bg-blue-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t.engine.downloadPdfBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* Full Entered Application Details */}
                  <div className="space-y-4">
                    {visibleSections.map((section) => {
                      const visibleFields = section.fields.filter((f) => evaluateConditions(f.showWhen, formData));
                      if (visibleFields.length === 0) return null;

                      return (
                        <div key={section.id} className="space-y-2">
                          <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                            {pickText(section.title, language)}
                          </h5>
                          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-white border border-slate-200 rounded text-sm">
                            {visibleFields.map((field) => {
                              const raw = formData[field.id];
                              let displayVal = '—';
                              if (typeof raw === 'boolean') displayVal = raw ? t.common.yes : t.common.no;
                              else if (Array.isArray(raw)) displayVal = raw.join(', ') || '—';
                              else if (raw !== undefined && raw !== null && raw !== '') {
                                if (field.options) {
                                  const match = field.options.find((o) => o.value === String(raw));
                                  displayVal = match ? pickText(match.label, language) : String(raw);
                                } else {
                                  displayVal = maskSensitiveValue(field.id, field.validation?.semanticType, raw);
                                }
                              }
                              return (
                                <div key={field.id} className="min-w-0">
                                  <dt className="text-xs text-slate-500">
                                    {pickText(field.reviewLabel || field.label, language)}
                                  </dt>
                                  <dd className="text-slate-900 font-medium mt-0.5 break-words">{displayVal}</dd>
                                </div>
                              );
                            })}
                          </dl>
                        </div>
                      );
                    })}
                  </div>

                  {/* Uploaded Documents */}
                  <div className="space-y-1.5 pt-2 border-t border-emerald-200">
                    <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      {t.engine.attachedDocsHeading} ({documents.length})
                    </h5>
                    {documents.length === 0 ? (
                      <p className="text-xs text-slate-600">{t.engine.noDocsAttached}</p>
                    ) : (
                      <ul className="text-xs text-slate-700 list-disc list-inside space-y-1">
                        {documents.map((d) => (
                          <li key={d.id} className="break-all">
                            {d.originalName} — <span className="font-mono">{d.mimeType}</span> (
                            {getDocumentStatusLabel(d.status)})
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <PrototypeDisclaimerBanner />
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Accessible Submission Confirmation Modal */}
      {showCompletionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="completion-modal-title"
        >
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-md shadow-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-emerald-700">
                <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                <h2 id="completion-modal-title" className="text-lg font-semibold text-slate-900">
                  {t.engine.completionTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCompletionModal(false)}
                aria-label={t.engine.closeDialogAria}
                className="p-1 text-slate-500 hover:text-slate-900 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmedReceipt && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                <span>{t.engine.receiptCodeShort}:</span>
                <span className="font-mono font-bold text-sm break-all">{confirmedReceipt.code}</span>
              </div>
            )}

            <div className="p-4 bg-amber-50 border border-amber-200 rounded text-sm text-amber-900 leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
              <p>{t.engine.completionNotice}</p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              {confirmedReceipt && (
                <button
                  type="button"
                  onClick={handleDownloadReceiptPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-blue-700 text-white rounded hover:bg-blue-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.engine.downloadReceiptPdfBtn}</span>
                </button>
              )}
              {onGoToDashboard && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCompletionModal(false);
                    onGoToDashboard();
                  }}
                  className="px-4 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
                >
                  {t.engine.goToDashboardBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCompletionModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50"
              >
                {t.engine.closeModalBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
