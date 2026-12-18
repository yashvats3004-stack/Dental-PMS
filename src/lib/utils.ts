import type { ClinicSettings } from '../types/pms';

export function generateId(prefix: string): string {
  const now = new Date();
  const datePart = `${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

export function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getTodayISO(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function diffDaysFromToday(targetIso: string): number | null {
  if (!targetIso || !/^\d{4}-\d{2}-\d{2}$/.test(targetIso)) return null;
  const todayStr = getTodayISO();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [y, m, d] = targetIso.split('-').map(Number);
  const tUtc = Date.UTC(ty, tm - 1, td);
  const dUtc = Date.UTC(y, m - 1, d);
  return Math.round((dUtc - tUtc) / 86400000);
}

export function formatDisplayDate(iso: string): string {
  if (!iso) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDisplayTime(time24: string): string {
  if (!time24) return '—';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return time24;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${(mStr || '00').padStart(2, '0')} ${ampm}`;
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildTelUrl(rawPhone: string): string | null {
  const cleaned = (rawPhone || '').replace(/[^\d+]/g, '');
  if (!cleaned || cleaned.replace(/\+/g, '').length < 6) return null;
  return `tel:${cleaned}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const digits = normalizeWhatsAppDigits(phone);
  if (!digits) return null;
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function buildAppointmentConfirmationMessage(params: {
  clinic: ClinicSettings;
  patientName?: string;
  date: string;
  time: string;
  chiefComplaint?: string;
  treatments?: string[];
  totalCharges?: number;
  appointmentId?: string;
  purpose?: string;
}): string {
  const currency = params.clinic.currencySymbol || '₹';
  const greeting = params.patientName?.trim()
    ? `Hello ${params.patientName.trim()},`
    : 'Hello,';
  const lines = [
    greeting,
    '',
    `Your dental appointment at *${params.clinic.clinicName}* is scheduled.`,
    '',
  ];
  if (params.appointmentId) {
    lines.push(`Appointment ID: ${params.appointmentId}`);
  }
  lines.push(`Date: ${formatDisplayDate(params.date)}`);
  lines.push(`Time: ${formatDisplayTime(params.time)}`);
  if (params.chiefComplaint?.trim()) {
    lines.push(`Chief Complaint: ${params.chiefComplaint.trim()}`);
  }
  const treatmentText =
    params.treatments && params.treatments.length > 0
      ? params.treatments.join(', ')
      : params.purpose?.trim();
  if (treatmentText) {
    lines.push(`Selected Treatment: ${treatmentText}`);
  }
  if (typeof params.totalCharges === 'number' && params.totalCharges > 0) {
    lines.push(`Estimated Treatment Charges: ${formatCurrency(params.totalCharges, currency)}`);
  }
  const clinicContact = params.clinic.clinicPhone || params.clinic.whatsappNumber;
  lines.push(
    '',
    `Clinic Address: ${params.clinic.address}`,
    ...(params.clinic.mapsLink ? [`Google Maps: ${params.clinic.mapsLink}`] : []),
    ...(clinicContact ? [`Clinic Contact: ${clinicContact}`] : []),
    '',
    'Please reply to confirm or reschedule if needed. We look forward to seeing you!'
  );
  return lines.join('\n');
}

export function buildBookViaWhatsAppMessage(params: {
  clinic: ClinicSettings;
  patientName?: string;
  date: string;
  time: string;
  chiefComplaint?: string;
  treatments?: string[];
  totalCharges?: number;
  appointmentId?: string;
}): string {
  return buildAppointmentConfirmationMessage(params);
}

export function buildFollowUpReminderMessage(params: {
  clinic: ClinicSettings;
  patientName?: string;
  treatment?: string;
  followUpDate: string;
  preferredTime?: string;
}): string {
  const greeting = params.patientName?.trim()
    ? `Hello ${params.patientName.trim()},`
    : 'Hello,';
  const clinicContact = params.clinic.clinicPhone || params.clinic.whatsappNumber;
  const lines = [
    greeting,
    '',
    `This is a friendly follow-up reminder from *${params.clinic.clinicName}*.`,
    '',
  ];
  if (params.treatment?.trim()) {
    lines.push(`Treatment: ${params.treatment.trim()}`);
  }
  lines.push(`Follow-up Date: ${formatDisplayDate(params.followUpDate)}`);
  if (params.preferredTime?.trim()) {
    lines.push(`Preferred Time: ${formatDisplayTime(params.preferredTime)}`);
  }
  lines.push(
    '',
    `Clinic Address: ${params.clinic.address}`,
    ...(params.clinic.mapsLink ? [`Google Maps: ${params.clinic.mapsLink}`] : []),
    ...(clinicContact ? [`Clinic Contact: ${clinicContact}`] : []),
    '',
    'Please reply to confirm your visit or reschedule if needed.'
  );
  return lines.join('\n');
}

export function buildPaymentReminderMessage(params: {
  clinic: ClinicSettings;
  patientName?: string;
  treatmentName?: string;
  pendingAmount: number;
  invoiceId: string;
}): string {
  const greeting = params.patientName?.trim()
    ? `Hello ${params.patientName.trim()},`
    : 'Hello,';
  const clinicContact = params.clinic.clinicPhone || params.clinic.whatsappNumber;
  const lines = [
    greeting,
    '',
    `This is a gentle payment reminder from *${params.clinic.clinicName}*.`,
    '',
    `Invoice ID: ${params.invoiceId}`,
  ];
  if (params.treatmentName?.trim()) {
    lines.push(`Treatment: ${params.treatmentName.trim()}`);
  }
  lines.push(
    `Pending Balance: *${formatCurrency(params.pendingAmount, params.clinic.currencySymbol || '₹')}*`,
    '',
    `Clinic Address: ${params.clinic.address}`,
    ...(params.clinic.mapsLink ? [`Google Maps: ${params.clinic.mapsLink}`] : []),
    ...(clinicContact ? [`Clinic Contact: ${clinicContact}`] : []),
    '',
    'Please contact us if you have already completed this payment or need assistance.'
  );
  return lines.join('\n');
}

export function compressImageToDataUrl(file: File, maxSize = 200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let result = canvas.toDataURL('image/png', 0.88);
        // Ensure Google Sheets cell limit (< 48,000 chars) is always respected
        if (result.length > 44000) {
          result = canvas.toDataURL('image/jpeg', 0.8);
        }
        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getGoogleSheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;
}

export function getGoogleDriveFolderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}
