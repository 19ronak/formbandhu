import path from 'node:path';
import sharp from 'sharp';
import { extractText, getDocumentProxy } from 'unpdf';
import {
  calculateCompletedAge,
  evaluateConditions,
  findDocumentSlotByRequirementId,
  hasDangerousScriptContent,
  isJunkOrSymbolSpam,
  isValidIndianEmail,
  isValidIndianMobile,
  isValidPersonName,
  parseStrictDate,
  resolveDocumentSlots,
  validateRequiredDocuments,
  validateTemplateForm,
  type ClientValidationIssue,
  type DocumentChecklistIssue,
  type ResolvedDocumentSlot,
} from '../src/lib/engine.ts';
import type {
  DocumentCategory,
  DocumentRequirement,
  LanguageCode,
  ServiceTemplateSchema,
} from '../src/types/template.ts';
import { pickMsg } from './i18n.ts';

export { evaluateConditions, findDocumentSlotByRequirementId, resolveDocumentSlots, validateRequiredDocuments };
export type ValidationIssue = ClientValidationIssue;
export type { DocumentChecklistIssue, ResolvedDocumentSlot };

export function validateApplicationData(
  template: ServiceTemplateSchema,
  formData: Record<string, unknown>,
): ValidationIssue[] {
  return validateTemplateForm(template, formData);
}

export type VerifiedMime = 'application/pdf' | 'image/jpeg' | 'image/png';
export type DocumentExt = 'pdf' | 'jpg' | 'png';

const DANGEROUS_EXTENSIONS = new Set([
  'exe', 'dll', 'bat', 'cmd', 'sh', 'bash', 'ps1', 'vbs', 'vbe', 'js', 'mjs', 'cjs',
  'svg', 'html', 'htm', 'xhtml', 'php', 'jsp', 'asp', 'aspx', 'py', 'rb', 'pl',
  'jar', 'war', 'msi', 'scr', 'com', 'pif', 'hta', 'lnk', 'zip', 'rar', '7z', 'gz', 'tar',
]);

export function detectMagicMime(buffer: Buffer): VerifiedMime | null {
  if (buffer.length < 8) return null;
  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  return null;
}

function mimeToExt(mime: VerifiedMime): DocumentExt {
  if (mime === 'application/pdf') return 'pdf';
  if (mime === 'image/jpeg') return 'jpg';
  return 'png';
}

function matchesExtension(extLower: string, mime: VerifiedMime): boolean {
  if (mime === 'application/pdf') return extLower === 'pdf';
  if (mime === 'image/jpeg') return extLower === 'jpg' || extLower === 'jpeg';
  if (mime === 'image/png') return extLower === 'png';
  return false;
}

export interface FileInspectionResult {
  ok: boolean;
  error?: string;
  mimeType?: VerifiedMime;
  ext?: DocumentExt;
  extractedPdfText?: string;
}

export async function inspectUploadedFile(params: {
  buffer: Buffer;
  originalName: string;
  claimedMime?: string;
  allowedTypes: DocumentExt[];
  maxSizeMb: number;
  lang?: LanguageCode;
}): Promise<FileInspectionResult> {
  const { buffer, originalName, claimedMime, allowedTypes, maxSizeMb, lang = 'en' } = params;

  if (!buffer || buffer.length === 0) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: 'The uploaded file is empty (0 bytes). Please upload a valid document.',
          hi: 'अपलोड की गई फ़ाइल खाली है (0 बाइट्स)। कृपया एक वैध दस्तावेज़ अपलोड करें।',
          mr: 'अपलोड केलेली फाइल रिकामी आहे (0 बाइट्स). कृपया वैध कागदपत्र अपलोड करा.',
        },
        lang,
      ),
    };
  }
  if (buffer.length < 32) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: 'The uploaded file is too small or corrupted to be a valid document.',
          hi: 'अपलोड की गई फ़ाइल बहुत छोटी या क्षतिग्रस्त है।',
          mr: 'अपलोड केलेली फाइल खूप लहान किंवा खराब झालेली आहे.',
        },
        lang,
      ),
    };
  }
  if (buffer.length > maxSizeMb * 1024 * 1024) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: `File exceeds the maximum allowed size of ${maxSizeMb} MB for this requirement.`,
          hi: `फ़ाइल इस आवश्यकता की अधिकतम ${maxSizeMb} MB सीमा से अधिक है।`,
          mr: `फाइल या आवश्यकतेच्या कमाल ${maxSizeMb} MB मर्यादेपेक्षा मोठी आहे.`,
        },
        lang,
      ),
    };
  }

  const baseName = path.basename(originalName || '').trim();
  if (!baseName || baseName.includes('\0') || baseName.includes('..')) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: 'Invalid filename.',
          hi: 'अमान्य फ़ाइल नाम।',
          mr: 'अयोग्य फाइल नाव.',
        },
        lang,
      ),
    };
  }

  // Reject double extensions or dangerous extensions anywhere in filename parts
  const parts = baseName.toLowerCase().split('.').filter(Boolean);
  if (parts.length < 2) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: 'Uploaded file must have a valid extension (.pdf, .jpg, .jpeg, or .png).',
          hi: 'अपलोड की गई फ़ाइल में वैध एक्सटेंशन (.pdf, .jpg, .jpeg, या .png) होना आवश्यक है।',
          mr: 'अपलोड केलेल्या फाइलला वैध एक्सटेंशन (.pdf, .jpg, .jpeg, किंवा .png) असणे आवश्यक आहे.',
        },
        lang,
      ),
    };
  }
  const finalExt = parts[parts.length - 1];
  for (const part of parts.slice(1)) {
    if (DANGEROUS_EXTENSIONS.has(part)) {
      return {
        ok: false,
        error: pickMsg(
          {
            en: `Blocked potentially unsafe filename extension ".${part}". Only clean PDF, JPG, or PNG files are permitted.`,
            hi: `असुरक्षित फ़ाइल एक्सटेंशन ".${part}" अवरुद्ध किया गया। केवल स्वच्छ PDF, JPG या PNG फ़ाइलें अनुमत हैं।`,
            mr: `असुरक्षित फाइल एक्सटेंशन ".${part}" नाकारले आहे. फक्त स्वच्छ PDF, JPG किंवा PNG फाइल्सना परवानगी आहे.`,
          },
          lang,
        ),
      };
    }
  }

  const detectedMime = detectMagicMime(buffer);
  if (!detectedMime) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: 'Unsupported or corrupted file signature. Only genuine PDF, JPG, and PNG documents are accepted.',
          hi: 'असमर्थित या क्षतिग्रस्त फ़ाइल। केवल वास्तविक PDF, JPG और PNG दस्तावेज़ स्वीकार किए जाते हैं।',
          mr: 'असमर्थित किंवा खराब फाइल स्वरूप. फक्त मूळ PDF, JPG आणि PNG कागदपत्रे स्वीकारली जातात.',
        },
        lang,
      ),
    };
  }

  // Reject extension spoofing (e.g. PNG renamed to .pdf or PDF renamed to .jpg)
  if (!matchesExtension(finalExt, detectedMime)) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: `File extension (.${finalExt}) does not match the actual file content (${detectedMime}). Renamed or spoofed files are rejected.`,
          hi: `फ़ाइल एक्सटेंशन (.${finalExt}) वास्तविक फ़ाइल सामग्री (${detectedMime}) से मेल नहीं खाता। बदली गई फ़ाइलें अस्वीकार की जाती हैं।`,
          mr: `फाइल एक्सटेंशन (.${finalExt}) आणि प्रत्यक्ष फाइल स्वरूप (${detectedMime}) जुळत नाही. नाव बदललेल्या फाइल्स नाकारल्या जातात.`,
        },
        lang,
      ),
    };
  }

  // Reject explicit MIME spoofing if client sent a conflicting non-generic MIME
  if (
    claimedMime &&
    claimedMime !== 'application/octet-stream' &&
    !(
      (detectedMime === 'image/jpeg' && (claimedMime === 'image/jpeg' || claimedMime === 'image/jpg')) ||
      claimedMime === detectedMime
    )
  ) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: `Reported MIME type (${claimedMime}) does not match actual file signature (${detectedMime}).`,
          hi: `फ़ाइल का घोषित प्रकार (${claimedMime}) वास्तविक सामग्री (${detectedMime}) से मेल नहीं खाता।`,
          mr: `फाइलचा घोषित प्रकार (${claimedMime}) प्रत्यक्ष सामग्रीशी (${detectedMime}) जुळत नाही.`,
        },
        lang,
      ),
    };
  }

  const canonicalExt = mimeToExt(detectedMime);
  if (!allowedTypes.includes(canonicalExt)) {
    const allowedUpper = allowedTypes.map((t) => t.toUpperCase()).join(', ');
    return {
      ok: false,
      error: pickMsg(
        {
          en: `This document requirement only accepts ${allowedUpper} files.`,
          hi: `यह दस्तावेज़ आवश्यकता केवल ${allowedUpper} फ़ाइलें स्वीकार करती है।`,
          mr: `या कागदपत्रासाठी केवळ ${allowedUpper} फाइल्सच स्वीकारल्या जातात.`,
        },
        lang,
      ),
    };
  }

  // Structural & real image decoder check for JPEG / PNG
  if (detectedMime === 'image/jpeg') {
    const tail = buffer.subarray(Math.max(0, buffer.length - 32));
    if (!tail.includes(Buffer.from([0xff, 0xd9]))) {
      return {
        ok: false,
        error: pickMsg(
          {
            en: 'Corrupted or truncated JPEG image (missing end-of-image marker).',
            hi: 'क्षतिग्रस्त या अधूरी JPEG छवि।',
            mr: 'खराब किंवा अपूर्ण JPEG प्रतिमा.',
          },
          lang,
        ),
      };
    }
    try {
      const meta = await sharp(buffer).metadata();
      if (!meta.width || !meta.height) {
        throw new Error('Missing image dimensions');
      }
    } catch {
      return {
        ok: false,
        error: pickMsg(
          {
            en: 'Corrupted or unreadable JPEG image stream.',
            hi: 'क्षतिग्रस्त या अपठनीय JPEG छवि।',
            mr: 'खराब किंवा न वाचता येणारी JPEG प्रतिमा.',
          },
          lang,
        ),
      };
    }
    return { ok: true, mimeType: detectedMime, ext: canonicalExt };
  }

  if (detectedMime === 'image/png') {
    const hasIhdr = buffer.subarray(8, 32).includes(Buffer.from('IHDR', 'ascii'));
    const hasIend = buffer.subarray(Math.max(8, buffer.length - 64)).includes(Buffer.from('IEND', 'ascii'));
    if (!hasIhdr || !hasIend) {
      return {
        ok: false,
        error: pickMsg(
          {
            en: 'Corrupted or truncated PNG image (missing IHDR/IEND chunk).',
            hi: 'क्षतिग्रस्त या अधूरी PNG छवि।',
            mr: 'खराब किंवा अपूर्ण PNG प्रतिमा.',
          },
          lang,
        ),
      };
    }
    try {
      const meta = await sharp(buffer).metadata();
      if (!meta.width || !meta.height) {
        throw new Error('Missing PNG dimensions');
      }
    } catch {
      return {
        ok: false,
        error: pickMsg(
          {
            en: 'Corrupted or unreadable PNG image stream.',
            hi: 'क्षतिग्रस्त या अपठनीय PNG छवि।',
            mr: 'खराब किंवा न वाचता येणारी PNG प्रतिमा.',
          },
          lang,
        ),
      };
    }
    return { ok: true, mimeType: detectedMime, ext: canonicalExt };
  }

  // PDF structural, active-content, and parser check
  const tailAscii = buffer.subarray(Math.max(0, buffer.length - 1024)).toString('latin1');
  if (!tailAscii.includes('%%EOF')) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: 'Corrupted or incomplete PDF file (missing %%EOF marker).',
          hi: 'क्षतिग्रस्त या अधूरी PDF फ़ाइल।',
          mr: 'खराब किंवा अपूर्ण PDF फाइल.',
        },
        lang,
      ),
    };
  }

  const fullLatin1 = buffer.toString('latin1');
  if (/\/(JavaScript|JS|Launch|OpenAction|AA|RichMedia|EmbeddedFile)\b/.test(fullLatin1)) {
    return {
      ok: false,
      error: pickMsg(
        {
          en: 'PDF rejected because it contains active scripts, launch actions, or embedded payloads.',
          hi: 'सक्रिय स्क्रिप्ट या एम्बेडेड पेलोड होने के कारण यह PDF अस्वीकार कर दी गई है।',
          mr: 'सक्रिय स्क्रिप्ट किंवा एम्बेडेड सामग्री असल्यामुळे ही PDF फाइल नाकारली आहे.',
        },
        lang,
      ),
    };
  }

  try {
    const pdfProxy = await getDocumentProxy(new Uint8Array(buffer), { verbosity: 0 });
    try {
      const parsed = await extractText(pdfProxy, { mergePages: true });
      return {
        ok: true,
        mimeType: detectedMime,
        ext: canonicalExt,
        extractedPdfText: (parsed.text || '').trim(),
      };
    } finally {
      const cleanupProxy = pdfProxy as unknown as { cleanup?: () => Promise<void>; destroy?: () => Promise<void> };
      await cleanupProxy.cleanup?.().catch(() => undefined);
      await cleanupProxy.destroy?.().catch(() => undefined);
    }
  } catch {
    return {
      ok: false,
      error: pickMsg(
        {
          en: 'The PDF structure could not be parsed cleanly and may be corrupted or encrypted.',
          hi: 'PDF संरचना को पढ़ा नहीं जा सका; यह क्षतिग्रस्त या एन्क्रिप्टेड हो सकती है।',
          mr: 'PDF रचना वाचता आली नाही; फाइल खराब किंवा पासवर्ड-संरक्षित असू शकते.',
        },
        lang,
      ),
    };
  }
}

const CATEGORY_LABELS: Record<DocumentCategory, Record<LanguageCode, string>> = {
  domicile: {
    en: 'Maharashtra Domicile Certificate',
    hi: 'महाराष्ट्र अधिवास प्रमाणपत्र',
    mr: 'महाराष्ट्र अधिवास प्रमाणपत्र',
  },
  income: {
    en: 'Annual Family Income Certificate',
    hi: 'वार्षिक पारिवारिक आय प्रमाणपत्र',
    mr: 'वार्षिक कौटुंबिक उत्पन्न प्रमाणपत्र',
  },
  marksheet: {
    en: 'Academic Marksheet',
    hi: 'शैक्षणिक अंकसूची',
    mr: 'शैक्षणिक गुणपत्रिका',
  },
  fee_receipt: {
    en: 'College Fee Receipt',
    hi: 'कॉलेज शुल्क रसीद',
    mr: 'महाविद्यालयीन शुल्क पावती',
  },
  hostel: {
    en: 'Hostel Residency Certificate',
    hi: 'छात्रावास निवास प्रमाणपत्र',
    mr: 'वसतिगृह निवास प्रमाणपत्र',
  },
  disability: {
    en: 'Disability / UDID Certificate',
    hi: 'दिव्यांगता / UDID प्रमाणपत्र',
    mr: 'दिव्यांगत्व / UDID प्रमाणपत्र',
  },
  leaving_certificate: {
    en: 'School / College Leaving Certificate',
    hi: 'विद्यालय / महाविद्यालय परित्याग प्रमाणपत्र',
    mr: 'शाळा / महाविद्यालय सोडल्याचा दाखला',
  },
  cet_scorecard: {
    en: 'CET / Entrance Exam Scorecard',
    hi: 'CET / प्रवेश परीक्षा स्कोर कार्ड',
    mr: 'CET / प्रवेश परीक्षा गुणपत्रिका',
  },
  pan: {
    en: 'PAN Card',
    hi: 'पैन कार्ड',
    mr: 'पॅन कार्ड',
  },
  aadhaar: {
    en: 'Aadhaar Card',
    hi: 'आधार कार्ड',
    mr: 'आधार कार्ड',
  },
  residence_proof: {
    en: 'Residence / Utility Address Proof',
    hi: 'निवास / उपयोगिता पता प्रमाण',
    mr: 'निवास / वीज बिल पत्ता पुरावा',
  },
  passport_photo: {
    en: 'Applicant Passport-Size Photograph',
    hi: 'आवेदक का पासपोर्ट आकार का फ़ोटो',
    mr: 'अर्जदाराचा पासपोर्ट आकाराचा फोटो',
  },
};

const CATEGORY_PATTERNS: Record<DocumentCategory, RegExp[]> = {
  domicile: [
    /\bdomicile\b/i,
    /\bnationality\b/i,
    /\bresidence\s+certificate\b/i,
    /अधिवास/,
    /रहिवासी/,
  ],
  income: [
    /\bincome\s+certificate\b/i,
    /\bannual\s+(?:family\s+)?income\b/i,
    /\bfamily\s+income\b/i,
    /आय\s*प्रमाणपत्र/,
    /उत्पन्न/,
  ],
  marksheet: [
    /\bmarksheet\b/i,
    /\bmark\s*sheet\b/i,
    /\bstatement\s+of\s+marks\b/i,
    /\bgrade\s+card\b/i,
    /\bpercentage\b/i,
    /\bsgpa\b|\bcgpa\b/i,
    /\bmsbshse\b|\bmsbte\b/i,
    /गुणपत्रिका/,
    /अंकसूची/,
  ],
  fee_receipt: [
    /\bfee\s+receipt\b/i,
    /\btuition\s+fee\b/i,
    /\badmission\s+fee\b/i,
    /\bcollege\s+fees?\b/i,
    /\breceipt\s*(?:no|number)\b/i,
    /\bfees?\s+paid\b/i,
    /शुल्क\s*पावती/,
    /शुल्क\s*रसीद/,
  ],
  hostel: [
    /\bhostel\b/i,
    /\bwarden\b/i,
    /\bhosteller\b/i,
    /\bboarding\b/i,
    /वसतिगृह/,
  ],
  disability: [
    /\bdisability\b/i,
    /\budid\b/i,
    /\bpwd\b/i,
    /\bunique\s+disability\b/i,
    /\bimpairment\b/i,
    /दिव्यांग/,
  ],
  leaving_certificate: [
    /\bleaving\s+certificate\b/i,
    /\btransfer\s+certificate\b/i,
    /\bschool\s+leaving\b/i,
    /\bcollege\s+leaving\b/i,
    /शाळा\s*सोडल्याचा/,
  ],
  cet_scorecard: [
    /\bmht[-\s]?cet\b/i,
    /\bcet\b.*\b(?:percentile|score|card)\b/i,
    /\bpercentile\b/i,
    /\bentrance\s+(?:exam|score)\b/i,
    /\bjee\b.*\bnta\b/i,
  ],
  pan: [
    /\bpermanent\s+account\s+number\b/i,
    /\bincome\s+tax\s+department\b/i,
    /\bpan\s+card\b/i,
    /\b[A-Z]{5}[0-9]{4}[A-Z]\b/,
  ],
  aadhaar: [
    /\bunique\s+identification\s+authority\b/i,
    /\buidai\b/i,
    /\baadhaar\b/i,
    /\bmera\s+aadhaar\b/i,
    /\benrolment\s+no\b/i,
  ],
  residence_proof: [
    /\belectricity\s+bill\b/i,
    /\bration\s+card\b/i,
    /\bmahavitaran\b|\bmsedcl\b/i,
    /\bwater\s+bill\b/i,
    /\bdomicile\b/i,
    /\bresidence\b/i,
    /\butility\s+bill\b/i,
    /\baddress\s+proof\b/i,
  ],
  passport_photo: [
    /\bpassport\s*(?:size)?\s*photo(?:graph)?\b/i,
  ],
};

function detectCategoriesFromText(text: string): DocumentCategory[] {
  const hits: DocumentCategory[] = [];
  for (const [cat, regexes] of Object.entries(CATEGORY_PATTERNS) as Array<[DocumentCategory, RegExp[]]>) {
    if (regexes.some((rx) => rx.test(text))) {
      hits.push(cat);
    }
  }
  return hits;
}

export interface DocumentCategoryCheckResult {
  accepted: boolean;
  status: 'content_matched' | 'manual_review_needed' | 'extraction_failed';
  verificationNote: string;
  error?: string;
}

export async function verifyDocumentCategory(params: {
  requirement: DocumentRequirement;
  mimeType: VerifiedMime;
  extractedPdfText?: string;
  lang?: LanguageCode;
  classifyWithAi?: () => Promise<{ category: string; confidence: number; detectedSummary?: string } | null>;
}): Promise<DocumentCategoryCheckResult> {
  const { requirement, mimeType, extractedPdfText = '', lang = 'en', classifyWithAi } = params;
  const expected = requirement.docCategory;

  if (!expected) {
    return {
      accepted: false,
      status: 'manual_review_needed',
      verificationNote: pickMsg(
        {
          en: 'Document category rule missing on template requirement.',
          hi: 'टेम्पलेट आवश्यकता में दस्तावेज़ श्रेणी नियम अनुपस्थित है।',
          mr: 'टेम्पलेट आवश्यकतेवर कागदपत्र प्रकार नियम उपलब्ध नाही.',
        },
        lang,
      ),
      error: pickMsg(
        {
          en: 'Template requirement does not specify an expected document category.',
          hi: 'इस दस्तावेज़ आवश्यकता के लिए अपेक्षित श्रेणी निर्धारित नहीं है।',
          mr: 'या कागदपत्र आवश्यकतेसाठी अपेक्षित प्रकार निर्दिष्ट केलेला नाही.',
        },
        lang,
      ),
    };
  }

  const expectedLabel = pickMsg(CATEGORY_LABELS[expected], lang);
  const cleanText = extractedPdfText.replace(/\s+/g, ' ').trim();
  const alnumLen = cleanText.replace(/[^a-zA-Z0-9\u0900-\u097F]/g, '').length;

  // Text-bearing PDF inspection
  if (mimeType === 'application/pdf' && alnumLen >= 25) {
    const detected = detectCategoriesFromText(cleanText);
    const compatibleExpected =
      expected === 'residence_proof'
        ? detected.includes('residence_proof') || detected.includes('domicile')
        : detected.includes(expected);

    if (compatibleExpected) {
      return {
        accepted: true,
        status: 'content_matched',
        verificationNote: pickMsg(
          {
            en: `Document text matched "${expectedLabel}" keywords inside the PDF (automated pre-check; official authority review still required).`,
            hi: `PDF पाठ में "${expectedLabel}" के मुख्य शब्द मेल खाते हैं (स्वचालित प्रारंभिक जांच; आधिकारिक सत्यापन अभी भी आवश्यक है)।`,
            mr: `PDF मजकुरात "${expectedLabel}" शी संबंधित शब्द आढळले आहेत (स्वयंचलित प्राथमिक तपासणी; अधिकृत पडताळणी आवश्यक राहील).`,
          },
          lang,
        ),
      };
    }

    if (detected.length > 0) {
      const detectedLabels = detected.map((c) => pickMsg(CATEGORY_LABELS[c], lang)).join(', ');
      return {
        accepted: false,
        status: 'manual_review_needed',
        verificationNote: '',
        error: pickMsg(
          {
            en: `Wrong document uploaded: this requirement asks for "${expectedLabel}", but the uploaded PDF appears to be "${detectedLabels}". Please upload the correct document.`,
            hi: `गलत दस्तावेज़ अपलोड किया गया: यहाँ "${expectedLabel}" आवश्यक है, लेकिन अपलोड की गई PDF "${detectedLabels}" प्रतीत होती है। कृपया सही दस्तावेज़ अपलोड करें।`,
            mr: `चुकीचे कागदपत्र अपलोड केले आहे: येथे "${expectedLabel}" आवश्यक आहे, परंतु अपलोड केलेली PDF "${detectedLabels}" असल्याचे दिसते. कृपया योग्य कागदपत्र अपलोड करा.`,
          },
          lang,
        ),
      };
    }

    return {
      accepted: false,
      status: 'manual_review_needed',
      verificationNote: '',
      error: pickMsg(
        {
          en: `Document mismatch: the uploaded PDF text does not match "${expectedLabel}". Please upload the required document.`,
          hi: `दस्तावेज़ असंगत है: अपलोड की गई PDF का पाठ "${expectedLabel}" से मेल नहीं खाता। कृपया आवश्यक दस्तावेज़ अपलोड करें।`,
          mr: `कागदपत्र जुळत नाही: अपलोड केलेल्या PDF चा मजकूर "${expectedLabel}" शी जुळत नाही. कृपया आवश्यक कागदपत्र अपलोड करा.`,
        },
        lang,
      ),
    };
  }

  // Image or scanned PDF without extractable text: AI visual classification if configured
  let aiCallFailed = false;
  if (classifyWithAi) {
    try {
      const aiResult = await classifyWithAi();
      if (aiResult && aiResult.confidence >= 0.7) {
        if (aiResult.category === expected || (expected === 'residence_proof' && aiResult.category === 'domicile')) {
          return {
            accepted: true,
            status: 'content_matched',
            verificationNote: pickMsg(
              {
                en: `Visual pre-check matched "${expectedLabel}" (prototype check only; official authority verification not performed).`,
                hi: `दृश्य प्रारंभिक जांच में यह "${expectedLabel}" से मेल खाता है (केवल प्रोटोटाइप जांच; आधिकारिक सत्यापन नहीं)।`,
                mr: `प्राथमिक तपासणीत हे "${expectedLabel}" शी जुळणारे आढळले आहे (फक्त नमुना तपासणी; अधिकृत पडताळणी नाही).`,
              },
              lang,
            ),
          };
        }
        if (aiResult.category in CATEGORY_LABELS && aiResult.category !== 'unknown') {
          const detectedLabel = pickMsg(CATEGORY_LABELS[aiResult.category as DocumentCategory], lang);
          return {
            accepted: false,
            status: 'manual_review_needed',
            verificationNote: '',
            error: pickMsg(
              {
                en: `Wrong document uploaded: this field requires "${expectedLabel}", but the uploaded file appears to be "${detectedLabel}". Please replace it with the correct document.`,
                hi: `गलत दस्तावेज़ अपलोड किया गया: इस फ़ील्ड के लिए "${expectedLabel}" आवश्यक है, लेकिन फ़ाइल "${detectedLabel}" प्रतीत होती है। कृपया सही दस्तावेज़ चुनें।`,
                mr: `चुकीचे कागदपत्र अपलोड केले आहे: येथे "${expectedLabel}" आवश्यक आहे, परंतु ही फाइल "${detectedLabel}" असल्याचे दिसते. कृपया योग्य कागदपत्र अपलोड करा.`,
              },
              lang,
            ),
          };
        }
        if (aiResult.category === 'unrelated') {
          return {
            accepted: false,
            status: 'manual_review_needed',
            verificationNote: '',
            error: pickMsg(
              {
                en: `Rejected: the uploaded file does not appear to be "${expectedLabel}". Please upload the actual required document.`,
                hi: `अस्वीकृत: अपलोड की गई फ़ाइल "${expectedLabel}" प्रतीत नहीं होती। कृपया आवश्यक मूल दस्तावेज़ अपलोड करें।`,
                mr: `नाकारले: अपलोड केलेली फाइल "${expectedLabel}" असल्याचे दिसत नाही. कृपया मूळ आवश्यक कागदपत्र अपलोड करा.`,
              },
              lang,
            ),
          };
        }
      }
    } catch (err) {
      const e = err as { code?: string; httpStatus?: number; diagnostics?: Record<string, unknown> };
      console.warn('[doc-classify] Gemini document verification unavailable:', {
        code: e?.code || 'unknown',
        httpStatus: e?.httpStatus,
        ...(e?.diagnostics || {}),
      });
      aiCallFailed = true;
    }
  }

  // Honest fallback when automatic verification was unavailable or inconclusive
  if (aiCallFailed) {
    return {
      accepted: true,
      status: 'extraction_failed',
      verificationNote: pickMsg(
        {
          en: `File format & signature valid (${mimeType}), but automated content verification failed temporarily. Manual review is required before official submission.`,
          hi: `फ़ाइल प्रारूप वैध है (${mimeType}), लेकिन स्वचालित सामग्री सत्यापन अस्थायी रूप से विफल रहा। आधिकारिक सबमिशन से पहले मैन्युअल जांच आवश्यक है।`,
          mr: `फाइल स्वरूप वैध आहे (${mimeType}), परंतु स्वयंचलित मजकूर पडताळणी तात्पुरती अयशस्वी झाली. अधिकृत अर्जापूर्वी मॅन्युअल तपासणी आवश्यक आहे.`,
        },
        lang,
      ),
    };
  }

  return {
    accepted: true,
    status: 'manual_review_needed',
    verificationNote: pickMsg(
      {
        en: `File format & signature valid (${mimeType}), but document content could not be automatically verified. Manual review is required before official submission.`,
        hi: `फ़ाइल प्रारूप और हस्ताक्षर वैध हैं (${mimeType}), लेकिन दस्तावेज़ सामग्री की स्वचालित पुष्टि नहीं हो सकी। आधिकारिक सबमिशन से पहले मैन्युअल समीक्षा आवश्यक है।`,
        mr: `फाइल स्वरूप व स्वाक्षरी वैध आहे (${mimeType}), परंतु कागदपत्रातील मजकुराची स्वयंचलित पडताळणी होऊ शकली नाही. अधिकृत अर्जापूर्वी मॅन्युअल तपासणी आवश्यक आहे.`,
      },
      lang,
    ),
  };
}

export function validateProfileInput(body: Record<string, unknown>, lang: LanguageCode = 'en'): string | null {
  const { fullName, dob, phone, district, taluka, addressLine, educationLevel } = body;

  if (fullName !== undefined && fullName !== null && fullName !== '') {
    if (typeof fullName !== 'string' || hasDangerousScriptContent(fullName) || !isValidPersonName(fullName)) {
      return pickMsg(
        {
          en: 'Full name must contain valid letters only (2–100 characters, no numbers or random characters).',
          hi: 'पूरे नाम में केवल वैध अक्षर होने चाहिए (2–100 अक्षर, अंक या अनावश्यक चिह्न नहीं)।',
          mr: 'पूर्ण नावामध्ये फक्त वैध अक्षरे असावीत (2–100 अक्षरे, अंक किंवा चुकीची चिन्हे नकोत).',
        },
        lang,
      );
    }
  }
  if (typeof phone === 'string' && phone.trim() !== '') {
    if (!isValidIndianMobile(phone)) {
      return pickMsg(
        {
          en: 'Mobile number must be a valid 10-digit Indian number starting with 6–9.',
          hi: 'मोबाइल नंबर 6–9 से शुरू होने वाला 10 अंकों का वैध भारतीय नंबर होना चाहिए।',
          mr: 'मोबाईल क्रमांक 6–9 ने सुरू होणारा 10 अंकी वैध भारतीय क्रमांक असावा.',
        },
        lang,
      );
    }
  }
  if (typeof dob === 'string' && dob.trim() !== '') {
    const parsed = parseStrictDate(dob);
    if (!parsed) {
      return pickMsg(
        {
          en: 'Date of birth must be a valid calendar date (YYYY-MM-DD).',
          hi: 'जन्म तिथि एक वैध कैलेंडर तिथि (YYYY-MM-DD) होनी चाहिए।',
          mr: 'जन्मतारीख ही वैध कॅलेंडर तारीख (YYYY-MM-DD) असावी.',
        },
        lang,
      );
    }
    const today = new Date();
    const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    if (parsed.getTime() > todayUtc.getTime()) {
      return pickMsg(
        {
          en: 'Date of birth cannot be in the future.',
          hi: 'जन्म तिथि भविष्य की नहीं हो सकती।',
          mr: 'जन्मतारीख भविष्यातील असू शकत नाही.',
        },
        lang,
      );
    }
    const age = calculateCompletedAge(parsed, today);
    if (age < 5 || age > 115) {
      return pickMsg(
        {
          en: 'Date of birth corresponds to an invalid applicant age.',
          hi: 'जन्म तिथि से प्राप्त आयु अमान्य है।',
          mr: 'जन्मतारखेनुसार येणारे वय अयोग्य आहे.',
        },
        lang,
      );
    }
  }
  for (const fieldVal of [district, taluka, addressLine, educationLevel]) {
    if (typeof fieldVal === 'string' && fieldVal.trim() !== '') {
      if (hasDangerousScriptContent(fieldVal) || isJunkOrSymbolSpam(fieldVal)) {
        return pickMsg(
          {
            en: 'Profile fields contain invalid symbols or unsupported HTML/script content.',
            hi: 'प्रोफ़ाइल फ़ील्ड में अमान्य चिह्न या असमर्थित HTML/स्क्रिप्ट सामग्री है।',
            mr: 'प्रोफाइल माहितीमध्ये अयोग्य चिन्हे किंवा असमर्थित HTML/स्क्रिप्ट मजकूर आहे.',
          },
          lang,
        );
      }
    }
  }
  return null;
}

export function validateTestPortalFields(
  portalId: 'test-scholarship-portal' | 'test-admission-portal',
  fields: Record<string, unknown>,
  lang: LanguageCode = 'en',
): string | null {
  const requiredKeys =
    portalId === 'test-scholarship-portal'
      ? ['schemeName', 'fullName', 'email', 'phone', 'district', 'institutionName', 'courseName']
      : ['admissionRoute', 'fullName', 'email', 'phone', 'district', 'qualifyingBoard', 'preferredBranch'];

  for (const k of requiredKeys) {
    const val = fields[k];
    if (typeof val !== 'string' || val.trim().length === 0) {
      return pickMsg(
        {
          en: `Required portal field "${k}" is empty.`,
          hi: `आवश्यक पोर्टल फ़ील्ड "${k}" खाली है।`,
          mr: `आवश्यक पोर्टल फील्ड "${k}" रिकामे आहे.`,
        },
        lang,
      );
    }
    if (hasDangerousScriptContent(val)) {
      return pickMsg(
        {
          en: `Portal field "${k}" contains unsupported HTML or script characters.`,
          hi: `पोर्टल फ़ील्ड "${k}" में अमान्य HTML या स्क्रिप्ट अक्षर हैं।`,
          mr: `पोर्टल फील्ड "${k}" मध्ये अयोग्य HTML किंवा स्क्रिप्ट अक्षरे आहेत.`,
        },
        lang,
      );
    }
  }
  if (!isValidPersonName(String(fields.fullName))) {
    return pickMsg(
      {
        en: 'Applicant full name contains invalid characters.',
        hi: 'आवेदक के पूरे नाम में अमान्य अक्षर हैं।',
        mr: 'अर्जदाराच्या पूर्ण नावात अयोग्य अक्षरे आहेत.',
      },
      lang,
    );
  }
  if (!isValidIndianEmail(String(fields.email))) {
    return pickMsg(
      {
        en: 'Email address format is invalid.',
        hi: 'ईमेल पते का प्रारूप अमान्य है।',
        mr: 'ईमेल पत्त्याचे स्वरूप अयोग्य आहे.',
      },
      lang,
    );
  }
  if (!isValidIndianMobile(String(fields.phone))) {
    return pickMsg(
      {
        en: 'Mobile number must be a valid 10-digit Indian number starting with 6–9.',
        hi: 'मोबाइल नंबर 6–9 से शुरू होने वाला 10 अंकों का वैध भारतीय नंबर होना चाहिए।',
        mr: 'मोबाईल क्रमांक 6–9 ने सुरू होणारा 10 अंकी वैध भारतीय क्रमांक असावा.',
      },
      lang,
    );
  }
  return null;
}
