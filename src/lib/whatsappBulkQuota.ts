import type {
  ClinicSettings,
  PatientRecord,
  WhatsAppMessageType,
  WhatsAppQuotaLogRecord,
  WhatsAppSendStatus,
} from '../types/pms.ts';

export const DAILY_WHATSAPP_QUOTA_LIMIT = 50;
export const DEFAULT_CLINIC_TIMEZONE = 'Asia/Kolkata';

export const WA_OPT_OUT_TOKEN = '[WA_OPT_OUT]';

export interface DailyQuotaSnapshot {
  date: string;
  timeZone: string;
  dailyLimit: number;
  usedToday: number;
  remaining: number;
  greetingsUsed: number;
  updatesUsed: number;
  pendingConfirmationCount: number;
  skippedCount: number;
  countedAttemptKeys: Set<string>;
}

export interface PendingWhatsAppRecipient {
  patientId: string;
  patientName: string;
  patientPhone: string;
  messageType: WhatsAppMessageType;
  messageText: string;
  queuedForDate: string;
  attemptKey: string;
}

export function resolveClinicTimeZone(raw?: string): string {
  const candidate = (raw || '').trim() || DEFAULT_CLINIC_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return DEFAULT_CLINIC_TIMEZONE;
  }
}

/**
 * Returns YYYY-MM-DD in the clinic's configured local timezone (default: Asia/Kolkata).
 * Automatically advances at 12:00 AM in that timezone.
 */
export function getClinicDateISO(timeZone?: string, now: Date = new Date()): string {
  const tz = resolveClinicTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value || '1970';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

/**
 * Detects explicit WhatsApp communication opt-out markers on a patient record.
 */
export function isPatientWhatsAppOptedOut(patient: Pick<PatientRecord, 'notes'>): boolean {
  const notes = (patient.notes || '').toLowerCase();
  if (!notes) return false;
  return (
    notes.includes('[wa_opt_out]') ||
    notes.includes('whatsapp opt out') ||
    notes.includes('whatsapp opt-out') ||
    notes.includes('whatsapp: opt-out') ||
    notes.includes('do not whatsapp') ||
    notes.includes('no whatsapp')
  );
}

/**
 * Adds or removes the [WA_OPT_OUT] token in patient notes without losing existing text.
 */
export function setPatientOptOutInNotes(notes: string, optOut: boolean): string {
  const cleaned = (notes || '')
    .replace(/\[WA_OPT_OUT\]/gi, '')
    .replace(/\s*\|\s*\|\s*/g, ' | ')
    .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
    .trim();
  if (!optOut) return cleaned;
  return cleaned ? `${cleaned} | ${WA_OPT_OUT_TOKEN}` : WA_OPT_OUT_TOKEN;
}

export function buildAttemptKey(params: {
  date: string;
  patientId: string;
  messageType: WhatsAppMessageType;
  batchTag?: string;
}): string {
  const base = `${params.date}::${params.patientId}::${params.messageType}`;
  return params.batchTag ? `${base}::${params.batchTag}` : base;
}

/**
 * Merges server-persisted and localStorage quota logs safely.
 * Never drops an 'Initiated' status and deduplicates by id or attemptKey so repeated clicks
 * or cross-tab/refresh attempts cannot double-count or erase usage.
 */
export function mergeQuotaLogs(
  serverLogs: WhatsAppQuotaLogRecord[] = [],
  localLogs: WhatsAppQuotaLogRecord[] = []
): WhatsAppQuotaLogRecord[] {
  const byAttemptKey = new Map<string, WhatsAppQuotaLogRecord>();
  const priority: Record<WhatsAppSendStatus, number> = {
    Initiated: 3,
    'Pending Confirmation': 2,
    Skipped: 1,
  };

  for (const entry of [...serverLogs, ...localLogs]) {
    if (!entry || !entry.date || !entry.patientId) continue;
    const key = entry.attemptKey || entry.id;
    if (!key) continue;
    const existing = byAttemptKey.get(key);
    if (!existing) {
      byAttemptKey.set(key, entry);
      continue;
    }
    const existingRank = priority[existing.status] || 0;
    const nextRank = priority[entry.status] || 0;
    if (nextRank > existingRank) {
      byAttemptKey.set(key, entry);
    } else if (nextRank === existingRank && (entry.timestamp || '') > (existing.timestamp || '')) {
      byAttemptKey.set(key, entry);
    }
  }

  return Array.from(byAttemptKey.values()).sort((a, b) =>
    (b.timestamp || '').localeCompare(a.timestamp || '')
  );
}

/**
 * Computes today's strict shared daily quota across Greetings and Updates.
 * Only entries with status === 'Initiated' consume the quota.
 * Entries with 'Pending Confirmation' or 'Skipped' do NOT consume the quota.
 */
export function computeDailyQuotaSnapshot(params: {
  entries: WhatsAppQuotaLogRecord[];
  clinicId?: string;
  date?: string;
  timeZone?: string;
  now?: Date;
  limit?: number;
}): DailyQuotaSnapshot {
  const timeZone = resolveClinicTimeZone(params.timeZone);
  const date = params.date || getClinicDateISO(timeZone, params.now || new Date());
  const dailyLimit = params.limit ?? DAILY_WHATSAPP_QUOTA_LIMIT;

  const countedAttemptKeys = new Set<string>();
  let usedToday = 0;
  let greetingsUsed = 0;
  let updatesUsed = 0;
  let pendingConfirmationCount = 0;
  let skippedCount = 0;

  const seenPending = new Set<string>();
  const seenSkipped = new Set<string>();

  for (const entry of params.entries) {
    if (!entry || entry.date !== date) continue;
    if (params.clinicId && entry.clinicId && entry.clinicId !== params.clinicId) continue;
    const key = entry.attemptKey || entry.id;
    if (entry.status === 'Initiated') {
      if (countedAttemptKeys.has(key)) continue;
      countedAttemptKeys.add(key);
      usedToday += 1;
      if (entry.messageType === 'Greetings') greetingsUsed += 1;
      else if (entry.messageType === 'Updates') updatesUsed += 1;
    } else if (entry.status === 'Pending Confirmation') {
      if (!countedAttemptKeys.has(key) && !seenPending.has(key)) {
        seenPending.add(key);
        pendingConfirmationCount += 1;
      }
    } else if (entry.status === 'Skipped') {
      if (!countedAttemptKeys.has(key) && !seenSkipped.has(key)) {
        seenSkipped.add(key);
        skippedCount += 1;
      }
    }
  }

  return {
    date,
    timeZone,
    dailyLimit,
    usedToday,
    remaining: Math.max(0, dailyLimit - usedToday),
    greetingsUsed,
    updatesUsed,
    pendingConfirmationCount,
    skippedCount,
    countedAttemptKeys,
  };
}

export function getQuotaStorageKey(clinicId: string): string {
  return `dentflow_wa_quota_log_v1::${clinicId || 'default'}`;
}

export function getSafetyAckStorageKey(clinicId: string): string {
  return `dentflow_wa_safety_ack_v1::${clinicId || 'default'}`;
}

export function getPendingQueueStorageKey(clinicId: string): string {
  return `dentflow_wa_pending_queue_v1::${clinicId || 'default'}`;
}

export function readLocalQuotaLog(clinicId: string): WhatsAppQuotaLogRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getQuotaStorageKey(clinicId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WhatsAppQuotaLogRecord[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalQuotaLog(clinicId: string, entries: WhatsAppQuotaLogRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    // Keep up to the most recent 600 log entries in localStorage to stay lightweight
    localStorage.setItem(getQuotaStorageKey(clinicId), JSON.stringify(entries.slice(0, 600)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function hasAcknowledgedSafetyToday(clinicId: string, date: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(getSafetyAckStorageKey(clinicId)) === date;
  } catch {
    return false;
  }
}

export function acknowledgeSafetyToday(clinicId: string, date: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getSafetyAckStorageKey(clinicId), date);
  } catch {
    // Ignore storage quota errors
  }
}

export function readPendingQueue(clinicId: string): PendingWhatsAppRecipient[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getPendingQueueStorageKey(clinicId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingWhatsAppRecipient[]) : [];
  } catch {
    return [];
  }
}

export function writePendingQueue(clinicId: string, items: PendingWhatsAppRecipient[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getPendingQueueStorageKey(clinicId), JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function getDefaultBulkTemplate(
  messageType: WhatsAppMessageType,
  clinic: Pick<ClinicSettings, 'clinicName' | 'clinicPhone' | 'whatsappNumber'>
): string {
  const clinicName = clinic.clinicName || 'our dental clinic';
  const contact = clinic.clinicPhone || clinic.whatsappNumber || '';
  if (messageType === 'Greetings') {
    return `Hello {name}, warm greetings from *${clinicName}*! Wishing you and your family good health and bright smiles. ${
      contact ? `Reach us anytime at ${contact} for check-ups or questions.` : ''
    }`.trim();
  }
  return `Hello {name}, this is a clinic update from *${clinicName}*. ${
    contact
      ? `For appointments or assistance, please contact us at ${contact}.`
      : 'Please reply if you need assistance.'
  } Reply STOP if you prefer not to receive WhatsApp updates.`.trim();
}

export function renderBulkMessage(template: string, patientName: string): string {
  const safeName = (patientName || '').trim() || 'Patient';
  return template.replace(/\{name\}/gi, safeName);
}

export function splitQueueByQuota<T>(
  recipients: T[],
  remainingQuota: number
): { activeBatch: T[]; pendingOverflow: T[] } {
  const allowed = Math.max(0, Math.floor(remainingQuota));
  return {
    activeBatch: recipients.slice(0, allowed),
    pendingOverflow: recipients.slice(allowed),
  };
}
