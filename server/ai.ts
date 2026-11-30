import { GoogleGenAI, Type } from '@google/genai';
import sharp from 'sharp';
import type { DocumentCategory, LanguageCode } from '../src/types/template.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

export type AiErrorCode =
  | 'unconfigured'
  | 'invalid_config'
  | 'invalid_api_key'
  | 'model_unavailable'
  | 'rate_limited'
  | 'gateway_unavailable'
  | 'upstream_error'
  | 'timeout'
  | 'invalid_ai_response';

export class AiServiceError extends Error {
  readonly code: AiErrorCode;
  readonly httpStatus: number;

  constructor(code: AiErrorCode, message: string, httpStatus: number) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export function getAiErrorLocalizedMessage(code: AiErrorCode, lang: LanguageCode): string {
  const messages: Record<AiErrorCode, Record<LanguageCode, string>> = {
    unconfigured: {
      en: 'Automated AI document reading is unavailable because GEMINI_API_KEY is not configured on the server. You can continue using the manual guide below.',
      hi: 'सर्वर पर GEMINI_API_KEY कॉन्फ़िगर नहीं होने के कारण स्वचालित AI दस्तावेज़ पठन उपलब्ध नहीं है। आप नीचे दिए गए मैन्युअल मार्गदर्शन का उपयोग जारी रख सकते हैं।',
      mr: 'सर्व्हरवर GEMINI_API_KEY सेट नसल्यामुळे स्वयंचलित AI कागदपत्र वाचन उपलब्ध नाही. तुम्ही खालील मॅन्युअल मार्गदर्शनाचा वापर सुरू ठेवू शकता.',
    },
    invalid_config: {
      en: 'Server Gemini API configuration is invalid. Verify GEMINI_API_KEY in server environment variables.',
      hi: 'सर्वर Gemini API कॉन्फ़िगरेशन अमान्य है। कृपया सर्वर एनवायरनमेंट वेरिएबल्स में GEMINI_API_KEY जांचें।',
      mr: 'सर्व्हर Gemini API कॉन्फिगरेशन अयोग्य आहे. कृपया सर्व्हर एन्व्हायर्नमेंट व्हेरिएबल्समध्ये GEMINI_API_KEY तपासा.',
    },
    invalid_api_key: {
      en: 'Gemini API rejected the configured API key (400/401/403). Verify GEMINI_API_KEY in server environment variables.',
      hi: 'Gemini API ने कॉन्फ़िगर की गई API कुंजी अस्वीकार कर दी है (400/401/403)। सर्वर में GEMINI_API_KEY जांचें।',
      mr: 'Gemini API ने कॉन्फिगर केलेली API की नाकारली आहे (400/401/403). सर्व्हरवरील GEMINI_API_KEY तपासा.',
    },
    model_unavailable: {
      en: 'The Gemini document-reading model is currently unavailable (404). Please try again shortly or continue using the manual guide below.',
      hi: 'Gemini दस्तावेज़-पठन मॉडल वर्तमान में उपलब्ध नहीं है (404)। कृपया कुछ देर बाद पुनः प्रयास करें या नीचे मैन्युअल मार्गदर्शन का उपयोग करें।',
      mr: 'Gemini कागदपत्र-वाचन मॉडेल सध्या उपलब्ध नाही (404). कृपया थोड्या वेळाने पुन्हा प्रयत्न करा किंवा खालील मॅन्युअल मार्गदर्शन वापरा.',
    },
    rate_limited: {
      en: 'Gemini document scanning is temporarily rate-limited due to high demand. Wait a few seconds and retry, or continue using the manual guide below.',
      hi: 'अधिक मांग के कारण Gemini दस्तावेज़ स्कैनिंग अस्थायी रूप से सीमित है। कुछ सेकंड बाद पुनः प्रयास करें या नीचे मैन्युअल रूप से जारी रखें।',
      mr: 'जास्त मागणीमुळे Gemini कागदपत्र स्कॅनिंग तात्पुरते मर्यादित झाले आहे. काही सेकंदांनी पुन्हा प्रयत्न करा किंवा खालील मॅन्युअल मार्गदर्शनाचा वापर सुरू ठेवा.',
    },
    gateway_unavailable: {
      en: 'Could not connect to the Gemini API service right now. Please check network connectivity or continue using the manual guide below.',
      hi: 'अभी Gemini API सेवा से कनेक्ट नहीं हो सका। कृपया नेटवर्क जांचें या नीचे मैन्युअल रूप से जारी रखें।',
      mr: 'सध्या Gemini API सेवेशी संपर्क होऊ शकला नाही. कृपया नेटवर्क तपासा किंवा खालील मॅन्युअल मार्गदर्शनाचा वापर सुरू ठेवा.',
    },
    upstream_error: {
      en: 'Gemini API returned a temporary error. Please try again or continue using the manual guide below.',
      hi: 'Gemini API से अस्थायी त्रुटि प्राप्त हुई है। कृपया पुनः प्रयास करें या नीचे मैन्युअल रूप से जारी रखें।',
      mr: 'Gemini API कडून तात्पुरती तांत्रिक अडचण आली आहे. कृपया पुन्हा प्रयत्न करा किंवा खालील मॅन्युअल मार्गदर्शनाचा वापर सुरू ठेवा.',
    },
    timeout: {
      en: 'Gemini document reading timed out because the uploaded file was large or took too long. Try a single clear page or continue using the manual guide below.',
      hi: 'फ़ाइल बड़ी होने या अधिक समय लगने के कारण Gemini दस्तावेज़ पठन समाप्त हो गया। कृपया एक स्पष्ट पृष्ठ अपलोड करें या नीचे मैन्युअल रूप से जारी रखें।',
      mr: 'फाइल मोठी असल्यामुळे किंवा जास्त वेळ लागल्याने Gemini कागदपत्र वाचन पूर्ण होऊ शकले नाही. एक स्पष्ट पान अपलोड करा किंवा खालील मॅन्युअल मार्गदर्शनाचा वापर सुरू ठेवा.',
    },
    invalid_ai_response: {
      en: 'Gemini could not extract structured details from this file. Your file is still attached—try a clearer photo/PDF or continue using the manual guide below.',
      hi: 'इस फ़ाइल से Gemini स्पष्ट संरचित विवरण नहीं निकाल सका। आपकी फ़ाइल अभी भी जुड़ी है—स्पष्ट फ़ोटो/PDF आज़माएँ या नीचे मैन्युअल रूप से जारी रखें।',
      mr: 'या फाइलमधून Gemini स्पष्ट माहिती काढू शकले नाही. तुमची फाइल अजूनही जोडलेली आहे—स्पष्ट फोटो/PDF वापरा किंवा खालील मॅन्युअल मार्गदर्शनाचा वापर सुरू ठेवा.',
    },
  };
  return messages[code][lang] || messages[code].en;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

const PLACEHOLDER_KEYS = new Set([
  '',
  'MY_GEMINI_API_KEY',
  'YOUR_GEMINI_API_KEY',
  'your_actual_gemini_api_key',
  'YOUR_API_KEY',
  'changeme',
]);

export function getAiConfig(): GeminiConfig | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || PLACEHOLDER_KEYS.has(apiKey)) {
    return null;
  }
  return { apiKey, model: GEMINI_MODEL };
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Normalizes rotated/tilted/oversized/low-contrast images before sending to Gemini Vision.
 */
export async function preprocessImageForVision(buffer: Buffer): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }> {
  try {
    const pipeline = sharp(buffer, { failOn: 'none' }).rotate();
    const meta = await pipeline.metadata();
    const processed = await pipeline
      .resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
      .normalize()
      .sharpen({ sigma: 0.7 })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();

    return {
      base64: processed.toString('base64'),
      mimeType: 'image/jpeg',
      width: meta.width || 0,
      height: meta.height || 0,
    };
  } catch {
    return {
      base64: buffer.toString('base64'),
      mimeType: 'image/jpeg',
      width: 0,
      height: 0,
    };
  }
}

function parseJsonFromAiText<T = Record<string, unknown>>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const slice = cleaned.slice(firstBrace, lastBrace + 1).replace(/,\s*([}\]])/g, '$1');
      try {
        return JSON.parse(slice) as T;
      } catch {
        // Fall through
      }
    }
    throw new AiServiceError('invalid_ai_response', 'Gemini response did not contain valid JSON.', 502);
  }
}

function mapGeminiSdkError(err: unknown): AiServiceError {
  if (err instanceof AiServiceError) return err;

  const e = err as {
    status?: number;
    code?: number | string;
    name?: string;
    message?: string;
    cause?: { code?: string };
  };
  const status = typeof e?.status === 'number' ? e.status : typeof e?.code === 'number' ? e.code : 0;
  const causeCode = String(e?.cause?.code || '');
  const rawMsg = String(e?.message || '');

  if (
    e?.name === 'AbortError' ||
    e?.name === 'TimeoutError' ||
    status === 504 ||
    status === 408 ||
    /DEADLINE_EXCEEDED|timed out|timeout/i.test(rawMsg)
  ) {
    return new AiServiceError('timeout', 'Gemini API request timed out.', 504);
  }

  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED/i.test(rawMsg)
  ) {
    return new AiServiceError('invalid_api_key', 'Gemini API rejected GEMINI_API_KEY.', 502);
  }

  if (status === 404 || /NOT_FOUND|model.*not found/i.test(rawMsg)) {
    return new AiServiceError('model_unavailable', 'Gemini model not available.', 502);
  }

  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMsg)) {
    return new AiServiceError('rate_limited', 'Gemini API rate limit or quota exceeded.', 503);
  }

  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|fetch failed|network/i.test(`${causeCode} ${rawMsg}`)) {
    return new AiServiceError('gateway_unavailable', 'Could not reach Gemini API endpoint.', 503);
  }

  return new AiServiceError(
    'upstream_error',
    `Gemini API returned an upstream error${status ? ` (HTTP ${status})` : ''}.`,
    502,
  );
}

function isRetryableGeminiError(mapped: AiServiceError): boolean {
  return mapped.code === 'upstream_error' || mapped.code === 'gateway_unavailable';
}

type GeminiInlinePart = {
  inlineData: {
    mimeType: string;
    data: string;
  };
};

type GeminiTextPart = {
  text: string;
};

type GeminiPart = GeminiInlinePart | GeminiTextPart;

async function generateGeminiJson<T>(options: {
  systemInstruction: string;
  parts: GeminiPart[];
  responseSchema: Record<string, unknown>;
  timeoutMs: number;
}): Promise<T> {
  const cfg = getAiConfig();
  if (!cfg) {
    throw new AiServiceError('unconfigured', 'GEMINI_API_KEY is not configured.', 503);
  }

  const ai = createGeminiClient(cfg.apiKey);
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);

    try {
      const response = await ai.models.generateContent({
        model: cfg.model,
        contents: { parts: options.parts },
        config: {
          systemInstruction: options.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: options.responseSchema,
          abortSignal: controller.signal,
        },
      });

      const text = (response.text || '').trim();
      if (!text) {
        throw new AiServiceError('invalid_ai_response', 'Gemini returned empty output.', 502);
      }
      return parseJsonFromAiText<T>(text);
    } catch (err) {
      const mapped = mapGeminiSdkError(err);
      if (attempt < maxAttempts && isRetryableGeminiError(mapped)) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      throw mapped;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new AiServiceError('upstream_error', 'Gemini API call failed.', 502);
}

export interface DocumentAiClassification {
  category: string;
  confidence: number;
  detectedSummary?: string;
}

export async function classifyDocumentWithAi(params: {
  buffer: Buffer;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  expectedCategory: DocumentCategory;
  extractedPdfText?: string;
}): Promise<DocumentAiClassification | null> {
  if (!getAiConfig()) return null;

  const allowedCats: DocumentCategory[] = [
    'domicile',
    'income',
    'marksheet',
    'hostel',
    'disability',
    'leaving_certificate',
    'cet_scorecard',
    'pan',
    'aadhaar',
    'residence_proof',
    'passport_photo',
  ];

  const parts: GeminiPart[] = [];

  if (params.mimeType === 'application/pdf') {
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: params.buffer.toString('base64'),
      },
    });
    const cleanText = (params.extractedPdfText || '').trim();
    if (cleanText.length >= 25) {
      parts.push({
        text: `PDF Extracted Text Reference:\n"""\n${cleanText.slice(0, 6000)}\n"""`,
      });
    }
  } else {
    const { base64, mimeType } = await preprocessImageForVision(params.buffer);
    parts.push({
      inlineData: {
        mimeType,
        data: base64,
      },
    });
  }

  parts.push({
    text: [
      `Expected form field requirement category: "${params.expectedCategory}".`,
      `Inspect the uploaded document image or PDF carefully and classify what it ACTUALLY is.`,
      `Choose EXACTLY ONE category string from:`,
      `${allowedCats.join(', ')}, unrelated, unknown`,
      `Rules:`,
      `- Only assign a document category (e.g. marksheet, domicile, income, pan, aadhaar, cet_scorecard, leaving_certificate, hostel, disability, residence_proof, passport_photo) if visual layout, headings, stamps, or text plausibly show that specific document type.`,
      `- If the image is a random selfie, scenery, meme, blank page, pet, food, or completely different non-matching object when a certificate/card is expected, classify it as "unrelated" with high confidence (>= 0.85).`,
      `- If the expected category is "passport_photo", only classify as "passport_photo" if it plausibly looks like a clear head-and-shoulders applicant portrait photo; classify documents/scenery/memes as "unrelated".`,
      `- If it is too blurry or tiny to determine, classify as "unknown" with low confidence.`,
    ].join('\n'),
  });

  const parsed = await generateGeminiJson<{
    category?: unknown;
    confidence?: unknown;
    detectedSummary?: unknown;
  }>({
    systemInstruction:
      'You are a strict document-type verification classifier for FormBandhu. Never claim an unrelated image matches a requested government or academic document. Always return valid JSON matching the schema.',
    parts,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: 'Detected document category string from allowed list, or unrelated, or unknown.',
        },
        confidence: {
          type: Type.NUMBER,
          description: 'Confidence score between 0 and 1.',
        },
        detectedSummary: {
          type: Type.STRING,
          description: 'Short factual description of what is visible in the file.',
        },
      },
      required: ['category', 'confidence', 'detectedSummary'],
    },
    timeoutMs: 30000,
  });

  const category = typeof parsed.category === 'string' ? parsed.category.trim() : 'unknown';
  const confidenceNum = typeof parsed.confidence === 'number' ? parsed.confidence : Number(parsed.confidence);
  const confidence = Number.isFinite(confidenceNum) ? Math.max(0, Math.min(1, confidenceNum)) : 0;
  const detectedSummary = typeof parsed.detectedSummary === 'string' ? parsed.detectedSummary.trim().slice(0, 180) : '';

  return { category, confidence, detectedSummary };
}

export interface PhysicalFormFieldAnalysis {
  fieldName: string;
  printedInstruction: string;
  plainExplanation: string;
  syntheticExample: string;
  uncertain: boolean;
}

export interface PhysicalFormAnalysisPayload {
  formTitle: string;
  overallSummary: string;
  extractionConfidenceNote?: string;
  rawExtractedText?: string;
  fields: PhysicalFormFieldAnalysis[];
}

export async function analyzePhysicalFormWithAi(params: {
  fileBuffer?: Buffer;
  mimeType?: 'application/pdf' | 'image/jpeg' | 'image/png';
  fileName?: string;
  extractedPdfText?: string;
  manualText?: string;
  formName?: string;
  language: LanguageCode;
}): Promise<PhysicalFormAnalysisPayload> {
  const { fileBuffer, mimeType, fileName, extractedPdfText = '', manualText = '', formName = '', language } = params;
  const targetLanguageLabel =
    language === 'hi' ? 'Hindi (हिन्दी)' : language === 'mr' ? 'Marathi (मराठी)' : 'English';

  const parts: GeminiPart[] = [];

  if (fileBuffer && mimeType) {
    if (mimeType === 'application/pdf') {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: fileBuffer.toString('base64'),
        },
      });
    } else {
      const { base64, mimeType: processedMime } = await preprocessImageForVision(fileBuffer);
      parts.push({
        inlineData: {
          mimeType: processedMime,
          data: base64,
        },
      });
    }
  }

  const promptText = [
    `Carefully read EVERY section and field of the uploaded printed public-service form (${
      fileName ? `${mimeType}, ${fileName}` : 'manual text input'
    }).`,
    formName ? `Applicant-selected form hint: "${formName}".` : '',
    extractedPdfText.trim().length >= 30
      ? `Extracted text from uploaded PDF:\n"""\n${extractedPdfText.trim().slice(0, 16000)}\n"""`
      : '',
    manualText.trim() ? `Additional user notes:\n"""\n${manualText.trim().slice(0, 4000)}\n"""` : '',
    `Identify the exact form title and set "formTitle".`,
    `EXHAUSTIVE EXTRACTION: Do NOT skip or merge fields. Extract every visible field, box, photograph/signature instruction, numbered item, address sub-section, checkbox group, enclosed document list, and declaration in top-to-bottom reading order.`,
    `LANGUAGE REQUIREMENT: Write "formTitle", "overallSummary", "extractionConfidenceNote", "fieldName", "plainExplanation", and "syntheticExample" in natural, clear ${targetLanguageLabel}. Keep "printedInstruction" faithful to the printed form text.`,
    `For each field, tell an ordinary non-technical person: (1) exactly what to write or tick, and (2) which card/document contains that detail.`,
    `SYNTHETIC EXAMPLE CONVENTION: Never use random Western names. For name examples, use:`,
    `- Applicant own name: "Your Name: Gaurav, Father's Name: Mohit, Surname: Surve" (localized cleanly into ${targetLanguageLabel})`,
    `- Father's Name: "Father Name: Gaurav, Grandfather's Name: Mohit, Surname: Surve"`,
    `- Mother's Name: "Mother Name: Pranali, Father's/Husband's Name: Mohit, Surname: Surve"`,
    `- Printed/abbreviated name: "Gaurav Mohit Surve (or G. M. Surve)"`,
    `If any box/text is tilted, blurry, low-contrast, cropped, or handwritten and uncertain, set "uncertain": true and explain what to double-check.`,
    `Never invent official eligibility rules, cutoffs, deadlines, or government fees, and never fabricate unreadable text.`,
  ]
    .filter(Boolean)
    .join('\n');

  parts.push({ text: promptText });

  const parsed = await generateGeminiJson<{
    formTitle?: unknown;
    overallSummary?: unknown;
    extractionConfidenceNote?: unknown;
    fields?: unknown[];
  }>({
    systemInstruction:
      'You are an exhaustive, honest document-reading assistant for FormBandhu. Extract every visible form field accurately without inventing official rules or fabricating unreadable text. Always respond strictly in valid JSON matching the requested schema.',
    parts,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        formTitle: { type: Type.STRING },
        overallSummary: { type: Type.STRING },
        extractionConfidenceNote: { type: Type.STRING },
        fields: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              fieldName: { type: Type.STRING },
              printedInstruction: { type: Type.STRING },
              plainExplanation: { type: Type.STRING },
              syntheticExample: { type: Type.STRING },
              uncertain: { type: Type.BOOLEAN },
            },
            required: ['fieldName', 'printedInstruction', 'plainExplanation', 'syntheticExample', 'uncertain'],
          },
        },
      },
      required: ['formTitle', 'overallSummary', 'extractionConfidenceNote', 'fields'],
    },
    timeoutMs: 65000,
  });

  const normalizedFields: PhysicalFormFieldAnalysis[] = Array.isArray(parsed.fields)
    ? parsed.fields
        .filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === 'object')
        .map((f) => ({
          fieldName: typeof f.fieldName === 'string' && f.fieldName.trim() ? f.fieldName.trim() : 'Field',
          printedInstruction: typeof f.printedInstruction === 'string' ? f.printedInstruction.trim() : '',
          plainExplanation: typeof f.plainExplanation === 'string' ? f.plainExplanation.trim() : '',
          syntheticExample: typeof f.syntheticExample === 'string' ? f.syntheticExample.trim() : '',
          uncertain: Boolean(f.uncertain),
        }))
        .filter((f) => f.plainExplanation.length > 0 || f.printedInstruction.length > 0)
    : [];

  const result: PhysicalFormAnalysisPayload = {
    formTitle:
      typeof parsed.formTitle === 'string' && parsed.formTitle.trim()
        ? parsed.formTitle.trim()
        : formName || (language === 'hi' ? 'अपलोड किया गया फ़ॉर्म' : language === 'mr' ? 'अपलोड केलेला फॉर्म' : 'Uploaded Form'),
    overallSummary:
      typeof parsed.overallSummary === 'string' ? parsed.overallSummary.trim() : '',
    extractionConfidenceNote:
      typeof parsed.extractionConfidenceNote === 'string' ? parsed.extractionConfidenceNote.trim() : undefined,
    fields: normalizedFields,
  };

  if (extractedPdfText.trim().length >= 30) {
    result.rawExtractedText = extractedPdfText.trim().slice(0, 12000);
  }

  return result;
}
