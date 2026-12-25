import type {
  AppointmentRecord,
  AppointmentStatus,
  AppointmentTreatmentItem,
  AuditLogRecord,
  BillingRecord,
  BulkImportBatchStatus,
  BulkImportHistoryRecord,
  ClinicDataset,
  ClinicSettings,
  DentalChartRecord,
  ExpenseRecord,
  FollowUpRecord,
  InvoiceLineItem,
  PatientRecord,
  PaymentMode,
  PaymentRecord,
  PrescriptionMedicine,
  PrescriptionPostOpGroup,
  PrescriptionRecord,
  PrescriptionTreatmentItem,
  SheetTabName,
  TreatmentCatalogItem,
  TreatmentRecord,
  TreatmentStatus,
  TreatmentVisit,
  WhatsAppMessageType,
  WhatsAppQuotaLogRecord,
  WhatsAppSendStatus,
} from '../types/pms.ts';

export const SHEET_TABS: readonly SheetTabName[] = [
  'Patients',
  'Appointments',
  'FollowUps',
  'DentalChart',
  'Treatments',
  'Billing',
  'Payments',
  'Expenses',
  'Settings',
  'AuditLog',
  'TreatmentCatalog',
  'Prescriptions',
  'Bulk Import History',
  'WhatsAppQuotaLog',
] as const;

export const DEFAULT_TIME_SLOTS: string[] = [
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
];

export const DEFAULT_PAYMENT_METHODS: PaymentMode[] = [
  'Cash',
  'UPI',
  'Card',
  'Bank Transfer',
  'Other',
];

export const DEFAULT_TREATMENT_CATALOG: Array<
  Pick<TreatmentCatalogItem, 'id' | 'name' | 'category' | 'defaultCharge' | 'description'>
> = [
  { id: 'TCAT-01', name: 'Consultation', category: 'Consultation', defaultCharge: 300, description: 'Routine oral examination & treatment planning' },
  { id: 'TCAT-02', name: 'Scaling and Polishing', category: 'Preventive', defaultCharge: 1200, description: 'Ultrasonic scaling & polishing' },
  { id: 'TCAT-03', name: 'Tooth Extraction', category: 'Oral Surgery', defaultCharge: 1000, description: 'Simple tooth extraction under local anesthesia' },
  { id: 'TCAT-15', name: 'Surgical Extraction', category: 'Oral Surgery', defaultCharge: 3500, description: 'Surgical / impacted tooth extraction under local anesthesia' },
  { id: 'TCAT-04', name: 'Root Canal Treatment', category: 'Endodontics', defaultCharge: 4500, description: 'Complete biomechanical preparation & obturation' },
  { id: 'TCAT-16', name: 'Re-RCT', category: 'Endodontics', defaultCharge: 5500, description: 'Endodontic retreatment of previously root-filled tooth' },
  { id: 'TCAT-05', name: 'Composite Filling', category: 'Restorative', defaultCharge: 1500, description: 'Tooth-colored composite restoration' },
  { id: 'TCAT-17', name: 'GIC Filling', category: 'Restorative', defaultCharge: 1000, description: 'Glass ionomer cement restoration' },
  { id: 'TCAT-06', name: 'Zirconia Crown', category: 'Prosthodontics', defaultCharge: 8500, description: 'Monolithic / layered zirconia ceramic crown' },
  { id: 'TCAT-07', name: 'PFM Crown', category: 'Prosthodontics', defaultCharge: 4500, description: 'Porcelain fused to metal dental crown' },
  { id: 'TCAT-08', name: 'Dental Implant', category: 'Implantology', defaultCharge: 22000, description: 'Titanium implant fixture placement' },
  { id: 'TCAT-09', name: 'Implant Crown', category: 'Implantology', defaultCharge: 9000, description: 'Prosthetic crown over dental implant abutment' },
  { id: 'TCAT-10', name: 'Whitening', category: 'Cosmetic', defaultCharge: 6000, description: 'In-office clinical teeth bleaching session' },
  { id: 'TCAT-11', name: 'Veneers', category: 'Cosmetic', defaultCharge: 9500, description: 'Ceramic or composite aesthetic veneer per tooth' },
  { id: 'TCAT-12', name: 'Orthodontic Treatment', category: 'Orthodontics', defaultCharge: 28000, description: 'Fixed braces or aligner orthodontic care' },
  { id: 'TCAT-13', name: 'Denture', category: 'Prosthodontics', defaultCharge: 15000, description: 'Complete or removable partial denture' },
  { id: 'TCAT-14', name: 'Other', category: 'General', defaultCharge: 500, description: 'Custom clinical dental procedure' },
];

export const SHEET_HEADERS: Record<SheetTabName, string[]> = {
  Patients: [
    'id',
    'name',
    'age',
    'gender',
    'phone',
    'chiefComplaint',
    'medicalHistory',
    'referralSource',
    'patientType',
    'createdAt',
    'updatedAt',
    'address',
    'email',
    'notes',
  ],
  Appointments: [
    'id',
    'patientId',
    'patientName',
    'patientPhone',
    'date',
    'time',
    'chiefComplaint',
    'purpose',
    'status',
    'patientType',
    'notes',
    'createdAt',
    'updatedAt',
    'treatmentsJson',
    'totalCharges',
    'patientAge',
    'patientGender',
    'appointmentType',
    'checkedInAt',
  ],
  FollowUps: [
    'id',
    'patientId',
    'patientName',
    'patientPhone',
    'treatment',
    'followUpDate',
    'preferredTime',
    'status',
    'notes',
    'lastRemindedAt',
    'createdAt',
    'updatedAt',
  ],
  DentalChart: [
    'id',
    'patientId',
    'toothNumber',
    'dentition',
    'condition',
    'surface',
    'diagnosis',
    'notes',
    'recordedAt',
    'recordedBy',
  ],
  Treatments: [
    'id',
    'patientId',
    'patientName',
    'treatmentName',
    'toothNumber',
    'treatmentDate',
    'details',
    'totalCost',
    'notes',
    'nextFollowUpDate',
    'createdAt',
    'updatedAt',
    'appointmentId',
    'status',
    'visitsJson',
    'prescriptionId',
    'prescriptionItemId',
  ],
  Billing: [
    'id',
    'patientId',
    'patientName',
    'patientPhone',
    'treatmentId',
    'treatmentName',
    'totalAmount',
    'billingDate',
    'notes',
    'createdAt',
    'updatedAt',
    'patientAge',
    'patientGender',
    'appointmentId',
    'itemsJson',
    'subtotal',
    'discountAmount',
    'taxRate',
    'taxAmount',
    'invoiceNumber',
    'treatmentIdsJson',
    'invoiceType',
  ],
  Payments: [
    'id',
    'invoiceId',
    'patientId',
    'patientName',
    'amount',
    'paymentDate',
    'paymentMode',
    'notes',
    'createdAt',
    'treatmentId',
    'treatmentName',
    'visitId',
  ],
  Expenses: [
    'id',
    'expenseDate',
    'category',
    'amount',
    'notes',
    'createdAt',
  ],
  Settings: ['key', 'value', 'updatedAt'],
  AuditLog: [
    'id',
    'timestamp',
    'actorEmail',
    'action',
    'entityType',
    'entityId',
    'summary',
    'previousValue',
    'newValue',
  ],
  TreatmentCatalog: [
    'id',
    'name',
    'category',
    'defaultCharge',
    'description',
    'active',
    'createdAt',
    'updatedAt',
  ],
  Prescriptions: [
    'id',
    'patientId',
    'patientName',
    'patientAge',
    'patientGender',
    'patientPhone',
    'appointmentId',
    'prescriptionDate',
    'chiefComplaint',
    'medicalHistory',
    'clinicalFindings',
    'diagnosis',
    'investigationAdvice',
    'treatmentPlan',
    'medicinesJson',
    'postTreatmentAdvice',
    'oralHygieneAdvice',
    'followUpDate',
    'additionalAdvice',
    'version',
    'parentPrescriptionId',
    'doctorName',
    'doctorQualifications',
    'doctorMrn',
    'doctorAuthority',
    'createdAt',
    'updatedAt',
    'treatmentItemsJson',
    'postOpInstructionsJson',
  ],
  'Bulk Import History': [
    'batchId',
    'importedAt',
    'totalRows',
    'importedCount',
    'skippedDuplicates',
    'invalidCount',
    'failedCount',
    'status',
  ],
  WhatsAppQuotaLog: [
    'id',
    'clinicId',
    'userEmail',
    'date',
    'dailyLimit',
    'usedCountAfter',
    'remainingAfter',
    'patientId',
    'patientName',
    'patientPhone',
    'messageType',
    'status',
    'attemptKey',
    'timestamp',
  ],
};

function str(val: unknown): string {
  return val === undefined || val === null ? '' : String(val);
}

function num(val: unknown, fallback = 0): number {
  if (val === undefined || val === null || val === '') return fallback;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function serializeRecord(tab: SheetTabName, record: Record<string, unknown>): string[] {
  const headers = SHEET_HEADERS[tab];
  return headers.map((col) => {
    if (tab === 'Appointments' && col === 'treatmentsJson') {
      return JSON.stringify(Array.isArray(record.treatments) ? record.treatments : []);
    }
    if (tab === 'Billing' && col === 'itemsJson') {
      return JSON.stringify(Array.isArray(record.items) ? record.items : []);
    }
    if (tab === 'Billing' && col === 'treatmentIdsJson') {
      return JSON.stringify(Array.isArray(record.treatmentIds) ? record.treatmentIds : []);
    }
    if (tab === 'Treatments' && col === 'visitsJson') {
      return JSON.stringify(Array.isArray(record.visits) ? record.visits : []);
    }
    if (tab === 'Prescriptions' && col === 'medicinesJson') {
      return JSON.stringify(Array.isArray(record.medicines) ? record.medicines : []);
    }
    if (tab === 'Prescriptions' && col === 'treatmentItemsJson') {
      return JSON.stringify(Array.isArray(record.treatmentItems) ? record.treatmentItems : []);
    }
    if (tab === 'Prescriptions' && col === 'postOpInstructionsJson') {
      return JSON.stringify(Array.isArray(record.postOpInstructions) ? record.postOpInstructions : []);
    }
    if (tab === 'TreatmentCatalog' && col === 'active') {
      return record.active === false || record.active === 'false' ? 'false' : 'true';
    }
    return str(record[col]);
  });
}

export function parseSettingsRows(rows: string[][]): ClinicSettings {
  const map: Record<string, string> = {};
  for (let i = 1; i < rows.length; i++) {
    const [k, v] = rows[i] || [];
    if (k) map[k] = str(v);
  }

  const parsedSlots = safeJsonParse<string[]>(map.timeSlots || '', []);
  const parsedPaymentMethods = safeJsonParse<PaymentMode[]>(map.enabledPaymentMethods || '', []);

  return {
    clinicId: map.clinicId || '',
    clinicName: map.clinicName || '',
    address: map.address || '',
    clinicPhone: map.clinicPhone || map.whatsappNumber || '',
    clinicEmail: map.clinicEmail || map.ownerEmail || '',
    mapsLink: map.mapsLink || '',
    openingTime: map.openingTime || '09:30',
    closingTime: map.closingTime || '20:00',
    workingDays: map.workingDays || 'Mon - Sat',
    ownerName: map.ownerName || '',
    qualifications: map.qualifications || '',
    mrn: map.mrn || '',
    registrationAuthority: map.registrationAuthority || '',
    doctorSignatureDataUrl: map.doctorSignatureDataUrl || '',
    whatsappNumber: map.whatsappNumber || '',
    ownerEmail: map.ownerEmail || '',
    logoDataUrl: map.logoDataUrl || '',
    rootFolderId: map.rootFolderId || '',
    clinicFolderId: map.clinicFolderId || '',
    patientDocsFolderId: map.patientDocsFolderId || '',
    dentalImagesFolderId: map.dentalImagesFolderId || '',
    invoicesFolderId: map.invoicesFolderId || '',
    backupsFolderId: map.backupsFolderId || '',
    spreadsheetId: map.spreadsheetId || '',
    currencySymbol: map.currencySymbol || '₹',
    gstEnabled: map.gstEnabled === 'true',
    gstNumber: map.gstNumber || '',
    defaultTaxRate: num(map.defaultTaxRate, 0),
    invoicePrefix: map.invoicePrefix || 'INV',
    enabledPaymentMethods:
      parsedPaymentMethods.length > 0 ? parsedPaymentMethods : [...DEFAULT_PAYMENT_METHODS],
    invoiceFooterText:
      map.invoiceFooterText || 'Thank you for choosing our dental care center.',
    defaultDurationMinutes: num(map.defaultDurationMinutes, 30),
    timeSlots: parsedSlots.length > 0 ? parsedSlots : [...DEFAULT_TIME_SLOTS],
    aiEnabled: map.aiEnabled !== 'false',
    aiProvider: map.aiProvider === 'disabled' ? 'disabled' : 'gemini',
    aiModel:
      map.aiModel === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen',
    aiPrivacyConsentConfirmed: map.aiPrivacyConsentConfirmed === 'true',
    aiDeidentifyPatientData: map.aiDeidentifyPatientData !== 'false',
    timeZone: map.timeZone || 'Asia/Kolkata',
    createdAt: map.createdAt || '',
    updatedAt: map.updatedAt || '',
  };
}

export function settingsToRows(settings: ClinicSettings): string[][] {
  const updatedAt = settings.updatedAt || new Date().toISOString();
  const entries: Array<[keyof ClinicSettings, string]> = [
    ['clinicId', settings.clinicId],
    ['clinicName', settings.clinicName],
    ['address', settings.address],
    ['clinicPhone', settings.clinicPhone || ''],
    ['clinicEmail', settings.clinicEmail || ''],
    ['mapsLink', settings.mapsLink],
    ['openingTime', settings.openingTime || '09:30'],
    ['closingTime', settings.closingTime || '20:00'],
    ['workingDays', settings.workingDays || 'Mon - Sat'],
    ['ownerName', settings.ownerName],
    ['qualifications', settings.qualifications || ''],
    ['mrn', settings.mrn || ''],
    ['registrationAuthority', settings.registrationAuthority || ''],
    ['doctorSignatureDataUrl', settings.doctorSignatureDataUrl || ''],
    ['whatsappNumber', settings.whatsappNumber],
    ['ownerEmail', settings.ownerEmail],
    ['logoDataUrl', settings.logoDataUrl],
    ['rootFolderId', settings.rootFolderId],
    ['clinicFolderId', settings.clinicFolderId],
    ['patientDocsFolderId', settings.patientDocsFolderId],
    ['dentalImagesFolderId', settings.dentalImagesFolderId],
    ['invoicesFolderId', settings.invoicesFolderId],
    ['backupsFolderId', settings.backupsFolderId],
    ['spreadsheetId', settings.spreadsheetId],
    ['currencySymbol', settings.currencySymbol || '₹'],
    ['gstEnabled', settings.gstEnabled ? 'true' : 'false'],
    ['gstNumber', settings.gstNumber || ''],
    ['defaultTaxRate', String(settings.defaultTaxRate ?? 0)],
    ['invoicePrefix', settings.invoicePrefix || 'INV'],
    [
      'enabledPaymentMethods',
      JSON.stringify(
        Array.isArray(settings.enabledPaymentMethods) && settings.enabledPaymentMethods.length > 0
          ? settings.enabledPaymentMethods
          : DEFAULT_PAYMENT_METHODS
      ),
    ],
    ['invoiceFooterText', settings.invoiceFooterText || ''],
    ['defaultDurationMinutes', String(settings.defaultDurationMinutes || 30)],
    [
      'timeSlots',
      JSON.stringify(
        Array.isArray(settings.timeSlots) && settings.timeSlots.length > 0
          ? settings.timeSlots
          : DEFAULT_TIME_SLOTS
      ),
    ],
    ['aiEnabled', settings.aiEnabled === false ? 'false' : 'true'],
    ['aiProvider', settings.aiProvider === 'disabled' ? 'disabled' : 'gemini'],
    [
      'aiModel',
      settings.aiModel === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen',
    ],
    ['aiPrivacyConsentConfirmed', settings.aiPrivacyConsentConfirmed ? 'true' : 'false'],
    ['aiDeidentifyPatientData', settings.aiDeidentifyPatientData === false ? 'false' : 'true'],
    ['timeZone', settings.timeZone || 'Asia/Kolkata'],
    ['createdAt', settings.createdAt],
    ['updatedAt', updatedAt],
  ];
  return [SHEET_HEADERS.Settings, ...entries.map(([k, v]) => [k, str(v), updatedAt])];
}

const VALID_APPOINTMENT_STATUSES = new Set<AppointmentStatus>([
  'Scheduled',
  'Confirmed',
  'Checked In',
  'Waiting',
  'In Progress',
  'Completed',
  'Cancelled',
  'No Show',
]);

export function parseDatasetFromValueRanges(
  rangesByTab: Record<SheetTabName, string[][]>
): ClinicDataset {
  const settings = parseSettingsRows(rangesByTab.Settings || []);

  const patients: PatientRecord[] = (rangesByTab.Patients || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => ({
      id: str(r[0]),
      name: str(r[1]),
      age: str(r[2]),
      gender: (str(r[3]) as PatientRecord['gender']) || '',
      phone: str(r[4]),
      chiefComplaint: str(r[5]),
      medicalHistory: str(r[6]),
      referralSource: str(r[7]),
      patientType: str(r[8]) === 'Existing' ? 'Existing' : 'New',
      createdAt: str(r[9]),
      updatedAt: str(r[10]),
      address: str(r[11]),
      email: str(r[12]),
      notes: str(r[13]),
    }));

  const patientMap = new Map(patients.map((p) => [p.id, p]));

  const appointments: AppointmentRecord[] = (rangesByTab.Appointments || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => {
      const pid = str(r[1]);
      const linkedPatient = patientMap.get(pid);
      const rawStatus = str(r[8]) as AppointmentStatus;
      const treatments = safeJsonParse<AppointmentTreatmentItem[]>(str(r[13]), []);
      const totalCharges =
        r[14] !== undefined && r[14] !== ''
          ? num(r[14], 0)
          : treatments.reduce((s, t) => s + num(t.charge, 0), 0);

      return {
        id: str(r[0]),
        patientId: pid,
        patientName: str(r[2]) || linkedPatient?.name || '',
        patientPhone: str(r[3]) || linkedPatient?.phone || '',
        date: str(r[4]),
        time: str(r[5]),
        chiefComplaint: str(r[6]),
        purpose: str(r[7]),
        status: VALID_APPOINTMENT_STATUSES.has(rawStatus) ? rawStatus : 'Scheduled',
        patientType: str(r[9]) === 'Existing' ? 'Existing' : 'New',
        notes: str(r[10]),
        createdAt: str(r[11]),
        updatedAt: str(r[12]),
        treatments,
        totalCharges,
        patientAge: str(r[15]) || linkedPatient?.age || '',
        patientGender: (str(r[16]) as PatientRecord['gender']) || linkedPatient?.gender || '',
        appointmentType:
          str(r[17]).trim().toLowerCase() === 'tele consultation'
            ? 'Tele Consultation'
            : 'In Clinic',
        checkedInAt: str(r[18]),
      };
    });

  const followUps: FollowUpRecord[] = (rangesByTab.FollowUps || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => {
      const pid = str(r[1]);
      const linkedPatient = patientMap.get(pid);
      return {
        id: str(r[0]),
        patientId: pid,
        patientName: str(r[2]) || linkedPatient?.name || '',
        patientPhone: str(r[3]) || linkedPatient?.phone || '',
        treatment: str(r[4]),
        followUpDate: str(r[5]),
        preferredTime: str(r[6]),
        status:
          str(r[7]) === 'Reminded' || str(r[7]) === 'Completed' || str(r[7]) === 'Cancelled'
            ? (str(r[7]) as FollowUpRecord['status'])
            : 'Pending',
        notes: str(r[8]),
        lastRemindedAt: str(r[9]),
        createdAt: str(r[10]),
        updatedAt: str(r[11]),
      };
    });

  const dentalChart: DentalChartRecord[] = (rangesByTab.DentalChart || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => ({
      id: str(r[0]),
      patientId: str(r[1]),
      toothNumber: str(r[2]),
      dentition: str(r[3]) === 'Primary' ? 'Primary' : 'Permanent',
      condition: (str(r[4]) || 'Other') as DentalChartRecord['condition'],
      surface: str(r[5]),
      diagnosis: str(r[6]),
      notes: str(r[7]),
      recordedAt: str(r[8]),
      recordedBy: str(r[9]),
    }));

  const treatments: TreatmentRecord[] = (rangesByTab.Treatments || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => {
      const pid = str(r[1]);
      const linkedPatient = patientMap.get(pid);
      const rawStatus = str(r[13]);
      const status: TreatmentStatus =
        rawStatus === 'Advised' ||
        rawStatus === 'Started' ||
        rawStatus === 'In Progress' ||
        rawStatus === 'Done'
          ? rawStatus
          : 'Done';
      const visits = safeJsonParse<TreatmentVisit[]>(str(r[14]), []);
      return {
        id: str(r[0]),
        patientId: pid,
        patientName: str(r[2]) || linkedPatient?.name || '',
        treatmentName: str(r[3]),
        toothNumber: str(r[4]),
        treatmentDate: str(r[5]),
        details: str(r[6]),
        totalCost: num(r[7]),
        notes: str(r[8]),
        nextFollowUpDate: str(r[9]),
        createdAt: str(r[10]),
        updatedAt: str(r[11]),
        appointmentId: str(r[12]),
        status,
        visits: Array.isArray(visits) ? visits : [],
        prescriptionId: str(r[15]),
        prescriptionItemId: str(r[16]),
      };
    });

  const billing: BillingRecord[] = (rangesByTab.Billing || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => {
      const id = str(r[0]);
      const pid = str(r[1]);
      const linkedPatient = patientMap.get(pid);
      const treatmentName = str(r[5]);
      const totalAmount = num(r[6]);
      const parsedItems = safeJsonParse<InvoiceLineItem[]>(str(r[14]), []);
      const items: InvoiceLineItem[] =
        parsedItems.length > 0
          ? parsedItems
          : [
              {
                name: treatmentName || 'Dental Treatment',
                quantity: 1,
                unitPrice: totalAmount,
                discount: 0,
                taxRate: 0,
                total: totalAmount,
              },
            ];
      const subtotal = r[15] !== undefined && r[15] !== '' ? num(r[15]) : totalAmount;
      const discountAmount = num(r[16], 0);
      const taxRate = num(r[17], 0);
      const taxAmount = num(r[18], 0);

      const rawInvType = str(r[21]);
      const invoiceType: BillingRecord['invoiceType'] =
        rawInvType === 'treatment' || rawInvType === 'consolidated' || rawInvType === 'custom'
          ? rawInvType
          : undefined;
      const treatmentIds = safeJsonParse<string[]>(str(r[20]), []);

      return {
        id,
        invoiceNumber: str(r[19]) || id,
        patientId: pid,
        patientName: str(r[2]) || linkedPatient?.name || '',
        patientPhone: str(r[3]) || linkedPatient?.phone || '',
        patientAge: str(r[11]) || linkedPatient?.age || '',
        patientGender: (str(r[12]) as PatientRecord['gender']) || linkedPatient?.gender || '',
        appointmentId: str(r[13]),
        treatmentId: str(r[4]),
        treatmentName,
        items,
        subtotal,
        discountAmount,
        taxRate,
        taxAmount,
        totalAmount,
        billingDate: str(r[7]),
        notes: str(r[8]),
        treatmentIds: Array.isArray(treatmentIds) && treatmentIds.length > 0 ? treatmentIds : undefined,
        invoiceType,
        createdAt: str(r[9]),
        updatedAt: str(r[10]),
      };
    });

  const payments: PaymentRecord[] = (rangesByTab.Payments || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => {
      const pid = str(r[2]);
      const linkedPatient = patientMap.get(pid);
      return {
        id: str(r[0]),
        invoiceId: str(r[1]),
        patientId: pid,
        patientName: str(r[3]) || linkedPatient?.name || '',
        amount: num(r[4]),
        paymentDate: str(r[5]),
        paymentMode: (str(r[6]) || 'Not Specified') as PaymentRecord['paymentMode'],
        notes: str(r[7]),
        createdAt: str(r[8]),
        treatmentId: str(r[9]) || undefined,
        treatmentName: str(r[10]) || undefined,
        visitId: str(r[11]) || undefined,
      };
    });

  const expenses: ExpenseRecord[] = (rangesByTab.Expenses || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => ({
      id: str(r[0]),
      expenseDate: str(r[1]),
      category: (str(r[2]) || 'Other Expenses') as ExpenseRecord['category'],
      amount: num(r[3]),
      notes: str(r[4]),
      createdAt: str(r[5]),
    }));

  const auditLog: AuditLogRecord[] = (rangesByTab.AuditLog || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => ({
      id: str(r[0]),
      timestamp: str(r[1]),
      actorEmail: str(r[2]),
      action: str(r[3]),
      entityType: str(r[4]),
      entityId: str(r[5]),
      summary: str(r[6]),
      previousValue: str(r[7]),
      newValue: str(r[8]),
    }));

  const treatmentCatalog: TreatmentCatalogItem[] = (rangesByTab.TreatmentCatalog || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => ({
      id: str(r[0]),
      name: str(r[1]),
      category: str(r[2]) || 'General',
      defaultCharge: num(r[3], 0),
      description: str(r[4]),
      active: str(r[5]) !== 'false',
      createdAt: str(r[6]),
      updatedAt: str(r[7]),
    }));

  const prescriptions: PrescriptionRecord[] = (rangesByTab.Prescriptions || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => {
      const pid = str(r[1]);
      const linkedPatient = patientMap.get(pid);
        const treatmentItems = safeJsonParse<PrescriptionTreatmentItem[]>(str(r[27]), []);
        const postOpInstructions = safeJsonParse<PrescriptionPostOpGroup[]>(str(r[28]), []);
        const totalTreatmentCharges = treatmentItems.reduce(
          (sum, item) => sum + (Number.isFinite(Number(item.charges)) ? Number(item.charges) : 0),
          0
        );
        return {
          id: str(r[0]),
          patientId: pid,
          patientName: str(r[2]) || linkedPatient?.name || '',
          patientAge: str(r[3]) || linkedPatient?.age || '',
          patientGender: (str(r[4]) as PatientRecord['gender']) || linkedPatient?.gender || '',
          patientPhone: str(r[5]) || linkedPatient?.phone || '',
          appointmentId: str(r[6]),
          prescriptionDate: str(r[7]),
          chiefComplaint: str(r[8]),
          medicalHistory: str(r[9]),
          clinicalFindings: str(r[10]),
          diagnosis: str(r[11]),
          investigationAdvice: str(r[12]),
          treatmentPlan: str(r[13]),
          treatmentItems,
          totalTreatmentCharges,
          medicines: safeJsonParse<PrescriptionMedicine[]>(str(r[14]), []),
          postTreatmentAdvice: str(r[15]),
          oralHygieneAdvice: str(r[16]),
          postOpInstructions,
          followUpDate: str(r[17]),
          additionalAdvice: str(r[18]),
          version: num(r[19], 1),
          parentPrescriptionId: str(r[20]),
          doctorName: str(r[21]),
          doctorQualifications: str(r[22]),
          doctorMrn: str(r[23]),
          doctorAuthority: str(r[24]),
          createdAt: str(r[25]),
          updatedAt: str(r[26]),
        };
      });

  const bulkImportHistory: BulkImportHistoryRecord[] = (
    rangesByTab['Bulk Import History'] || []
  )
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => {
      const rawStatus = str(r[7]);
      const status: BulkImportBatchStatus =
        rawStatus === 'Partial' || rawStatus === 'Failed' ? rawStatus : 'Completed';
      return {
        batchId: str(r[0]),
        importedAt: str(r[1]),
        totalRows: num(r[2], 0),
        importedCount: num(r[3], 0),
        skippedDuplicates: num(r[4], 0),
        invalidCount: num(r[5], 0),
        failedCount: num(r[6], 0),
        status,
      };
    });

  const whatsappQuotaLog: WhatsAppQuotaLogRecord[] = (rangesByTab.WhatsAppQuotaLog || [])
    .slice(1)
    .filter((r) => r && r[0])
    .map((r) => {
      const rawType = str(r[10]);
      const messageType: WhatsAppMessageType = rawType === 'Updates' ? 'Updates' : 'Greetings';
      const rawStatus = str(r[11]);
      const status: WhatsAppSendStatus =
        rawStatus === 'Initiated' || rawStatus === 'Pending Confirmation'
          ? rawStatus
          : 'Skipped';
      return {
        id: str(r[0]),
        clinicId: str(r[1]),
        userEmail: str(r[2]),
        date: str(r[3]),
        dailyLimit: num(r[4], 50),
        usedCountAfter: num(r[5], 0),
        remainingAfter: num(r[6], 50),
        patientId: str(r[7]),
        patientName: str(r[8]),
        patientPhone: str(r[9]),
        messageType,
        status,
        attemptKey: str(r[12]),
        timestamp: str(r[13]),
      };
    });

  return {
    settings,
    patients,
    appointments,
    followUps,
    dentalChart,
    treatments,
    billing,
    payments,
    expenses,
    auditLog,
    treatmentCatalog,
    prescriptions,
    bulkImportHistory,
    whatsappQuotaLog,
  };
}
