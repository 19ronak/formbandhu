import type { LanguageCode, LocalizedText } from '../types/template.ts';

export function pickText(text: LocalizedText | undefined, lang: LanguageCode): string {
  if (!text) return '';
  return text[lang] || text.en || '';
}

export interface UiTranslations {
  nav: {
    catalogue: string;
    workspace: string;
    physicalForm: string;
    help: string;
    about: string;
    admin: string;
    profile: string;
    signIn: string;
    dashboard: string;
    signOut: string;
  };
  common: {
    languageLabel: string;
    lightMode: string;
    darkMode: string;
    syntheticNotice: string;
    loading: string;
    save: string;
    saving: string;
    cancel: string;
    delete: string;
    edit: string;
    resume: string;
    viewDetails: string;
    officialPortalLink: string;
    lastVerified: string;
    version: string;
    requiredFieldMark: string;
    back: string;
    next: string;
    prototypeDisclaimer: string;
    yes: string;
    no: string;
    confirm: string;
    close: string;
    optional: string;
    preview: string;
    reference: string;
    stepsLabel: string;
    footerTagline: string;
    creatingWorkspace: string;
    returnToDashboard: string;
    unableToLoadApp: string;
    resetting: string;
    hidePassword: string;
    showPassword: string;
    switchToLight: string;
    switchToDark: string;
    openMenu: string;
    closeMenu: string;
    ariaWorkflowSteps: string;
    portalStatusPending: string;
    portalStatusRedeemed: string;
    portalStatusExpired: string;
    portalStatusRevoked: string;
  };
  landing: {
    kicker: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    guidesKicker: string;
    guidesTitle: string;
    guidesSubtitle: string;
    guideScholarshipTitle: string;
    guideScholarshipDesc: string;
    guideAdmissionTitle: string;
    guideAdmissionDesc: string;
    guidePaperTitle: string;
    guidePaperDesc: string;
    howTitle: string;
    openPhysicalFormBtn: string;
    step1Title: string;
    step1Body: string;
    step2Title: string;
    step2Body: string;
    step3Title: string;
    step3Body: string;
    scopeTitle: string;
    scopePrototypeTitle: string;
    scopePrototype: string;
    scopeDemoTitle: string;
    scopeDemo: string;
    scopeFutureTitle: string;
    scopeFuture: string;
  };
  catalogue: {
    title: string;
    subtitle: string;
    allCategories: string;
    startApplication: string;
    inspectTemplate: string;
    intendedFor: string;
    authority: string;
    eligibilityNote: string;
    verifiedPoints: string;
    pendingConfirmation: string;
  };
  auth: {
    signInTitle: string;
    registerTitle: string;
    emailLabel: string;
    passwordLabel: string;
    fullNameLabel: string;
    signInBtn: string;
    registerBtn: string;
    switchToRegister: string;
    switchToLogin: string;
    forgotPasswordBtn: string;
    forgotNoticeTitle: string;
    requestResetBtn: string;
  };
  dashboard: {
    title: string;
    subtitle: string;
    newApplicationBtn: string;
    resetDemoBtn: string;
    emptyTitle: string;
    emptyBody: string;
    colApplication: string;
    colTemplate: string;
    colUpdated: string;
    colStatus: string;
    colReference: string;
    colActions: string;
    confirmDelete: string;
  };
  statuses: Record<string, string>;
  engine: {
    stepForm: string;
    stepDocuments: string;
    stepReview: string;
    stepTransfer: string;
    saveDraftBtn: string;
    savedBanner: string;
    validateAndContinue: string;
    validationErrorsTitle: string;
    fieldHelpLabel: string;
    exampleLabel: string;
    noConditionalChecklist: string;
    uploadFileBtn: string;
    acceptedFormats: string;
    reviewTitle: string;
    reviewSubtitle: string;
    transferTitle: string;
    transferSubtitle: string;
    selectFieldsLabel: string;
    approveTransferBtn: string;
    transferCodeLabel: string;
    expiresLabel: string;
    verifyReceiptTitle: string;
    verifyReceiptBody: string;
    verifyReceiptBtn: string;
    formHistoryTitle: string;
    unsupportedTransferNote: string;
    replaceFileBtn: string;
    docMissingBanner: string;
    docContentMatched: string;
    docManualReview: string;
    docSingleFileRule: string;
    multiDocRule: string;
    multiDocProgress: string;
    legacyCombinedDocNote: string;
    completionTitle: string;
    completionNotice: string;
    goToDashboardBtn: string;
    closeModalBtn: string;
    draftLabelTitle: string;
    maxSizeMbRule: string;
    checkingAndUploading: string;
    uploadedDocsCount: string;
    noFilesYet: string;
    completePracticeBtn: string;
    fieldValueLabel: string;
    emptyValueLabel: string;
    generatingCode: string;
    copiedBtn: string;
    copyCodeBtn: string;
    expireCopyHint: string;
    colPortal: string;
    colStatus: string;
    colCreated: string;
    colAction: string;
    admissionPortalName: string;
    scholarshipPortalName: string;
    revokeBtn: string;
    checkingCode: string;
    officialReceiptHeading: string;
    confirmedAtLabel: string;
    receiptCodeShort: string;
    downloadPdfBtn: string;
    downloadReceiptPdfBtn: string;
    attachedDocsHeading: string;
    noDocsAttached: string;
    docExtractionFailed: string;
    enterCodeError: string;
    confirmedToastPrefix: string;
    confirmedToastSuffix: string;
    clientFileEmpty: string;
    clientFileTooLarge: string;
    clientFileBadExt: string;
    clientFileBadSignature: string;
    clientFileCorrupt: string;
    pdfTitle: string;
    pdfServiceForm: string;
    pdfAppTitle: string;
    pdfStatusConfirmed: string;
    pdfFooterNote: string;
    closeDialogAria: string;
  };
  profile: {
    signInRequiredMsg: string;
    langThemeTitle: string;
    langThemeSubtitle: string;
    appearanceLabel: string;
    applicantDetailsTitle: string;
    fullNameLabel: string;
    districtLabel: string;
    phoneLabel: string;
    dobLabel: string;
    addressLabel: string;
    saveProfileBtn: string;
    profileSavedMsg: string;
    changePasswordTitle: string;
    currentPasswordLabel: string;
    newPasswordLabel: string;
    updatePasswordBtn: string;
    passwordUpdatedMsg: string;
    privacyTitle: string;
    collectedDataLabel: string;
    collectedDataText: string;
    privateStorageLabel: string;
    privateStorageText: string;
    receiptCodeLabel: string;
    receiptCodeText: string;
    officialPortalsLabel: string;
    officialPortalsText: string;
    deleteAccountBtn: string;
    deleteConfirmMsg: string;
    confirmDeleteBtn: string;
    invalidNameError: string;
    invalidPhoneError: string;
    invalidDobError: string;
    futureDobError: string;
    invalidAgeError: string;
    invalidAddressError: string;
    hideCurrentPassword: string;
    showCurrentPassword: string;
    hideNewPassword: string;
    showNewPassword: string;
  };
  physicalForm: {
    title: string;
    subtitle: string;
    uploadLabel: string;
    manualLabel: string;
    analyzeBtn: string;
    analyzing: string;
    manualModeNotice: string;
    disclaimer: string;
    uncertainBadge: string;
    chooseFilePrompt: string;
    previewLabel: string;
    pdfReadyLabel: string;
    uploadedFormDetailsFallback: string;
    printedLabelPrefix: string;
    noFieldsReadError: string;
    emptyFileError: string;
    unsupportedExtError: string;
    oversizeFileError: string;
    missingInputError: string;
    networkError: string;
    manualFallbackTitle: string;
    manualFallbackBody: string;
    manualFormNameLabel: string;
    manualFormNamePlaceholder: string;
    manualPlaceholder: string;
    analyzeManualBtn: string;
    tryAgainBtn: string;
    clearFileBtn: string;
    browseGuidedBtn: string;
    confidenceNoteLabel: string;
    rawTextToggleLabel: string;
  };
  admin: {
    restrictedMsg: string;
    title: string;
    subtitle: string;
    usersCount: string;
    appsCount: string;
    transfersCount: string;
    receiptsCount: string;
    guidesHeading: string;
    colServiceId: string;
    colVersion: string;
    colSourceDate: string;
    colStatus: string;
    colActions: string;
    activateBtn: string;
    disableBtn: string;
    recentActivityHeading: string;
    clearAllBtn: string;
    noActivityMsg: string;
    colTimestamp: string;
    colEvent: string;
    colRole: string;
    colResource: string;
    clearBtn: string;
    statusUpdatedMsg: string;
    activityClearedMsg: string;
  };
  about: {
    kicker: string;
    title: string;
    subtitle: string;
    diagramHeading: string;
    diagramSubtitle: string;
    diagramAria: string;
    objectivesHeading: string;
    objectives: string[];
    methodologyHeading: string;
    methodologySubtitle: string;
    methodologyPoints: string[];
    inspectCatalogueBtn: string;
  };
  faq: {
    title: string;
    subtitle: string;
    items: Array<{ q: string; a: string }>;
  };
}

export const TRANSLATIONS: Record<LanguageCode, UiTranslations> = {
  en: {
    nav: {
      catalogue: 'Catalogue',
      workspace: 'My Applications',
      physicalForm: 'Physical Form',
      help: 'Help & FAQ',
      about: 'About & Architecture',
      admin: 'Admin',
      profile: 'Profile & Privacy',
      signIn: 'Sign In',
      dashboard: 'Dashboard',
      signOut: 'Sign Out',
    },
    common: {
      languageLabel: 'Language',
      lightMode: 'Light',
      darkMode: 'Dark',
      syntheticNotice: 'Prototype Environment: Use sample applicant details when testing. Never enter real Aadhaar, PAN, or bank passwords.',
      loading: 'Loading...',
      save: 'Save',
      saving: 'Saving...',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      resume: 'Resume',
      viewDetails: 'Open',
      officialPortalLink: 'Verify on Official Portal',
      lastVerified: 'Last verified',
      version: 'Template version',
      requiredFieldMark: 'Required',
      back: 'Back',
      next: 'Continue',
      prototypeDisclaimer:
        'FormBandhu is currently a prototype designed to help users understand and practise filling out forms. Completing a form here does not submit an application to any government department or official authority.',
      yes: 'Yes',
      no: 'No',
      confirm: 'Confirm',
      close: 'Close',
      optional: 'Optional',
      preview: 'Preview',
      reference: 'Reference',
      stepsLabel: 'steps',
      footerTagline: 'Guided Public-Service Application Preparation',
      creatingWorkspace: 'Creating application workspace...',
      returnToDashboard: 'Return to Dashboard',
      unableToLoadApp: 'Unable to load application.',
      resetting: 'Resetting...',
      hidePassword: 'Hide password',
      showPassword: 'Show password',
      switchToLight: 'Switch to Light Mode',
      switchToDark: 'Switch to Dark Mode',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
      ariaWorkflowSteps: 'Application workflow steps',
      portalStatusPending: 'Pending',
      portalStatusRedeemed: 'Confirmed',
      portalStatusExpired: 'Expired',
      portalStatusRevoked: 'Revoked',
    },
    landing: {
      kicker: 'Maharashtra Public-Service Form Guidance',
      headline: 'Prepare your forms easily in your language, verify every requirement, and generate your receipt.',
      subheadline:
        'FormBandhu helps you fill Maharashtra scholarship and college admission forms step by step in English, Hindi, or Marathi—keeping final review and official submission in your hands.',
      primaryCta: 'Browse Forms',
      secondaryCta: 'How It Works',
      guidesKicker: 'Ready-to-Use Guides',
      guidesTitle: 'Step-by-Step Help for Popular Forms',
      guidesSubtitle: 'Pick a form below to fill details in English, Hindi, or Marathi with clear instructions on what to write:',
      guideScholarshipTitle: 'Maharashtra Post-Matric Scholarship',
      guideScholarshipDesc: 'Scheme selection, academic record & document checklist',
      guideAdmissionTitle: 'Maharashtra College Admission Prep',
      guideAdmissionDesc: 'CET Cell CAP & general college application prep',
      guidePaperTitle: 'Paper Form Photo / PDF Helper',
      guidePaperDesc: 'Upload a paper form, pick the form name & see what to fill',
      howTitle: 'How FormBandhu Helps You in 3 Simple Steps',
      openPhysicalFormBtn: 'Open Physical-Form Assistant',
      step1Title: '01. Choose Your Form',
      step1Body: 'Pick a scholarship, college admission, or certificate form from the list. Everything loads in English, Hindi, or Marathi.',
      step2Title: '02. Fill With Clear Instructions',
      step2Body: 'See plain instructions on what each box asks for, where to find that number on your documents, and which documents to keep ready.',
      step3Title: '03. Generate Code & Official Summary Receipt',
      step3Body: 'After reviewing your form, generate a confirmation code and enter it right below to view and print your complete application details and receipt.',
      scopeTitle: 'Important Information',
      scopePrototypeTitle: 'A. What Works Today',
      scopePrototype: 'Guided scholarship & admission forms in EN/HI/MR, private document uploads, paper-form helper, and confirmation receipt generation.',
      scopeDemoTitle: 'B. Practice Mode',
      scopeDemo: 'Use sample applicant details when testing. Confirming your generated code saves your receipt reference to your Dashboard.',
      scopeFutureTitle: 'C. Official Portals',
      scopeFuture: 'Final official applications must always be reviewed and submitted directly by you on MahaDBT, CET Cell, or Aaple Sarkar.',
    },
    catalogue: {
      title: 'Service Catalogue',
      subtitle: 'Choose a guided form below. Every form supports English, Hindi, and Marathi with clear step-by-step instructions.',
      allCategories: 'All Categories',
      startApplication: 'Start Application',
      inspectTemplate: 'Inspect Details',
      intendedFor: 'Intended applicant group',
      authority: 'Reference authority',
      eligibilityNote: 'Preparation guidance',
      verifiedPoints: 'Verified reference details',
      pendingConfirmation: 'Items requiring direct confirmation on official portal',
    },
    auth: {
      signInTitle: 'Sign In to FormBandhu',
      registerTitle: 'Create Applicant Account',
      emailLabel: 'Email Address',
      passwordLabel: 'Password',
      fullNameLabel: 'Full Name',
      signInBtn: 'Sign In',
      registerBtn: 'Create Account',
      switchToRegister: 'Need an account? Register here',
      switchToLogin: 'Already have an account? Sign in',
      forgotPasswordBtn: 'Forgot password?',
      forgotNoticeTitle: 'Password Recovery Status',
      requestResetBtn: 'Request Password Reset',
    },
    dashboard: {
      title: 'Applicant Dashboard',
      subtitle: 'Resume saved drafts, manage uploaded documents, and track your form confirmation receipts.',
      newApplicationBtn: 'Start New Application',
      resetDemoBtn: 'Reset Sample Data',
      emptyTitle: 'No saved applications yet',
      emptyBody: 'Choose a Maharashtra scholarship or college admission form from the Catalogue to get started.',
      colApplication: 'Application',
      colTemplate: 'Form & Version',
      colUpdated: 'Last Updated',
      colStatus: 'Status',
      colReference: 'Receipt Code',
      colActions: 'Actions',
      confirmDelete: 'Delete this application and all its uploaded documents permanently?',
    },
    statuses: {
      draft: 'Draft',
      ready_for_review: 'Ready for review',
      ready_to_transfer: 'Code generated',
      transfer_approved: 'Code generated',
      populated_on_test_portal: 'Confirmed',
      user_reported_submitted: 'Submitted',
      demo_submission_confirmed: 'Receipt Confirmed',
    },
    engine: {
      stepForm: '1. Guided Form',
      stepDocuments: '2. Document Checklist',
      stepReview: '3. Review & Validate',
      stepTransfer: '4. Code & Receipt',
      saveDraftBtn: 'Save Draft',
      savedBanner: 'Draft saved to your account.',
      validateAndContinue: 'Validate & Continue',
      validationErrorsTitle: 'Please resolve the following before continuing:',
      fieldHelpLabel: 'How to fill & where to find',
      exampleLabel: 'Example',
      noConditionalChecklist: 'No checklist items apply to your current selection.',
      uploadFileBtn: 'Upload File',
      acceptedFormats: 'Accepted: PDF, JPG, PNG (max 5 MB, private storage)',
      reviewTitle: 'Review Application Summary',
      reviewSubtitle: 'Verify every detail below. Switching languages preserves all entered values.',
      transferTitle: 'Generate Submission Code & View Receipt',
      transferSubtitle: 'Step 1: Confirm your details and generate a unique code. Step 2: Paste that code right below to view your complete Details and Official Receipt.',
      selectFieldsLabel: 'Details included in your receipt',
      approveTransferBtn: 'Generate Submission Code',
      transferCodeLabel: 'Your Generated Submission Code',
      expiresLabel: 'Valid until',
      verifyReceiptTitle: 'View Application Details & Receipt',
      verifyReceiptBody: 'Paste the generated code from above here and click Show Details & Receipt to display and save your confirmed summary.',
      verifyReceiptBtn: 'Show Details & Receipt',
      formHistoryTitle: 'Form History',
      unsupportedTransferNote: 'This practice guide does not generate a submission receipt.',
      replaceFileBtn: 'Replace File',
      docMissingBanner: 'Please upload all required supporting documents before continuing.',
      docContentMatched: 'Format Valid · Content Matched (Prototype Check)',
      docManualReview: 'Format Valid · Manual Review Needed',
      docSingleFileRule: 'Max 1 file per requirement',
      multiDocRule: '{n} separate documents required',
      multiDocProgress: '{done} / {total} uploaded',
      legacyCombinedDocNote: 'Previously uploaded combined file (please upload each required document separately above and delete this old entry).',
      completionTitle: 'Your form has been completed successfully!',
      completionNotice:
        'This is a prototype of FormBandhu. Your information has not been submitted to any government department or official authority. This form is for demonstration purposes only.',
      goToDashboardBtn: 'Go to Dashboard',
      closeModalBtn: 'Stay & View Receipt',
      draftLabelTitle: 'Application Draft Label (for your history list)',
      maxSizeMbRule: 'Max {n} MB',
      checkingAndUploading: 'Checking & Uploading...',
      uploadedDocsCount: 'Uploaded Documents',
      noFilesYet: 'No files uploaded yet. Upload required documents in Step 2.',
      completePracticeBtn: 'Complete Practice Form',
      fieldValueLabel: 'Value',
      emptyValueLabel: '(empty)',
      generatingCode: 'Generating...',
      copiedBtn: 'Copied',
      copyCodeBtn: 'Copy Code',
      expireCopyHint: 'Copy this code and paste it in the box right below to view your complete application details and receipt.',
      colPortal: 'Portal',
      colStatus: 'Status',
      colCreated: 'Created',
      colAction: 'Action',
      admissionPortalName: 'Admission Portal',
      scholarshipPortalName: 'Scholarship Portal',
      revokeBtn: 'Revoke',
      checkingCode: 'Checking...',
      officialReceiptHeading: 'Official Application Summary & Receipt',
      confirmedAtLabel: 'Confirmed at',
      receiptCodeShort: 'Receipt Code',
      downloadPdfBtn: 'Download as PDF',
      downloadReceiptPdfBtn: 'Download Receipt PDF',
      attachedDocsHeading: 'Attached Documents',
      noDocsAttached: 'No documents attached.',
      docExtractionFailed: 'Format Valid · Automated Reading Failed (Manual Review Needed)',
      enterCodeError: 'Please enter the generated code shown above.',
      confirmedToastPrefix: 'Confirmed (',
      confirmedToastSuffix: '). Your full application details and receipt are shown below.',
      clientFileEmpty: '"{name}" is empty (0 bytes). Please upload a valid file.',
      clientFileTooLarge: '"{name}" exceeds the {max} MB size limit.',
      clientFileBadExt: 'Unsupported file format ".{ext}". Allowed for this field: {allowed}.',
      clientFileBadSignature: '"{name}" does not match a genuine {ext} file signature (possible renamed or corrupted file).',
      clientFileCorrupt: '"{name}" is corrupted or too small.',
      pdfTitle: 'FormBandhu - Official Application Receipt',
      pdfServiceForm: 'Service Form',
      pdfAppTitle: 'Application Title',
      pdfStatusConfirmed: 'Status: Confirmed',
      pdfFooterNote: 'Generated by FormBandhu. Always complete final official submission on the authorized government portal.',
      closeDialogAria: 'Close confirmation dialog',
    },
    profile: {
      signInRequiredMsg: 'Please sign in to manage your profile and privacy settings.',
      langThemeTitle: 'Language & Display Preferences',
      langThemeSubtitle: 'Your selected language applies across the entire FormBandhu interface and stays saved even after logging out or refreshing.',
      appearanceLabel: 'Appearance Mode',
      applicantDetailsTitle: 'Applicant Details',
      fullNameLabel: 'Full Name',
      districtLabel: 'Default District',
      phoneLabel: 'Mobile Number',
      dobLabel: 'Date of Birth',
      addressLabel: 'Correspondence Address',
      saveProfileBtn: 'Save Profile',
      profileSavedMsg: 'Profile preferences saved.',
      changePasswordTitle: 'Change Password',
      currentPasswordLabel: 'Current Password',
      newPasswordLabel: 'New Password (min 8 chars)',
      updatePasswordBtn: 'Update Password',
      passwordUpdatedMsg: 'Password updated successfully.',
      privacyTitle: 'Privacy Notice & Data Controls',
      collectedDataLabel: 'Collected Data:',
      collectedDataText: 'Your saved application drafts, selected scheme/admission preferences, and PDF/image uploads.',
      privateStorageLabel: 'Private Storage:',
      privateStorageText: 'Files and drafts are stored privately per user account and cannot be viewed by other applicants.',
      receiptCodeLabel: 'Confirmation Code:',
      receiptCodeText: 'Your generated submission code lets you retrieve and print your confirmed application summary and receipt.',
      officialPortalsLabel: 'Official Portals:',
      officialPortalsText: 'FormBandhu is a preparation helper and does not replace or connect directly to MahaDBT, CET Cell, or Aaple Sarkar.',
      deleteAccountBtn: 'Delete My Account & Data',
      deleteConfirmMsg: 'Permanently delete your account, applications, and uploaded files?',
      confirmDeleteBtn: 'Confirm Permanent Deletion',
      invalidNameError: 'Full name must contain valid letters only (2–100 characters, no digits or gibberish).',
      invalidPhoneError: 'Mobile number must be a valid 10-digit Indian number starting with 6–9.',
      invalidDobError: 'Date of birth must be a valid calendar date.',
      futureDobError: 'Date of birth cannot be in the future.',
      invalidAgeError: 'Date of birth corresponds to an invalid applicant age.',
      invalidAddressError: 'District or address contains invalid symbols or unsupported characters.',
      hideCurrentPassword: 'Hide current password',
      showCurrentPassword: 'Show current password',
      hideNewPassword: 'Hide new password',
      showNewPassword: 'Show new password',
    },
    physicalForm: {
      title: 'Physical-Form Assistant',
      subtitle: 'Upload a photo or PDF of your paper form and click the button to see every single field with simple instructions on what to write, where to find it, and examples.',
      uploadLabel: 'Upload Photo or PDF of Paper Form (PDF, JPG, PNG · max 15 MB)',
      manualLabel: 'Printed Field Text or Extra Notes (Optional / Manual Fallback)',
      analyzeBtn: 'Read Uploaded File & Show All Fields',
      analyzing: 'Reading all fields from your form...',
      manualModeNotice: 'Works with any printed government, bank, scholarship, or admission form image or PDF.',
      disclaimer: 'Guidance only: Always double-check final rules, fees, and dates with your college or issuing office.',
      uncertainBadge: 'Blurry text — please double-check with the paper form',
      chooseFilePrompt: 'Click here to choose an image or PDF',
      previewLabel: 'Preview',
      pdfReadyLabel: 'PDF ready',
      uploadedFormDetailsFallback: 'Uploaded Form Details',
      printedLabelPrefix: 'Printed label',
      noFieldsReadError: 'No fields could be read from this file. Please try uploading a clearer image or paste the printed field labels below.',
      emptyFileError: 'Selected file is empty (0 bytes). Please choose a valid PDF, JPG, or PNG file.',
      unsupportedExtError: 'Unsupported file extension. Only PDF, JPG, and PNG files are allowed.',
      oversizeFileError: 'File exceeds 15 MB maximum upload size.',
      missingInputError: 'Please upload a photo or PDF of your paper form, or enter the printed form fields below.',
      networkError: 'Could not reach the scanning service (the file may be too large or the connection timed out). Please try again or enter the field labels manually below.',
      manualFallbackTitle: 'Automated Reading Did Not Complete — Continue Without Losing Your Work',
      manualFallbackBody: 'Your selected file is still preserved. You can retry with a clearer crop, paste the printed field labels/headings into the manual notes box below to analyze as text, or open one of our guided digital forms.',
      manualFormNameLabel: 'Form Name (optional)',
      manualFormNamePlaceholder: 'e.g., Bonafide Certificate Form / Hostel Application',
      manualPlaceholder: 'Paste or type printed headings/boxes from the paper form (e.g., Applicant Name, Caste Category, Annual Income, Bank IFSC, Guardian Signature)...',
      analyzeManualBtn: 'Analyze Printed Text Notes',
      tryAgainBtn: 'Retry File Scan',
      clearFileBtn: 'Remove File',
      browseGuidedBtn: 'Browse Guided Forms',
      confidenceNoteLabel: 'Reading Note',
      rawTextToggleLabel: 'Extracted Raw Text',
    },
    admin: {
      restrictedMsg: 'Access restricted. Administrator permissions are required.',
      title: 'Administrator Console',
      subtitle: 'Manage active public-service guides, verification dates, and system activity.',
      usersCount: 'Registered Users',
      appsCount: 'Saved Applications',
      transfersCount: 'Transfer Codes Created',
      receiptsCount: 'Confirmed Receipts',
      guidesHeading: 'Available Service Guides',
      colServiceId: 'Service ID',
      colVersion: 'Version',
      colSourceDate: 'Official Source & Verified Date',
      colStatus: 'Status',
      colActions: 'Actions',
      activateBtn: 'Activate',
      disableBtn: 'Disable',
      recentActivityHeading: 'Recent System Activity',
      clearAllBtn: 'Clear All Activity',
      noActivityMsg: 'No recent system activity.',
      colTimestamp: 'Timestamp',
      colEvent: 'Event',
      colRole: 'Role',
      colResource: 'Resource',
      clearBtn: 'Clear',
      statusUpdatedMsg: 'Updated "{id}" status to {status}.',
      activityClearedMsg: 'Recent system activity cleared.',
    },
    about: {
      kicker: 'FormBandhu · Multilingual Application Guidance System',
      title: 'How FormBandhu Works Safely & Clearly',
      subtitle: 'FormBandhu helps applicants prepare public-service forms in English, Hindi, or Marathi with step-by-step guidance, private document checks, and instant confirmation receipts.',
      diagramHeading: 'System Architecture & Data Flow',
      diagramSubtitle: 'Implemented prototype connections are shown in solid borders; future government API pathways require official authorisation and are shown dashed.',
      diagramAria: 'FormBandhu system architecture diagram',
      objectivesHeading: 'Research Objectives',
      objectives: [
        'Demonstrate a single schema-driven engine rendering genuinely distinct scholarship and admission workflows.',
        'Maintain template version immutability so existing drafts remain compatible after template updates.',
        'Provide reviewed English, Hindi, and Marathi guidance without resetting active user form input.',
        'Generate verifiable confirmation codes and printable summary receipts for applicant reference.',
      ],
      methodologyHeading: 'Evaluation Methodology (Hypotheses to Measure)',
      methodologySubtitle: 'Rather than claiming fabricated benchmark figures prior to user trials, the prototype supports measuring real test sessions across:',
      methodologyPoints: [
        'Preparation time saved with clear field-level examples and where-to-find instructions.',
        'Validation error detection rate and checklist completeness prior to generating a receipt.',
        'Field mapping clarity across English, Hindi, and Marathi form workflows.',
        'Comprehension feedback across English, Hindi, and Marathi speakers.',
      ],
      inspectCatalogueBtn: 'Inspect Live Templates in Catalogue',
    },
    faq: {
      title: 'Help & Frequently Asked Questions',
      subtitle: 'Clear explanations of how FormBandhu helps you prepare your forms and receipts.',
      items: [
        {
          q: 'Does FormBandhu submit applications directly to MahaDBT or CET Cell?',
          a: 'No. FormBandhu helps you prepare every field with plain-language instructions, save your documents privately, and generate a confirmed summary receipt. Official applications must always be submitted by you on the official MahaDBT, CET Cell, or Aaple Sarkar portals.',
        },
        {
          q: 'How do the Submission Code and Receipt work in Step 4?',
          a: 'After validating your form, click Generate Submission Code to receive a unique code. Paste that code into the box right below it and click Show Details & Receipt to verify, save your confirmation status, and view or print your complete application receipt.',
        },
        {
          q: 'What happens to my entered form data and language preference when I refresh or log out?',
          a: 'Your selected language (English, Hindi, or Marathi) stays saved permanently across page refreshes, logins, and logouts until you choose another language. Your form drafts are saved to your account database.',
        },
        {
          q: 'Are uploaded documents publicly accessible?',
          a: 'No. Files are validated by content signature on the server, stored privately outside the public web folder, and served only to your signed-in account.',
        },
      ],
    },
  },
  hi: {
    nav: {
      catalogue: 'सेवा सूची',
      workspace: 'मेरे आवेदन',
      physicalForm: 'भौतिक फ़ॉर्म',
      help: 'सहायता',
      about: 'परिचय एवं रचना',
      admin: 'प्रशासन',
      profile: 'प्रोफ़ाइल व गोपनीयता',
      signIn: 'साइन इन',
      dashboard: 'डैशबोर्ड',
      signOut: 'लॉग आउट',
    },
    common: {
      languageLabel: 'भाषा',
      lightMode: 'लाइट',
      darkMode: 'डार्क',
      syntheticNotice: 'अभ्यास वातावरण: परीक्षण करते समय नमुना आवेदक विवरण उपयोग करें। वास्तविक आधार, पैन या बैंक पासवर्ड न डालें।',
      loading: 'लोड हो रहा है...',
      save: 'सहेजें',
      saving: 'सहेजा जा रहा है...',
      cancel: 'रद्द करें',
      delete: 'हटाएँ',
      edit: 'संपादित करें',
      resume: 'जारी रखें',
      viewDetails: 'खोलें',
      officialPortalLink: 'आधिकारिक पोर्टल पर जांचें',
      lastVerified: 'अंतिम सत्यापन',
      version: 'टेम्पलेट संस्करण',
      requiredFieldMark: 'आवश्यक',
      back: 'पीछे',
      next: 'आगे बढ़ें',
      prototypeDisclaimer:
        'फॉर्मबंधु वर्तमान में एक प्रोटोटाइप है, जिसे उपयोगकर्ताओं को फ़ॉर्म भरने का अभ्यास और प्रक्रिया समझाने के लिए बनाया गया है। यहाँ फ़ॉर्म पूरा करने से किसी भी सरकारी विभाग या आधिकारिक प्राधिकरण को आवेदन सबमिट नहीं होता है।',
      yes: 'हाँ',
      no: 'नहीं',
      confirm: 'पुष्टि करें',
      close: 'बंद करें',
      optional: 'वैकल्पिक',
      preview: 'पूर्वावलोकन',
      reference: 'संदर्भ',
      stepsLabel: 'चरण',
      footerTagline: 'निर्देशित जन-सेवा आवेदन तैयारी सहायक',
      creatingWorkspace: 'आवेदन कार्यक्षेत्र तैयार किया जा रहा है...',
      returnToDashboard: 'डैशबोर्ड पर लौटें',
      unableToLoadApp: 'आवेदन लोड करने में असमर्थ।',
      resetting: 'रीसेट हो रहा है...',
      hidePassword: 'पासवर्ड छिपाएँ',
      showPassword: 'पासवर्ड दिखाएँ',
      switchToLight: 'लाइट मोड पर बदलें',
      switchToDark: 'डार्क मोड पर बदलें',
      openMenu: 'नेविगेशन मेनू खोलें',
      closeMenu: 'नेविगेशन मेनू बंद करें',
      ariaWorkflowSteps: 'आवेदन कार्यप्रवाह चरण',
      portalStatusPending: 'लंबित',
      portalStatusRedeemed: 'पुष्टिकृत',
      portalStatusExpired: 'समय समाप्त',
      portalStatusRevoked: 'निरस्त',
    },
    landing: {
      kicker: 'महाराष्ट्र जन-सेवा फॉर्म सहायता',
      headline: 'अपनी भाषा में आसानी से फॉर्म तैयार करें, सभी विवरण जांचें और अपनी रसीद प्राप्त करें।',
      subheadline:
        'फॉर्मबंधु अंग्रेजी, हिंदी और मराठी में महाराष्ट्र छात्रवृत्ति और कॉलेज प्रवेश फॉर्म भरने में कदम-दर-कदम मदद करता है—अंतिम जांच और आधिकारिक सबमिशन आपके नियंत्रण में रहता है।',
      primaryCta: 'फॉर्म देखें',
      secondaryCta: 'यह कैसे काम करता है',
      guidesKicker: 'तैयार मार्गदर्शिकाएँ',
      guidesTitle: 'लोकप्रिय फ़ॉर्म के लिए कदम-दर-कदम सहायता',
      guidesSubtitle: 'अंग्रेजी, हिंदी या मराठी में स्पष्ट निर्देशों के साथ विवरण भरने के लिए नीचे कोई फ़ॉर्म चुनें:',
      guideScholarshipTitle: 'महाराष्ट्र पोस्ट-मैट्रिक छात्रवृत्ति',
      guideScholarshipDesc: 'योजना चयन, शैक्षणिक विवरण और दस्तावेज़ सूची',
      guideAdmissionTitle: 'महाराष्ट्र कॉलेज प्रवेश तैयारी',
      guideAdmissionDesc: 'CET सेल CAP और सामान्य कॉलेज प्रवेश तैयारी',
      guidePaperTitle: 'कागजी फ़ॉर्म फ़ोटो / PDF सहायक',
      guidePaperDesc: 'कागजी फ़ॉर्म अपलोड करें, फ़ॉर्म का नाम चुनें और भरने के निर्देश देखें',
      howTitle: 'फॉर्मबंधु 3 आसान चरणों में कैसे मदद करता है',
      openPhysicalFormBtn: 'भौतिक फ़ॉर्म सहायक खोलें',
      step1Title: '01. अपना फॉर्म चुनें',
      step1Body: 'सूची में से छात्रवृत्ति, कॉलेज प्रवेश या प्रमाणपत्र फॉर्म चुनें। सब कुछ अंग्रेजी, हिंदी या मराठी में खुलता है।',
      step2Title: '02. सरल निर्देशों के साथ भरें',
      step2Body: 'हर बॉक्स में क्या लिखना है, वह नंबर किस कागज/कार्ड पर मिलेगा और कौन से दस्तावेज़ साथ रखने हैं—सब साफ शब्दों में देखें।',
      step3Title: '03. कोड बनाएँ और आधिकारिक रसीद देखें',
      step3Body: 'अपने फ़ॉर्म की समीक्षा करने के बाद एक पुष्टिकरण कोड बनाएँ और पूरा विवरण व रसीद देखने के लिए ठीक नीचे वही कोड दर्ज करें।',
      scopeTitle: 'महत्वपूर्ण जानकारी',
      scopePrototypeTitle: 'A. वर्तमान सुविधाएँ',
      scopePrototype: 'अंग्रेजी/हिंदी/मराठी में निर्देशित फॉर्म, निजी दस्तावेज़ अपलोड, कागजी फॉर्म सहायक और पुष्टिकरण रसीद।',
      scopeDemoTitle: 'B. अभ्यास मोड',
      scopeDemo: 'परीक्षण के लिए नमुना विवरण उपयोग करें। जनरेट कोड की पुष्टि करने पर आपकी रसीद संख्या डैशबोर्ड में सहेजी जाती है।',
      scopeFutureTitle: 'C. आधिकारिक पोर्टल',
      scopeFuture: 'अंतिम आधिकारिक आवेदन हमेशा महाडीबीटी, सीईटी सेल या आपले सरकार पर स्वयं जांचकर सबमिट करें।',
    },
    catalogue: {
      title: 'सेवा सूची',
      subtitle: 'नीचे कोई निर्देशित फ़ॉर्म चुनें। हर फ़ॉर्म अंग्रेजी, हिंदी और मराठी में उपलब्ध है।',
      allCategories: 'सभी श्रेणियाँ',
      startApplication: 'आवेदन शुरू करें',
      inspectTemplate: 'विवरण देखें',
      intendedFor: 'अपेक्षित आवेदक समूह',
      authority: 'संदर्भ प्राधिकरण',
      eligibilityNote: 'तैयारी मार्गदर्शन',
      verifiedPoints: 'सत्यापित संदर्भ बिंदु',
      pendingConfirmation: 'आधिकारिक पोर्टल पर सीधे जांचने योग्य बिंदु',
    },
    auth: {
      signInTitle: 'फॉर्मबंधु में साइन इन करें',
      registerTitle: 'नया आवेदक खाता बनाएँ',
      emailLabel: 'ईमेल पता',
      passwordLabel: 'पासवर्ड',
      fullNameLabel: 'पूरा नाम',
      signInBtn: 'साइन इन करें',
      registerBtn: 'खाता बनाएँ',
      switchToRegister: 'नया खाता चाहिए? यहाँ पंजीकरण करें',
      switchToLogin: 'पहले से खाता है? साइन इन करें',
      forgotPasswordBtn: 'पासवर्ड भूल गए?',
      forgotNoticeTitle: 'पासवर्ड पुनर्प्राप्ति स्थिति',
      requestResetBtn: 'पासवर्ड रीसेट का अनुरोध करें',
    },
    dashboard: {
      title: 'आवेदक डैशबोर्ड',
      subtitle: 'सहेजे गए ड्राफ़्ट फिर से खोलें, अपलोड किए गए दस्तावेज़ प्रबंधित करें और अपनी रसीद स्थिति देखें।',
      newApplicationBtn: 'नया आवेदन शुरू करें',
      resetDemoBtn: 'नमुना डेटा रीसेट करें',
      emptyTitle: 'अभी कोई सहेजा गया आवेदन नहीं है',
      emptyBody: 'शुरू करने के लिए सेवा सूची से महाराष्ट्र छात्रवृत्ति या कॉलेज प्रवेश फ़ॉर्म चुनें।',
      colApplication: 'आवेदन',
      colTemplate: 'फ़ॉर्म और संस्करण',
      colUpdated: 'अंतिम अद्यतन',
      colStatus: 'स्थिति',
      colReference: 'रसीद कोड',
      colActions: 'कार्रवाई',
      confirmDelete: 'क्या आप इस आवेदन और इसके सभी दस्तावेज़ों को स्थायी रूप से हटाना चाहते हैं?',
    },
    statuses: {
      draft: 'ड्राफ़्ट',
      ready_for_review: 'समीक्षा के लिए तैयार',
      ready_to_transfer: 'कोड जनरेट हुआ',
      transfer_approved: 'कोड जनरेट हुआ',
      populated_on_test_portal: 'पुष्टिकृत',
      user_reported_submitted: 'सबमिट किया गया',
      demo_submission_confirmed: 'रसीद पुष्टिकृत',
    },
    engine: {
      stepForm: '1. निर्देशित फ़ॉर्म',
      stepDocuments: '2. दस्तावेज़ सूची',
      stepReview: '3. समीक्षा व जांच',
      stepTransfer: '4. कोड और रसीद',
      saveDraftBtn: 'ड्राफ़्ट सहेजें',
      savedBanner: 'ड्राफ़्ट आपके खाते में सहेजा गया।',
      validateAndContinue: 'जांचें और आगे बढ़ें',
      validationErrorsTitle: 'आगे बढ़ने से पहले कृपया निम्नलिखित त्रुटियाँ सुधारें:',
      fieldHelpLabel: 'कैसे भरें और कहाँ मिलेगा',
      exampleLabel: 'उदाहरण',
      noConditionalChecklist: 'आपके वर्तमान चयन के लिए कोई दस्तावेज़ लागू नहीं है।',
      uploadFileBtn: 'फ़ाइल अपलोड करें',
      acceptedFormats: 'स्वीकार्य: PDF, JPG, PNG (अधिकतम 5 MB, निजी संग्रह)',
      reviewTitle: 'आवेदन सारांश की समीक्षा करें',
      reviewSubtitle: 'नीचे दिए गए सभी विवरण जांचें। भाषा बदलने पर आपका भरा हुआ डेटा सुरक्षित रहता है।',
      transferTitle: 'सबमिशन कोड बनाएँ और रसीद देखें',
      transferSubtitle: 'चरण 1: अपने विवरण की पुष्टि करें और कोड बनाएँ। चरण 2: अपना पूरा विवरण और रसीद देखने के लिए ठीक नीचे वही कोड दर्ज करें।',
      selectFieldsLabel: 'रसीद में शामिल किए जाने वाले विवरण',
      approveTransferBtn: 'सबमिशन कोड बनाएँ',
      transferCodeLabel: 'आपका जनरेट किया गया कोड',
      expiresLabel: 'वैध समय',
      verifyReceiptTitle: 'आवेदन विवरण और रसीद देखें',
      verifyReceiptBody: 'ऊपर जनरेट हुआ कोड यहाँ पेस्ट करें और अपना पूरा विवरण व पुष्टिकृत रसीद देखने के लिए "विवरण और रसीद दिखाएँ" दबाएँ।',
      verifyReceiptBtn: 'विवरण और रसीद दिखाएँ',
      formHistoryTitle: 'फ़ॉर्म इतिहास',
      unsupportedTransferNote: 'यह अभ्यास मार्गदर्शिका रसीद कोड जनरेट नहीं करती है।',
      replaceFileBtn: 'फ़ाइल बदलें',
      docMissingBanner: 'आगे बढ़ने से पहले कृपया सभी आवश्यक दस्तावेज़ अपलोड करें।',
      docContentMatched: 'प्रारूप वैध · सामग्री मिलान (प्रोटोटाइप जांच)',
      docManualReview: 'प्रारूप वैध · मैन्युअल समीक्षा आवश्यक',
      docSingleFileRule: 'प्रति आवश्यकता अधिकतम 1 फ़ाइल',
      multiDocRule: '{n} अलग-अलग दस्तावेज़ आवश्यक',
      multiDocProgress: '{done} / {total} अपलोड किए गए',
      legacyCombinedDocNote: 'पहले अपलोड की गई संयुक्त फ़ाइल (कृपया ऊपर प्रत्येक आवश्यक दस्तावेज़ अलग-अलग अपलोड करें और यह पुरानी प्रविष्टि हटाएँ)।',
      completionTitle: 'आपका फ़ॉर्म सफलतापूर्वक पूरा हो गया है!',
      completionNotice:
        'यह फॉर्मबंधु का एक प्रोटोटाइप है। आपकी जानकारी किसी भी सरकारी विभाग या आधिकारिक प्राधिकरण को सबमिट नहीं की गई है। यह फ़ॉर्म केवल प्रदर्शन और अभ्यास के उद्देश्य से है।',
      goToDashboardBtn: 'डैशबोर्ड पर जाएँ',
      closeModalBtn: 'यहीं रहें और रसीद देखें',
      draftLabelTitle: 'आवेदन ड्राफ़्ट नाम (आपकी इतिहास सूची के लिए)',
      maxSizeMbRule: 'अधिकतम {n} MB',
      checkingAndUploading: 'जांचा और अपलोड किया जा रहा है...',
      uploadedDocsCount: 'अपलोड किए गए दस्तावेज़',
      noFilesYet: 'अभी कोई फ़ाइल अपलोड नहीं हुई है। चरण 2 में आवश्यक दस्तावेज़ अपलोड करें।',
      completePracticeBtn: 'अभ्यास फ़ॉर्म पूरा करें',
      fieldValueLabel: 'मान',
      emptyValueLabel: '(खाली)',
      generatingCode: 'कोड बन रहा है...',
      copiedBtn: 'कॉपी हो गया',
      copyCodeBtn: 'कोड कॉपी करें',
      expireCopyHint: 'अपना पूरा आवेदन विवरण और रसीद देखने के लिए यह कोड कॉपी करें और ठीक नीचे वाले बॉक्स में पेस्ट करें।',
      colPortal: 'पोर्टल',
      colStatus: 'स्थिति',
      colCreated: 'निर्मित समय',
      colAction: 'कार्रवाई',
      admissionPortalName: 'प्रवेश पोर्टल',
      scholarshipPortalName: 'छात्रवृत्ति पोर्टल',
      revokeBtn: 'रद्द करें',
      checkingCode: 'जांचा जा रहा है...',
      officialReceiptHeading: 'आधिकारिक आवेदन सारांश और रसीद',
      confirmedAtLabel: 'पुष्टि समय',
      receiptCodeShort: 'रसीद कोड',
      downloadPdfBtn: 'PDF डाउनलोड करें',
      downloadReceiptPdfBtn: 'रसीद PDF डाउनलोड करें',
      attachedDocsHeading: 'संलग्न दस्तावेज़',
      noDocsAttached: 'कोई दस्तावेज़ संलग्न नहीं है।',
      docExtractionFailed: 'प्रारूप वैध · स्वचालित पठन विफल (मैन्युअल समीक्षा आवश्यक)',
      enterCodeError: 'कृपया ऊपर दिखाया गया कोड यहाँ दर्ज करें।',
      confirmedToastPrefix: 'पुष्टिकृत (',
      confirmedToastSuffix: ')। आपका पूरा आवेदन विवरण और रसीद नीचे दिखाई गई है।',
      clientFileEmpty: '"{name}" फ़ाइल खाली (0 बाइट्स) है। कृपया एक वैध फ़ाइल अपलोड करें।',
      clientFileTooLarge: '"{name}" फ़ाइल {max} MB की अधिकतम सीमा से बड़ी है।',
      clientFileBadExt: 'असमर्थित फ़ाइल प्रारूप ".{ext}"। इस रकाने के लिए अनुमत प्रारूप: {allowed}।',
      clientFileBadSignature: '"{name}" वास्तविक {ext} फ़ाइल सिग्नेचर से मेल नहीं खाती (संभवतः बदला हुआ नाम या क्षतिग्रस्त फ़ाइल)।',
      clientFileCorrupt: '"{name}" क्षतिग्रस्त है या बहुत छोटी है।',
      pdfTitle: 'फॉर्मबंधु - आधिकारिक आवेदन रसीद',
      pdfServiceForm: 'सेवा फ़ॉर्म',
      pdfAppTitle: 'आवेदन शीर्षक',
      pdfStatusConfirmed: 'स्थिति: पुष्टिकृत',
      pdfFooterNote: 'फॉर्मबंधु द्वारा जनित। अंतिम आधिकारिक सबमिशन हमेशा अधिकृत सरकारी पोर्टल पर स्वयं पूरा करें।',
      closeDialogAria: 'पुष्टिकरण संवाद बंद करें',
    },
    profile: {
      signInRequiredMsg: 'अपनी प्रोफ़ाइल और गोपनीयता सेटिंग्स प्रबंधित करने के लिए कृपया साइन इन करें।',
      langThemeTitle: 'भाषा और डिस्प्ले प्राथमिकताएँ',
      langThemeSubtitle: 'आपकी चुनी हुई भाषा पूरे फॉर्मबंधु इंटरफ़ेस पर लागू होती है और लॉग आउट या पेज रिफ्रेश करने पर भी सहेजी रहती है।',
      appearanceLabel: 'दिखावट मोड (थीम)',
      applicantDetailsTitle: 'आवेदक विवरण',
      fullNameLabel: 'पूरा नाम',
      districtLabel: 'डिफ़ॉल्ट जिला',
      phoneLabel: 'मोबाइल नंबर',
      dobLabel: 'जन्म तिथि',
      addressLabel: 'पत्राचार का पता',
      saveProfileBtn: 'प्रोफ़ाइल सहेजें',
      profileSavedMsg: 'प्रोफ़ाइल प्राथमिकताएँ सहेजी गईं।',
      changePasswordTitle: 'पासवर्ड बदलें',
      currentPasswordLabel: 'वर्तमान पासवर्ड',
      newPasswordLabel: 'नया पासवर्ड (कम से कम 8 अक्षर)',
      updatePasswordBtn: 'पासवर्ड अपडेट करें',
      passwordUpdatedMsg: 'पासवर्ड सफलतापूर्वक अपडेट किया गया।',
      privacyTitle: 'गोपनीयता सूचना और डेटा नियंत्रण',
      collectedDataLabel: 'एकत्रित डेटा:',
      collectedDataText: 'आपके सहेजे गए आवेदन ड्राफ़्ट, चुनी गई योजना/प्रवेश प्राथमिकताएँ और अपलोड किए गए PDF/फ़ोटो।',
      privateStorageLabel: 'निजी संग्रहण:',
      privateStorageText: 'फ़ाइलें और ड्राफ़्ट प्रत्येक उपयोगकर्ता खाते में निजी रूप से रखे जाते हैं और अन्य आवेदक इन्हें नहीं देख सकते।',
      receiptCodeLabel: 'पुष्टिकरण कोड:',
      receiptCodeText: 'आपका जनरेट किया गया सबमिशन कोड आपको अपने आवेदन का पूरा सारांश और रसीद देखने व प्रिंट करने की सुविधा देता है।',
      officialPortalsLabel: 'आधिकारिक पोर्टल:',
      officialPortalsText: 'फॉर्मबंधु एक तैयारी सहायक है और यह सीधे महाडीबीटी, सीईटी सेल या आपले सरकार से जुड़ा नहीं है।',
      deleteAccountBtn: 'मेरा खाता और डेटा हटाएँ',
      deleteConfirmMsg: 'क्या आप अपना खाता, आवेदन और अपलोड की गई फ़ाइलें स्थायी रूप से हटाना चाहते हैं?',
      confirmDeleteBtn: 'स्थायी रूप से हटाने की पुष्टि करें',
      invalidNameError: 'पूरे नाम में केवल वैध अक्षर होने चाहिए (2–100 अक्षर, अंक या निरर्थक शब्द अमान्य हैं)।',
      invalidPhoneError: 'मोबाइल नंबर 6–9 से शुरू होने वाला 10 अंकों का वैध भारतीय नंबर होना चाहिए।',
      invalidDobError: 'जन्म तिथि एक वैध कैलेंडर दिनांक होनी चाहिए।',
      futureDobError: 'जन्म तिथि भविष्य की नहीं हो सकती।',
      invalidAgeError: 'जन्म तिथि के अनुसार आवेदक की आयु अमान्य है।',
      invalidAddressError: 'जिला या पते में अमान्य चिह्न या असमर्थित अक्षर हैं।',
      hideCurrentPassword: 'वर्तमान पासवर्ड छिपाएँ',
      showCurrentPassword: 'वर्तमान पासवर्ड दिखाएँ',
      hideNewPassword: 'नया पासवर्ड छिपाएँ',
      showNewPassword: 'नया पासवर्ड दिखाएँ',
    },
    physicalForm: {
      title: 'भौतिक फ़ॉर्म सहायक',
      subtitle: 'अपने कागजी फ़ॉर्म की फ़ोटो या PDF अपलोड करें और बटन दबाएँ—आपको फ़ॉर्म के हर एक रकाने को भरने की सरल जानकारी और उदाहरण तुरंत दिखाई देंगे।',
      uploadLabel: 'कागजी फ़ॉर्म की फ़ोटो या PDF अपलोड करें (PDF, JPG, PNG · अधिकतम 15 MB)',
      manualLabel: 'छपा हुआ पाठ या अतिरिक्त नोट्स (वैकल्पिक / मैन्युअल विकल्प)',
      analyzeBtn: 'अपलोड की गई फ़ाइल पढ़ें और सभी रकाने दिखाएँ',
      analyzing: 'फ़ॉर्म के सभी रकाने पढ़े जा रहे हैं...',
      manualModeNotice: 'यह किसी भी छपे हुए सरकारी, बैंक, छात्रवृत्ति या प्रवेश फ़ॉर्म की फ़ोटो या PDF के लिए काम करता है।',
      disclaimer: 'केवल मार्गदर्शन: सभी अंतिम नियम और पात्रता संबंधित कार्यालय या कॉलेज से सत्यापित करें।',
      uncertainBadge: 'अस्पष्ट पाठ — कागजी फॉर्म से मिलाकर जांचें',
      chooseFilePrompt: 'फ़ोटो या PDF चुनने के लिए यहाँ क्लिक करें',
      previewLabel: 'पूर्वावलोकन',
      pdfReadyLabel: 'PDF तैयार है',
      uploadedFormDetailsFallback: 'अपलोड किए गए फ़ॉर्म का विवरण',
      printedLabelPrefix: 'मुद्रित शीर्षक',
      noFieldsReadError: 'इस फ़ाइल से कोई रकाना पढ़ा नहीं जा सका। कृपया अधिक स्पष्ट फ़ोटो अपलोड करें या नीचे छपे हुए रकानों के नाम लिखें।',
      emptyFileError: 'चुनी गई फ़ाइल खाली (0 बाइट्स) है। कृपया वैध PDF, JPG या PNG चुनें।',
      unsupportedExtError: 'असमर्थित फ़ाइल एक्सटेंशन। केवल PDF, JPG और PNG फ़ाइलें अनुमत हैं।',
      oversizeFileError: 'फ़ाइल का आकार अधिकतम 15 MB की सीमा से अधिक है।',
      missingInputError: 'कृपया पहले कागजी फ़ॉर्म की फ़ोटो/PDF अपलोड करें या नीचे मुद्रित रकानों का विवरण लिखें।',
      networkError: 'स्कैनिंग सेवा तक पहुँचा नहीं जा सका (फ़ाइल बड़ी हो सकती है या कनेक्शन समय समाप्त हुआ)। कृपया पुनः प्रयास करें या नीचे मैन्युअल रूप से रकाने लिखें।',
      manualFallbackTitle: 'स्वचालित पठन पूरा नहीं हो सका — बिना डेटा खोए आगे बढ़ें',
      manualFallbackBody: 'आपकी चुनी गई फ़ाइल सुरक्षित है। आप स्पष्ट फ़ोटो से दोबारा प्रयास कर सकते हैं, नीचे दिए बॉक्स में फ़ॉर्म के छपे हुए शीर्षक लिखकर विश्लेषण कर सकते हैं, या हमारे निर्देशित डिजिटल फ़ॉर्म खोल सकते हैं।',
      manualFormNameLabel: 'फ़ॉर्म का नाम (वैकल्पिक)',
      manualFormNamePlaceholder: 'जैसे: बोनाफ़ाइड प्रमाणपत्र फ़ॉर्म / छात्रावास आवेदन',
      manualPlaceholder: 'कागजी फ़ॉर्म के छपे हुए बॉक्स या शीर्षक लिखें/पेस्ट करें (जैसे: आवेदक का नाम, जाति श्रेणी, वार्षिक आय, बैंक IFSC, अभिभावक हस्ताक्षर)...',
      analyzeManualBtn: 'लिखे हुए पाठ का विश्लेषण करें',
      tryAgainBtn: 'फ़ाइल स्कैन पुनः प्रयास करें',
      clearFileBtn: 'फ़ाइल हटाएँ',
      browseGuidedBtn: 'निर्देशित फ़ॉर्म देखें',
      confidenceNoteLabel: 'पठन टिप्पणी',
      rawTextToggleLabel: 'पढ़ा गया मूल पाठ',
    },
    admin: {
      restrictedMsg: 'प्रवेश प्रतिबंधित है। व्यवस्थापक (एडमिन) अनुमतियाँ आवश्यक हैं।',
      title: 'प्रशासन कंसोल',
      subtitle: 'सक्रिय जन-सेवा मार्गदर्शिकाएँ, सत्यापन तिथियाँ और सिस्टम गतिविधियाँ प्रबंधित करें।',
      usersCount: 'पंजीकृत उपयोगकर्ता',
      appsCount: 'सहेजे गए आवेदन',
      transfersCount: 'बनाए गए ट्रांसफ़र कोड',
      receiptsCount: 'पुष्टिकृत रसीदें',
      guidesHeading: 'उपलब्ध सेवा मार्गदर्शिकाएँ',
      colServiceId: 'सेवा आईडी',
      colVersion: 'संस्करण',
      colSourceDate: 'आधिकारिक स्रोत व सत्यापन तिथि',
      colStatus: 'स्थिति',
      colActions: 'कार्रवाई',
      activateBtn: 'सक्रिय करें',
      disableBtn: 'निष्क्रिय करें',
      recentActivityHeading: 'हाल की सिस्टम गतिविधि',
      clearAllBtn: 'सभी गतिविधियाँ हटाएँ',
      noActivityMsg: 'हाल की कोई सिस्टम गतिविधि नहीं है।',
      colTimestamp: 'समय',
      colEvent: 'गतिविधि',
      colRole: 'भूमिका',
      colResource: 'संसाधन',
      clearBtn: 'हटाएँ',
      statusUpdatedMsg: '"{id}" की स्थिति {status} पर अपडेट की गई।',
      activityClearedMsg: 'हाल की सिस्टम गतिविधियाँ हटा दी गईं।',
    },
    about: {
      kicker: 'फॉर्मबंधु · बहुभाषी आवेदन मार्गदर्शन प्रणाली',
      title: 'फॉर्मबंधु सुरक्षित और स्पष्ट रूप से कैसे काम करता है',
      subtitle: 'फॉर्मबंधु आवेदकों को अंग्रेजी, हिंदी या मराठी में चरण-दर-चरण मार्गदर्शन, निजी दस्तावेज़ जांच और त्वरित पुष्टिकरण रसीद के साथ जन-सेवा फ़ॉर्म तैयार करने में मदद करता है।',
      diagramHeading: 'सिस्टम आर्किटेक्चर और डेटा प्रवाह',
      diagramSubtitle: 'लागू प्रोटोटाइप कनेक्शन ठोस रेखाओं में दिखाए गए हैं; भविष्य के सरकारी API मार्गों के लिए आधिकारिक अनुमति आवश्यक है और वे टूटी रेखाओं में दिखाए गए हैं।',
      diagramAria: 'फॉर्मबंधु सिस्टम आर्किटेक्चर आरेख',
      objectivesHeading: 'अनुसंधान उद्देश्य',
      objectives: [
        'एकल स्कीमा-आधारित इंजन का प्रदर्शन करना जो अलग-अलग छात्रवृत्ति और प्रवेश कार्यप्रवाहों को संचालित करता है।',
        'टेम्पलेट संस्करण अपरिवर्तनीयता बनाए रखना ताकि अपडेट के बाद भी पुराने ड्राफ़्ट सुरक्षित रहें।',
        'सक्रिय उपयोगकर्ता डेटा को खोए बिना अंग्रेजी, हिंदी और मराठी में स्पष्ट मार्गदर्शन प्रदान करना।',
        'आवेदक के संदर्भ के लिए सत्यापन योग्य पुष्टिकरण कोड और प्रिंट करने योग्य रसीद तैयार करना।',
      ],
      methodologyHeading: 'मूल्यांकन पद्धति',
      methodologySubtitle: 'काल्पनिक आंकड़ों के बजाय, यह प्रोटोटाइप वास्तविक परीक्षण सत्रों में निम्नलिखित बिंदुओं को मापने में सहायता करता है:',
      methodologyPoints: [
        'स्पष्ट उदाहरणों और "कहाँ मिलेगा" निर्देशों के साथ तैयारी में बचाया गया समय।',
        'रसीद बनाने से पहले त्रुटि पहचान दर और दस्तावेज़ सूची की पूर्णता।',
        'अंग्रेजी, हिंदी और मराठी कार्यप्रवाहों में फ़ील्ड मैपिंग की स्पष्टता।',
        'अंग्रेजी, हिंदी और मराठी भाषी उपयोगकर्ताओं की समझ संबंधी प्रतिक्रिया।',
      ],
      inspectCatalogueBtn: 'सेवा सूची में लाइव टेम्पलेट देखें',
    },
    faq: {
      title: 'सहायता एवं सामान्य प्रश्न',
      subtitle: 'फॉर्मबंधु आपके आवेदन और रसीद तैयार करने में कैसे मदद करता है, इसकी स्पष्ट जानकारी।',
      items: [
        {
          q: 'क्या फॉर्मबंधु सीधे महाडीबीटी या सीईटी सेल पर आवेदन सबमिट करता है?',
          a: 'नहीं। फॉर्मबंधु सरल भाषा में हर रकाने की जानकारी तैयार करने, दस्तावेज़ निजी रूप से सहेजने और सारांश रसीद बनाने में मदद करता है। अंतिम आधिकारिक आवेदन हमेशा महाडीबीटी, सीईटी सेल या आपले सरकार पोर्टल पर स्वयं सबमिट करना होता है।',
        },
        {
          q: 'चरण 4 में सबमिशन कोड और रसीद कैसे काम करते हैं?',
          a: 'फ़ॉर्म जांचने के बाद "सबमिशन कोड बनाएँ" पर क्लिक करें। मिले हुए कोड को ठीक नीचे वाले बॉक्स में पेस्ट करके "विवरण और रसीद दिखाएँ" दबाएँ, जिससे आपका पूरा विवरण और रसीद दिख जाएगी।',
        },
        {
          q: 'पेज रिफ्रेश या लॉग आउट करने पर मेरी भाषा और डेटा का क्या होता है?',
          a: 'आपकी चुनी हुई भाषा (अंग्रेजी, हिंदी या मराठी) रिफ्रेश और लॉगिन/लॉगआउट के बाद भी हमेशा वही रहती है जब तक आप स्वयं उसे न बदलें।',
        },
        {
          q: 'क्या अपलोड किए गए दस्तावेज़ सार्वजनिक रूप से उपलब्ध होते हैं?',
          a: 'नहीं। फ़ाइल सामग्री सर्वर पर सत्यापित होती है, निजी संग्रह में रखी जाती है और केवल आपके प्रमाणित खाते के लिए ही सुलभ होती है।',
        },
      ],
    },
  },
  mr: {
    nav: {
      catalogue: 'सेवा यादी',
      workspace: 'माझे अर्ज',
      physicalForm: 'छापील फॉर्म',
      help: 'मदत व प्रश्न',
      about: 'माहिती व रचना',
      admin: 'प्रशासन',
      profile: 'प्रोफाइल व गोपनीयता',
      signIn: 'साइन इन',
      dashboard: 'डॅशबोर्ड',
      signOut: 'लॉग आउट',
    },
    common: {
      languageLabel: 'भाषा',
      lightMode: 'लाईट',
      darkMode: 'डार्क',
      syntheticNotice: 'सराव वातावरण: चाचणी करताना नमुना अर्जदार माहिती वापरा. खरे आधार, पॅन किंवा बँक पासवर्ड टाकू नका.',
      loading: 'लोड होत आहे...',
      save: 'जतन करा',
      saving: 'जतन होत आहे...',
      cancel: 'रद्द करा',
      delete: 'हटवा',
      edit: 'बदल करा',
      resume: 'पुढे चालू ठेवा',
      viewDetails: 'उघडा',
      officialPortalLink: 'अधिकृत पोर्टलवर तपासा',
      lastVerified: 'शेवटची पडताळणी',
      version: 'टेम्पलेट आवृत्ती',
      requiredFieldMark: 'आवश्यक',
      back: 'मागे',
      next: 'पुढे जा',
      prototypeDisclaimer:
        'फॉर्मबंधू सध्या एक प्रोटोटाइप आहे, जो वापरकर्त्यांना फॉर्म भरण्याची पद्धत समजून घेण्यासाठी आणि सराव करण्यासाठी तयार केला आहे. येथे फॉर्म पूर्ण केल्यास कोणताही अर्ज कोणत्याही सरकारी विभाग किंवा अधिकृत प्राधिकरणाकडे सबमिट होत नाही.',
      yes: 'होय',
      no: 'नाही',
      confirm: 'निश्चित करा',
      close: 'बंद करा',
      optional: 'ऐच्छिक',
      preview: 'पूर्वावलोकन',
      reference: 'संदर्भ',
      stepsLabel: 'टप्पे',
      footerTagline: 'मार्गदर्शित लोकसेवा अर्ज पूर्वतयारी सहाय्यक',
      creatingWorkspace: 'अर्ज कार्यक्षेत्र तयार होत आहे...',
      returnToDashboard: 'डॅशबोर्डवर परत जा',
      unableToLoadApp: 'अर्ज लोड करता आला नाही.',
      resetting: 'रीसेट होत आहे...',
      hidePassword: 'पासवर्ड लपवा',
      showPassword: 'पासवर्ड दाखवा',
      switchToLight: 'लाईट मोडवर बदला',
      switchToDark: 'डार्क मोडवर बदला',
      openMenu: 'नेव्हिगेशन मेनू उघडा',
      closeMenu: 'नेव्हिगेशन मेनू बंद करा',
      ariaWorkflowSteps: 'अर्ज कार्यप्रवाह टप्पे',
      portalStatusPending: 'प्रलंबित',
      portalStatusRedeemed: 'निश्चित झाले',
      portalStatusExpired: 'मुदत संपली',
      portalStatusRevoked: 'रद्द केले',
    },
    landing: {
      kicker: 'महाराष्ट्र लोकसेवा अर्ज सहाय्य',
      headline: 'तुमच्या भाषेत सहजपणे फॉर्म तयार करा, सर्व अटी तपासा आणि तुमची पावती मिळवा.',
      subheadline:
        'फॉर्मबंधू इंग्रजी, हिंदी आणि मराठीमध्ये महाराष्ट्र शिष्यवृत्ती व महाविद्यालयीन प्रवेश फॉर्म भरण्यासाठी टप्प्याटप्प्याने मदत करते—अंतिम तपासणी व अधिकृत सबमिशन पूर्णपणे तुमच्या हातात राहते.',
      primaryCta: 'फॉर्म पहा',
      secondaryCta: 'हे कसे काम करते',
      guidesKicker: 'तयार मार्गदर्शक',
      guidesTitle: 'लोकप्रिय फॉर्मसाठी टप्प्याटप्प्याने मदत',
      guidesSubtitle: 'इंग्रजी, हिंदी किंवा मराठीत स्पष्ट सूचनांसह माहिती भरण्यासाठी खालीलपैकी एक फॉर्म निवडा:',
      guideScholarshipTitle: 'महाराष्ट्र पोस्ट-मॅट्रिक शिष्यवृत्ती',
      guideScholarshipDesc: 'योजना निवड, शैक्षणिक माहिती आणि कागदपत्रांची यादी',
      guideAdmissionTitle: 'महाराष्ट्र महाविद्यालय प्रवेश तयारी',
      guideAdmissionDesc: 'CET सेल CAP आणि सामान्य कॉलेज प्रवेश तयारी',
      guidePaperTitle: 'कागदी फॉर्म फोटो / PDF सहाय्यक',
      guidePaperDesc: 'कागदी फॉर्म अपलोड करा, फॉर्मचे नाव निवडा आणि काय भरायचे ते पहा',
      howTitle: 'फॉर्मबंधू 3 सोप्या टप्प्यांत कशी मदत करते',
      openPhysicalFormBtn: 'छापील फॉर्म सहाय्यक उघडा',
      step1Title: '01. तुमचा फॉर्म निवडा',
      step1Body: 'यादीतून शिष्यवृत्ती, कॉलेज प्रवेश किंवा प्रमाणपत्र फॉर्म निवडा. सर्व माहिती इंग्रजी, हिंदी किंवा मराठीत दिसते.',
      step2Title: '02. स्पष्ट सूचनांसह फॉर्म भरा',
      step2Body: 'प्रत्येक रकान्यात काय लिहायचे, तो क्रमांक कोणत्या कागदपत्रावर सापडेल आणि कोणती कागदपत्रे तयार ठेवायची ते सोप्या भाषेत पहा.',
      step3Title: '03. कोड तयार करा आणि पावती पहा',
      step3Body: 'तुमचा फॉर्म तपासल्यानंतर एक पुष्टीकरण कोड तयार करा आणि संपूर्ण तपशील व पावती पाहण्यासाठी लगेच खाली तो कोड टाका.',
      scopeTitle: 'महत्त्वाची माहिती',
      scopePrototypeTitle: 'A. सध्याच्या सुविधा',
      scopePrototype: 'इंग्रजी/हिंदी/मराठीत मार्गदर्शित फॉर्म, खाजगी कागदपत्र अपलोड, छापील फॉर्म सहाय्यक आणि पावती निर्मिती.',
      scopeDemoTitle: 'B. सराव पद्धत',
      scopeDemo: 'चाचणीसाठी नमुना माहिती वापरा. कोडची खात्री केल्यानंतर तुमचा पावती क्रमांक डॅशबोर्डवर जतन केला जातो.',
      scopeFutureTitle: 'C. अधिकृत पोर्टल',
      scopeFuture: 'अंतिम अधिकृत अर्ज नेहमी महाडीबीटी, सीईटी सेल किंवा आपले सरकारवर स्वतः तपासून सबमिट करा.',
    },
    catalogue: {
      title: 'सेवा यादी',
      subtitle: 'खालीलपैकी मार्गदर्शित फॉर्म निवडा. प्रत्येक फॉर्म इंग्रजी, हिंदी आणि मराठीत उपलब्ध आहे.',
      allCategories: 'सर्व श्रेणी',
      startApplication: 'अर्ज सुरू करा',
      inspectTemplate: 'तपशील पहा',
      intendedFor: 'अपेक्षित अर्जदार गट',
      authority: 'संदर्भ प्राधिकरण',
      eligibilityNote: 'तयारी मार्गदर्शन',
      verifiedPoints: 'पडताळलेले संदर्भ मुद्दे',
      pendingConfirmation: 'अधिकृत पोर्टलवर थेट तपासण्याचे मुद्दे',
    },
    auth: {
      signInTitle: 'फॉर्मबंधूमध्ये साइन इन करा',
      registerTitle: 'नवीन अर्जदार खाते तयार करा',
      emailLabel: 'ईमेल पत्ता',
      passwordLabel: 'पासवर्ड',
      fullNameLabel: 'पूर्ण नाव',
      signInBtn: 'साइन इन करा',
      registerBtn: 'खाते तयार करा',
      switchToRegister: 'नवीन खाते हवे आहे? येथे नोंदणी करा',
      switchToLogin: 'आधीच खाते आहे? साइन इन करा',
      forgotPasswordBtn: 'पासवर्ड विसरलात?',
      forgotNoticeTitle: 'पासवर्ड पुनर्प्राप्ती स्थिती',
      requestResetBtn: 'पासवर्ड रीसेटची विनंती करा',
    },
    dashboard: {
      title: 'अर्जदार डॅशबोर्ड',
      subtitle: 'जतन केलेले ड्राफ्ट पुन्हा उघडा, अपलोड केलेली कागदपत्रे व्यवस्थापित करा आणि पावती स्थिती पहा.',
      newApplicationBtn: 'नवीन अर्ज सुरू करा',
      resetDemoBtn: 'नमुना माहिती रीसेट करा',
      emptyTitle: 'अद्याप कोणताही अर्ज जतन केलेला नाही',
      emptyBody: 'सुरुवात करण्यासाठी सेवा यादीतून महाराष्ट्र शिष्यवृत्ती किंवा प्रवेश फॉर्म निवडा.',
      colApplication: 'अर्ज',
      colTemplate: 'फॉर्म व आवृत्ती',
      colUpdated: 'शेवटचा बदल',
      colStatus: 'स्थिती',
      colReference: 'पावती कोड',
      colActions: 'कृती',
      confirmDelete: 'हा अर्ज आणि त्यातील सर्व अपलोड केलेली कागदपत्रे कायमची हटवायची का?',
    },
    statuses: {
      draft: 'ड्राफ्ट',
      ready_for_review: 'पुनरावलोकनासाठी तयार',
      ready_to_transfer: 'कोड तयार झाला',
      transfer_approved: 'कोड तयार झाला',
      populated_on_test_portal: 'पुष्टी झाली',
      user_reported_submitted: 'सबमिट केले',
      demo_submission_confirmed: 'पावती निश्चित झाली',
    },
    engine: {
      stepForm: '1. मार्गदर्शित फॉर्म',
      stepDocuments: '2. कागदपत्र यादी',
      stepReview: '3. पुनरावलोकन व तपासणी',
      stepTransfer: '4. कोड व पावती',
      saveDraftBtn: 'ड्राफ्ट जतन करा',
      savedBanner: 'ड्राफ्ट तुमच्या खात्यात जतन झाला आहे.',
      validateAndContinue: 'तपासा आणि पुढे जा',
      validationErrorsTitle: 'पुढे जाण्यापूर्वी कृपया खालील त्रुटी दुरुस्त करा:',
      fieldHelpLabel: 'कसे भरावे आणि कुठे सापडेल',
      exampleLabel: 'उदाहरण',
      noConditionalChecklist: 'तुमच्या सध्याच्या निवडीसाठी कोणतेही कागदपत्र लागू नाही.',
      uploadFileBtn: 'फाइल अपलोड करा',
      acceptedFormats: 'स्वीकृत: PDF, JPG, PNG (कमाल 5 MB, खाजगी साठवणूक)',
      reviewTitle: 'अर्ज सारांश तपासा',
      reviewSubtitle: 'खालील सर्व माहिती तपासा. भाषा बदलल्यास भरलेली माहिती जशीच्या तशी राहते.',
      transferTitle: 'सबमिशन कोड तयार करा आणि पावती पहा',
      transferSubtitle: 'टप्पा 1: तुमचा तपशील निश्चित करून कोड तयार करा. टप्पा 2: तुमचा संपूर्ण तपशील आणि पावती पाहण्यासाठी लगेच खाली तो कोड टाका.',
      selectFieldsLabel: 'पावतीमध्ये समाविष्ट करायचा तपशील',
      approveTransferBtn: 'सबमिशन कोड तयार करा',
      transferCodeLabel: 'तुमचा तयार झालेला कोड',
      expiresLabel: 'वैध वेळ',
      verifyReceiptTitle: 'अर्ज तपशील आणि पावती पहा',
      verifyReceiptBody: 'वर तयार झालेला कोड येथे पेस्ट करा आणि तुमचा संपूर्ण तपशील व पावती पाहण्यासाठी "तपशील आणि पावती दाखवा" वर क्लिक करा.',
      verifyReceiptBtn: 'तपशील आणि पावती दाखवा',
      formHistoryTitle: 'फॉर्म इतिहास',
      unsupportedTransferNote: 'हे मार्गदर्शक फक्त सरावासाठी आहे आणि पावती कोड तयार करत नाही.',
      replaceFileBtn: 'फाइल बदला',
      docMissingBanner: 'पुढे जाण्यापूर्वी कृपया सर्व आवश्यक कागदपत्रे अपलोड करा.',
      docContentMatched: 'स्वरूप वैध · मजकूर जुळला (प्रोटोटाइप तपासणी)',
      docManualReview: 'स्वरूप वैध · प्रत्यक्ष तपासणी आवश्यक',
      docSingleFileRule: 'प्रत्येक आवश्यकतेसाठी कमाल 1 फाइल',
      multiDocRule: '{n} स्वतंत्र कागदपत्रे आवश्यक',
      multiDocProgress: '{done} / {total} अपलोड केले',
      legacyCombinedDocNote: 'पूर्वी अपलोड केलेली एकत्रित फाइल (कृपया वरील प्रत्येक आवश्यक कागदपत्र स्वतंत्रपणे अपलोड करा आणि ही जुनी नोंद हटवा).',
      completionTitle: 'तुमचा फॉर्म यशस्वीरित्या पूर्ण झाला आहे!',
      completionNotice:
        'हा फॉर्मबंधूचा प्रोटोटाइप आहे. तुमची माहिती कोणत्याही सरकारी विभाग किंवा अधिकृत प्राधिकरणाकडे सबमिट केलेली नाही. हा फॉर्म केवळ प्रात्यक्षिक आणि सरावासाठी आहे.',
      goToDashboardBtn: 'डॅशबोर्डवर जा',
      closeModalBtn: 'येथेच रहा आणि पावती पहा',
      draftLabelTitle: 'अर्ज ड्राफ्ट नाव (तुमच्या इतिहास यादीसाठी)',
      maxSizeMbRule: 'कमाल {n} MB',
      checkingAndUploading: 'तपासणी व अपलोड होत आहे...',
      uploadedDocsCount: 'अपलोड केलेली कागदपत्रे',
      noFilesYet: 'अद्याप कोणतीही फाइल अपलोड केलेली नाही. टप्पा 2 मध्ये आवश्यक कागदपत्रे अपलोड करा.',
      completePracticeBtn: 'सराव फॉर्म पूर्ण करा',
      fieldValueLabel: 'मूल्य',
      emptyValueLabel: '(रिकामे)',
      generatingCode: 'कोड तयार होत आहे...',
      copiedBtn: 'कॉपी झाले',
      copyCodeBtn: 'कोड कॉपी करा',
      expireCopyHint: 'तुमचा संपूर्ण अर्ज तपशील आणि पावती पाहण्यासाठी हा कोड कॉपी करा आणि लगेच खालील बॉक्समध्ये पेस्ट करा.',
      colPortal: 'पोर्टल',
      colStatus: 'स्थिती',
      colCreated: 'तयार वेळ',
      colAction: 'कृती',
      admissionPortalName: 'प्रवेश पोर्टल',
      scholarshipPortalName: 'शिष्यवृत्ती पोर्टल',
      revokeBtn: 'रद्द करा',
      checkingCode: 'तपासत आहे...',
      officialReceiptHeading: 'अधिकृत अर्ज सारांश आणि पावती',
      confirmedAtLabel: 'पुष्टी वेळ',
      receiptCodeShort: 'पावती कोड',
      downloadPdfBtn: 'PDF डाउनलोड करा',
      downloadReceiptPdfBtn: 'पावती PDF डाउनलोड करा',
      attachedDocsHeading: 'जोडलेली कागदपत्रे',
      noDocsAttached: 'कोणतीही कागदपत्रे जोडलेली नाहीत.',
      docExtractionFailed: 'स्वरूप वैध · स्वयंचलित वाचन अयशस्वी (प्रत्यक्ष तपासणी आवश्यक)',
      enterCodeError: 'कृपया वर दाखवलेला कोड येथे प्रविष्ट करा.',
      confirmedToastPrefix: 'निश्चित झाले (',
      confirmedToastSuffix: '). तुमचा संपूर्ण अर्ज तपशील आणि पावती खाली दिली आहे.',
      clientFileEmpty: '"{name}" फाइल रिकामी (0 बाइट्स) आहे. कृपया वैध फाइल अपलोड करा.',
      clientFileTooLarge: '"{name}" फाइल {max} MB कमाल मर्यादेपेक्षा मोठी आहे.',
      clientFileBadExt: 'असमर्थित फाइल स्वरूप ".{ext}". या रकान्यासाठी परवानगी असलेली स्वरूपे: {allowed}.',
      clientFileBadSignature: '"{name}" ही अस्सल {ext} फाइल स्वाक्षरीशी जुळत नाही (नाव बदललेली किंवा खराब फाइल असू शकते).',
      clientFileCorrupt: '"{name}" खराब झालेली आहे किंवा खूप लहान आहे.',
      pdfTitle: 'फॉर्मबंधू - अधिकृत अर्ज पावती',
      pdfServiceForm: 'सेवा फॉर्म',
      pdfAppTitle: 'अर्ज शीर्षक',
      pdfStatusConfirmed: 'स्थिती: निश्चित झाली',
      pdfFooterNote: 'फॉर्मबंधूद्वारे तयार केलेले. अंतिम अधिकृत अर्ज नेहमी अधिकृत सरकारी पोर्टलवर स्वतः पूर्ण करा.',
      closeDialogAria: 'पुष्टीकरण संवाद बंद करा',
    },
    profile: {
      signInRequiredMsg: 'तुमची प्रोफाइल आणि गोपनीयता सेटिंग्ज व्यवस्थापित करण्यासाठी कृपया साइन इन करा.',
      langThemeTitle: 'भाषा आणि डिस्प्ले प्राधान्ये',
      langThemeSubtitle: 'तुम्ही निवडलेली भाषा संपूर्ण फॉर्मबंधू प्रणालीवर लागू होते आणि तुम्ही लॉग आउट किंवा रिफ्रेश केले तरीही कायम राहते.',
      appearanceLabel: 'दिसण्याचा मोड (थीम)',
      applicantDetailsTitle: 'अर्जदार तपशील',
      fullNameLabel: 'पूर्ण नाव',
      districtLabel: 'डीफॉल्ट जिल्हा',
      phoneLabel: 'मोबाईल क्रमांक',
      dobLabel: 'जन्मतारीख',
      addressLabel: 'पत्रव्यवहाराचा पत्ता',
      saveProfileBtn: 'प्रोफाइल जतन करा',
      profileSavedMsg: 'प्रोफाइल प्राधान्ये जतन केली आहेत.',
      changePasswordTitle: 'पासवर्ड बदला',
      currentPasswordLabel: 'सध्याचा पासवर्ड',
      newPasswordLabel: 'नवीन पासवर्ड (किमान 8 अक्षरे)',
      updatePasswordBtn: 'पासवर्ड अपडेट करा',
      passwordUpdatedMsg: 'पासवर्ड यशस्वीरित्या बदलला आहे.',
      privacyTitle: 'गोपनीयता सूचना आणि डेटा नियंत्रण',
      collectedDataLabel: 'गोळा केलेली माहिती:',
      collectedDataText: 'तुमचे जतन केलेले अर्ज ड्राफ्ट, निवडलेली योजना/प्रवेश प्राधान्ये आणि अपलोड केलेल्या PDF/फोटो फाइल्स.',
      privateStorageLabel: 'खाजगी साठवणूक:',
      privateStorageText: 'फाइल्स आणि ड्राफ्ट प्रत्येक वापरकर्ता खात्यात खाजगीरित्या ठेवले जातात आणि इतर अर्जदार ते पाहू शकत नाहीत.',
      receiptCodeLabel: 'पुष्टीकरण कोड:',
      receiptCodeText: 'तुमचा तयार झालेला सबमिशन कोड वापरून तुम्ही तुमच्या अर्जाचा संपूर्ण सारांश आणि पावती पाहू व प्रिंट करू शकता.',
      officialPortalsLabel: 'अधिकृत पोर्टल:',
      officialPortalsText: 'फॉर्मबंधू हे पूर्वतयारीसाठी मदतनीस आहे आणि ते थेट महाडीबीटी, सीईटी सेल किंवा आपले सरकारशी जोडलेले नाही.',
      deleteAccountBtn: 'माझे खाते आणि माहिती हटवा',
      deleteConfirmMsg: 'तुमचे खाते, अर्ज आणि अपलोड केलेल्या फाइल्स कायमच्या हटवायच्या का?',
      confirmDeleteBtn: 'कायमचे हटवण्याची पुष्टी करा',
      invalidNameError: 'पूर्ण नावात फक्त वैध अक्षरे असणे आवश्यक आहे (2–100 अक्षरे, अंक किंवा निरर्थक अक्षरे नकोत).',
      invalidPhoneError: 'मोबाईल क्रमांक 6–9 ने सुरू होणारा 10 अंकी वैध भारतीय क्रमांक असावा.',
      invalidDobError: 'जन्मतारीख वैध कॅलेंडर तारीख असणे आवश्यक आहे.',
      futureDobError: 'जन्मतारीख भविष्यातील असू शकत नाही.',
      invalidAgeError: 'जन्मतारखेनुसार अर्जदाराचे वय अवैध आहे.',
      invalidAddressError: 'जिल्हा किंवा पत्त्यामध्ये अवैध चिन्हे किंवा असमर्थित अक्षरे आहेत.',
      hideCurrentPassword: 'सध्याचा पासवर्ड लपवा',
      showCurrentPassword: 'सध्याचा पासवर्ड दाखवा',
      hideNewPassword: 'नवीन पासवर्ड लपवा',
      showNewPassword: 'नवीन पासवर्ड दाखवा',
    },
    physicalForm: {
      title: 'छापील फॉर्म सहाय्यक',
      subtitle: 'तुमच्या कागदी फॉर्मचा फोटो किंवा PDF अपलोड करा आणि बटण दाबा—फॉर्ममधील सर्व रकान्यांमध्ये काय लिहावे, माहिती कुठे पहावी आणि उदाहरणे लगेच दिसतील.',
      uploadLabel: 'कागदी फॉर्मचा फोटो किंवा PDF अपलोड करा (PDF, JPG, PNG · कमाल 15 MB)',
      manualLabel: 'छापील मजकूर किंवा अतिरिक्त नोंदी (ऐच्छिक / मॅन्युअल पर्याय)',
      analyzeBtn: 'अपलोड केलेली फाइल वाचा आणि सर्व रकाने दाखवा',
      analyzing: 'फॉर्ममधील सर्व रकाने वाचले जात आहेत...',
      manualModeNotice: 'कोणत्याही छापील सरकारी, बँक, शिष्यवृत्ती किंवा प्रवेश फॉर्मच्या फोटो किंवा PDF साठी हे काम करते.',
      disclaimer: 'केवळ मार्गदर्शन: सर्व अंतिम नियम आणि पात्रता तुमच्या कॉलेज किंवा कार्यालयाकडून नक्की तपासा.',
      uncertainBadge: 'अस्पष्ट मजकूर — कागदी फॉर्मवरून तपासा',
      chooseFilePrompt: 'फोटो किंवा PDF निवडण्यासाठी येथे क्लिक करा',
      previewLabel: 'पूर्वावलोकन',
      pdfReadyLabel: 'PDF तयार आहे',
      uploadedFormDetailsFallback: 'अपलोड केलेल्या फॉर्मचा तपशील',
      printedLabelPrefix: 'छापील शीर्षक',
      noFieldsReadError: 'या फाइलमधून कोणतेही रकाने वाचता आले नाहीत. कृपया स्पष्ट फोटो अपलोड करा किंवा खाली छापील रकान्यांची नावे लिहा.',
      emptyFileError: 'निवडलेली फाइल रिकामी (0 बाइट्स) आहे. कृपया वैध PDF, JPG किंवा PNG निवडा.',
      unsupportedExtError: 'असमर्थित फाइल एक्स्टेंशन. फक्त PDF, JPG आणि PNG फाइल्सना परवानगी आहे.',
      oversizeFileError: 'फाइलचा आकार कमाल 15 MB मर्यादेपेक्षा जास्त आहे.',
      missingInputError: 'कृपया आधी कागदी फॉर्मचा फोटो/PDF अपलोड करा किंवा खाली छापील रकान्यांचा मजकूर लिहा.',
      networkError: 'स्कॅनिंग सेवेशी संपर्क होऊ शकला नाही (फाइल मोठी असू शकते किंवा वेळ संपला). कृपया पुन्हा प्रयत्न करा किंवा खाली रकाने स्वतः लिहा.',
      manualFallbackTitle: 'स्वयंचलित वाचन पूर्ण झाले नाही — तुमचे काम न गमावता पुढे जा',
      manualFallbackBody: 'तुमची निवडलेली फाइल सुरक्षित आहे. तुम्ही स्पष्ट फोटोसह पुन्हा प्रयत्न करू शकता, खालील बॉक्समध्ये फॉर्मचे छापील रकाने टाइप करून विश्लेषण करू शकता, किंवा मार्गदर्शित डिजिटल फॉर्म उघडू शकता.',
      manualFormNameLabel: 'फॉर्मचे नाव (ऐच्छिक)',
      manualFormNamePlaceholder: 'उदा.: बोनाफाईड प्रमाणपत्र फॉर्म / वसतिगृह अर्ज',
      manualPlaceholder: 'कागदी फॉर्मवरील छापील शीर्षके/रकाने येथे लिहा किंवा पेस्ट करा (उदा.: अर्जदाराचे नाव, जात प्रवर्ग, वार्षिक उत्पन्न, बँक IFSC, पालकांची स्वाक्षरी)...',
      analyzeManualBtn: 'लिहिलेल्या मजकुराचे विश्लेषण करा',
      tryAgainBtn: 'फाइल स्कॅन पुन्हा करा',
      clearFileBtn: 'फाइल काढा',
      browseGuidedBtn: 'मार्गदर्शित फॉर्म पहा',
      confidenceNoteLabel: 'वाचन नोंद',
      rawTextToggleLabel: 'वाचलेला मूळ मजकूर',
    },
    admin: {
      restrictedMsg: 'प्रवेश प्रतिबंधित आहे. प्रशासक (ॲडमिन) परवानगी आवश्यक आहे.',
      title: 'प्रशासक कन्सोल',
      subtitle: 'सक्रिय लोकसेवा मार्गदर्शिका, पडताळणी तारखा आणि प्रणालीतील घडामोडी व्यवस्थापित करा.',
      usersCount: 'नोंदणीकृत वापरकर्ते',
      appsCount: 'जतन केलेले अर्ज',
      transfersCount: 'तयार केलेले ट्रान्सफर कोड',
      receiptsCount: 'निश्चित झालेल्या पावत्या',
      guidesHeading: 'उपलब्ध सेवा मार्गदर्शिका',
      colServiceId: 'सेवा आयडी',
      colVersion: 'आवृत्ती',
      colSourceDate: 'अधिकृत स्रोत व पडताळणी तारीख',
      colStatus: 'स्थिती',
      colActions: 'कृती',
      activateBtn: 'सक्रिय करा',
      disableBtn: 'निष्क्रिय करा',
      recentActivityHeading: 'अलीकडील प्रणाली घडामोडी',
      clearAllBtn: 'सर्व घडामोडी हटवा',
      noActivityMsg: 'अलीकडील कोणतीही प्रणाली घडामोड नाही.',
      colTimestamp: 'वेळ',
      colEvent: 'घडामोड',
      colRole: 'भूमिका',
      colResource: 'साधन',
      clearBtn: 'हटवा',
      statusUpdatedMsg: '"{id}" ची स्थिती {status} अशी अद्ययावत केली.',
      activityClearedMsg: 'अलीकडील प्रणाली घडामोडी हटवल्या.',
    },
    about: {
      kicker: 'फॉर्मबंधू · बहुभाषिक अर्ज मार्गदर्शन प्रणाली',
      title: 'फॉर्मबंधू सुरक्षित आणि स्पष्टपणे कसे काम करते',
      subtitle: 'फॉर्मबंधू अर्जदारांना इंग्रजी, हिंदी किंवा मराठीत टप्प्याटप्प्याने मार्गदर्शन, खाजगी कागदपत्र तपासणी आणि त्वरित पुष्टीकरण पावतीसह लोकसेवा फॉर्म तयार करण्यास मदत करते.',
      diagramHeading: 'प्रणाली रचना आणि माहिती प्रवाह',
      diagramSubtitle: 'सध्या कार्यान्वित प्रोटोटाइप जोडण्या सलग रेषांमध्ये दाखवल्या आहेत; भविष्यातील सरकारी API मार्गांसाठी अधिकृत परवानगी आवश्यक असल्याने ते तुटक रेषांमध्ये दाखवले आहेत.',
      diagramAria: 'फॉर्मबंधू प्रणाली रचना आकृती',
      objectivesHeading: 'संशोधन उद्दिष्टे',
      objectives: [
        'विविध शिष्यवृत्ती आणि प्रवेश कार्यपद्धती चालवणारे एकच स्कीमा-आधारित इंजिन दाखवणे.',
        'टेम्पलेट आवृत्ती स्थिरता राखणे जेणेकरून अद्यतनानंतरही जुने ड्राफ्ट सुसंगत राहतील.',
        'वापरकर्त्याने भरलेली माहिती न गमावता इंग्रजी, हिंदी आणि मराठीत मार्गदर्शन देणे.',
        'अर्जदाराच्या संदर्भासाठी पडताळणीयोग्य कोड आणि प्रिंट करता येण्याजोग्या पावत्या तयार करणे.',
      ],
      methodologyHeading: 'मूल्यमापन पद्धती',
      methodologySubtitle: 'काल्पनिक आकडेवारी मांडण्याऐवजी, हा प्रोटोटाइप प्रत्यक्ष चाचणी सत्रांदरम्यान खालील बाबी मोजण्यास मदत करतो:',
      methodologyPoints: [
        'स्पष्ट उदाहरणे आणि "माहिती कुठे शोधावी" सूचनांमुळे तयारीसाठी वाचलेला वेळ.',
        'पावती तयार करण्यापूर्वी अचूक त्रुटी शोधणे आणि कागदपत्र यादीची पूर्णता.',
        'इंग्रजी, हिंदी आणि मराठी कार्यपद्धतींमधील रकान्यांच्या जोडणीची स्पष्टता.',
        'इंग्रजी, हिंदी आणि मराठी भाषिक वापरकर्त्यांचा आकलन अभिप्राय.',
      ],
      inspectCatalogueBtn: 'सेवा यादीत थेट टेम्पलेट पहा',
    },
    faq: {
      title: 'मदत आणि नेहमी विचारले जाणारे प्रश्न',
      subtitle: 'फॉर्मबंधू तुमचा अर्ज आणि पावती तयार करण्यात कशी मदत करते याची स्पष्ट माहिती.',
      items: [
        {
          q: 'फॉर्मबंधू थेट महाडीबीटी किंवा सीईटी सेलवर अर्ज सबमिट करते का?',
          a: 'नाही. फॉर्मबंधू सोप्या भाषेत प्रत्येक रकान्याची माहिती तयार करण्यास, कागदपत्रे खाजगीरित्या जतन करण्यास आणि सारांश पावती तयार करण्यास मदत करते. अधिकृत अर्ज नेहमी महाडीबीटी, सीईटी सेल किंवा आपले सरकार पोर्टलवर स्वतः सबमिट करणे आवश्यक आहे.',
        },
        {
          q: 'पायरी 4 मध्ये सबमिशन कोड आणि पावती कशी काम करते?',
          a: 'फॉर्म तपासल्यानंतर "सबमिशन कोड तयार करा" वर क्लिक करा. मिळालेला कोड लगेच खालील बॉक्समध्ये पेस्ट करून "तपशील आणि पावती दाखवा" दाबा, म्हणजे तुमचा संपूर्ण तपशील आणि पावती दिसेल.',
        },
        {
          q: 'पेज रिफ्रेश किंवा लॉग आउट केल्यास माझी भाषा आणि माहिती राहते का?',
          a: 'होय. तुम्ही निवडलेली भाषा (इंग्रजी, हिंदी किंवा मराठी) तुम्ही स्वतः बदलेपर्यंत प्रत्येक रिफ्रेश आणि लॉगिन/लॉगआउट नंतरही तशीच कायम राहते.',
        },
        {
          q: 'अपलोड केलेली कागदपत्रे सार्वजनिक असतात का?',
          a: 'नाही. फाइल्स सर्व्हरवर तपासल्या जातात, खाजगी फोल्डरमध्ये ठेवल्या जातात आणि फक्त तुमच्या प्रमाणित खात्यालाच उपलब्ध होतात.',
        },
      ],
    },
  },
};
