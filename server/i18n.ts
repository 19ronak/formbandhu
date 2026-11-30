import type { Request } from 'express';
import type { LanguageCode } from '../src/types/template.ts';

export function normalizeLanguage(raw: unknown): LanguageCode {
  if (raw === 'hi' || raw === 'mr') return raw;
  return 'en';
}

export function getRequestLang(req: Request, fallback: LanguageCode = 'en'): LanguageCode {
  const headerLang = req.headers['x-language'];
  if (typeof headerLang === 'string') {
    const clean = headerLang.trim().toLowerCase();
    if (clean === 'hi' || clean === 'mr' || clean === 'en') return clean;
  }
  const bodyLang = (req.body as Record<string, unknown> | undefined)?.language;
  if (bodyLang === 'hi' || bodyLang === 'mr' || bodyLang === 'en') {
    return bodyLang;
  }
  return fallback;
}

type LocalizedRecord = Record<LanguageCode, string>;

export function pickMsg(msg: LocalizedRecord, lang: LanguageCode): string {
  return msg[lang] || msg.en;
}

export const SERVER_MESSAGES = {
  authRequiredFields: {
    en: 'Full name, email, and password are required.',
    hi: 'पूरा नाम, ईमेल और पासवर्ड आवश्यक हैं।',
    mr: 'पूर्ण नाव, ईमेल आणि पासवर्ड आवश्यक आहेत.',
  },
  authLoginRequired: {
    en: 'Email and password are required.',
    hi: 'ईमेल और पासवर्ड आवश्यक हैं।',
    mr: 'ईमेल आणि पासवर्ड आवश्यक आहेत.',
  },
  invalidEmail: {
    en: 'Please provide a valid email address.',
    hi: 'कृपया वैध ईमेल पता दर्ज करें।',
    mr: 'कृपया वैध ईमेल पत्ता टाका.',
  },
  invalidName: {
    en: 'Full name must be a real name using valid letters only (2–100 characters, no numbers or random characters).',
    hi: 'पूरा नाम केवल वैध अक्षरों वाला वास्तविक नाम होना चाहिए (2–100 अक्षर, अंक या अनावश्यक चिह्न नहीं)।',
    mr: 'पूर्ण नाव हे केवळ वैध अक्षरांचे खरे नाव असावे (2–100 अक्षरे, अंक किंवा चुकीची चिन्हे नकोत).',
  },
  passwordTooShort: {
    en: 'Password must be at least 8 characters long.',
    hi: 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।',
    mr: 'पासवर्ड किमान 8 अक्षरांचा असणे आवश्यक आहे.',
  },
  emailExists: {
    en: 'An account with this email already exists.',
    hi: 'इस ईमेल पते से पहले से एक खाता मौजूद है।',
    mr: 'या ईमेल पत्त्यावर आधीच खाते अस्तित्वात आहे.',
  },
  invalidCredentials: {
    en: 'Invalid email or password.',
    hi: 'अमान्य ईमेल या पासवर्ड।',
    mr: 'चुकीचा ईमेल किंवा पासवर्ड.',
  },
  demoUnavailable: {
    en: 'Demo applicant account is unavailable.',
    hi: 'नमुना आवेदक खाता उपलब्ध नहीं है।',
    mr: 'नमुना अर्जदार खाते उपलब्ध नाही.',
  },
  demoResetForbidden: {
    en: 'Only the synthetic demonstration account can use demo reset.',
    hi: 'केवल नमुना अभ्यास खाता ही डेटा रीसेट का उपयोग कर सकता है।',
    mr: 'केवळ नमुना सराव खातेच डेटा रीसेट वापरू शकते.',
  },
  demoResetDone: {
    en: 'Demo records reset to clean synthetic state.',
    hi: 'नमुना रिकॉर्ड स्वच्छ प्रारंभिक स्थिति में रीसेट कर दिए गए हैं।',
    mr: 'नमुना नोंदी मूळ स्थितीत रीसेट केल्या आहेत.',
  },
  passwordChangeRequired: {
    en: 'Current password and new password are required.',
    hi: 'वर्तमान पासवर्ड और नया पासवर्ड आवश्यक हैं।',
    mr: 'सध्याचा पासवर्ड आणि नवीन पासवर्ड आवश्यक आहेत.',
  },
  demoPasswordLocked: {
    en: 'The shared demo account password cannot be changed.',
    hi: 'साझा नमुना खाते का पासवर्ड बदला नहीं जा सकता।',
    mr: 'सामायिक नमुना खात्याचा पासवर्ड बदलता येत नाही.',
  },
  newPasswordLength: {
    en: 'New password must be 8–128 characters.',
    hi: 'नया पासवर्ड 8–128 अक्षरों का होना चाहिए।',
    mr: 'नवीन पासवर्ड 8–128 अक्षरांचा असावा.',
  },
  currentPasswordWrong: {
    en: 'Current password is incorrect.',
    hi: 'वर्तमान पासवर्ड गलत है।',
    mr: 'सध्याचा पासवर्ड चुकीचा आहे.',
  },
  forgotNotice: {
    en: 'If an account exists for that email, a password reset token was recorded. Outbound email delivery (SMTP) is not attached in this prototype, so password reset links cannot be emailed automatically.',
    hi: 'यदि इस ईमेल से कोई खाता जुड़ा है, तो रीसेट टोकन दर्ज कर लिया गया है। इस प्रोटोटाइप में स्वचालित ईमेल सेवा (SMTP) सक्रिय नहीं है।',
    mr: 'या ईमेलवर खाते असल्यास रीसेट टोकन नोंदवले गेले आहे. या प्रोटोटाइपमध्ये ईमेल पाठवण्याची सुविधा (SMTP) जोडलेली नाही.',
  },
  demoDeleteForbidden: {
    en: 'Shared demo account cannot be deleted. Use Reset Sample Data instead.',
    hi: 'साझा नमुना खाता हटाया नहीं जा सकता। इसके बजाय नमुना डेटा रीसेट करें।',
    mr: 'सामायिक नमुना खाते हटवता येत नाही. त्याऐवजी नमुना माहिती रीसेट करा.',
  },
  appNotFound: {
    en: 'Application not found.',
    hi: 'आवेदन नहीं मिला।',
    mr: 'अर्ज सापडला नाही.',
  },
  templateMissing: {
    en: 'Referenced form template could not be loaded.',
    hi: 'संदर्भित फ़ॉर्म टेम्पलेट लोड नहीं हो सका।',
    mr: 'संदर्भित फॉर्म टेम्पलेट लोड होऊ शकले नाही.',
  },
  appValidationFailed: {
    en: 'Application has validation errors that must be resolved before continuing.',
    hi: 'आगे बढ़ने से पहले आवेदन की त्रुटियों को सुधारना आवश्यक है।',
    mr: 'पुढे जाण्यापूर्वी अर्जातील त्रुटी दुरुस्त करणे आवश्यक आहे.',
  },
  fileExceeds5Mb: {
    en: 'File exceeds the 5 MB limit.',
    hi: 'फ़ाइल 5 MB की अधिकतम सीमा से अधिक है।',
    mr: 'फाइल 5 MB कमाल मर्यादेपेक्षा मोठी आहे.',
  },
  fileExceeds15Mb: {
    en: 'File upload failed or exceeded 15 MB limit.',
    hi: 'फ़ाइल अपलोड विफल रहा या 15 MB की सीमा से अधिक है।',
    mr: 'फाइल अपलोड अयशस्वी झाले किंवा 15 MB मर्यादेपेक्षा मोठी आहे.',
  },
  invalidUploadReq: {
    en: 'Invalid file upload request.',
    hi: 'अमान्य फ़ाइल अपलोड अनुरोध।',
    mr: 'अयोग्य फाइल अपलोड विनंती.',
  },
  docAndReqRequired: {
    en: 'Document file and requirement ID are required.',
    hi: 'दस्तावेज़ फ़ाइल और आवश्यकता आईडी आवश्यक हैं।',
    mr: 'कागदपत्र फाइल आणि आवश्यकता आयडी आवश्यक आहेत.',
  },
  docNotFound: {
    en: 'Document not found or access denied.',
    hi: 'दस्तावेज़ नहीं मिला या अनुमति अस्वीकृत है।',
    mr: 'कागदपत्र सापडले नाही किंवा परवानगी नाकारली आहे.',
  },
  docStorageMissing: {
    en: 'Document file missing on storage.',
    hi: 'संग्रहण में दस्तावेज़ फ़ाइल उपलब्ध नहीं है।',
    mr: 'स्टोरेजमध्ये कागदपत्र फाइल सापडली नाही.',
  },
  invalidStoragePath: {
    en: 'Invalid storage path.',
    hi: 'अमान्य संग्रहण पथ।',
    mr: 'अयोग्य स्टोरेज मार्ग.',
  },
  transferNotFound: {
    en: 'Pending submission code not found.',
    hi: 'लंबित सबमिशन कोड नहीं मिला।',
    mr: 'प्रलंबित सबमिशन कोड सापडला नाही.',
  },
  codeRequired: {
    en: 'Please enter the generated code to view your details and receipt.',
    hi: 'विवरण और रसीद देखने के लिए कृपया जनरेट किया गया कोड दर्ज करें।',
    mr: 'तपशील आणि पावती पाहण्यासाठी कृपया तयार झालेला कोड टाका.',
  },
  codeNotMatched: {
    en: 'That code does not match this application. Please paste the code generated above.',
    hi: 'यह कोड इस आवेदन से मेल नहीं खाता। कृपया ऊपर जनरेट किया गया कोड पेस्ट करें।',
    mr: 'हा कोड या अर्जाशी जुळत नाही. कृपया वर तयार झालेला कोड पेस्ट करा.',
  },
  codeRevoked: {
    en: 'This code was revoked. Please generate a new code above.',
    hi: 'यह कोड रद्द कर दिया गया था। कृपया ऊपर एक नया कोड बनाएँ।',
    mr: 'हा कोड रद्द केला गेला होता. कृपया वर नवीन कोड तयार करा.',
  },
  codeExpired: {
    en: 'This code expired. Please generate a fresh code above.',
    hi: 'यह कोड समाप्त हो गया है। कृपया ऊपर एक नया कोड बनाएँ।',
    mr: 'या कोडची मुदत संपली आहे. कृपया वर नवीन कोड तयार करा.',
  },
  physicalNeedInput: {
    en: 'Upload a printed form image/PDF or enter field text manually.',
    hi: 'कृपया छपे हुए फ़ॉर्म की फ़ोटो/PDF अपलोड करें या फ़ील्ड का पाठ लिखें।',
    mr: 'कृपया छापील फॉर्मचा फोटो/PDF अपलोड करा किंवा मजकूर टाका.',
  },
  physicalUnsafeNotes: {
    en: 'Manual notes contain unsupported HTML or script tags.',
    hi: 'मैन्युअल नोट्स में अमान्य HTML या स्क्रिप्ट टैग हैं।',
    mr: 'नोंदींमध्ये अयोग्य HTML किंवा स्क्रिप्ट टॅग आहेत.',
  },
  physicalDisclaimer: {
    en: 'Guidance only: Confirm all printed instructions and eligibility requirements directly with the issuing department or institution.',
    hi: 'केवल मार्गदर्शन: सभी अंतिम नियम, शुल्क और पात्रता संबंधित कार्यालय या कॉलेज से सीधे सत्यापित करें।',
    mr: 'केवळ मार्गदर्शन: सर्व अंतिम सूचना, शुल्क आणि पात्रता संबंधित कार्यालय किंवा महाविद्यालयाकडून थेट तपासा.',
  },
  unauthRequired: {
    en: 'Authentication required. Please sign in again.',
    hi: 'प्रमाणीकरण आवश्यक है। कृपया पुनः साइन इन करें।',
    mr: 'पडताळणी आवश्यक आहे. कृपया पुन्हा साइन इन करा.',
  },
  rateLimitExceeded: {
    en: 'Too many requests. Please wait briefly and try again.',
    hi: 'बहुत अधिक अनुरोध भेजे गए हैं। कृपया थोड़ी देर प्रतीक्षा करें और पुनः प्रयास करें।',
    mr: 'खूप जास्त विनंत्या पाठवल्या गेल्या आहेत. कृपया थोडा वेळ थांबून पुन्हा प्रयत्न करा.',
  },
} as const;
