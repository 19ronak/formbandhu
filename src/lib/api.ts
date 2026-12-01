let memoryToken: string | null = null;

export function setMemoryToken(token: string | null): void {
  memoryToken = token;
}

function getActiveClientLanguage(): 'en' | 'hi' | 'mr' {
  if (typeof document !== 'undefined') {
    const docLang = document.documentElement.lang;
    if (docLang === 'hi' || docLang === 'mr' || docLang === 'en') {
      return docLang;
    }
  }
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem('formbandhu_language');
    if (stored === 'hi' || stored === 'mr' || stored === 'en') {
      return stored;
    }
  }
  return 'en';
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  const lang = getActiveClientLanguage();
  headers.set('X-Requested-With', 'FormBandhu');
  if (!headers.has('X-Language')) {
    headers.set('X-Language', lang);
  }
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    const fallbackUnexpected =
      lang === 'hi'
        ? 'सर्वर से अप्रत्याशित प्रतिक्रिया प्राप्त हुई।'
        : lang === 'mr'
          ? 'सर्व्हरकडून अनपेक्षित प्रतिसाद मिळाला.'
          : 'Unexpected server response.';
    parsed = { error: text || fallbackUnexpected };
  }

  if (!res.ok) {
    const fallbackFailed =
      lang === 'hi'
        ? `अनुरोध विफल रहा (${res.status})`
        : lang === 'mr'
          ? `विनंती अयशस्वी झाली (${res.status})`
          : `Request failed (${res.status})`;
    const err = new Error(
      typeof parsed.error === 'string' ? parsed.error : fallbackFailed,
    ) as Error & { status?: number; issues?: unknown[]; extractionAvailable?: boolean; errorCode?: string };
    err.status = res.status;
    if (Array.isArray(parsed.issues)) err.issues = parsed.issues;
    if (typeof parsed.extractionAvailable === 'boolean') {
      err.extractionAvailable = parsed.extractionAvailable;
    }
    if (typeof parsed.errorCode === 'string') {
      err.errorCode = parsed.errorCode;
    }
    throw err;
  }

  return parsed as T;
}
