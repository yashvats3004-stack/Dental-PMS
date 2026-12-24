import { getAccessToken } from './googleAuth';
import type {
  AiDentalSuggestionsResponse,
  AiOrganizedNotesResponse,
  AiPostOpPersonalizeResponse,
  AiStatusResponse,
  BulkImportBatchStatus,
  BulkImportHistoryRecord,
  ClinicDataset,
  ClinicSettings,
  DriveBackupFile,
  PatientRecord,
  PaymentMode,
  SheetTabName,
  WhatsAppMessageType,
  WhatsAppQuotaLogRecord,
  WhatsAppSendStatus,
} from '../types/pms';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const inFlightGets = new Map<string, Promise<unknown>>();

async function executeApiFetch<T>(
  path: string,
  token: string,
  options: RequestInit
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const timeoutMs = path.startsWith('/api/ai/') ? 45000 : 25000;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const externalSignal = options.signal;
  let timedOut = false;

  const onExternalAbort = () => controller?.abort();
  if (externalSignal && controller) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer =
    controller !== null
      ? window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers,
      signal: controller ? controller.signal : externalSignal,
    });
  } catch (err: any) {
    if (timedOut || err?.name === 'AbortError') {
      throw new ApiError(
        'Request timed out while contacting the server. Your unsaved form inputs have been preserved — please retry.',
        408,
        'TIMEOUT'
      );
    }
    throw new ApiError(
      'Network error while contacting the server. Your unsaved form inputs have been preserved — please retry.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    if (timer !== null) window.clearTimeout(timer);
    if (externalSignal && controller) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

  let data: any = null;
  let parseFailed = false;
  try {
    data = await res.json();
  } catch {
    parseFailed = true;
  }

  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed with status ${res.status}`,
      res.status,
      data?.code
    );
  }

  if (parseFailed || data === null || typeof data !== 'object') {
    throw new ApiError(
      'Backend API returned an unexpected non-JSON response. Please make sure the latest Netlify Functions / server deployment is live.',
      502,
      'INVALID_API_RESPONSE'
    );
  }

  return data as T;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  if (!token) {
    throw new ApiError('Your Google session has expired. Please sign in again.', 401, 'NO_TOKEN');
  }

  const method = (options.method || 'GET').toUpperCase();
  if (method === 'GET' && !options.signal) {
    const dedupeKey = `${path}::${token.slice(-16)}`;
    const existing = inFlightGets.get(dedupeKey);
    if (existing) {
      return existing as Promise<T>;
    }
    const promise = executeApiFetch<T>(path, token, options).finally(() => {
      inFlightGets.delete(dedupeKey);
    });
    inFlightGets.set(dedupeKey, promise);
    return promise;
  }

  return executeApiFetch<T>(path, token, options);
}

export interface VerifyAuthResponse {
  email: string;
  name: string;
  picture: string;
  hasDriveAccess: boolean;
  hasSheetsAccess: boolean;
  scopes: string[];
}

export interface DiscoverClinicResponse {
  needsSetup: boolean;
  spreadsheetId?: string;
  spreadsheetName?: string;
  clinicFolderId?: string;
  settings?: ClinicSettings;
}

export interface ClinicSetupInput {
  spreadsheetId?: string;
  clinicName: string;
  address: string;
  clinicPhone?: string;
  clinicEmail?: string;
  mapsLink: string;
  openingTime?: string;
  closingTime?: string;
  workingDays?: string;
  ownerName: string;
  qualifications?: string;
  mrn?: string;
  registrationAuthority?: string;
  doctorSignatureDataUrl?: string;
  whatsappNumber: string;
  logoDataUrl?: string;
  currencySymbol?: string;
  gstEnabled?: boolean;
  gstNumber?: string;
  defaultTaxRate?: number;
  invoicePrefix?: string;
  enabledPaymentMethods?: PaymentMode[];
  invoiceFooterText?: string;
  defaultDurationMinutes?: number;
  timeSlots?: string[];
  requestId: string;
}

export const pmsApi = {
  verifyAuth(): Promise<VerifyAuthResponse> {
    return apiFetch('/api/auth/verify');
  },

  discoverClinic(): Promise<DiscoverClinicResponse> {
    return apiFetch('/api/clinic/discover');
  },

  connectSpreadsheet(spreadsheetId: string): Promise<DiscoverClinicResponse> {
    return apiFetch('/api/clinic/connect-spreadsheet', {
      method: 'POST',
      body: JSON.stringify({ spreadsheetId }),
    });
  },

  setupClinic(input: ClinicSetupInput): Promise<{ dataset: ClinicDataset }> {
    return apiFetch('/api/clinic/setup', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  loadDataset(spreadsheetId: string): Promise<{ dataset: ClinicDataset }> {
    return apiFetch(`/api/clinic/data?spreadsheetId=${encodeURIComponent(spreadsheetId)}`);
  },

  appendRecords(payload: {
    spreadsheetId: string;
    requestId: string;
    operations: Array<{
      tab: SheetTabName;
      record: Record<string, unknown>;
    }>;
    audit?: {
      action: string;
      entityType: string;
      entityId: string;
      summary: string;
    };
  }): Promise<{ ok: true; duplicateSkipped?: boolean; durationMs?: number }> {
    return apiFetch('/api/clinic/append', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateRecord(payload: {
    spreadsheetId: string;
    tab: SheetTabName;
    recordId: string;
    updatedRecord: Record<string, unknown>;
    auditSummary: string;
    previousSnapshot: Record<string, unknown>;
  }): Promise<{ ok: true }> {
    return apiFetch('/api/clinic/update', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteCatalogEntry(payload: {
    spreadsheetId: string;
    recordId: string;
    auditSummary: string;
    previousSnapshot: Record<string, unknown>;
  }): Promise<{ ok: true }> {
    return apiFetch('/api/clinic/delete-catalog', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deletePatient(payload: {
    spreadsheetId: string;
    patientId: string;
    auditSummary: string;
    previousSnapshot: Record<string, unknown>;
  }): Promise<{ ok: true }> {
    return apiFetch('/api/clinic/delete-patient', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resetTestData(payload: {
    spreadsheetId: string;
    backupsFolderId?: string;
    confirmationText: string;
  }): Promise<{ ok: true; clearedTabs: string[]; safetyBackupName?: string }> {
    return apiFetch('/api/clinic/reset-test-data', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateSettings(payload: {
    spreadsheetId: string;
    settings: ClinicSettings;
    previousSummary: string;
  }): Promise<{ ok: true; settings: ClinicSettings }> {
    return apiFetch('/api/clinic/settings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listBackups(spreadsheetId: string, backupsFolderId: string): Promise<{ backups: DriveBackupFile[] }> {
    return apiFetch(
      `/api/clinic/backups?spreadsheetId=${encodeURIComponent(spreadsheetId)}&backupsFolderId=${encodeURIComponent(backupsFolderId)}`
    );
  },

  createBackup(spreadsheetId: string, backupsFolderId: string): Promise<{ backup: DriveBackupFile }> {
    return apiFetch('/api/clinic/backup', {
      method: 'POST',
      body: JSON.stringify({ spreadsheetId, backupsFolderId }),
    });
  },

  restoreBackup(
    spreadsheetId: string,
    backupsFolderId: string,
    backupFileId: string
  ): Promise<{ ok: true; safetyBackupName: string; restoredBackupName: string }> {
    return apiFetch('/api/clinic/restore', {
      method: 'POST',
      body: JSON.stringify({ spreadsheetId, backupsFolderId, backupFileId }),
    });
  },

  getAiStatus(): Promise<AiStatusResponse> {
    return apiFetch('/api/ai/status');
  },

  getAiClinicalSuggestions(payload: {
    privacyConsentConfirmed: boolean;
    aiEnabled: boolean;
    aiProvider?: string;
    preferredModel?: string;
    age?: string;
    gender?: string;
    medicalHistory?: string;
    knownAllergies?: string;
    chiefComplaint?: string;
    clinicalFindings?: string;
    diagnosis?: string;
    plannedTreatment?: string;
    currentMedicines?: string[];
  }): Promise<AiDentalSuggestionsResponse> {
    return apiFetch('/api/ai/dental-assist', {
      method: 'POST',
      body: JSON.stringify({ mode: 'clinical_suggestions', ...payload }),
    });
  },

  organizeClinicalNotes(payload: {
    privacyConsentConfirmed: boolean;
    aiEnabled: boolean;
    aiProvider?: string;
    preferredModel?: string;
    naturalLanguageNotes: string;
    age?: string;
    gender?: string;
    medicalHistory?: string;
    knownAllergies?: string;
  }): Promise<AiOrganizedNotesResponse> {
    return apiFetch('/api/ai/dental-assist', {
      method: 'POST',
      body: JSON.stringify({ mode: 'organize_notes', ...payload }),
    });
  },

  personalizePostOpInstructions(payload: {
    privacyConsentConfirmed: boolean;
    aiEnabled: boolean;
    aiProvider?: string;
    preferredModel?: string;
    treatments: Array<{
      treatmentName: string;
      toothNumbers: string[];
      status: 'Planned' | 'Advised' | 'In Progress' | 'Done';
      category: string;
      baselineInstructions: string[];
    }>;
    age?: string;
    gender?: string;
    medicalHistory?: string;
    knownAllergies?: string;
    diagnosis?: string;
  }): Promise<AiPostOpPersonalizeResponse> {
    return apiFetch('/api/ai/dental-assist', {
      method: 'POST',
      body: JSON.stringify({ mode: 'post_op_instructions', ...payload }),
    });
  },

  logAudit(payload: {
    spreadsheetId: string;
    action: string;
    entityType: string;
    entityId: string;
    summary: string;
  }): Promise<{ ok: true }> {
    return apiFetch('/api/clinic/audit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  bulkImportPatients(payload: {
    spreadsheetId: string;
    batchId: string;
    requestId: string;
    totalRowsInFile: number;
    invalidCount: number;
    skippedDuplicatesFromPreview: number;
    patients: PatientRecord[];
  }): Promise<{
    ok: boolean;
    duplicateBatchSkipped?: boolean;
    batchId: string;
    importedCount: number;
    importedPatients: PatientRecord[];
    skippedDuplicates: number;
    failedCount: number;
    failedPatients: Array<{ name: string; phone: string; reason: string }>;
    status: BulkImportBatchStatus;
    syncError?: string;
    historyRecord?: BulkImportHistoryRecord;
  }> {
    return apiFetch('/api/clinic/patients/bulk-import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logWhatsAppQuotaAttempt(payload: {
    spreadsheetId: string;
    clinicId: string;
    patientId: string;
    patientName: string;
    patientPhone: string;
    messageType: WhatsAppMessageType;
    status: WhatsAppSendStatus;
    attemptKey: string;
    timeZone: string;
  }): Promise<{
    ok: true;
    duplicateSkipped?: boolean;
    entry?: WhatsAppQuotaLogRecord;
    usedToday: number;
    remaining: number;
    date: string;
  }> {
    return apiFetch('/api/clinic/whatsapp/quota-log', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
