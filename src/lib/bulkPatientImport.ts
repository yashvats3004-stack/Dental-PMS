import { generateId } from './utils.ts';
import type { Gender, PatientRecord } from '../types/pms.ts';

export const BULK_IMPORT_HEADERS = [
  'Serial Number',
  'Patient Name',
  'Age',
  'Gender',
  'Contact Number',
  'Alternate Contact Number',
  'Email Address',
  'Address',
  'Chief Complaint',
  'Medical History',
  'Allergies',
  'Current Medications',
  'Additional Notes',
] as const;

export const MAX_BULK_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_BULK_IMPORT_ROWS = 1000;

export interface IndianMobileValidationResult {
  valid: boolean;
  original: string;
  normalized: string; // +91XXXXXXXXXX when valid
  error?: string;
}

export interface BulkPatientRawRow {
  rowNumber: number; // 1-based Excel/CSV row number (header is row 1)
  serialNumber: string;
  patientName: string;
  age: string;
  gender: string;
  contactNumber: string;
  alternateContactNumber: string;
  email: string;
  address: string;
  chiefComplaint: string;
  medicalHistory: string;
  allergies: string;
  currentMedications: string;
  additionalNotes: string;
  existingPatientIdRef?: string;
}

export type BulkRowStatus = 'valid' | 'duplicate' | 'invalid' | 'sample';

export interface BulkPatientValidatedRow {
  rowKey: string;
  raw: BulkPatientRawRow;
  normalizedPhone: string;
  normalizedAltPhone: string;
  normalizedGender: Gender;
  normalizedAge: string;
  status: BulkRowStatus;
  errors: string[];
  isSample: boolean;
  duplicateReason?: string;
  matchedPatientId?: string;
  matchedPatientName?: string;
  skipImport: boolean;
}

export interface BulkValidationSummary {
  totalDetected: number;
  sampleCount: number;
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  importableCount: number;
}

/**
 * Neutralizes spreadsheet formula injection for exported Excel/CSV cells.
 * Values starting with =, +, -, @, tab, or carriage return are prefixed with a single quote.
 */
export function sanitizeCellForExport(value: unknown, allowLeadingPlusPhone = false): string {
  const s = value === undefined || value === null ? '' : String(value);
  if (!s) return '';
  if (allowLeadingPlusPhone && /^\+91\d{10}$/.test(s.trim())) {
    return s.trim();
  }
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

/**
 * Safely normalizes an imported string cell without executing formulas.
 */
export function cleanImportedCell(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.text === 'string') return obj.text.trim();
    if (obj.result !== undefined && obj.result !== null) return String(obj.result).trim();
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((part: any) => String(part?.text || '')).join('').trim();
    }
    if (obj instanceof Date && !Number.isNaN(obj.getTime())) {
      return obj.toISOString().slice(0, 10);
    }
  }
  let s = String(value).trim();
  // Strip single quote prefix added by formula-safe exporters
  if (s.startsWith("'") && s.length > 1) {
    s = s.slice(1).trim();
  }
  return s;
}

/**
 * Validates and normalizes Indian mobile numbers to +91XXXXXXXXXX.
 * Accepts: 9876543210, +919876543210, 919876543210 (ignoring spaces and hyphens).
 * Never silently truncates or mutates invalid numbers.
 */
export function normalizeIndianMobileNumber(
  rawInput: string,
  options?: { required?: boolean; label?: string }
): IndianMobileValidationResult {
  const label = options?.label || 'Contact Number';
  const original = (rawInput || '').trim();

  if (!original) {
    if (options?.required) {
      return {
        valid: false,
        original: '',
        normalized: '',
        error: `${label} is required.`,
      };
    }
    return { valid: true, original: '', normalized: '' };
  }

  // Reject alphabetic or unexpected punctuation characters (only digits, +, spaces, hyphens, parentheses allowed)
  if (!/^[+\d\s\-()]+$/.test(original)) {
    return {
      valid: false,
      original,
      normalized: '',
      error: `${label} "${original}" contains invalid characters.`,
    };
  }

  const stripped = original.replace(/[\s\-()]/g, '');
  let tenDigits = '';

  if (stripped.startsWith('+91')) {
    tenDigits = stripped.slice(3);
  } else if (stripped.startsWith('+')) {
    return {
      valid: false,
      original,
      normalized: '',
      error: `${label} "${original}" must be an Indian mobile number (+91 followed by 10 digits).`,
    };
  } else if (stripped.length === 12 && stripped.startsWith('91')) {
    tenDigits = stripped.slice(2);
  } else if (stripped.length === 10) {
    tenDigits = stripped;
  } else {
    return {
      valid: false,
      original,
      normalized: '',
      error: `${label} "${original}" must contain 10 digits (e.g. 9876543210, 919876543210, or +919876543210).`,
    };
  }

  if (!/^\d{10}$/.test(tenDigits)) {
    return {
      valid: false,
      original,
      normalized: '',
      error: `${label} "${original}" must contain exactly 10 digits after the country code.`,
    };
  }

  if (!/^[6-9]\d{9}$/.test(tenDigits)) {
    return {
      valid: false,
      original,
      normalized: '',
      error: `${label} "${original}" is not a valid Indian mobile number (must start with 6, 7, 8, or 9).`,
    };
  }

  if (/^(\d)\1{9}$/.test(tenDigits)) {
    return {
      valid: false,
      original,
      normalized: '',
      error: `${label} "${original}" appears to be a repeated dummy number.`,
    };
  }

  return {
    valid: true,
    original,
    normalized: `+91${tenDigits}`,
  };
}

export function normalizeGenderValue(raw: string): { valid: boolean; value: Gender; error?: string } {
  const clean = (raw || '').trim().toLowerCase();
  if (!clean) return { valid: true, value: '' };
  if (clean === 'm' || clean === 'male' || clean === 'man' || clean === 'boy') {
    return { valid: true, value: 'Male' };
  }
  if (clean === 'f' || clean === 'female' || clean === 'woman' || clean === 'girl') {
    return { valid: true, value: 'Female' };
  }
  if (clean === 'o' || clean === 'other' || clean === 'others' || clean === 'non-binary') {
    return { valid: true, value: 'Other' };
  }
  return {
    valid: false,
    value: '',
    error: `Gender "${raw}" must be Male, Female, or Other.`,
  };
}

export function isSampleRow(raw: BulkPatientRawRow): boolean {
  const serial = (raw.serialNumber || '').toLowerCase();
  const notes = (raw.additionalNotes || '').toLowerCase();
  const name = (raw.patientName || '').toLowerCase();
  return (
    serial.startsWith('sample') ||
    serial.includes('[sample]') ||
    notes.includes('[sample]') ||
    notes.includes('sample row - delete before upload') ||
    name.includes('[sample]')
  );
}

/**
 * Validates rows against format rules, existing patients, and earlier rows in the same file.
 */
export function validateBulkPatientRows(
  rawRows: BulkPatientRawRow[],
  existingPatients: PatientRecord[]
): { rows: BulkPatientValidatedRow[]; summary: BulkValidationSummary } {
  const existingByPhone = new Map<string, PatientRecord>();
  const existingByNamePhone = new Map<string, PatientRecord>();
  const existingById = new Map<string, PatientRecord>();

  for (const p of existingPatients) {
    if (p.id) existingById.set(p.id.trim().toUpperCase(), p);
    const phoneCheck = normalizeIndianMobileNumber(p.phone || '', { required: false });
    const normPhone =
      phoneCheck.valid && phoneCheck.normalized
        ? phoneCheck.normalized
        : (p.phone || '').replace(/[^\d]/g, '').slice(-10);
    if (normPhone) {
      if (!existingByPhone.has(normPhone)) existingByPhone.set(normPhone, p);
      if (p.name?.trim()) {
        existingByNamePhone.set(`${p.name.trim().toLowerCase()}::${normPhone}`, p);
      }
    }
  }

  const seenInFileByPhone = new Map<string, number>();
  const seenInFileByNamePhone = new Map<string, number>();

  const rows: BulkPatientValidatedRow[] = rawRows.map((raw, idx) => {
    const errors: string[] = [];
    const sample = isSampleRow(raw);

    if (sample) {
      return {
        rowKey: `row-${raw.rowNumber}-${idx}`,
        raw,
        normalizedPhone: '',
        normalizedAltPhone: '',
        normalizedGender: '',
        normalizedAge: '',
        status: 'sample',
        errors: [],
        isSample: true,
        duplicateReason: undefined,
        skipImport: true,
      };
    }

    const name = (raw.patientName || '').trim();
    if (!name) {
      errors.push('Patient Name is required.');
    }

    const phoneRes = normalizeIndianMobileNumber(raw.contactNumber, {
      required: true,
      label: 'Contact Number',
    });
    if (!phoneRes.valid && phoneRes.error) {
      errors.push(phoneRes.error);
    }

    const altPhoneRes = normalizeIndianMobileNumber(raw.alternateContactNumber, {
      required: false,
      label: 'Alternate Contact Number',
    });
    if (!altPhoneRes.valid && altPhoneRes.error) {
      errors.push(altPhoneRes.error);
    }

    let normalizedAge = '';
    const ageStr = (raw.age || '').trim();
    if (ageStr) {
      const n = Number(ageStr);
      if (!Number.isFinite(n) || n < 1 || n > 120) {
        errors.push(`Age "${ageStr}" must be a number between 1 and 120.`);
      } else {
        normalizedAge = String(Math.round(n));
      }
    }

    const genderRes = normalizeGenderValue(raw.gender);
    if (!genderRes.valid && genderRes.error) {
      errors.push(genderRes.error);
    }

    const email = (raw.email || '').trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push(`Email Address "${email}" is invalid.`);
    }

    let status: BulkRowStatus = errors.length > 0 ? 'invalid' : 'valid';
    let duplicateReason: string | undefined;
    let matchedPatientId: string | undefined;
    let matchedPatientName: string | undefined;

    if (errors.length === 0) {
      const normPhone = phoneRes.normalized;
      const namePhoneKey = `${name.toLowerCase()}::${normPhone}`;
      const idRef = (raw.existingPatientIdRef || '').trim().toUpperCase();

      if (idRef && existingById.has(idRef)) {
        const match = existingById.get(idRef)!;
        status = 'duplicate';
        matchedPatientId = match.id;
        matchedPatientName = match.name;
        duplicateReason = `Matches existing Patient ID ${match.id} (${match.name}).`;
      } else if (existingByNamePhone.has(namePhoneKey)) {
        const match = existingByNamePhone.get(namePhoneKey)!;
        status = 'duplicate';
        matchedPatientId = match.id;
        matchedPatientName = match.name;
        duplicateReason = `Existing patient with same name & phone (${match.id}).`;
      } else if (existingByPhone.has(normPhone)) {
        const match = existingByPhone.get(normPhone)!;
        status = 'duplicate';
        matchedPatientId = match.id;
        matchedPatientName = match.name;
        duplicateReason = `Contact number already exists for ${match.name} (${match.id}).`;
      } else if (seenInFileByNamePhone.has(namePhoneKey)) {
        const firstRow = seenInFileByNamePhone.get(namePhoneKey)!;
        status = 'duplicate';
        duplicateReason = `Duplicate of Row ${firstRow} in this file (same name & phone).`;
      } else if (seenInFileByPhone.has(normPhone)) {
        const firstRow = seenInFileByPhone.get(normPhone)!;
        status = 'duplicate';
        duplicateReason = `Duplicate contact number from Row ${firstRow} in this file.`;
      }

      if (status === 'valid') {
        seenInFileByPhone.set(normPhone, raw.rowNumber);
        seenInFileByNamePhone.set(namePhoneKey, raw.rowNumber);
      }
    }

    return {
      rowKey: `row-${raw.rowNumber}-${idx}`,
      raw,
      normalizedPhone: phoneRes.valid ? phoneRes.normalized : '',
      normalizedAltPhone: altPhoneRes.valid ? altPhoneRes.normalized : '',
      normalizedGender: genderRes.value,
      normalizedAge,
      status,
      errors,
      isSample: false,
      duplicateReason,
      matchedPatientId,
      matchedPatientName,
      skipImport: status !== 'valid',
    };
  });

  const sampleCount = rows.filter((r) => r.status === 'sample').length;
  const validCount = rows.filter((r) => r.status === 'valid').length;
  const duplicateCount = rows.filter((r) => r.status === 'duplicate').length;
  const invalidCount = rows.filter((r) => r.status === 'invalid').length;
  const importableCount = rows.filter((r) => r.status === 'valid' && !r.skipImport).length;

  return {
    rows,
    summary: {
      totalDetected: rows.length - sampleCount,
      sampleCount,
      validCount,
      duplicateCount,
      invalidCount,
      importableCount,
    },
  };
}

/**
 * Maps a validated row into an existing PatientRecord using DentFlow PMS ID generation.
 * Never uses the Excel Serial Number as Patient ID.
 */
export function mapValidatedRowToPatientRecord(
  row: BulkPatientValidatedRow,
  usedIds: Set<string>,
  nowIso: string = new Date().toISOString()
): PatientRecord {
  let id = generateId('PAT');
  while (usedIds.has(id)) {
    id = generateId('PAT');
  }
  usedIds.add(id);

  // Combine medical history, allergies, and current medications cleanly into existing schema
  const medicalParts: string[] = [];
  if (row.raw.medicalHistory.trim()) {
    medicalParts.push(row.raw.medicalHistory.trim());
  }
  if (row.raw.allergies.trim()) {
    medicalParts.push(`Allergies: ${row.raw.allergies.trim()}`);
  }
  if (row.raw.currentMedications.trim()) {
    medicalParts.push(`Current Medications: ${row.raw.currentMedications.trim()}`);
  }

  const noteParts: string[] = [];
  if (row.normalizedAltPhone) {
    noteParts.push(`Alt Phone: ${row.normalizedAltPhone}`);
  }
  if (row.raw.additionalNotes.trim()) {
    noteParts.push(row.raw.additionalNotes.trim());
  }

  return {
    id,
    name: row.raw.patientName.trim(),
    age: row.normalizedAge,
    gender: row.normalizedGender,
    phone: row.normalizedPhone,
    chiefComplaint: row.raw.chiefComplaint.trim(),
    medicalHistory: medicalParts.join(' | '),
    referralSource: 'Bulk Import',
    patientType: 'New',
    address: row.raw.address.trim(),
    email: row.raw.email.trim(),
    notes: noteParts.join(' | '),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * RFC-4180 compliant CSV parser (handles quoted commas, escaped quotes, CRLF/LF).
 */
export function parseCsvMatrix(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

function normalizeHeaderKey(h: string): string {
  return (h || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Maps raw 2D worksheet/CSV matrix into BulkPatientRawRow[] using exact template headers.
 */
export function parseMatrixToRawRows(matrix: string[][]): {
  rows: BulkPatientRawRow[];
  missingHeaders: string[];
} {
  if (!matrix || matrix.length === 0) {
    return { rows: [], missingHeaders: [...BULK_IMPORT_HEADERS] };
  }

  const headerRow = (matrix[0] || []).map((c) => cleanImportedCell(c));
  const headerMap = new Map<string, number>();
  headerRow.forEach((h, idx) => {
    headerMap.set(normalizeHeaderKey(h), idx);
  });

  const findCol = (aliases: string[]): number => {
    for (const a of aliases) {
      const idx = headerMap.get(normalizeHeaderKey(a));
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const colIndex = {
    serialNumber: findCol(['Serial Number', 'S.No', 'Sr No', 'Serial']),
    patientName: findCol(['Patient Name', 'Name', 'Full Name']),
    age: findCol(['Age', 'Age (Years)']),
    gender: findCol(['Gender', 'Sex']),
    contactNumber: findCol(['Contact Number', 'Phone', 'Phone Number', 'Mobile', 'Mobile Number']),
    alternateContactNumber: findCol(['Alternate Contact Number', 'Alt Phone', 'Alternate Phone', 'Alternate Number']),
    email: findCol(['Email Address', 'Email']),
    address: findCol(['Address']),
    chiefComplaint: findCol(['Chief Complaint', 'Complaint', 'Reason for Visit']),
    medicalHistory: findCol(['Medical History', 'History']),
    allergies: findCol(['Allergies', 'Allergy', 'Known Allergies']),
    currentMedications: findCol(['Current Medications', 'Medications', 'Current Medicines']),
    additionalNotes: findCol(['Additional Notes', 'Notes']),
    existingPatientIdRef: findCol(['Patient ID', 'PatientId', 'ID']),
  };

  const missingHeaders: string[] = [];
  if (colIndex.patientName === -1) missingHeaders.push('Patient Name');
  if (colIndex.contactNumber === -1) missingHeaders.push('Contact Number');

  if (missingHeaders.length > 0) {
    return { rows: [], missingHeaders };
  }

  const rows: BulkPatientRawRow[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i] || [];
    const get = (idx: number) => (idx >= 0 ? cleanImportedCell(r[idx]) : '');

    const rawRow: BulkPatientRawRow = {
      rowNumber: i + 1,
      serialNumber: get(colIndex.serialNumber),
      patientName: get(colIndex.patientName),
      age: get(colIndex.age),
      gender: get(colIndex.gender),
      contactNumber: get(colIndex.contactNumber),
      alternateContactNumber: get(colIndex.alternateContactNumber),
      email: get(colIndex.email),
      address: get(colIndex.address),
      chiefComplaint: get(colIndex.chiefComplaint),
      medicalHistory: get(colIndex.medicalHistory),
      allergies: get(colIndex.allergies),
      currentMedications: get(colIndex.currentMedications),
      additionalNotes: get(colIndex.additionalNotes),
      existingPatientIdRef: get(colIndex.existingPatientIdRef),
    };

    const hasAnyContent = Object.entries(rawRow).some(
      ([k, v]) => k !== 'rowNumber' && typeof v === 'string' && v.trim().length > 0
    );
    if (hasAnyContent) {
      rows.push(rawRow);
    }
  }

  return { rows, missingHeaders: [] };
}

/**
 * Generates the standardized DentFlow PMS Excel (.xlsx) template using ExcelJS.
 * Includes bold styled headers, column widths, frozen header row, auto-filter,
 * Text formatting on phone columns, clearly marked sample rows, and an Instructions sheet.
 */
export async function buildExcelTemplateArrayBuffer(): Promise<ArrayBuffer> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DentFlow PMS';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Patients', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const colWidths = [16, 26, 10, 14, 22, 24, 28, 30, 26, 26, 22, 24, 34];
  sheet.columns = BULK_IMPORT_HEADERS.map((header, i) => ({
    header,
    key: `col_${i}`,
    width: colWidths[i] || 20,
    style:
      i === 4 || i === 5
        ? { numFmt: '@' } // Format Contact Number & Alternate Contact Number strictly as Text
        : {},
  }));

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F766E' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF0D9488' } },
      right: { style: 'thin', color: { argb: 'FF14B8A6' } },
    };
  });

  // Enable AutoFilter on A1:M1
  sheet.autoFilter = {
    from: 'A1',
    to: 'M1',
  };

  // Explicitly ensure phone columns are formatted as Text (@)
  sheet.getColumn(5).numFmt = '@';
  sheet.getColumn(6).numFmt = '@';

  // Clearly marked sample rows (excluded automatically if not deleted)
  const samples: string[][] = [
    [
      'SAMPLE-1',
      'Rohan Sharma',
      '34',
      'Male',
      '+919876543210',
      '9812345678',
      'rohan.example@email.com',
      '12 MG Road, Pune',
      'Sensitivity in lower molar',
      'Hypertension',
      'Penicillin',
      'Amlodipine 5mg OD',
      '[SAMPLE] Sample row - delete before upload',
    ],
    [
      'SAMPLE-2',
      'Priya Patel',
      '28',
      'Female',
      '919820012345',
      '',
      'priya.example@email.com',
      '45 CG Road, Ahmedabad',
      'Routine dental check-up',
      'None',
      'None',
      '',
      '[SAMPLE] Sample row - delete before upload',
    ],
  ];

  samples.forEach((vals) => {
    const r = sheet.addRow(vals);
    r.height = 20;
    r.eachCell((cell, colNumber) => {
      if (colNumber === 5 || colNumber === 6) {
        cell.numFmt = '@';
      }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFEF3C7' },
      };
      cell.font = { italic: true, color: { argb: 'FF78350F' }, size: 10 };
      cell.alignment = { vertical: 'middle' };
    });
  });

  // Pre-format 500 blank phone rows as Text so Excel keeps +91 intact when staff type numbers
  for (let rowIdx = 4; rowIdx <= 503; rowIdx++) {
    sheet.getCell(rowIdx, 5).numFmt = '@';
    sheet.getCell(rowIdx, 6).numFmt = '@';
  }

  // Separate Instructions worksheet
  const info = wb.addWorksheet('Instructions');
  info.columns = [
    { header: 'Topic', key: 'topic', width: 28 },
    { header: 'Guidance', key: 'guidance', width: 82 },
  ];
  const infoHeader = info.getRow(1);
  infoHeader.height = 24;
  infoHeader.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    cell.alignment = { vertical: 'middle' };
  });

  const instructionRows: Array<[string, string]> = [
    ['Sheet to Fill', 'Enter patient details inside the "Patients" worksheet. Do not rename the column headings in row 1.'],
    ['Required Fields', 'Patient Name (Column B) and Contact Number (Column E) are required. All other columns are optional.'],
    ['Sample Rows', 'Rows marked SAMPLE-1 and SAMPLE-2 (highlighted in yellow) are examples only. You may delete them; DentFlow PMS also skips [SAMPLE] rows automatically.'],
    ['Serial Number vs Patient ID', 'Column A (Serial Number) is for your reference only. DentFlow PMS always generates a permanent unique Patient ID (e.g. PAT-...) automatically.'],
    ['Indian Mobile Number Format', 'Accepted formats: 9876543210, 919876543210, or +919876543210. Numbers are normalized to +91XXXXXXXXXX. Columns E and F are formatted as Text to prevent Excel from altering them.'],
    ['Alternate Contact Number', 'Optional. If filled, it must be a valid 10-digit Indian mobile number.'],
    ['Age & Gender', 'Optional. Age must be between 1 and 120. Gender accepts Male, Female, or Other (M / F also recognized).'],
    ['Medical History / Allergies / Medications', 'All three columns are combined cleanly into the patient Medical History record so nothing is lost.'],
    ['Duplicate Prevention', 'Rows matching an existing Contact Number or Name + Contact Number (or duplicates within the same file) are flagged and skipped by default to protect existing records.'],
    ['WhatsApp Opt-Out', 'To mark a patient as opted out of bulk WhatsApp updates, include [WA_OPT_OUT] inside Additional Notes.'],
    ['Maximum File Size', 'Up to 5 MB and 1,000 patient rows per upload (.xlsx or .csv).'],
    ['Safe Import Flow', 'Uploading a file only shows a preview. Patients are saved only after you click "Confirm & Import Patients".'],
  ];

  instructionRows.forEach(([topic, guidance]) => {
    const r = info.addRow([topic, guidance]);
    r.height = 24;
    r.getCell(1).font = { bold: true, color: { argb: 'FF0F172A' }, size: 10 };
    r.getCell(2).font = { color: { argb: 'FF334155' }, size: 10 };
    r.getCell(2).alignment = { wrapText: true, vertical: 'middle' };
    r.getCell(1).alignment = { vertical: 'middle' };
  });

  const buffer = await wb.xlsx.writeBuffer();
  if (buffer instanceof ArrayBuffer) return buffer;
  const view = new Uint8Array(buffer);
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

export async function downloadExcelTemplate(): Promise<void> {
  const buf = await buildExcelTemplateArrayBuffer();
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, 'DentFlow_PMS_Bulk_Patients_Template.xlsx');
}

function escapeCsvCell(value: string, allowLeadingPlusPhone = false): string {
  const safe = sanitizeCellForExport(value, allowLeadingPlusPhone);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvTemplateContent(): string {
  const header = BULK_IMPORT_HEADERS.map((h) => escapeCsvCell(h)).join(',');
  const sample1 = [
    'SAMPLE-1',
    'Rohan Sharma',
    '34',
    'Male',
    '+919876543210',
    '9812345678',
    'rohan.example@email.com',
    '12 MG Road, Pune',
    'Sensitivity in lower molar',
    'Hypertension',
    'Penicillin',
    'Amlodipine 5mg OD',
    '[SAMPLE] Sample row - delete before upload',
  ]
    .map((v, idx) => escapeCsvCell(v, idx === 4 || idx === 5))
    .join(',');
  return `\uFEFF${header}\r\n${sample1}\r\n`;
}

export function downloadCsvTemplate(): void {
  const content = buildCsvTemplateContent();
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, 'DentFlow_PMS_Bulk_Patients_Template.csv');
}

/**
 * Parses an uploaded .xlsx or .csv file into BulkPatientRawRow[].
 */
export async function parseUploadedPatientFile(file: File): Promise<{
  rows: BulkPatientRawRow[];
  missingHeaders: string[];
}> {
  const lowerName = (file.name || '').toLowerCase();
  const isXlsx = lowerName.endsWith('.xlsx');
  const isCsv = lowerName.endsWith('.csv');

  if (!isXlsx && !isCsv) {
    throw new Error('Unsupported file format. Please upload an .xlsx Excel file or .csv file.');
  }
  if (file.size === 0) {
    throw new Error('The uploaded file is empty.');
  }
  if (file.size > MAX_BULK_IMPORT_FILE_BYTES) {
    throw new Error('File size exceeds the 5 MB limit. Please split it into smaller batches.');
  }

  if (isCsv) {
    const text = await file.text();
    const matrix = parseCsvMatrix(text);
    const parsed = parseMatrixToRawRows(matrix);
    if (parsed.rows.length > MAX_BULK_IMPORT_ROWS) {
      throw new Error(`Maximum ${MAX_BULK_IMPORT_ROWS} rows per import batch.`);
    }
    return parsed;
  }

  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  const buffer = await file.arrayBuffer();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw new Error('Could not read the Excel file. Please ensure it is a valid, uncorrupted .xlsx file.');
  }

  const targetSheet =
    wb.worksheets.find((ws) => ws.name.trim().toLowerCase() === 'patients') ||
    wb.worksheets.find((ws) => ws.name.trim().toLowerCase() !== 'instructions') ||
    wb.worksheets[0];

  if (!targetSheet) {
    throw new Error('No worksheet found in the uploaded Excel file.');
  }

  const matrix: string[][] = [];
  targetSheet.eachRow({ includeEmpty: false }, (row) => {
    const values: string[] = [];
    const maxCol = Math.max(row.cellCount, BULK_IMPORT_HEADERS.length);
    for (let c = 1; c <= maxCol; c++) {
      values.push(cleanImportedCell(row.getCell(c).value));
    }
    matrix.push(values);
  });

  const parsed = parseMatrixToRawRows(matrix);
  if (parsed.rows.length > MAX_BULK_IMPORT_ROWS) {
    throw new Error(`Maximum ${MAX_BULK_IMPORT_ROWS} rows per import batch.`);
  }
  return parsed;
}

export function downloadErrorReportCsv(rows: BulkPatientValidatedRow[]): void {
  const reportRows = rows.filter((r) => r.status === 'invalid' || r.status === 'duplicate');
  if (reportRows.length === 0) return;

  const headers = [
    'Row Number',
    'Status',
    'Patient Name',
    'Original Contact Number',
    'Reason / Errors',
    'Matched Existing Patient ID',
  ];

  const lines = [
    headers.map((h) => escapeCsvCell(h)).join(','),
    ...reportRows.map((r) =>
      [
        String(r.raw.rowNumber),
        r.status === 'duplicate' ? 'Duplicate' : 'Invalid',
        r.raw.patientName,
        r.raw.contactNumber,
        r.status === 'duplicate' ? r.duplicateReason || 'Duplicate record' : r.errors.join(' | '),
        r.matchedPatientId || '',
      ]
        .map((v) => escapeCsvCell(v))
        .join(',')
    ),
  ];

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}\r\n`], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerDownload(blob, `DentFlow_PMS_Import_Errors_${new Date().toISOString().slice(0, 10)}.csv`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
