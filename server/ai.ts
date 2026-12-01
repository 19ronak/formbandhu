import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { extractImages, getDocumentProxy } from 'unpdf';
import type { DocumentCategory, LanguageCode } from '../src/types/template.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const MAX_TRANSIENT_RETRIES = 2; // 1 initial attempt + up to 2 retries = max 3 attempts
const INLINE_PDF_MAX_BYTES = 4 * 1024 * 1024; // 4 MB cap for inline PDF upload; larger PDFs use extracted text or compressed page JPEGs
const RESULT_CACHE_TTL_MS = 90 * 1000; // 90s cache for identical successful calls to avoid redundant quota spend
const RESULT_CACHE_MAX_ENTRIES = 50;

export type AiErrorCode =
  | 'unconfigured'
  | 'invalid_config'
  | 'invalid_api_key'
  | 'permission_denied'
  | 'invalid_request'
  | 'model_unavailable'
  | 'rate_limited'
  | 'gateway_unavailable'
  | 'upstream_error'
  | 'timeout'
  | 'invalid_ai_response';

export interface AiErrorDiagnostics {
  model: string;
  upstreamStatus?: number;
  apiStatus?: string;
  reason?: string;
  attempt?: number;
  elapsedMs?: number;
  payloadBytes?: number;
  retryAfterSec?: number;
  detail?: string;
}

export class AiServiceError extends Error {
  readonly code: AiErrorCode;
  readonly httpStatus: number;
  readonly diagnostics?: AiErrorDiagnostics;

  constructor(code: AiErrorCode, message: string, httpStatus: number, diagnostics?: AiErrorDiagnostics) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.diagnostics = diagnostics;
  }
}

export function sanitizeAiDiagnosticText(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/AQ\.[0-9A-Za-z._-]{10,}/g, '[REDACTED_TOKEN]')
    .replace(/Bearer\s+[0-9A-Za-z._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

export function getAiErrorLocalizedMessage(
  code: AiErrorCode,
  lang: LanguageCode,
  diagnostics?: AiErrorDiagnostics,
): string {
  if (code === 'invalid_api_key' && diagnostics?.reason === 'ACCESS_TOKEN_TYPE_UNSUPPORTED') {
    const tokenTypeMsg: Record<LanguageCode, string> = {
      en: 'The configured GEMINI_API_KEY is an unsupported token type (AQ.*). Generate a standard Google AI Studio Gemini API key (starting with AIza...) and set it as GEMINI_API_KEY on the server.',
      hi: 'सर्वर पर सेट GEMINI_API_KEY समर्थित प्रकार की कुंजी नहीं है (AQ.* टोकन अस्वीकृत)। कृपया Google AI Studio से मानक Gemini API कुंजी (AIza... से शुरू होने वाली) बनाएँ और GEMINI_API_KEY में सेट करें।',
      mr: 'सर्व्हरवर सेट केलेली GEMINI_API_KEY समर्थित प्रकारची की नाही (AQ.* टोकन नाकारले). कृपया Google AI Studio मधून मानक Gemini API की (AIza... ने सुरू होणारी) तयार करून GEMINI_API_KEY मध्ये सेट करा.',
    };
    return tokenTypeMsg[lang] || tokenTypeMsg.en;
  }

  if (code === 'rate_limited' && diagnostics?.retryAfterSec && diagnostics.retryAfterSec > 0) {
    const retrySec = diagnostics.retryAfterSec;
    const rateMsgs: Record<LanguageCode, string> = {
      en: `Gemini API quota or rate limit exceeded (429). Wait about ${retrySec}s before retrying, check your Google AI Studio project quota, or continue using the manual guide below.`,
      hi: `Gemini API का कोटा या दर सीमा पूरी हो गई है (429)। कृपया पुनः प्रयास से पहले लगभग ${retrySec} सेकंड प्रतीक्षा करें या नीचे मैन्युअल मार्गदर्शन उपयोग करें।`,
      mr: `Gemini API ची मर्यादा किंवा कोटा पूर्ण झाला आहे (429). कृपया पुन्हा प्रयत्न करण्यापूर्वी सुमारे ${retrySec} सेकंद थांबा किंवा खालील मॅन्युअल मार्गदर्शन वापरा.`,
    };
    return rateMsgs[lang] || rateMsgs.en;
  }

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
      en: 'Gemini API rejected the configured API key (401/403). Verify GEMINI_API_KEY in server environment variables.',
      hi: 'Gemini API ने कॉन्फ़िगर की गई API कुंजी अस्वीकार कर दी है (401/403)। सर्वर में GEMINI_API_KEY जांचें।',
      mr: 'Gemini API ने कॉन्फिगर केलेली API की नाकारली आहे (401/403). सर्व्हरवरील GEMINI_API_KEY तपासा.',
    },
    permission_denied: {
      en: 'Gemini API access denied by project permissions or API restrictions (403). Check Google AI Studio key permissions or continue manually below.',
      hi: 'प्रोजेक्ट अनुमतियों या API प्रतिबंध के कारण Gemini API ने अनुरोध अस्वीकार किया (403)। कृपया Google AI Studio अनुमतियाँ जांचें या नीचे मैन्युअल मार्गदर्शन उपयोग करें।',
      mr: 'प्रकल्प परवानग्यांमुळे किंवा API निर्बंधामुळे Gemini API ने प्रवेश नाकारला (403). कृपया Google AI Studio परवानग्या तपासा किंवा खालील मॅन्युअल मार्गदर्शन वापरा.',
    },
    invalid_request: {
      en: 'The uploaded file or prompt could not be processed as a valid Gemini API request (400). Try another PDF/image or continue manually below.',
      hi: 'अपलोड की गई फ़ाइल या अनुरोध को Gemini API द्वारा मान्य अनुरोध के रूप में संसाधित नहीं किया जा सका (400)। कृपया दूसरी PDF/छवि आज़माएँ या मैन्युअल रूप से जारी रखें।',
      mr: 'अपलोड केलेली फाइल किंवा विनंती Gemini API कडून वैध विनंती म्हणून प्रक्रिया होऊ शकली नाही (400). दुसरी PDF/प्रतिमा वापरून पहा किंवा मॅन्युअल मार्गदर्शन वापरा.',
    },
    model_unavailable: {
      en: 'The Gemini document-reading model is currently unavailable (404). Please try again shortly or continue using the manual guide below.',
      hi: 'Gemini दस्तावेज़-पठन मॉडल वर्तमान में उपलब्ध नहीं है (404)। कृपया कुछ देर बाद पुनः प्रयास करें या नीचे मैन्युअल मार्गदर्शन का उपयोग करें।',
      mr: 'Gemini कागदपत्र-वाचन मॉडेल सध्या उपलब्ध नाही (404). कृपया थोड्या वेळाने पुन्हा प्रयत्न करा किंवा खालील मॅन्युअल मार्गदर्शन वापरा.',
    },
    rate_limited: {
      en: 'Gemini API quota or rate limit exceeded (429). Wait before retrying, check your Google AI Studio project quota/billing, or continue using the manual guide below.',
      hi: 'Gemini API का कोटा या दर सीमा पूरी हो गई है (429)। कृपया कुछ समय प्रतीक्षा करें, Google AI Studio प्रोजेक्ट कोटा जांचें, या नीचे मैन्युअल मार्गदर्शन उपयोग करें।',
      mr: 'Gemini API ची मर्यादा किंवा कोटा पूर्ण झाला आहे (429). कृपया थोडा वेळ थांबा, Google AI Studio प्रकल्प कोटा तपासा, किंवा खालील मॅन्युअल मार्गदर्शन वापरा.',
    },
    gateway_unavailable: {
      en: 'Could not connect to the Gemini API service right now. Please check network connectivity or continue using the manual guide below.',
      hi: 'अभी Gemini API सेवा से कनेक्ट नहीं हो सका। कृपया नेटवर्क जांचें या नीचे मैन्युअल रूप से जारी रखें।',
      mr: 'सध्या Gemini API सेवेशी संपर्क होऊ शकला नाही. कृपया नेटवर्क तपासा किंवा खालील मॅन्युअल मार्गदर्शनाचा वापर सुरू ठेवा.',
    },
    upstream_error: {
      en: 'Gemini API is temporarily overloaded or returned an upstream error. Please try again shortly or continue using the manual guide below.',
      hi: 'Gemini API अस्थायी रूप से व्यस्त है या अपस्ट्रीम त्रुटि प्राप्त हुई है। कृपया कुछ देर बाद पुनः प्रयास करें या नीचे मैन्युअल रूप से जारी रखें।',
      mr: 'Gemini API तात्पुरते व्यस्त आहे किंवा सर्व्हर त्रुटी आली आहे. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा किंवा खालील मॅन्युअल मार्गदर्शन वापरा.',
    },
    timeout: {
      en: 'Gemini document reading timed out because the uploaded file was large or took too long. Try a clearer single-page image/PDF or continue using the manual guide below.',
      hi: 'फ़ाइल बड़ी होने या अधिक समय लगने के कारण Gemini दस्तावेज़ पठन समाप्त हो गया। कृपया एक स्पष्ट एकल पृष्ठ अपलोड करें या नीचे मैन्युअल मार्गदर्शन जारी रखें।',
      mr: 'फाइल मोठी असल्यामुळे किंवा जास्त वेळ लागल्याने Gemini कागदपत्र वाचन पूर्ण होऊ शकले नाही. एक स्पष्ट एकच पान अपलोड करा किंवा खालील मॅन्युअल मार्गदर्शन वापरा.',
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

// Coalesces concurrent identical requests and caches recent successful results to conserve Gemini quota
const inFlightTasks = new Map<string, Promise<unknown>>();
const successResultCache = new Map<string, { expiresAt: number; value: unknown }>();

async function runDeduplicatedAiTask<T>(cacheKey: string, work: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const cached = successResultCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }
  if (cached) {
    successResultCache.delete(cacheKey);
  }

  const existingInFlight = inFlightTasks.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight as Promise<T>;
  }

  const promise = (async () => {
    try {
      const value = await work();
      if (successResultCache.size >= RESULT_CACHE_MAX_ENTRIES) {
        const oldestKey = successResultCache.keys().next().value;
        if (oldestKey) successResultCache.delete(oldestKey);
      }
      successResultCache.set(cacheKey, { expiresAt: Date.now() + RESULT_CACHE_TTL_MS, value });
      return value;
    } finally {
      inFlightTasks.delete(cacheKey);
    }
  })();

  inFlightTasks.set(cacheKey, promise);
  return promise;
}

/**
 * Normalizes rotated/tilted/oversized images into compact JPEGs before sending to Gemini Vision.
 */
export async function preprocessImageForVision(
  buffer: Buffer,
  preset: 'form' | 'classify' = 'form',
): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }> {
  const maxDim = preset === 'classify' ? 1024 : 1500;
  const quality = preset === 'classify' ? 75 : 80;
  try {
    const pipeline = sharp(buffer, { failOn: 'none' }).rotate();
    const meta = await pipeline.metadata();
    let staged = pipeline.resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true });
    if (preset === 'form') {
      staged = staged.normalize().sharpen({ sigma: 0.6 });
    }
    const processed = await staged.jpeg({ quality, mozjpeg: true }).toBuffer();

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

/**
 * Extracts embedded raster images from large scanned PDFs (up to maxPages) with verbosity=0
 * so PDF.js font warnings are suppressed and payloads stay compact.
 */
async function extractPdfPagesAsVisionJpegs(
  pdfBuffer: Buffer,
  maxPages = 3,
  preset: 'form' | 'classify' = 'form',
): Promise<Array<{ base64: string; mimeType: 'image/jpeg' }>> {
  const maxDim = preset === 'classify' ? 1024 : 1400;
  const quality = preset === 'classify' ? 75 : 78;
  const results: Array<{ base64: string; mimeType: 'image/jpeg' }> = [];
  let doc: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;
  try {
    doc = await getDocumentProxy(new Uint8Array(pdfBuffer), { verbosity: 0 });
    const pageLimit = Math.min(doc.numPages || 1, maxPages);
    for (let page = 1; page <= pageLimit; page++) {
      const imgs = await extractImages(doc, page, { format: 'rgba' });
      for (const img of imgs) {
        if (!img?.data || !img.width || !img.height || img.width < 40 || img.height < 40) continue;
        const pixelCount = img.width * img.height;
        const derivedChannels = Math.round(img.data.length / pixelCount);
        const channels: 1 | 3 | 4 =
          derivedChannels === 1 || derivedChannels === 3 || derivedChannels === 4 ? derivedChannels : 4;
        try {
          const jpegBuf = await sharp(Buffer.from(img.data), {
            raw: { width: img.width, height: img.height, channels },
          })
            .resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true })
            .normalize()
            .jpeg({ quality, mozjpeg: true })
            .toBuffer();
          results.push({ base64: jpegBuf.toString('base64'), mimeType: 'image/jpeg' });
          if (results.length >= maxPages) break;
        } catch {
          // Skip undecodable embedded image
        }
      }
      if (results.length >= maxPages) break;
    }
  } catch {
    // Return any successfully extracted pages
  } finally {
    if (doc) {
      const cleanupDoc = doc as unknown as { cleanup?: () => Promise<void>; destroy?: () => Promise<void> };
      await cleanupDoc.cleanup?.().catch(() => undefined);
      await cleanupDoc.destroy?.().catch(() => undefined);
    }
  }
  return results;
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
    throw new AiServiceError('invalid_ai_response', 'Gemini response did not contain valid JSON.', 502, {
      model: GEMINI_MODEL,
      detail: 'Malformed JSON output from model',
    });
  }
}

function parseRetryAfterSeconds(err: unknown, rawMsg: string): number | undefined {
  const e = err as {
    headers?: { get?: (name: string) => string | null } | Record<string, string | undefined>;
    response?: { headers?: { get?: (name: string) => string | null } | Record<string, string | undefined> };
  };

  const readHeader = (
    headers: { get?: (name: string) => string | null } | Record<string, string | undefined> | undefined,
  ): string | undefined => {
    if (!headers) return undefined;
    if (typeof (headers as { get?: (n: string) => string | null }).get === 'function') {
      return (headers as { get: (n: string) => string | null }).get('retry-after') ?? undefined;
    }
    const rec = headers as Record<string, string | undefined>;
    return rec['retry-after'] || rec['Retry-After'];
  };

  const headerVal = readHeader(e?.headers) || readHeader(e?.response?.headers);
  if (headerVal) {
    const sec = Number(headerVal);
    if (Number.isFinite(sec) && sec > 0) return Math.ceil(sec);
    const parsedDate = Date.parse(headerVal);
    if (!Number.isNaN(parsedDate)) {
      const diffSec = Math.ceil((parsedDate - Date.now()) / 1000);
      if (diffSec > 0) return diffSec;
    }
  }

  const retryDelayMatch = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i.exec(rawMsg) || /retry in\s+(\d+(?:\.\d+)?)s/i.exec(rawMsg);
  if (retryDelayMatch) {
    const sec = Number(retryDelayMatch[1]);
    if (Number.isFinite(sec) && sec > 0) return Math.ceil(sec);
  }
  return undefined;
}

function extractParsedGeminiErrorDetails(rawMsg: string): {
  code?: number;
  apiStatus?: string;
  reason?: string;
  message?: string;
} {
  const trimmed = rawMsg.trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as {
        error?: {
          code?: number;
          status?: string;
          message?: string;
          details?: Array<{ reason?: string }>;
        };
      };
      if (parsed?.error && typeof parsed.error === 'object') {
        const reason = Array.isArray(parsed.error.details)
          ? parsed.error.details.find((d) => typeof d?.reason === 'string')?.reason
          : undefined;
        return {
          code: typeof parsed.error.code === 'number' ? parsed.error.code : undefined,
          apiStatus: typeof parsed.error.status === 'string' ? parsed.error.status : undefined,
          reason,
          message: typeof parsed.error.message === 'string' ? parsed.error.message : undefined,
        };
      }
    } catch {
      // Fall back to regex inspection
    }
  }
  return {};
}

function mapGeminiSdkError(
  err: unknown,
  ctx: { model: string; attempt: number; elapsedMs: number; payloadBytes: number; timedOutLocally?: boolean },
): AiServiceError {
  if (err instanceof AiServiceError) {
    return new AiServiceError(err.code, err.message, err.httpStatus, {
      ...ctx,
      ...err.diagnostics,
    });
  }

  const e = err as {
    status?: number;
    code?: number | string;
    name?: string;
    message?: string;
    cause?: { code?: string };
  };
  const rawMsg = String(e?.message || '');
  const parsed = extractParsedGeminiErrorDetails(rawMsg);
  const status =
    typeof e?.status === 'number'
      ? e.status
      : typeof e?.code === 'number'
        ? e.code
        : parsed.code || undefined;
  const causeCode = String(e?.cause?.code || '');
  const apiStatus = parsed.apiStatus;
  const reason = parsed.reason;
  const retryAfterSec = parseRetryAfterSeconds(err, rawMsg);
  const detail = sanitizeAiDiagnosticText(parsed.message || rawMsg || e?.name || 'Unknown error');

  const diagnostics: AiErrorDiagnostics = {
    model: ctx.model,
    upstreamStatus: status,
    apiStatus,
    reason,
    attempt: ctx.attempt,
    elapsedMs: ctx.elapsedMs,
    payloadBytes: ctx.payloadBytes,
    retryAfterSec,
    detail,
  };

  if (
    ctx.timedOutLocally ||
    e?.name === 'AbortError' ||
    e?.name === 'TimeoutError' ||
    status === 504 ||
    status === 408 ||
    /DEADLINE_EXCEEDED|timed out|timeout/i.test(`${apiStatus || ''} ${rawMsg}`)
  ) {
    return new AiServiceError('timeout', 'Gemini API request timed out.', 504, diagnostics);
  }

  if (
    status === 401 ||
    reason === 'ACCESS_TOKEN_TYPE_UNSUPPORTED' ||
    reason === 'API_KEY_INVALID' ||
    /API_KEY_INVALID|API key not valid|UNAUTHENTICATED/i.test(`${apiStatus || ''} ${rawMsg}`)
  ) {
    return new AiServiceError('invalid_api_key', 'Gemini API rejected GEMINI_API_KEY.', 502, diagnostics);
  }

  if (status === 403 || /PERMISSION_DENIED/i.test(`${apiStatus || ''} ${rawMsg}`)) {
    return new AiServiceError('permission_denied', 'Gemini API access denied by permissions.', 502, diagnostics);
  }

  if (status === 400 || /INVALID_ARGUMENT/i.test(`${apiStatus || ''} ${rawMsg}`)) {
    return new AiServiceError('invalid_request', 'Gemini API rejected the request payload.', 400, diagnostics);
  }

  if (status === 404 || /NOT_FOUND|model.*not found/i.test(`${apiStatus || ''} ${rawMsg}`)) {
    return new AiServiceError('model_unavailable', 'Gemini model not available.', 502, diagnostics);
  }

  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(`${apiStatus || ''} ${rawMsg}`)) {
    return new AiServiceError('rate_limited', 'Gemini API rate limit or quota exceeded.', 503, diagnostics);
  }

  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|fetch failed|network/i.test(`${causeCode} ${rawMsg}`)) {
    return new AiServiceError('gateway_unavailable', 'Could not reach Gemini API endpoint.', 503, diagnostics);
  }

  const clientStatus = status === 503 ? 503 : 502;
  return new AiServiceError(
    'upstream_error',
    `Gemini API returned an upstream error${status ? ` (HTTP ${status})` : ''}.`,
    clientStatus,
    diagnostics,
  );
}

function isRetryableTransientError(mapped: AiServiceError): boolean {
  if (mapped.code === 'gateway_unavailable') return true;
  if (mapped.code !== 'upstream_error') return false;
  const status = mapped.diagnostics?.upstreamStatus;
  return status === undefined || status === 500 || status === 502 || status === 503;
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

function estimatePayloadBytes(parts: GeminiPart[]): number {
  let total = 0;
  for (const part of parts) {
    if ('inlineData' in part) {
      total += part.inlineData.data.length;
    } else {
      total += Buffer.byteLength(part.text, 'utf8');
    }
  }
  return total;
}

async function generateGeminiJson<T>(options: {
  systemInstruction: string;
  parts: GeminiPart[];
  responseSchema: Record<string, unknown>;
  maxOutputTokens: number;
  timeoutMs: number;
}): Promise<T> {
  const cfg = getAiConfig();
  if (!cfg) {
    throw new AiServiceError('unconfigured', 'GEMINI_API_KEY is not configured.', 503, {
      model: GEMINI_MODEL,
    });
  }

  const ai = createGeminiClient(cfg.apiKey);
  const payloadBytes = estimatePayloadBytes(options.parts);
  const maxAttempts = 1 + MAX_TRANSIENT_RETRIES; // 1 initial + max 2 retries

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    let timedOutLocally = false;
    const timer = setTimeout(() => {
      timedOutLocally = true;
      controller.abort();
    }, options.timeoutMs);
    const attemptStart = Date.now();

    try {
      const response = await ai.models.generateContent({
        model: cfg.model,
        contents: { parts: options.parts },
        config: {
          systemInstruction: options.systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          maxOutputTokens: options.maxOutputTokens,
          responseMimeType: 'application/json',
          responseSchema: options.responseSchema,
          abortSignal: controller.signal,
        },
      });

      const text = (response.text || '').trim();
      if (!text) {
        throw new AiServiceError('invalid_ai_response', 'Gemini returned empty output.', 502, {
          model: cfg.model,
          attempt,
          elapsedMs: Date.now() - attemptStart,
          payloadBytes,
          detail: 'Empty response.text',
        });
      }
      return parseJsonFromAiText<T>(text);
    } catch (err) {
      const elapsedMs = Date.now() - attemptStart;
      const mapped = mapGeminiSdkError(err, {
        model: cfg.model,
        attempt,
        elapsedMs,
        payloadBytes,
        timedOutLocally,
      });

      if (attempt < maxAttempts && isRetryableTransientError(mapped)) {
        const expBackoff = 1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
        const retryAfterMs = mapped.diagnostics?.retryAfterSec
          ? Math.min(mapped.diagnostics.retryAfterSec * 1000, 10000)
          : 0;
        const backoffMs = Math.max(expBackoff, retryAfterMs);

        console.warn('[gemini] Transient error; retrying with backoff:', {
          code: mapped.code,
          upstreamStatus: mapped.diagnostics?.upstreamStatus,
          apiStatus: mapped.diagnostics?.apiStatus,
          attempt,
          nextRetryDelayMs: backoffMs,
          elapsedMs,
          payloadBytes,
        });
        await new Promise((r) => setTimeout(r, backoffMs));
        continue;
      }

      throw mapped;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new AiServiceError('upstream_error', 'Gemini API call failed.', 502, { model: cfg.model });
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
  const cfg = getAiConfig();
  if (!cfg) return null;

  const keyDigest = crypto
    .createHash('sha256')
    .update(cfg.apiKey.slice(0, 8))
    .update('|')
    .update(params.mimeType)
    .update('|')
    .update(params.expectedCategory)
    .update('|')
    .update(params.buffer)
    .digest('hex');

  return runDeduplicatedAiTask(`classify:${keyDigest}`, async () => {
    const allowedCats: DocumentCategory[] = [
      'domicile',
      'income',
      'marksheet',
      'fee_receipt',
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
      const cleanText = (params.extractedPdfText || '').trim();
      if (cleanText.length >= 80) {
        parts.push({
          text: `PDF Text:\n${cleanText.slice(0, 5000)}`,
        });
      } else if (params.buffer.length <= INLINE_PDF_MAX_BYTES) {
        parts.push({
          inlineData: {
            mimeType: 'application/pdf',
            data: params.buffer.toString('base64'),
          },
        });
      } else {
        const scannedPages = await extractPdfPagesAsVisionJpegs(params.buffer, 2, 'classify');
        if (scannedPages.length === 0) {
          return null;
        }
        for (const page of scannedPages) {
          parts.push({ inlineData: { mimeType: page.mimeType, data: page.base64 } });
        }
      }
    } else {
      const { base64, mimeType } = await preprocessImageForVision(params.buffer, 'classify');
      parts.push({
        inlineData: {
          mimeType,
          data: base64,
        },
      });
    }

    parts.push({
      text: [
        `Expected: "${params.expectedCategory}".`,
        `Pick ONE category: ${allowedCats.join(', ')}, unrelated, unknown.`,
        `Match a document category only if layout/headings/text clearly prove it.`,
        `For "passport_photo", require a clear head-and-shoulders portrait.`,
        `Classify random selfies, scenery, memes, or non-documents as "unrelated" (confidence >= 0.85).`,
        `Use "unknown" only if unreadable/blurry. Keep detectedSummary <= 10 words.`,
      ].join('\n'),
    });

    const parsed = await generateGeminiJson<{
      category?: unknown;
      confidence?: unknown;
      detectedSummary?: unknown;
    }>({
      systemInstruction:
        'FormBandhu document-type verification classifier. Never accept unrelated images. Output valid JSON only matching schema.',
      parts,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          confidence: { type: Type.NUMBER },
          detectedSummary: { type: Type.STRING },
        },
        required: ['category', 'confidence', 'detectedSummary'],
      },
      maxOutputTokens: 300,
      timeoutMs: 35000,
    });

    const category = typeof parsed.category === 'string' ? parsed.category.trim() : 'unknown';
    const confidenceNum = typeof parsed.confidence === 'number' ? parsed.confidence : Number(parsed.confidence);
    const confidence = Number.isFinite(confidenceNum) ? Math.max(0, Math.min(1, confidenceNum)) : 0;
    const detectedSummary = typeof parsed.detectedSummary === 'string' ? parsed.detectedSummary.trim().slice(0, 120) : '';

    return { category, confidence, detectedSummary };
  });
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
  const cfg = getAiConfig();
  if (!cfg) {
    throw new AiServiceError('unconfigured', 'GEMINI_API_KEY is not configured.', 503, {
      model: GEMINI_MODEL,
    });
  }

  const { fileBuffer, mimeType, fileName, extractedPdfText = '', manualText = '', formName = '', language } = params;
  const hash = crypto.createHash('sha256');
  hash.update(cfg.apiKey.slice(0, 8));
  hash.update('|');
  hash.update(language);
  hash.update('|');
  hash.update(mimeType || 'text');
  hash.update('|');
  hash.update(formName);
  hash.update('|');
  hash.update(manualText);
  if (fileBuffer) {
    hash.update('|');
    hash.update(fileBuffer);
  }
  const cacheKey = `physical:${hash.digest('hex')}`;

  return runDeduplicatedAiTask(cacheKey, async () => {
    const targetLanguageLabel =
      language === 'hi' ? 'Hindi (हिन्दी)' : language === 'mr' ? 'Marathi (मराठी)' : 'English';

    const parts: GeminiPart[] = [];
    let hasBinaryMedia = false;
    const cleanPdfText = extractedPdfText.trim();

    if (fileBuffer && mimeType) {
      if (mimeType === 'application/pdf') {
        if (cleanPdfText.length >= 120) {
          // Born-digital PDF: send compact extracted text only to avoid duplicating PDF + text input tokens
          hasBinaryMedia = false;
        } else if (fileBuffer.length <= INLINE_PDF_MAX_BYTES) {
          parts.push({
            inlineData: {
              mimeType: 'application/pdf',
              data: fileBuffer.toString('base64'),
            },
          });
          hasBinaryMedia = true;
        } else {
          // Oversized scanned PDF (> 4 MB): extract up to 3 compressed page JPEGs
          const scannedPages = await extractPdfPagesAsVisionJpegs(fileBuffer, 3, 'form');
          if (scannedPages.length === 0) {
            throw new AiServiceError(
              'invalid_ai_response',
              'Large scanned PDF had no extractable text or page images.',
              422,
              { model: GEMINI_MODEL, detail: 'No extractable text or raster pages in oversized PDF' },
            );
          }
          for (const page of scannedPages) {
            parts.push({ inlineData: { mimeType: page.mimeType, data: page.base64 } });
          }
          hasBinaryMedia = true;
        }
      } else {
        const { base64, mimeType: processedMime } = await preprocessImageForVision(fileBuffer, 'form');
        parts.push({
          inlineData: {
            mimeType: processedMime,
            data: base64,
          },
        });
        hasBinaryMedia = true;
      }
    }

    const promptText = [
      `Extract every visible field/box/checklist/signature/declaration in top-to-bottom order (${
        fileName ? `${mimeType}` : 'notes'
      }).`,
      formName ? `Form hint: "${formName}".` : '',
      cleanPdfText.length >= 30 ? `PDF text:\n"""\n${cleanPdfText.slice(0, 10000)}\n"""` : '',
      manualText.trim() ? `Notes:\n"""\n${manualText.trim().slice(0, 3000)}\n"""` : '',
      `Write formTitle, overallSummary, extractionConfidenceNote, fieldName, plainExplanation, syntheticExample in natural ${targetLanguageLabel}; keep printedInstruction faithful to printed label.`,
      `State what to write/tick and which document has the detail. Keep explanations concise (1-2 sentences).`,
      `Use synthetic Indian name examples like "Gaurav Mohit Surve" (never Western names).`,
      `Set uncertain=true if blurry/cropped/handwritten. Never invent rules, fees, or unreadable text.`,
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
        'FormBandhu paper-form reader. Extract visible form fields concisely without fabricating text or rules. Return valid JSON only matching schema.',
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
      maxOutputTokens: 2400,
      timeoutMs: hasBinaryMedia ? 90000 : 45000,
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

    if (cleanPdfText.length >= 30) {
      result.rawExtractedText = cleanPdfText.slice(0, 12000);
    }

    return result;
  });
}
