import { formatCurrency, formatDisplayDate, formatDisplayTime } from './utils.ts';
import { validatePatientWhatsAppPhone, type PatientPhoneValidationResult } from './whatsappShare.ts';
import type { ClinicSettings } from '../types/pms.ts';

export const DEFAULT_CLINIC_NAME = 'Oracle Dental Clinic';
export const GMAIL_COMPOSE_BASE_URL = 'https://mail.google.com/mail/?view=cm&fs=1';

export interface PatientEmailValidationResult {
  valid: boolean;
  email: string;
  error?: string;
}

export function resolveClinicDisplayName(clinic?: Pick<ClinicSettings, 'clinicName'> | null): string {
  return clinic?.clinicName?.trim() || DEFAULT_CLINIC_NAME;
}

/**
 * Validates and normalizes a patient phone number for WhatsApp, Call (tel:), and SMS (sms:).
 * Handles 10-digit Indian mobile numbers, leading-0 local format, +91, and international E.164.
 */
export function validatePatientPhone(rawPhone?: string | null): PatientPhoneValidationResult {
  return validatePatientWhatsAppPhone(rawPhone);
}

/**
 * Validates a patient email address before opening mailto: or email sharing.
 */
export function validatePatientEmail(rawEmail?: string | null): PatientEmailValidationResult {
  const email = (rawEmail || '').trim();
  if (!email) {
    return {
      valid: false,
      email: '',
      error: 'Please enter a valid patient email address before sharing.',
    };
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(email)) {
    return {
      valid: false,
      email: '',
      error: 'Enter a valid email address (for example, patient@example.com).',
    };
  }
  return { valid: true, email };
}

/**
 * Builds a safe native phone dialer URL (`tel:+91...`) only when the number is valid.
 */
export function buildSafeTelUrl(rawPhone?: string | null): string | null {
  const validation = validatePatientPhone(rawPhone);
  if (!validation.valid) return null;
  return `tel:${validation.e164}`;
}

/**
 * Builds a safe native SMS URL (`sms:+91...?body=...`) with UTF-8/Hindi-safe encoding.
 * Never opens when the phone number is missing or invalid.
 */
export function buildSmsUrl(rawPhone?: string | null, message = ''): string | null {
  const validation = validatePatientPhone(rawPhone);
  if (!validation.valid) return null;
  const trimmed = (message || '').trim();
  if (!trimmed) {
    return `sms:${validation.e164}`;
  }
  return `sms:${validation.e164}?body=${encodeURIComponent(trimmed)}`;
}

/**
 * Builds a safe `mailto:` URL with properly encoded subject and body (supports special chars & Hindi).
 */
export function buildMailtoUrl(params: {
  to: string;
  subject: string;
  body: string;
}): string | null {
  const emailCheck = validatePatientEmail(params.to);
  if (!emailCheck.valid) return null;
  const subjectEncoded = encodeURIComponent((params.subject || '').trim());
  const bodyEncoded = encodeURIComponent((params.body || '').trim());
  return `mailto:${emailCheck.email}?subject=${subjectEncoded}&body=${bodyEncoded}`;
}

/**
 * Generates a clean download filename:
 * - PatientName_Prescription.pdf
 * - PatientName_Invoice.pdf
 */
export function buildDocumentEmailFilename(
  patientName: string | null | undefined,
  kind: 'prescription' | 'invoice'
): string {
  const suffix = kind === 'prescription' ? 'Prescription' : 'Invoice';
  const cleaned = (patientName || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  const safePatient = cleaned || 'Patient';
  return `${safePatient}_${suffix}.pdf`;
}

/**
 * Builds a Gmail web compose URL reusing the browser's active logged-in session
 * (or allowing account selection when multiple Google accounts are signed in).
 * Recipient `to` is included only when a valid email address is available.
 * Never requests Gmail API scopes or additional Google permissions.
 */
export function buildGmailComposeUrl(params: {
  to?: string | null;
  subject: string;
  body: string;
}): string {
  const parts: string[] = [GMAIL_COMPOSE_BASE_URL];
  const emailCheck = validatePatientEmail(params.to);
  if (emailCheck.valid) {
    parts.push(`to=${encodeURIComponent(emailCheck.email)}`);
  }
  const subject = (params.subject || '').trim();
  if (subject) {
    parts.push(`su=${encodeURIComponent(subject)}`);
  }
  const body = (params.body || '').trim();
  if (body) {
    parts.push(`body=${encodeURIComponent(body)}`);
  }
  return parts.join('&');
}

/**
 * Opens Gmail Compose in a new browser tab directly from a user click gesture.
 * Avoids passing 'noopener' in the features string because Chrome/Safari return null
 * even on success when 'noopener' is passed; instead severs window.opener manually.
 * Returns true if the tab opened, false if blocked by the browser popup blocker.
 */
export function openGmailComposeTab(url: string): boolean {
  if (typeof window === 'undefined' || typeof window.open !== 'function') {
    return false;
  }
  try {
    const win = window.open(url, '_blank');
    if (!win || win.closed) {
      return false;
    }
    try {
      win.opener = null;
    } catch {
      // Cross-origin opener cleanup may throw in strict sandboxes
    }
    return true;
  } catch {
    return false;
  }
}

export function buildAppointmentSmsMessage(params: {
  clinic: Pick<ClinicSettings, 'clinicName' | 'ownerName' | 'address' | 'mapsLink' | 'clinicPhone' | 'whatsappNumber'>;
  patientName?: string;
  date: string;
  time: string;
  doctorName?: string;
}): string {
  const clinicName = resolveClinicDisplayName(params.clinic);
  const patient = params.patientName?.trim() || 'Patient';
  const doctor = (params.doctorName || params.clinic.ownerName || '').trim();
  const dateText = formatDisplayDate(params.date);
  const timeText = formatDisplayTime(params.time);
  const contact = params.clinic.clinicPhone || params.clinic.whatsappNumber;

  const parts = [
    `Hello ${patient}, your appointment at ${clinicName} is confirmed for ${dateText} at ${timeText}.`,
  ];
  if (doctor) parts.push(`Doctor: ${doctor}.`);
  if (params.clinic.address?.trim()) parts.push(`Address: ${params.clinic.address.trim()}.`);
  if (params.clinic.mapsLink?.trim()) parts.push(`Map: ${params.clinic.mapsLink.trim()}`);
  if (contact) parts.push(`Call: ${contact}.`);
  return parts.join(' ');
}

export function buildFollowUpSmsMessage(params: {
  clinic: Pick<ClinicSettings, 'clinicName' | 'clinicPhone' | 'whatsappNumber'>;
  patientName?: string;
  treatment?: string;
  followUpDate: string;
  preferredTime?: string;
}): string {
  const clinicName = resolveClinicDisplayName(params.clinic);
  const patient = params.patientName?.trim() || 'Patient';
  const treatment = params.treatment?.trim();
  const dateText = formatDisplayDate(params.followUpDate);
  const timeText = params.preferredTime?.trim() ? ` at ${formatDisplayTime(params.preferredTime)}` : '';
  const contact = params.clinic.clinicPhone || params.clinic.whatsappNumber;

  const parts = [
    `Hello ${patient}, friendly follow-up reminder from ${clinicName}`,
  ];
  if (treatment) parts.push(`regarding ${treatment}`);
  parts.push(`scheduled for ${dateText}${timeText}.`);
  if (contact) parts.push(`Call ${contact} to confirm or reschedule.`);
  return parts.join(' ').replace(/\s+\./g, '.');
}

export function buildPaymentSmsMessage(params: {
  clinic: Pick<ClinicSettings, 'clinicName' | 'currencySymbol' | 'clinicPhone' | 'whatsappNumber'>;
  patientName?: string;
  treatmentName?: string;
  toothNumber?: string;
  pendingAmount: number;
  invoiceId?: string;
}): string {
  const clinicName = resolveClinicDisplayName(params.clinic);
  const patient = params.patientName?.trim() || 'Patient';
  const sym = params.clinic.currencySymbol || '₹';
  const treatmentLabel = params.treatmentName?.trim()
    ? params.toothNumber?.trim()
      ? `${params.treatmentName.trim()} (Tooth #${params.toothNumber.trim()})`
      : params.treatmentName.trim()
    : '';
  const contact = params.clinic.clinicPhone || params.clinic.whatsappNumber;

  const parts = [`Hello ${patient}, gentle payment reminder from ${clinicName}.`];
  if (params.invoiceId) parts.push(`Invoice: ${params.invoiceId}.`);
  if (treatmentLabel) parts.push(`Treatment: ${treatmentLabel}.`);
  parts.push(`Balance due: ${formatCurrency(params.pendingAmount, sym)}.`);
  if (contact) parts.push(`Contact: ${contact}.`);
  return parts.join(' ');
}

export function buildPrescriptionEmailSubject(
  clinic?: Pick<ClinicSettings, 'clinicName'> | null
): string {
  return `Prescription from ${resolveClinicDisplayName(clinic)}`;
}

export function buildPrescriptionEmailBody(params: {
  clinic: Pick<ClinicSettings, 'clinicName' | 'ownerName' | 'address' | 'clinicPhone' | 'whatsappNumber'>;
  patientName?: string;
  prescriptionDate: string;
  doctorName?: string;
}): string {
  const clinicName = resolveClinicDisplayName(params.clinic);
  const patient = params.patientName?.trim() || 'Patient';
  const doctor = (params.doctorName || params.clinic.ownerName || 'Attending Dentist').trim();
  const dateText = formatDisplayDate(params.prescriptionDate);
  const contact = params.clinic.clinicPhone || params.clinic.whatsappNumber;

  const lines = [
    `Dear ${patient},`,
    '',
    `Please find attached your prescription from ${clinicName} dated ${dateText}.`,
    `Doctor: ${doctor}`,
  ];
  if (contact) lines.push(`Contact: ${contact}`);
  lines.push(
    '',
    'For any questions or follow-up care, please reply to this email or contact our clinic.',
    '',
    'Warm regards,',
    clinicName
  );
  return lines.join('\n');
}

export function buildInvoiceEmailSubject(
  clinic: Pick<ClinicSettings, 'clinicName'> | null | undefined,
  _invoiceNumber?: string
): string {
  return `Invoice from ${resolveClinicDisplayName(clinic)}`;
}

export function buildInvoiceEmailBody(params: {
  clinic: Pick<ClinicSettings, 'clinicName' | 'currencySymbol' | 'address' | 'clinicPhone' | 'whatsappNumber'>;
  patientName?: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
}): string {
  const clinicName = resolveClinicDisplayName(params.clinic);
  const patient = params.patientName?.trim() || 'Patient';
  const sym = params.clinic.currencySymbol || '₹';
  const contact = params.clinic.clinicPhone || params.clinic.whatsappNumber;

  const lines = [
    `Dear ${patient},`,
    '',
    `Please find attached your invoice from ${clinicName}.`,
    `Invoice No: ${params.invoiceNumber} | Date: ${formatDisplayDate(params.invoiceDate)}`,
    `Total: ${formatCurrency(params.totalAmount, sym)} | Paid: ${formatCurrency(params.amountPaid, sym)} | Balance Due: ${formatCurrency(params.balanceDue, sym)}`,
  ];
  if (contact) lines.push(`Contact: ${contact}`);
  lines.push(
    '',
    `Thank you for choosing ${clinicName}.`,
    '',
    'Warm regards,',
    clinicName
  );
  return lines.join('\n');
}
