import type {
  ConditionRule,
  DocumentRequirement,
  LanguageCode,
  LocalizedText,
  SemanticFieldType,
  ServiceTemplateSchema,
  UploadedDocumentRecord,
} from '../types/template.ts';

export function evaluateConditions(
  rules: ConditionRule[] | undefined,
  formData: Record<string, unknown>,
): boolean {
  if (!rules || rules.length === 0) return true;
  return rules.every((rule) => {
    const raw = formData[rule.field];
    switch (rule.operator) {
      case 'equals':
        return raw === rule.value;
      case 'notEquals':
        return raw !== rule.value;
      case 'includes':
        if (Array.isArray(raw)) return raw.includes(rule.value);
        if (typeof raw === 'string' && typeof rule.value === 'string') {
          return raw.includes(rule.value);
        }
        return false;
      case 'isTruthy':
        return Boolean(raw);
      default:
        return true;
    }
  });
}

export interface ClientValidationIssue {
  fieldId: string;
  sectionId: string;
  message: Record<LanguageCode, string>;
}

export interface DocumentChecklistIssue {
  requirementId: string;
  message: Record<LanguageCode, string>;
}

const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export function isValidVerhoeffAadhaar(raw: string): boolean {
  const digits = raw.replace(/[\s-]/g, '');
  if (!/^[2-9][0-9]{11}$/.test(digits)) return false;
  let c = 0;
  const reversed = digits.split('').reverse().map(Number);
  for (let i = 0; i < reversed.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][reversed[i]]];
  }
  return c === 0;
}

export function parseStrictDate(value: string): Date | null {
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function calculateCompletedAge(birthDate: Date, now: Date = new Date()): number {
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let age = todayUtc.getUTCFullYear() - birthDate.getUTCFullYear();
  const mDiff = todayUtc.getUTCMonth() - birthDate.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && todayUtc.getUTCDate() < birthDate.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export function hasDangerousScriptContent(value: string): boolean {
  if (value.includes('\0')) return true;
  return /<\s*\/?\s*(script|iframe|object|embed|svg|style|link|meta)\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|on(error|load|click|mouseover|focus)\s*=/i.test(
    value,
  );
}

export function isJunkOrSymbolSpam(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  // Must contain at least one Unicode letter or digit
  if (!/[\p{L}\p{N}]/u.test(trimmed)) return true;
  // Reject strings made overwhelmingly of symbols/punctuation
  const alnumCount = (trimmed.match(/[\p{L}\p{N}]/gu) || []).length;
  const nonSpaceCount = trimmed.replace(/\s+/g, '').length;
  if (nonSpaceCount >= 4 && alnumCount / nonSpaceCount < 0.4) return true;
  // Reject 5+ identical punctuation/symbol characters repeated consecutively
  if (/([^\p{L}\p{N}\s])\1{4,}/u.test(trimmed)) return true;
  return false;
}

const GIBBERISH_NAME_TOKENS = new Set([
  'asdf', 'asdfg', 'asdfgh', 'asdfghjkl', 'qwert', 'qwerty', 'qwertyuiop',
  'zxcv', 'zxcvb', 'zxcvbn', 'hjkl', 'jklm', 'test', 'testing', 'sample',
  'demo', 'none', 'null', 'undefined', 'unknown', 'fake', 'xyz', 'abc',
  'abcd', 'abcde', 'abcdef', 'aaaa', 'bbbb', 'xxxx', 'zzzz', 'name',
  'fullname', 'user', 'admin', 'na', 'nil',
]);

export function isValidPersonName(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 2 || trimmed.length > 100) return false;
  // Disallow digits and non-name symbols; allow Unicode letters (EN/Devanagari), combining marks, spaces, dots, hyphens, apostrophes
  if (!/^[\p{L}][\p{L}\p{M}\s.'-]*[\p{L}\p{M}.]$/u.test(trimmed) && !/^[\p{L}][\p{L}\p{M}]+$/u.test(trimmed)) {
    return false;
  }
  const letterCount = (trimmed.match(/\p{L}/gu) || []).length;
  if (letterCount < 2) return false;
  if (/(.)\1{3,}/u.test(trimmed)) return false;

  const words = trimmed.split(/\s+/).filter(Boolean);
  for (const rawWord of words) {
    const clean = rawWord.replace(/[.'-]/g, '');
    if (!clean) return false;
    const lower = clean.toLowerCase();
    if (GIBBERISH_NAME_TOKENS.has(lower)) return false;
    // Reject alternating 2-character cycle spam like ababab or xyxy
    if (/^([a-z\u0900-\u097f]{1,2})\1{2,}$/i.test(clean)) return false;
    // Heuristic for ASCII/Latin words >= 4 letters: must contain at least one vowel (a, e, i, o, u, y) and not 5+ consecutive consonants
    if (/^[a-z]+$/i.test(clean)) {
      if (clean.length >= 4 && !/[aeiouy]/i.test(clean)) return false;
      if (/[bcdfghjklmnpqrstvwxz]{5,}/i.test(clean)) return false;
    }
  }
  return true;
}

export function isValidIndianEmail(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 5 || trimmed.length > 150) return false;
  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(trimmed);
}

export function isValidIndianMobile(value: string): boolean {
  return /^[6-9][0-9]{9}$/.test(value.trim());
}

export function isValidPinCode(value: string): boolean {
  const trimmed = value.trim();
  if (!/^[1-9][0-9]{5}$/.test(trimmed)) return false;
  // Reject obvious fake uniform sequences like 111111, 222222, ..., 999999
  if (/^([1-9])\1{5}$/.test(trimmed)) return false;
  return true;
}

export function isValidPan(value: string): boolean {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value.trim().toUpperCase());
}

export function isValidIfsc(value: string): boolean {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value.trim().toUpperCase());
}

export function isValidBankAccount(value: string): boolean {
  return /^[0-9]{9,18}$/.test(value.trim());
}

export function maskSensitiveValue(
  fieldId: string,
  semanticType: SemanticFieldType | undefined,
  rawValue: unknown,
): string {
  if (rawValue === undefined || rawValue === null || rawValue === '') return '—';
  const str = String(rawValue).trim();
  if (!str) return '—';

  const type = semanticType || (
    fieldId.toLowerCase().includes('pan') ? 'pan'
      : fieldId.toLowerCase().includes('aadhaar') ? 'aadhaar'
        : fieldId.toLowerCase().includes('bank') ? 'bank_account'
          : undefined
  );

  if (type === 'pan' && str.length === 10) {
    return `${str.slice(0, 2)}*****${str.slice(7)}`;
  }
  if (type === 'aadhaar') {
    const digits = str.replace(/\D/g, '');
    if (digits.length === 12) return `XXXX XXXX ${digits.slice(8)}`;
  }
  if (type === 'bank_account' && str.length >= 9) {
    return `${'X'.repeat(Math.max(4, str.length - 4))}${str.slice(-4)}`;
  }
  return str;
}

export function validateTemplateForm(
  template: ServiceTemplateSchema,
  formData: Record<string, unknown>,
): ClientValidationIssue[] {
  const issues: ClientValidationIssue[] = [];

  for (const section of template.sections) {
    if (!evaluateConditions(section.showWhen, formData)) continue;

    for (const field of section.fields) {
      if (!evaluateConditions(field.showWhen, formData)) continue;
      const rules = field.validation;
      const value = formData[field.id];

      const isEmpty =
        value === undefined ||
        value === null ||
        (typeof value === 'string' && value.trim() === '') ||
        (Array.isArray(value) && value.length === 0) ||
        (field.type === 'checkbox' && Boolean(rules?.required) && value !== true);

      if (rules?.required && isEmpty) {
        issues.push({
          fieldId: field.id,
          sectionId: section.id,
          message: {
            en: `${field.label.en} is required.`,
            hi: `${field.label.hi} आवश्यक है।`,
            mr: `${field.label.mr} आवश्यक आहे.`,
          },
        });
        continue;
      }

      if (isEmpty) continue;

      // Enforce select / radio / multiselect allowlist even if validation object is sparse
      if ((field.type === 'select' || field.type === 'radio') && field.options && field.options.length > 0) {
        const validSet = new Set(field.options.map((o) => o.value));
        if (typeof value !== 'string' || !validSet.has(value)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message:
              field.id === 'gender'
                ? {
                    en: 'Please select a valid gender option from the allowed list (Female, Male, or Transgender / Other).',
                    hi: 'कृपया अनुमत सूची (महिला, पुरुष, या अन्य) में से एक मान्य लिंग चुनें।',
                    mr: 'कृपया अनुमत यादीतून (स्त्री, पुरुष, किंवा इतर) वैध लिंग निवडा.',
                  }
                : {
                    en: `Please choose a valid option for ${field.label.en}.`,
                    hi: `कृपया ${field.label.hi} के लिए एक मान्य विकल्प चुनें।`,
                    mr: `कृपया ${field.label.mr} साठी वैध पर्याय निवडा.`,
                  },
          });
          continue;
        }
      }

      if (field.type === 'multiselect' && field.options && field.options.length > 0) {
        const validSet = new Set(field.options.map((o) => o.value));
        if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !validSet.has(item))) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `One or more selected options for ${field.label.en} are invalid.`,
              hi: `${field.label.hi} के लिए चयनित विकल्प अमान्य हैं।`,
              mr: `${field.label.mr} साठी निवडलेले पर्याय अयोग्य आहेत.`,
            },
          });
          continue;
        }
      }

      // Universal script/XSS payload check for strings
      if (typeof value === 'string' && hasDangerousScriptContent(value)) {
        issues.push({
          fieldId: field.id,
          sectionId: section.id,
          message: {
            en: `${field.label.en} contains unsupported HTML or script characters.`,
            hi: `${field.label.hi} में अमान्य HTML या स्क्रिप्ट अक्षर हैं।`,
            mr: `${field.label.mr} मध्ये अयोग्य HTML किंवा स्क्रिप्ट अक्षरे आहेत.`,
          },
        });
        continue;
      }

      // Email check
      if ((field.type === 'email' || rules?.semanticType === 'email') && typeof value === 'string') {
        if (!isValidIndianEmail(value)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'Please enter a valid email address (e.g. name@example.com).',
              hi: 'कृपया वैध ईमेल पता दर्ज करें (उदा. name@example.com)।',
              mr: 'कृपया वैध ईमेल पत्ता टाका (उदा. name@example.com).',
            },
          });
          continue;
        }
      }

      // Date / DOB check
      if (field.type === 'date' || rules?.semanticType === 'dob') {
        if (typeof value !== 'string') {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'Please enter a valid date (YYYY-MM-DD).',
              hi: 'कृपया वैध तिथि दर्ज करें।',
              mr: 'कृपया वैध तारीख निवडा.',
            },
          });
          continue;
        }
        const parsedDate = parseStrictDate(value);
        if (!parsedDate) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'Please enter a real calendar date (YYYY-MM-DD).',
              hi: 'कृपया एक सही कैलेंडर तिथि दर्ज करें।',
              mr: 'कृपया अचूक कॅलेंडर तारीख निवडा.',
            },
          });
          continue;
        }
        const today = new Date();
        const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
        if ((rules?.notFuture || rules?.semanticType === 'dob') && parsedDate.getTime() > todayUtc.getTime()) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} cannot be in the future.`,
              hi: `${field.label.hi} भविष्य की तिथि नहीं हो सकती।`,
              mr: `${field.label.mr} भविष्यातील तारीख असू शकत नाही.`,
            },
          });
          continue;
        }
        if (rules?.minAge !== undefined || rules?.maxAge !== undefined) {
          const age = calculateCompletedAge(parsedDate, today);
          if (rules.minAge !== undefined && age < rules.minAge) {
            issues.push({
              fieldId: field.id,
              sectionId: section.id,
              message: {
                en: `Applicant must be at least ${rules.minAge} years old for this form.`,
                hi: `इस फ़ॉर्म के लिए आवेदक की आयु कम से कम ${rules.minAge} वर्ष होनी चाहिए।`,
                mr: `या अर्जासाठी अर्जदाराचे वय किमान ${rules.minAge} वर्षे असणे आवश्यक आहे.`,
              },
            });
            continue;
          }
          if (rules.maxAge !== undefined && age > rules.maxAge) {
            issues.push({
              fieldId: field.id,
              sectionId: section.id,
              message: {
                en: `Age derived from Date of Birth cannot exceed ${rules.maxAge} years.`,
                hi: `जन्म तिथि से गणना की गई आयु ${rules.maxAge} वर्ष से अधिक नहीं हो सकती।`,
                mr: `जन्मतारखेनुसार वय ${rules.maxAge} वर्षांपेक्षा जास्त नसावे.`,
              },
            });
            continue;
          }
        }
      }

      // Number check
      if (field.type === 'number') {
        const rawStr = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
        if (!/^-?\d+(\.\d+)?$/.test(rawStr)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} must be a valid number.`,
              hi: `${field.label.hi} एक वैध संख्या होनी चाहिए।`,
              mr: `${field.label.mr} वैध संख्या असणे आवश्यक आहे.`,
            },
          });
          continue;
        }
        const num = Number(rawStr);
        if (!Number.isFinite(num)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} must be a valid number.`,
              hi: `${field.label.hi} एक वैध संख्या होनी चाहिए।`,
              mr: `${field.label.mr} वैध संख्या असणे आवश्यक आहे.`,
            },
          });
          continue;
        }
        if (num < 0) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} cannot be negative.`,
              hi: `${field.label.hi} ऋणात्मक नहीं हो सकता।`,
              mr: `${field.label.mr} ऋण संख्या असू शकत नाही.`,
            },
          });
          continue;
        }
        if (rules?.integerOnly && !Number.isInteger(num)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} must be a whole number (no decimals).`,
              hi: `${field.label.hi} एक पूर्ण संख्या होनी चाहिए (दशमलव नहीं)।`,
              mr: `${field.label.mr} पूर्ण संख्या असावी (दशांश चिन्ह नको).`,
            },
          });
          continue;
        }
        if (rules?.min !== undefined && num < rules.min) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} must be at least ${rules.min}.`,
              hi: `${field.label.hi} कम से कम ${rules.min} होना चाहिए।`,
              mr: `${field.label.mr} किमान ${rules.min} असावे.`,
            },
          });
          continue;
        }
        if (rules?.max !== undefined && num > rules.max) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} must not exceed ${rules.max}.`,
              hi: `${field.label.hi} ${rules.max} से अधिक नहीं होना चाहिए।`,
              mr: `${field.label.mr} ${rules.max} पेक्षा जास्त नसावे.`,
            },
          });
          continue;
        }
      }

      // String-specific semantic & length rules
      if (typeof value === 'string') {
        const trimmed = value.trim();

        if (rules?.minLength !== undefined && trimmed.length < rules.minLength) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} must be at least ${rules.minLength} characters.`,
              hi: `${field.label.hi} में कम से कम ${rules.minLength} अक्षर होने चाहिए।`,
              mr: `${field.label.mr} किमान ${rules.minLength} अक्षरांचे असावे.`,
            },
          });
          continue;
        }
        if (rules?.maxLength !== undefined && trimmed.length > rules.maxLength) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `${field.label.en} must be at most ${rules.maxLength} characters.`,
              hi: `${field.label.hi} अधिकतम ${rules.maxLength} अक्षरों का हो सकता है।`,
              mr: `${field.label.mr} कमाल ${rules.maxLength} अक्षरांचे असावे.`,
            },
          });
          continue;
        }

        const sem = rules?.semanticType;
        if (sem === 'name' && !isValidPersonName(trimmed)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'Full name must contain valid letters only (no numbers or random symbols).',
              hi: 'पूरे नाम में केवल वैध अक्षर होने चाहिए (अंक या अनावश्यक चिह्न नहीं)।',
              mr: 'पूर्ण नावामध्ये फक्त वैध अक्षरे असावीत (अंक किंवा चुकीची चिन्हे नकोत).',
            },
          });
          continue;
        }
        if ((sem === 'phone' || field.type === 'tel') && !isValidIndianMobile(trimmed)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
              hi: '6, 7, 8 या 9 से शुरू होने वाला 10 अंकों का वैध भारतीय मोबाइल नंबर दर्ज करें।',
              mr: '6, 7, 8 किंवा 9 ने सुरू होणारा 10 अंकी वैध भारतीय मोबाईल क्रमांक टाका.',
            },
          });
          continue;
        }
        if (sem === 'pincode' && !isValidPinCode(trimmed)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'PIN code must be a valid 6-digit Indian postal code (cannot start with 0).',
              hi: 'पिन कोड 6 अंकों का वैध भारतीय डाक कोड होना चाहिए (0 से शुरू नहीं)।',
              mr: 'पिन कोड 6 अंकी वैध भारतीय टपाल कोड असावा (0 ने सुरू न होणारा).',
            },
          });
          continue;
        }
        if (sem === 'pan' && !isValidPan(trimmed)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'PAN format must be 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F).',
              hi: 'पैन का प्रारूप 5 अक्षर, 4 अंक, 1 अक्षर होना चाहिए (उदा. ABCDE1234F)।',
              mr: 'पॅनचे स्वरूप 5 अक्षरे, 4 अंक, 1 अक्षर असे असावे (उदा. ABCDE1234F).',
            },
          });
          continue;
        }
        if (sem === 'ifsc' && !isValidIfsc(trimmed)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'IFSC code must be 11 characters: 4 letters, 0, then 6 alphanumeric characters (e.g. SBIN0001234).',
              hi: 'IFSC कोड 11 अक्षरों का होना चाहिए (उदा. SBIN0001234)।',
              mr: 'IFSC कोड 11 अक्षरांचा असावा (उदा. SBIN0001234).',
            },
          });
          continue;
        }
        if (sem === 'aadhaar' && !isValidVerhoeffAadhaar(trimmed)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'Aadhaar must be a valid 12-digit number passing Verhoeff checksum (use synthetic demo numbers only).',
              hi: 'आधार संख्या 12 अंकों की वैध संख्या होनी चाहिए।',
              mr: 'आधार क्रमांक 12 अंकी वैध संख्या असावी.',
            },
          });
          continue;
        }
        if (sem === 'bank_account' && !isValidBankAccount(trimmed)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: 'Bank account number must contain 9 to 18 digits only.',
              hi: 'बैंक खाता संख्या में केवल 9 से 18 अंक होने चाहिए।',
              mr: 'बँक खाते क्रमांकात फक्त 9 ते 18 अंक असावेत.',
            },
          });
          continue;
        }
        if (
          (sem === 'clean_text' || field.type === 'text' || field.type === 'textarea' || field.type === 'address') &&
          isJunkOrSymbolSpam(trimmed)
        ) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: {
              en: `Please enter meaningful text for ${field.label.en} (random symbols are not accepted).`,
              hi: `कृपया ${field.label.hi} के लिए सही जानकारी दर्ज करें।`,
              mr: `कृपया ${field.label.mr} साठी योग्य मजकूर टाका (चुकीची चिन्हे स्वीकारली जात नाहीत).`,
            },
          });
          continue;
        }

        if (rules?.pattern && !new RegExp(rules.pattern).test(trimmed)) {
          issues.push({
            fieldId: field.id,
            sectionId: section.id,
            message: rules.patternMessage ?? {
              en: `${field.label.en} format is invalid.`,
              hi: `${field.label.hi} का प्रारूप अमान्य है।`,
              mr: `${field.label.mr} चे स्वरूप अयोग्य आहे.`,
            },
          });
        }
      }
    }
  }

  // Contextual & Cross-Field Validation Rules
  const issueFields = new Set(issues.map((i) => i.fieldId));

  // 1. DOB <-> Age consistency (when both fields exist and are valid individually)
  if (typeof formData.dob === 'string' && formData.age !== undefined && formData.age !== '') {
    const dobDate = parseStrictDate(formData.dob);
    const numAge = Number(formData.age);
    if (dobDate && Number.isFinite(numAge) && !issueFields.has('dob') && !issueFields.has('age')) {
      const expectedAge = calculateCompletedAge(dobDate);
      if (Math.floor(numAge) !== expectedAge) {
        issues.push({
          fieldId: 'age',
          sectionId: 'certificate-basics',
          message: {
            en: `Completed Age (${Math.floor(numAge)}) does not match Date of Birth (expected ${expectedAge} years).`,
            hi: `दर्ज आयु (${Math.floor(numAge)}) जन्म तिथि से मेल नहीं खाती (अपेक्षित: ${expectedAge} वर्ष)।`,
            mr: `टाकलेले वय (${Math.floor(numAge)}) जन्मतारखेशी जुळत नाही (अपेक्षित वय: ${expectedAge} वर्षे).`,
          },
        });
      }
    }
  }

  // 2. Years in Maharashtra <= Age
  if (formData.yearsInMaharashtra !== undefined && formData.age !== undefined) {
    const yrs = Number(formData.yearsInMaharashtra);
    const numAge = Number(formData.age);
    if (Number.isFinite(yrs) && Number.isFinite(numAge) && yrs > numAge) {
      issues.push({
        fieldId: 'yearsInMaharashtra',
        sectionId: 'certificate-basics',
        message: {
          en: 'Years of residence in Maharashtra cannot exceed your completed age.',
          hi: 'महाराष्ट्र में निवास के वर्ष आपकी आयु से अधिक नहीं हो सकते।',
          mr: 'महाराष्ट्रातील वास्तव्याची वर्षे तुमच्या वयापेक्षा जास्त असू शकत नाहीत.',
        },
      });
    }
  }

  // 3. College Admission cross-field rules
  if (template.id === 'maharashtra-college-admission') {
    if (formData.admissionRoute === 'direct_second_year' && formData.qualifyingExam && formData.qualifyingExam !== 'diploma') {
      issues.push({
        fieldId: 'qualifyingExam',
        sectionId: 'academic-background',
        message: {
          en: 'Direct Second-Year Lateral Entry requires a recognised Diploma as the qualifying examination.',
          hi: 'डायरेक्ट सेकंड ईयर प्रवेश के लिए योग्यता परीक्षा के रूप में डिप्लोमा आवश्यक है।',
          mr: 'थेट द्वितीय वर्ष प्रवेशासाठी पात्रता परीक्षा म्हणून मान्यताप्राप्त डिप्लोमा आवश्यक आहे.',
        },
      });
    }

    if (typeof formData.dob === 'string' && formData.passingYear !== undefined && formData.passingYear !== '') {
      const dobDate = parseStrictDate(formData.dob);
      const passYr = Number(formData.passingYear);
      if (dobDate && Number.isFinite(passYr) && !issueFields.has('dob') && !issueFields.has('passingYear')) {
        const minPassingYear = dobDate.getUTCFullYear() + 13;
        if (passYr < minPassingYear) {
          issues.push({
            fieldId: 'passingYear',
            sectionId: 'academic-background',
            message: {
              en: `Passing year (${passYr}) is inconsistent with your Date of Birth (must be ${minPassingYear} or later).`,
              hi: `उत्तीर्ण वर्ष (${passYr}) जन्म तिथि के अनुरूप नहीं है।`,
              mr: `उत्तीर्ण वर्ष (${passYr}) जन्मतारखेशी सुसंगत नाही.`,
            },
          });
        }
      }
    }

    if (
      typeof formData.preferredInstitution1 === 'string' &&
      typeof formData.preferredInstitution2 === 'string' &&
      formData.preferredInstitution1.trim() !== '' &&
      formData.preferredInstitution2.trim() !== '' &&
      formData.preferredInstitution1.trim().toLowerCase() === formData.preferredInstitution2.trim().toLowerCase()
    ) {
      issues.push({
        fieldId: 'preferredInstitution2',
        sectionId: 'entrance-preferences',
        message: {
          en: 'Second Preference Institution should be different from First Preference Institution.',
          hi: 'द्वितीय वरीयता संस्थान प्रथम वरीयता से भिन्न होना चाहिए।',
          mr: 'द्वितीय पसंतीचे महाविद्यालय प्रथम पसंतीपेक्षा वेगळे असावे.',
        },
      });
    }
  }

  return issues;
}

export interface ResolvedDocumentSlot {
  slotId: string;
  parentRequirementId: string;
  name: LocalizedText;
  whyRequired: LocalizedText;
  officialReference: LocalizedText;
  acceptedTypes: ('pdf' | 'jpg' | 'png')[];
  maxSizeMb: number;
  maxFiles: number;
  docCategory?: DocumentRequirement['docCategory'];
  required: boolean;
}

const COMBINED_DOC_KEYWORD_PATTERNS: Array<{ rx: RegExp; category?: DocumentRequirement['docCategory'] }> = [
  { rx: /\bmarksheet\b|\bmark\s*sheet\b|\bgrade\s*card\b/i, category: 'marksheet' },
  { rx: /\bfee\s*receipt\b/i, category: 'fee_receipt' },
  { rx: /\badmission\s*(?:letter|receipt|slip)\b/i, category: 'fee_receipt' },
  { rx: /\bdomicile\s*(?:certificate)?\b/i, category: 'domicile' },
  { rx: /\bincome\s*(?:certificate)?\b/i, category: 'income' },
  { rx: /\bhostel\s*(?:certificate|receipt)\b/i, category: 'hostel' },
  { rx: /\b(?:disability|udid)\s*(?:certificate|card)\b/i, category: 'disability' },
  { rx: /\b(?:leaving|transfer)\s*certificate\b/i, category: 'leaving_certificate' },
  { rx: /\bcet\b.*\b(?:score|card|mark)\b/i, category: 'cet_scorecard' },
  { rx: /\bpan\s*card\b/i, category: 'pan' },
  { rx: /\baadhaar\s*(?:card)?\b/i, category: 'aadhaar' },
  { rx: /\bpassport\s*(?:size)?\s*photo(?:graph)?\b/i, category: 'passport_photo' },
  { rx: /\b(?:address|residence)\s*proof\b|\butility\s*bill\b/i, category: 'residence_proof' },
  { rx: /\bcaste\s*(?:certificate|validity)\b/i },
  { rx: /\bnon[-\s]?creamy\s*layer\b/i },
  { rx: /\bsignature\b/i },
  { rx: /\bbonafide\s*(?:certificate)?\b/i },
];

function stripOuterParentheticalSuffix(raw: string): string {
  return raw.replace(/\s*\((?:synthetic\s*sample|optional\s*sample|optional|required)\)\s*$/i, '').trim();
}

function inferCombinedDocSegments(nameEn: string): Array<{ label: string; category?: DocumentRequirement['docCategory'] }> | null {
  const cleaned = stripOuterParentheticalSuffix(nameEn);
  // Protect parenthetical slash alternatives like "Qualifying Exam Marksheet (HSC / Diploma / Graduation)"
  const withoutParens = cleaned.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/(?:\s+&\s+|\s+\+\s+|\s+and\s+|,\s+)/i.test(withoutParens)) {
    return null;
  }

  // Replace parentheticals with placeholder tokens before splitting, then restore inside segments
  const placeholders: string[] = [];
  const tokenized = cleaned.replace(/\([^)]*\)/g, (m) => {
    const idx = placeholders.push(m) - 1;
    return `__PAREN_${idx}__`;
  });

  const rawParts = tokenized
    .split(/\s*(?:&|\+|,|\band\b)\s*/i)
    .map((part) => part.replace(/__PAREN_(\d+)__/g, (_, i) => placeholders[Number(i)] || '').trim())
    .filter((part) => part.length >= 3);

  if (rawParts.length < 2) return null;

  const matchedParts: Array<{ label: string; category?: DocumentRequirement['docCategory'] }> = [];
  for (const part of rawParts) {
    const hit = COMBINED_DOC_KEYWORD_PATTERNS.find((p) => p.rx.test(part));
    if (!hit) {
      // One segment is not an independent document (e.g. "Age, Nationality & Domicile Certificate Prep") -> do not split
      return null;
    }
    matchedParts.push({ label: part, category: hit.category });
  }

  return matchedParts.length >= 2 ? matchedParts : null;
}

export function resolveDocumentSlots(reqItem: DocumentRequirement): ResolvedDocumentSlot[] {
  if (Array.isArray(reqItem.subDocuments) && reqItem.subDocuments.length > 0) {
    if (reqItem.subDocuments.length === 1) {
      const sub = reqItem.subDocuments[0];
      return [
        {
          slotId: sub.id === reqItem.id ? reqItem.id : `${reqItem.id}__${sub.id}`,
          parentRequirementId: reqItem.id,
          name: sub.name,
          whyRequired: sub.whyRequired || reqItem.whyRequired,
          officialReference: reqItem.officialReference,
          acceptedTypes: sub.acceptedTypes || reqItem.acceptedTypes,
          maxSizeMb: sub.maxSizeMb ?? reqItem.maxSizeMb,
          maxFiles: 1,
          docCategory: sub.docCategory ?? reqItem.docCategory,
          required: sub.required ?? reqItem.required,
        },
      ];
    }

    return reqItem.subDocuments.map((sub) => ({
      slotId: `${reqItem.id}__${sub.id}`,
      parentRequirementId: reqItem.id,
      name: sub.name,
      whyRequired: sub.whyRequired || reqItem.whyRequired,
      officialReference: reqItem.officialReference,
      acceptedTypes: sub.acceptedTypes || reqItem.acceptedTypes,
      maxSizeMb: sub.maxSizeMb ?? reqItem.maxSizeMb,
      maxFiles: 1,
      docCategory: sub.docCategory ?? reqItem.docCategory,
      required: sub.required ?? reqItem.required,
    }));
  }

  const inferred = inferCombinedDocSegments(reqItem.name.en);
  if (inferred && inferred.length >= 2) {
    const hiParts = reqItem.name.hi.split(/\s*(?:एवं|और|&|\+|,)\s*/).map((s) => s.trim()).filter(Boolean);
    const mrParts = reqItem.name.mr.split(/\s*(?:आणि|व|&|\+|,)\s*/).map((s) => s.trim()).filter(Boolean);
    return inferred.map((seg, idx) => ({
      slotId: `${reqItem.id}__part${idx + 1}`,
      parentRequirementId: reqItem.id,
      name: {
        en: seg.label,
        hi: hiParts.length === inferred.length ? hiParts[idx] : `${reqItem.name.hi} (${idx + 1})`,
        mr: mrParts.length === inferred.length ? mrParts[idx] : `${reqItem.name.mr} (${idx + 1})`,
      },
      whyRequired: reqItem.whyRequired,
      officialReference: reqItem.officialReference,
      acceptedTypes: reqItem.acceptedTypes,
      maxSizeMb: reqItem.maxSizeMb,
      maxFiles: 1,
      docCategory: seg.category ?? reqItem.docCategory,
      required: reqItem.required,
    }));
  }

  return [
    {
      slotId: reqItem.id,
      parentRequirementId: reqItem.id,
      name: reqItem.name,
      whyRequired: reqItem.whyRequired,
      officialReference: reqItem.officialReference,
      acceptedTypes: reqItem.acceptedTypes,
      maxSizeMb: reqItem.maxSizeMb,
      maxFiles: reqItem.maxFiles ?? 1,
      docCategory: reqItem.docCategory,
      required: reqItem.required,
    },
  ];
}

export function getVisibleDocumentRequirements(
  template: ServiceTemplateSchema,
  formData: Record<string, unknown>,
): DocumentRequirement[] {
  return template.documentChecklist.filter((doc) => evaluateConditions(doc.showWhen, formData));
}

export function findDocumentSlotByRequirementId(
  template: ServiceTemplateSchema,
  formData: Record<string, unknown>,
  targetRequirementId: string,
): { requirement: DocumentRequirement; slot: ResolvedDocumentSlot; slotsInRequirement: number } | null {
  const visibleReqs = getVisibleDocumentRequirements(template, formData);
  for (const reqItem of visibleReqs) {
    const slots = resolveDocumentSlots(reqItem);
    const matched = slots.find((s) => s.slotId === targetRequirementId);
    if (matched) {
      return { requirement: reqItem, slot: matched, slotsInRequirement: slots.length };
    }
  }
  return null;
}

export function validateRequiredDocuments(
  template: ServiceTemplateSchema,
  formData: Record<string, unknown>,
  uploadedDocuments: Pick<UploadedDocumentRecord, 'requirementId'>[],
): DocumentChecklistIssue[] {
  const visibleReqs = getVisibleDocumentRequirements(template, formData);
  const uploadedByReq = new Set(uploadedDocuments.map((d) => d.requirementId));
  const missing: DocumentChecklistIssue[] = [];

  for (const reqItem of visibleReqs) {
    const slots = resolveDocumentSlots(reqItem);
    for (const slot of slots) {
      if (slot.required && !uploadedByReq.has(slot.slotId)) {
        missing.push({
          requirementId: slot.slotId,
          message: {
            en: `Required document missing: ${slot.name.en}`,
            hi: `आवश्यक दस्तावेज़ अपलोड नहीं किया गया: ${slot.name.hi}`,
            mr: `आवश्यक कागदपत्र अपलोड केलेले नाही: ${slot.name.mr}`,
          },
        });
      }
    }
  }
  return missing;
}
