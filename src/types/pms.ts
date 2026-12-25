export type PatientType = 'New' | 'Existing';
export type Gender = 'Male' | 'Female' | 'Other' | '';
export type AppointmentStatus =
  | 'Scheduled'
  | 'Confirmed'
  | 'Checked In'
  | 'Waiting'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | 'No Show';
export type AppointmentType = 'In Clinic' | 'Tele Consultation';
export type FollowUpStatus = 'Pending' | 'Reminded' | 'Completed' | 'Cancelled';
export type PaymentMode = 'Cash' | 'UPI' | 'Card' | 'Not Specified' | 'Bank Transfer' | 'Other';
export type TreatmentStatus = 'Advised' | 'Started' | 'In Progress' | 'Done';
export type ExpenseCategory = 'Lab Payment' | 'Staff Salary' | 'Rent' | 'Materials' | 'Other Expenses';

export type ToothCondition =
  | 'Healthy'
  | 'Caries'
  | 'Restoration'
  | 'Missing'
  | 'RCT'
  | 'Extraction'
  | 'Crown'
  | 'Implant'
  | 'Fracture'
  | 'Periodontal'
  | 'Other';

export type SheetTabName =
  | 'Patients'
  | 'Appointments'
  | 'FollowUps'
  | 'DentalChart'
  | 'Treatments'
  | 'Billing'
  | 'Payments'
  | 'Expenses'
  | 'Settings'
  | 'AuditLog'
  | 'TreatmentCatalog'
  | 'Prescriptions'
  | 'Bulk Import History'
  | 'WhatsAppQuotaLog';

export interface ClinicSettings {
  clinicId: string;
  clinicName: string;
  address: string;
  clinicPhone: string;
  clinicEmail: string;
  mapsLink: string;
  openingTime: string;
  closingTime: string;
  workingDays: string;
  ownerName: string;
  qualifications: string;
  mrn: string;
  registrationAuthority: string;
  doctorSignatureDataUrl: string;
  whatsappNumber: string;
  ownerEmail: string;
  logoDataUrl: string;
  rootFolderId: string;
  clinicFolderId: string;
  patientDocsFolderId: string;
  dentalImagesFolderId: string;
  invoicesFolderId: string;
  backupsFolderId: string;
  spreadsheetId: string;
  currencySymbol: string;
  gstEnabled: boolean;
  gstNumber: string;
  defaultTaxRate: number;
  invoicePrefix: string;
  enabledPaymentMethods: PaymentMode[];
  invoiceFooterText: string;
  defaultDurationMinutes: number;
  timeSlots: string[];
  aiEnabled?: boolean;
  aiProvider?: 'gemini' | 'disabled';
  aiModel?: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
  aiPrivacyConsentConfirmed?: boolean;
  aiDeidentifyPatientData?: boolean;
  timeZone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PatientRecord {
  id: string;
  name: string;
  age: string;
  gender: Gender;
  phone: string;
  chiefComplaint: string;
  medicalHistory: string;
  referralSource: string;
  patientType: PatientType;
  address: string;
  email: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentTreatmentItem {
  treatmentId: string;
  treatmentName: string;
  charge: number;
}

export interface AppointmentRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  patientAge: string;
  patientGender: Gender;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  chiefComplaint: string;
  purpose: string;
  treatments: AppointmentTreatmentItem[];
  totalCharges: number;
  status: AppointmentStatus;
  appointmentType?: AppointmentType;
  checkedInAt?: string;
  patientType: PatientType;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TreatmentCatalogItem {
  id: string;
  name: string;
  category: string;
  defaultCharge: number;
  description: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionMedicine {
  name: string;
  strength: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
}

export type PrescriptionTreatmentStatus = 'Planned' | 'Advised' | 'Started' | 'In Progress' | 'Done';

export interface PrescriptionTreatmentItem {
  id: string;
  treatmentId?: string;
  treatmentName: string;
  toothNumbers: string[];
  description: string;
  charges: number;
  status: PrescriptionTreatmentStatus;
  notes: string;
}

export interface TreatmentVisit {
  id: string; // VIS-...
  date: string; // YYYY-MM-DD
  procedurePerformed: string;
  clinicalNotes: string;
  paymentId?: string;
  paymentAmount?: number;
  paymentMode?: PaymentMode;
  createdAt: string;
}

export interface PrescriptionPostOpItem {
  id: string;
  heading?: string;
  text: string;
  selected: boolean;
  addOnKey?: string;
  addOnLabel?: string;
  dedupeTag?: string;
}

export interface PrescriptionPostOpGroup {
  id: string;
  category: string;
  treatmentLabel: string;
  instructions: string[];
  approved: boolean;
  source: 'template' | 'ai' | 'custom';
  templateKey?: string;
  selectedAddOns?: string[];
  items?: PrescriptionPostOpItem[];
  excludedFromPrescription?: boolean;
}

export interface PrescriptionRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientAge: string;
  patientGender: Gender;
  patientPhone: string;
  appointmentId: string;
  prescriptionDate: string; // YYYY-MM-DD
  chiefComplaint: string;
  medicalHistory: string;
  clinicalFindings: string;
  diagnosis: string;
  investigationAdvice: string;
  treatmentPlan: string;
  treatmentItems?: PrescriptionTreatmentItem[];
  totalTreatmentCharges?: number;
  medicines: PrescriptionMedicine[];
  postTreatmentAdvice: string;
  oralHygieneAdvice: string;
  postOpInstructions?: PrescriptionPostOpGroup[];
  followUpDate: string;
  additionalAdvice: string;
  version: number;
  parentPrescriptionId: string;
  doctorName: string;
  doctorQualifications: string;
  doctorMrn: string;
  doctorAuthority: string;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUpRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  treatment: string;
  followUpDate: string; // YYYY-MM-DD
  preferredTime: string; // HH:mm
  status: FollowUpStatus;
  notes: string;
  lastRemindedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface DentalChartRecord {
  id: string;
  patientId: string;
  toothNumber: string; // FDI 11-48 or 51-85
  dentition: 'Permanent' | 'Primary';
  condition: ToothCondition;
  surface: string; // e.g., O, M, D, B, L, MOD
  diagnosis: string;
  notes: string;
  recordedAt: string;
  recordedBy: string;
}

export interface TreatmentRecord {
  id: string;
  patientId: string;
  patientName: string;
  treatmentName: string;
  toothNumber: string;
  treatmentDate: string; // YYYY-MM-DD
  details: string;
  totalCost: number;
  notes: string;
  nextFollowUpDate: string;
  appointmentId?: string;
  status?: TreatmentStatus;
  visits?: TreatmentVisit[];
  prescriptionId?: string;
  prescriptionItemId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  name: string;
  toothNumber?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
  total: number;
}

export interface BillingRecord {
  id: string; // Invoice ID e.g. INV-...
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  patientAge: string;
  patientGender: Gender;
  appointmentId: string;
  treatmentId: string;
  treatmentName: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  billingDate: string; // YYYY-MM-DD
  notes: string;
  treatmentIds?: string[];
  invoiceType?: 'treatment' | 'consolidated' | 'custom';
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string; // PAY-...
  invoiceId: string;
  patientId: string;
  patientName: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  paymentMode: PaymentMode;
  notes: string;
  treatmentId?: string;
  treatmentName?: string;
  visitId?: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string; // EXP-...
  expenseDate: string; // YYYY-MM-DD
  category: ExpenseCategory;
  amount: number;
  notes: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  previousValue: string;
  newValue: string;
}

export interface ClinicDataset {
  settings: ClinicSettings;
  patients: PatientRecord[];
  appointments: AppointmentRecord[];
  followUps: FollowUpRecord[];
  dentalChart: DentalChartRecord[];
  treatments: TreatmentRecord[];
  billing: BillingRecord[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  auditLog: AuditLogRecord[];
  treatmentCatalog: TreatmentCatalogItem[];
  prescriptions: PrescriptionRecord[];
  bulkImportHistory?: BulkImportHistoryRecord[];
  whatsappQuotaLog?: WhatsAppQuotaLogRecord[];
}

export type BulkImportBatchStatus = 'Completed' | 'Partial' | 'Failed';

export interface BulkImportHistoryRecord {
  batchId: string;
  importedAt: string;
  totalRows: number;
  importedCount: number;
  skippedDuplicates: number;
  invalidCount: number;
  failedCount: number;
  status: BulkImportBatchStatus;
}

export type WhatsAppMessageType = 'Greetings' | 'Updates';
export type WhatsAppSendStatus = 'Initiated' | 'Pending Confirmation' | 'Skipped';

export interface WhatsAppQuotaLogRecord {
  id: string;
  clinicId: string;
  userEmail: string;
  date: string; // YYYY-MM-DD in clinic timezone
  dailyLimit: number;
  usedCountAfter: number;
  remainingAfter: number;
  patientId: string;
  patientName: string;
  patientPhone: string;
  messageType: WhatsAppMessageType;
  status: WhatsAppSendStatus;
  attemptKey: string;
  timestamp: string;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  size: string;
  webViewLink?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}

export type NavSection =
  | 'dashboard'
  | 'appointments'
  | 'patients'
  | 'dental-chart'
  | 'prescriptions'
  | 'follow-ups'
  | 'treatments'
  | 'billing'
  | 'expenses'
  | 'reports'
  | 'settings';

export type AiWarningSeverity = 'info' | 'warning' | 'critical';

export interface AiSafetyWarning {
  severity: AiWarningSeverity;
  title: string;
  detail: string;
  missingInfoNotice?: string;
}

export interface AiMedicineSuggestion {
  id: string;
  medicineName: string;
  genericName: string;
  commonBrandNames: string[];
  drugCategory: string;
  suggestedDosageGuidance: string;
  clinicalReason: string;
  contraindications: string;
  allergyWarnings: string;
  interactionWarnings: string;
  informationGaps: string;
}

export interface AiClinicalConsiderations {
  possibleConsiderations: string[];
  relevantInvestigations: string[];
  xrayConsiderations: string[];
  treatmentOptions: string[];
  followUpRecommendations: string[];
  patientEducationAdvice: string[];
}

export interface AiDentalSuggestionsResponse {
  provider: string;
  model: string;
  safetyWarnings: AiSafetyWarning[];
  medicineSuggestions: AiMedicineSuggestion[];
  clinicalConsiderations: AiClinicalConsiderations;
  verificationNotice: string;
}

export interface AiOrganizedMedicationDraft {
  id: string;
  name: string;
  strength: string;
  dosage: string;
  route: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
  needsDentistReviewReason: string;
}

export interface AiOrganizedNotesResponse {
  provider: string;
  model: string;
  chiefComplaint: string;
  clinicalFindings: string;
  diagnosis: string;
  treatmentPlan: string;
  suggestedMedications: AiOrganizedMedicationDraft[];
  patientAdvice: string;
  followUpInstructions: string;
  ambiguitiesOrMissingDetails: string[];
  verificationNotice: string;
}

export interface AiStatusResponse {
  configured: boolean;
  provider: string;
  defaultModel: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
  availableModels: Array<{ id: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite'; label: string; note: string }>;
}

export interface AiPostOpPersonalizeResponse {
  provider: string;
  model: string;
  groups: Array<{
    treatmentLabel: string;
    category: string;
    instructions: string[];
  }>;
  conflictResolutionNotes: string[];
  verificationNotice: string;
}

export interface PrescriptionDraftContext {
  openPrescriptionId?: string;
  patientId?: string;
  appointmentId?: string;
  chiefComplaint?: string;
  medicalHistory?: string;
  clinicalFindings?: string;
  diagnosis?: string;
  investigationAdvice?: string;
  treatmentPlan?: string;
  treatmentItems?: PrescriptionTreatmentItem[];
  medicines?: PrescriptionMedicine[];
  postTreatmentAdvice?: string;
  oralHygieneAdvice?: string;
  postOpInstructions?: PrescriptionPostOpGroup[];
  additionalAdvice?: string;
}
