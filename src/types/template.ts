export type LanguageCode = 'en' | 'hi' | 'mr';

export interface LocalizedText {
  en: string;
  hi: string;
  mr: string;
  translationVerified?: boolean;
}

export type ConditionOperator = 'equals' | 'notEquals' | 'includes' | 'isTruthy';

export interface ConditionRule {
  field: string;
  operator: ConditionOperator;
  value?: string | boolean;
}

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'email'
  | 'tel'
  | 'select'
  | 'multiselect'
  | 'radio'
  | 'checkbox'
  | 'address';

export interface FieldOption {
  value: string;
  label: LocalizedText;
}

export type SemanticFieldType =
  | 'name'
  | 'email'
  | 'phone'
  | 'pincode'
  | 'dob'
  | 'pan'
  | 'ifsc'
  | 'aadhaar'
  | 'bank_account'
  | 'clean_text';

export interface FieldValidation {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  integerOnly?: boolean;
  pattern?: string;
  patternMessage?: LocalizedText;
  semanticType?: SemanticFieldType;
  notFuture?: boolean;
  minAge?: number;
  maxAge?: number;
}

export interface TemplateField {
  id: string;
  type: FieldType;
  label: LocalizedText;
  placeholder?: LocalizedText;
  explanation: LocalizedText;
  example?: LocalizedText;
  validation?: FieldValidation;
  options?: FieldOption[];
  showWhen?: ConditionRule[];
  reviewLabel?: LocalizedText;
  width?: 'full' | 'half';
}

export interface TemplateSection {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  guidanceNote?: LocalizedText;
  showWhen?: ConditionRule[];
  fields: TemplateField[];
}

export type DocumentCategory =
  | 'domicile'
  | 'income'
  | 'marksheet'
  | 'fee_receipt'
  | 'hostel'
  | 'disability'
  | 'leaving_certificate'
  | 'cet_scorecard'
  | 'pan'
  | 'aadhaar'
  | 'residence_proof'
  | 'passport_photo';

export interface DocumentSubSlot {
  id: string;
  name: LocalizedText;
  whyRequired?: LocalizedText;
  docCategory?: DocumentCategory;
  acceptedTypes?: ('pdf' | 'jpg' | 'png')[];
  maxSizeMb?: number;
  required?: boolean;
}

export interface DocumentRequirement {
  id: string;
  name: LocalizedText;
  whyRequired: LocalizedText;
  officialReference: LocalizedText;
  acceptedTypes: ('pdf' | 'jpg' | 'png')[];
  maxSizeMb: number;
  maxFiles?: number;
  docCategory?: DocumentCategory;
  required: boolean;
  showWhen?: ConditionRule[];
  subDocuments?: DocumentSubSlot[];
}

export interface PortalFieldMapping {
  sourceField: string;
  targetSelector: string;
  targetLabel: string;
  transform?: 'direct' | 'uppercase' | 'booleanYesNo';
}

export interface OfficialSourceInfo {
  authorityName: LocalizedText;
  portalName: string;
  officialUrl: string;
  academicYear: string;
  lastVerifiedDate: string;
  verifiedPoints: LocalizedText[];
  pendingConfirmationPoints: LocalizedText[];
}

export interface DestinationPortalConfig {
  portalId: string;
  portalName: LocalizedText;
  portalPath: string;
  supported: boolean;
  fieldMappings: PortalFieldMapping[];
}

export interface ServiceTemplateSchema {
  id: string;
  slug: string;
  categoryId: string;
  version: number;
  status: 'active' | 'disabled' | 'archived';
  title: LocalizedText;
  shortDescription: LocalizedText;
  intendedApplicantGroup: LocalizedText;
  eligibilityGuidance: LocalizedText;
  disclaimer: LocalizedText;
  officialSource: OfficialSourceInfo;
  destinationPortal: DestinationPortalConfig;
  sections: TemplateSection[];
  documentChecklist: DocumentRequirement[];
}

export type ApplicationStatus =
  | 'draft'
  | 'ready_for_review'
  | 'ready_to_transfer'
  | 'transfer_approved'
  | 'populated_on_test_portal'
  | 'user_reported_submitted'
  | 'demo_submission_confirmed';

export interface ApplicationRecord {
  id: string;
  userId: string;
  templateId: string;
  templateVersion: number;
  applicationType: string;
  title: string;
  status: ApplicationStatus;
  formData: Record<string, unknown>;
  submissionReference: string | null;
  portalRecordId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UploadedDocumentRecord {
  id: string;
  userId: string;
  applicationId: string;
  requirementId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status:
    | 'uploaded'
    | 'verified_format'
    | 'content_matched'
    | 'manual_review_needed'
    | 'invalid_document'
    | 'extraction_failed';
  verificationNote?: string;
  createdAt: string;
}

export interface TransferRequestRecord {
  id: string;
  codeHint: string;
  userId: string;
  applicationId: string;
  destinationPortalId: string;
  approvedScope: string[];
  status: 'pending' | 'redeemed' | 'expired' | 'revoked';
  expiresAt: string;
  redeemedAt: string | null;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: 'applicant' | 'admin';
  emailVerified: boolean;
  preferredLanguage: LanguageCode;
  isDemoAccount?: boolean;
  dob?: string;
  phone?: string;
  district?: string;
  taluka?: string;
  addressLine?: string;
  educationLevel?: string;
}
