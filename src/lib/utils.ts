import type {
  AppointmentRecord,
  AppointmentStatus,
  AppointmentType,
  ClinicSettings,
} from '../types/pms';

export function generateId(prefix: string): string {
  const now = new Date();
  const datePart = `${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

/**
 * Generates simple sequential clinic Patient IDs: "PT 1001", "PT 1002", "PT 1003"...
 * Starts at PT 1001 independently for each clinic account.
 * Never reuses or modifies existing IDs (including legacy PAT-... IDs).
 */
export function generateNextPatientId(existingPatients: Array<{ id: string }>): string {
  let maxNum = 1000;
  for (const p of existingPatients) {
    const m = (p?.id || '').trim().match(/^PT\s*(\d+)$/i);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `PT ${maxNum + 1}`;
}

export function generateSequentialInvoiceNumber(
  prefix: string,
  existingNumbers: string[]
): string {
  const cleanPrefix = (prefix || 'INV').trim().replace(/[^A-Za-z0-9_-]/g, '') || 'INV';
  const year = new Date().getFullYear();
  const stem = `${cleanPrefix}-${year}-`;
  const existingSet = new Set(existingNumbers.map((s) => (s || '').trim().toUpperCase()));
  let maxSeq = 0;

  for (const raw of existingNumbers) {
    const val = (raw || '').trim().toUpperCase();
    if (val.startsWith(stem.toUpperCase())) {
      const tail = val.slice(stem.length);
      if (/^\d+$/.test(tail)) {
        const n = Number(tail);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
  }

  let candidateSeq = maxSeq + 1;
  let candidate = `${stem}${String(candidateSeq).padStart(4, '0')}`;
  while (existingSet.has(candidate.toUpperCase())) {
    candidateSeq += 1;
    candidate = `${stem}${String(candidateSeq).padStart(4, '0')}`;
  }
  return candidate;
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

export function inferLocaleFromCurrency(currencySymbol?: string): string {
  const sym = (currencySymbol || '').trim().toUpperCase();
  if (sym === '$' || sym === 'USD') return 'en-US';
  if (sym === '£' || sym === 'GBP') return 'en-GB';
  if (sym === '€' || sym === 'EUR') return 'en-IE';
  if (sym === 'AED' || sym === 'د.إ') return 'en-AE';
  if (sym === 'SGD' || sym === 'S$') return 'en-SG';
  if (sym === 'AUD' || sym === 'A$') return 'en-AU';
  if (sym === 'CAD' || sym === 'C$') return 'en-CA';
  if (sym === '¥' || sym === 'JPY') return 'ja-JP';
  return 'en-IN';
}

export function formatNumber(value: number, locale?: string): string {
  const safe = Number.isFinite(value) ? value : 0;
  try {
    return safe.toLocaleString(locale || undefined);
  } catch {
    return safe.toLocaleString('en-US');
  }
}

export function formatDisplayDate(
  iso: string,
  options?: { locale?: string; timeZone?: string }
): string {
  if (!iso) return '—';
  const locale = options?.locale || undefined;
  const fmtOptions: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(options?.timeZone ? { timeZone: options.timeZone } : {}),
  };
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      const [y, m, d] = iso.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString(locale || 'en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString(locale || 'en-GB', fmtOptions);
  } catch {
    return iso;
  }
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

export function formatCurrency(amount: number, symbol = '₹', locale?: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const resolvedLocale = locale || inferLocaleFromCurrency(symbol);
  try {
    return `${symbol}${safe.toLocaleString(resolvedLocale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  } catch {
    return `${symbol}${safe.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function normalizeWhatsAppDigits(rawPhone: string): string {
  const raw = (rawPhone || '').trim();
  if (!raw) return '';
  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00') && digits.length > 10) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    digits = `91${digits.slice(1)}`;
  } else if (digits.length === 10) {
    if (!/^[6-9]\d{9}$/.test(digits)) return '';
    digits = `91${digits}`;
  } else if (digits.length === 12 && digits.startsWith('91')) {
    if (!/^91[6-9]\d{9}$/.test(digits)) return '';
  } else if (digits.length < 8 || digits.length > 15) {
    return '';
  }
  if (
    /^(\d)\1+$/.test(digits) ||
    (digits.length === 12 && digits.startsWith('91') && /^(\d)\1+$/.test(digits.slice(2)))
  ) {
    return '';
  }
  return digits;
}

export function buildTelUrl(rawPhone: string): string | null {
  const digits = normalizeWhatsAppDigits(rawPhone);
  if (!digits) return null;
  return `tel:+${digits}`;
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
  doctorName?: string;
  chiefComplaint?: string;
  treatments?: string[];
  totalCharges?: number;
  appointmentId?: string;
  purpose?: string;
}): string {
  const clinicName = params.clinic.clinicName?.trim() || 'Oracle Dental Clinic';
  const doctorName = (params.doctorName || params.clinic.ownerName || '').trim();
  const currency = params.clinic.currencySymbol || '₹';
  const greeting = params.patientName?.trim()
    ? `Hello ${params.patientName.trim()},`
    : 'Hello,';
  const lines = [
    greeting,
    '',
    `Your dental appointment at *${clinicName}* is scheduled.`,
    '',
  ];
  if (params.appointmentId) {
    lines.push(`Appointment ID: ${params.appointmentId}`);
  }
  lines.push(`Date: ${formatDisplayDate(params.date)}`);
  lines.push(`Time: ${formatDisplayTime(params.time)}`);
  if (doctorName) {
    lines.push(`Doctor: ${doctorName}`);
  }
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
  lines.push('');
  if (params.clinic.address?.trim()) {
    lines.push(`Clinic Address: ${params.clinic.address.trim()}`);
  }
  if (params.clinic.mapsLink?.trim()) {
    lines.push(`Google Maps: ${params.clinic.mapsLink.trim()}`);
  }
  if (clinicContact) {
    lines.push(`Clinic Contact: ${clinicContact}`);
  }
  lines.push(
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
  doctorName?: string;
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
  doctorName?: string;
}): string {
  const clinicName = params.clinic.clinicName?.trim() || 'Oracle Dental Clinic';
  const doctorName = (params.doctorName || params.clinic.ownerName || '').trim();
  const greeting = params.patientName?.trim()
    ? `Hello ${params.patientName.trim()},`
    : 'Hello,';
  const clinicContact = params.clinic.clinicPhone || params.clinic.whatsappNumber;
  const lines = [
    greeting,
    '',
    `This is a friendly follow-up reminder from *${clinicName}*.`,
    '',
  ];
  if (params.treatment?.trim()) {
    lines.push(`Treatment: ${params.treatment.trim()}`);
  }
  lines.push(`Follow-up Date: ${formatDisplayDate(params.followUpDate)}`);
  if (params.preferredTime?.trim()) {
    lines.push(`Preferred Time: ${formatDisplayTime(params.preferredTime)}`);
  }
  if (doctorName) {
    lines.push(`Doctor: ${doctorName}`);
  }
  lines.push('');
  if (params.clinic.address?.trim()) {
    lines.push(`Clinic Address: ${params.clinic.address.trim()}`);
  }
  if (params.clinic.mapsLink?.trim()) {
    lines.push(`Google Maps: ${params.clinic.mapsLink.trim()}`);
  }
  if (clinicContact) {
    lines.push(`Clinic Contact: ${clinicContact}`);
  }
  lines.push('', 'Please reply to confirm your visit or reschedule if needed.');
  return lines.join('\n');
}

export function buildPaymentReminderMessage(params: {
  clinic: ClinicSettings;
  patientName?: string;
  treatmentName?: string;
  pendingAmount: number;
  invoiceId: string;
}): string {
  const clinicName = params.clinic.clinicName?.trim() || 'Oracle Dental Clinic';
  const greeting = params.patientName?.trim()
    ? `Hello ${params.patientName.trim()},`
    : 'Hello,';
  const clinicContact = params.clinic.clinicPhone || params.clinic.whatsappNumber;
  const lines = [
    greeting,
    '',
    `This is a gentle payment reminder from *${clinicName}*.`,
    '',
    `Invoice ID: ${params.invoiceId}`,
  ];
  if (params.treatmentName?.trim()) {
    lines.push(`Treatment: ${params.treatmentName.trim()}`);
  }
  lines.push(
    `Pending Balance: *${formatCurrency(params.pendingAmount, params.clinic.currencySymbol || '₹')}*`,
    ''
  );
  if (params.clinic.address?.trim()) {
    lines.push(`Clinic Address: ${params.clinic.address.trim()}`);
  }
  if (params.clinic.mapsLink?.trim()) {
    lines.push(`Google Maps: ${params.clinic.mapsLink.trim()}`);
  }
  if (clinicContact) {
    lines.push(`Clinic Contact: ${clinicContact}`);
  }
  lines.push(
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

export type AppointmentPriorityGroup =
  | 'today'
  | 'future'
  | 'past'
  | 'completed'
  | 'cancelled';

export function getAppointmentPriorityGroup(
  apt: Pick<AppointmentRecord, 'date' | 'status'>,
  todayISO: string
): AppointmentPriorityGroup {
  if (apt.status === 'Cancelled' || apt.status === 'No Show') return 'cancelled';
  if (apt.status === 'Completed') return 'completed';
  if (apt.date === todayISO) return 'today';
  if (apt.date > todayISO) return 'future';
  return 'past';
}

const PRIORITY_RANK: Record<AppointmentPriorityGroup, number> = {
  today: 0,
  future: 1,
  past: 2,
  completed: 3,
  cancelled: 4,
};

/**
 * Sorts appointments strictly by scheduling priority:
 * 1. Today's active appointments — earliest time first
 * 2. Future active appointments — nearest date first, earliest time first
 * 3. Past unclosed appointments — most recent date first, earliest time first
 * 4. Completed appointments — most recent date & time first
 * 5. Cancelled / No Show — most recent date & time first
 */
export function sortAppointmentsByPriority(
  appointments: AppointmentRecord[],
  todayISO: string
): AppointmentRecord[] {
  return [...appointments].sort((a, b) => {
    const groupA = getAppointmentPriorityGroup(a, todayISO);
    const groupB = getAppointmentPriorityGroup(b, todayISO);
    const rankDiff = PRIORITY_RANK[groupA] - PRIORITY_RANK[groupB];
    if (rankDiff !== 0) return rankDiff;

    if (groupA === 'today') {
      const timeCmp = (a.time || '').localeCompare(b.time || '');
      if (timeCmp !== 0) return timeCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    }

    if (groupA === 'future') {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      const timeCmp = (a.time || '').localeCompare(b.time || '');
      if (timeCmp !== 0) return timeCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    }

    if (groupA === 'past') {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      const timeCmp = (a.time || '').localeCompare(b.time || '');
      if (timeCmp !== 0) return timeCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    }

    // Completed, Cancelled, No Show: most recent date & time first
    const dateCmp = (b.date || '').localeCompare(a.date || '');
    if (dateCmp !== 0) return dateCmp;
    const timeCmp = (b.time || '').localeCompare(a.time || '');
    if (timeCmp !== 0) return timeCmp;
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
  });
}

export const CLINIC_DEFAULT_TIMEZONE = 'Asia/Kolkata';

export function normalizeAppointmentType(raw?: string): AppointmentType {
  return (raw || '').trim().toLowerCase() === 'tele consultation'
    ? 'Tele Consultation'
    : 'In Clinic';
}

function parseHHMMToMinutes(timeHHMM: string): number | null {
  const m = (timeHHMM || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

function dateISOToDayNumber(dateISO: string): number | null {
  const m = (dateISO || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return null;
  return Math.floor(Date.UTC(y, mo - 1, d) / 86_400_000);
}

/**
 * Returns actual wall-clock date/time in the given IANA timezone (default: Asia/Kolkata),
 * independent of browser/server local timezone.
 */
export function getCurrentDateTimeInTimeZone(
  now: Date = new Date(),
  timeZone: string = CLINIC_DEFAULT_TIMEZONE
): { dateISO: string; timeHHMM: string; dayNumber: number; minuteOfDay: number } {
  const safeTz = timeZone || CLINIC_DEFAULT_TIMEZONE;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const lookup = (type: string): string => parts.find((p) => p.type === type)?.value || '00';
  const year = lookup('year');
  const month = lookup('month');
  const day = lookup('day');
  const hour = lookup('hour') === '24' ? '00' : lookup('hour');
  const minute = lookup('minute');
  const dateISO = `${year}-${month}-${day}`;
  const timeHHMM = `${hour}:${minute}`;
  const dayNumber = dateISOToDayNumber(dateISO) ?? 0;
  const minuteOfDay = parseHHMMToMinutes(timeHHMM) ?? 0;
  return { dateISO, timeHHMM, dayNumber, minuteOfDay };
}

/**
 * Smart automatic initial appointment status using actual current date/time in Asia/Kolkata:
 * - Current time (within 5 min past grace for same-minute booking) through +30 minutes => 'Confirmed'
 * - More than 30 minutes in the future, tomorrow, or any future date => 'Scheduled'
 * - Never assumes patient has arrived ('Checked In').
 */
export function determineSmartAppointmentStatus(
  dateISO: string,
  timeHHMM: string,
  now: Date = new Date(),
  timeZone: string = CLINIC_DEFAULT_TIMEZONE
): { status: AppointmentStatus; diffMinutes: number | null; reason: string } {
  const aptDay = dateISOToDayNumber(dateISO);
  const aptMinutes = parseHHMMToMinutes(timeHHMM);
  if (aptDay === null || aptMinutes === null) {
    return { status: 'Scheduled', diffMinutes: null, reason: 'Default scheduled status' };
  }

  const current = getCurrentDateTimeInTimeZone(now, timeZone);
  const diffMinutes = (aptDay - current.dayNumber) * 1440 + (aptMinutes - current.minuteOfDay);

  if (diffMinutes >= -5 && diffMinutes <= 30) {
    return {
      status: 'Confirmed',
      diffMinutes,
      reason: diffMinutes <= 0 ? 'Current time (IST)' : `Within ${diffMinutes} min (IST)`,
    };
  }

  if (diffMinutes > 30) {
    const label =
      aptDay > current.dayNumber
        ? aptDay - current.dayNumber === 1
          ? 'Tomorrow (IST)'
          : 'Future date (IST)'
        : `${diffMinutes} min ahead (IST)`;
    return {
      status: 'Scheduled',
      diffMinutes,
      reason: label,
    };
  }

  return {
    status: 'Scheduled',
    diffMinutes,
    reason: 'Past time selected (IST)',
  };
}

/**
 * User-facing status label that never falsely displays "Waiting in Clinic"
 * for newly booked Confirmed appointments or Tele Consultations.
 */
export function getAppointmentDisplayStatusLabel(
  apt: Pick<AppointmentRecord, 'status' | 'appointmentType'>
): string {
  const type = normalizeAppointmentType(apt.appointmentType);
  if (apt.status === 'Checked In' || apt.status === 'Waiting') {
    return type === 'Tele Consultation' ? 'Ready for Tele Consultation' : 'Waiting in Clinic';
  }
  return apt.status;
}

