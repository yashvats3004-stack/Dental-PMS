import { parsePostOpInstructionString } from './dentalPostOpTemplates';
import { formatCurrency, formatDisplayDate } from './utils';
import type { PrescriptionPostOpGroup } from '../types/pms';

export interface PatientPhoneValidationResult {
  valid: boolean;
  digits: string;
  e164: string;
  error?: string;
}

/**
 * Validates ONLY the patient's saved phone number for WhatsApp sharing.
 * Supports 10-digit Indian mobile numbers, +91 numbers, and international E.164 country codes.
 * Never falls back to the clinic's WhatsApp or phone number.
 */
export function validatePatientWhatsAppPhone(rawPhone?: string | null): PatientPhoneValidationResult {
  const raw = (rawPhone || '').trim();
  if (!raw) {
    return {
      valid: false,
      digits: '',
      e164: '',
      error: 'Patient phone number is required before sharing via WhatsApp.',
    };
  }

  let digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('00') && digits.length > 10) {
    digits = digits.slice(2);
  }

  // Indian local format with leading 0 (e.g. 09876543210)
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    digits = `91${digits.slice(1)}`;
  } else if (digits.length === 10) {
    // 10-digit Indian mobile number
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return {
        valid: false,
        digits: '',
        e164: '',
        error:
          '10-digit Indian numbers must start with 6–9. For international numbers, include the country code (e.g., +1, +44, +971).',
      };
    }
    digits = `91${digits}`;
  } else if (digits.length === 12 && digits.startsWith('91')) {
    if (!/^91[6-9]\d{9}$/.test(digits)) {
      return {
        valid: false,
        digits: '',
        e164: '',
        error: 'Enter a valid +91 Indian mobile number (10 digits after +91 starting with 6–9).',
      };
    }
  } else if (digits.length < 8 || digits.length > 15) {
    return {
      valid: false,
      digits: '',
      e164: '',
      error: 'Patient phone number must be 8–15 digits including country code.',
    };
  }

  if (
    /^(\d)\1+$/.test(digits) ||
    (digits.length === 12 && digits.startsWith('91') && /^(\d)\1+$/.test(digits.slice(2)))
  ) {
    return {
      valid: false,
      digits: '',
      e164: '',
      error: 'Patient phone number appears invalid.',
    };
  }

  return {
    valid: true,
    digits,
    e164: `+${digits}`,
  };
}

export function buildPrescriptionWhatsAppMessage(params: {
  clinicName: string;
  patientName: string;
  prescriptionDate: string;
  doctorName: string;
  postOpInstructions?: PrescriptionPostOpGroup[];
  includePostOp?: boolean;
}): string {
  const clinic = params.clinicName?.trim() || 'Oracle Dental Clinic';
  const patient = params.patientName?.trim() || 'Patient';
  const doctor = params.doctorName?.trim() || 'Attending Dentist';
  const dateText = formatDisplayDate(params.prescriptionDate);

  const lines: string[] = [
    `Dear ${patient},`,
    '',
    `Please find attached your prescription from ${clinic}.`,
    '',
    `Prescription Date: ${dateText}`,
    `Doctor: ${doctor}`,
  ];

  const approvedGroups =
    params.includePostOp === false
      ? []
      : (params.postOpInstructions || []).filter(
          (g) =>
            g.approved &&
            !g.excludedFromPrescription &&
            Array.isArray(g.instructions) &&
            g.instructions.some((s) => s.trim().length > 0)
        );

  if (approvedGroups.length > 0) {
    lines.push('', '*POST-OPERATIVE INSTRUCTIONS*');
    for (const group of approvedGroups) {
      const label = (group.treatmentLabel || group.category || 'Care Instructions').trim();
      lines.push('', `*${label}*`);
      let num = 1;
      for (const raw of group.instructions) {
        if (!raw || !raw.trim()) continue;
        const parsed = parsePostOpInstructionString(raw);
        if (parsed.heading) {
          lines.push(`${num}. *${parsed.heading}:* ${parsed.text}`);
        } else {
          lines.push(`${num}. ${parsed.text}`);
        }
        num += 1;
      }
    }
  }

  lines.push(
    '',
    'For any clarification or appointment-related assistance, please contact our clinic.',
    '',
    'Thank you,',
    clinic
  );

  return lines.join('\n');
}

export function buildInvoiceWhatsAppMessage(params: {
  clinicName: string;
  patientName: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  currencySymbol?: string;
}): string {
  const clinic = params.clinicName?.trim() || 'Oracle Dental Clinic';
  const patient = params.patientName?.trim() || 'Patient';
  const sym = params.currencySymbol || '₹';

  return [
    `Dear ${patient},`,
    '',
    `Please find attached your invoice from ${clinic}.`,
    '',
    `Invoice Number: ${params.invoiceNumber}`,
    `Invoice Date: ${formatDisplayDate(params.invoiceDate)}`,
    `Total Amount: ${formatCurrency(params.totalAmount, sym)}`,
    `Amount Paid: ${formatCurrency(params.amountPaid, sym)}`,
    `Balance Due: ${formatCurrency(params.balanceDue, sym)}`,
    '',
    'Thank you for choosing our clinic.',
    '',
    clinic,
  ].join('\n');
}

export function canUseNativeFileShare(file: File): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function isLikelyMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent || ''
  );
}

export function triggerPdfFileDownload(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function buildValidatedPatientWhatsAppUrl(digits: string, message: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
