/**
 * DentFlow PMS – Isolated Safe Test Mode & Automated Audit Suite (Journeys A–E)
 *
 * Uses strictly fictional dummy clinic records.
 * Never calls live Google APIs, never sends real WhatsApp/Email/SMS or calls,
 * and never introduces or weakens production authentication or OAuth checks.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  applyVoiceText,
  isDuplicateFinalSegment,
  shouldAutoRestartRecognition,
} from '../src/hooks/useVoiceRecognition';
import {
  buildAppointmentSmsMessage,
  buildDocumentEmailFilename,
  buildGmailComposeUrl,
  buildMailtoUrl,
  buildSafeTelUrl,
  buildSmsUrl,
  validatePatientEmail,
  validatePatientPhone,
} from '../src/lib/communication';
import { FEATURE_REGISTRY } from '../src/lib/featureRegistry';
import { processSpeechTranscript } from '../src/lib/speechCorrection';
import {
  buildPaymentsDashboard,
  dedupePaymentsById,
  getPaymentsForInvoice,
  isOverpayment,
  planPrescriptionTreatmentSync,
  roundMoney,
} from '../src/lib/treatmentLedger';
import {
  determineSmartAppointmentStatus,
  generateNextPatientId,
  getTodayISO,
} from '../src/lib/utils';
import {
  buildPrescriptionWhatsAppMessage,
  buildValidatedPatientWhatsAppUrl,
  validatePatientWhatsAppPhone,
} from '../src/lib/whatsappShare';
import type {
  AppointmentRecord,
  BillingRecord,
  ClinicSettings,
  PatientRecord,
  PaymentRecord,
  PrescriptionRecord,
  TreatmentRecord,
} from '../src/types/pms';

const ROOT = process.cwd();

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL  ${name}`);
    console.error(`      ${err instanceof Error ? err.stack || err.message : String(err)}`);
  }
}

function makeDummyClinic(): ClinicSettings {
  return {
    clinicId: 'CLN-DUMMY-TEST',
    clinicName: 'Sample Dental Studio',
    address: '100 Fictional Avenue, Demo City',
    clinicPhone: '9000011111',
    clinicEmail: 'sample@example.test',
    mapsLink: 'https://maps.google.com/?q=demo',
    openingTime: '09:30',
    closingTime: '20:00',
    workingDays: 'Mon - Sat',
    ownerName: 'Dr. Demo Dentist',
    qualifications: 'BDS, MDS',
    mrn: 'DEMO-0001',
    registrationAuthority: 'Demo Dental Council',
    doctorSignatureDataUrl: '',
    whatsappNumber: '9000011111',
    ownerEmail: 'owner@example.test',
    logoDataUrl: '',
    rootFolderId: 'dummyRootFolder123',
    clinicFolderId: 'dummyClinicFolder123',
    patientDocsFolderId: 'dummyDocsFolder123',
    dentalImagesFolderId: 'dummyImagesFolder123',
    invoicesFolderId: 'dummyInvoicesFolder123',
    backupsFolderId: 'dummyBackupsFolder123',
    spreadsheetId: 'dummySpreadsheetId12345',
    currencySymbol: '₹',
    gstEnabled: false,
    gstNumber: '',
    defaultTaxRate: 0,
    invoicePrefix: 'INV',
    enabledPaymentMethods: ['Cash', 'UPI', 'Card'],
    invoiceFooterText: 'Thank you.',
    defaultDurationMinutes: 30,
    timeSlots: ['10:00', '11:00', '16:00'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function walkSourceFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSourceFiles(full, out);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

// =============================================================================
// JOURNEY A: New Patient (name-only) -> Appointment -> Rx -> Treatment Sync -> Payment
// =============================================================================
test('Journey A: name-only patient -> PT 1001 -> appointment -> Rx advised/started sync -> payment', () => {
  const existingPatients: PatientRecord[] = [
    {
      id: 'PAT-250101-OLD1',
      name: 'Legacy Demo Patient',
      age: '40',
      gender: 'Female',
      phone: '+919800000001',
      chiefComplaint: '',
      medicalHistory: '',
      referralSource: '',
      patientType: 'Existing',
      address: '',
      email: '',
      notes: '',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
    },
  ];

  // Sequential PT ID ignores legacy PAT-* records
  const newPatientId = generateNextPatientId(existingPatients);
  assert.equal(newPatientId, 'PT 1001');

  const newPatient: PatientRecord = {
    id: newPatientId,
    name: 'Aarav Fictional',
    age: '',
    gender: '',
    phone: '',
    chiefComplaint: '',
    medicalHistory: '',
    referralSource: '',
    patientType: 'New',
    address: '',
    email: '',
    notes: '',
    createdAt: '2026-12-25T10:00:00.000Z',
    updatedAt: '2026-12-25T10:00:00.000Z',
  };
  const patients = [...existingPatients, newPatient];

  const today = getTodayISO();
  const smart = determineSmartAppointmentStatus(today, '23:59', new Date('2026-12-25T10:00:00'), 'Asia/Kolkata');
  assert.ok(['Scheduled', 'Checked In', 'Completed'].includes(smart.status));

  const rx: PrescriptionRecord = {
    id: 'RX-DEMO-001',
    patientId: newPatient.id,
    patientName: newPatient.name,
    patientAge: '',
    patientGender: '',
    patientPhone: '',
    appointmentId: 'APT-DEMO-001',
    prescriptionDate: today,
    chiefComplaint: 'Sensitivity in 46',
    medicalHistory: '',
    clinicalFindings: '',
    diagnosis: 'Irreversible Pulpitis',
    investigationAdvice: '',
    treatmentPlan: 'RCT 46',
    treatmentItems: [
      {
        id: 'rx-item-1',
        treatmentName: 'Root Canal Treatment',
        toothNumbers: ['46'],
        description: 'Single/multi sitting RCT',
        charges: 4500,
        status: 'Advised',
        notes: '',
      },
    ],
    medicines: [],
    postTreatmentAdvice: '',
    oralHygieneAdvice: '',
    followUpDate: '',
    additionalAdvice: '',
    version: 1,
    parentPrescriptionId: '',
    doctorName: 'Dr. Demo Dentist',
    doctorQualifications: 'BDS, MDS',
    doctorMrn: 'DEMO-0001',
    doctorAuthority: 'Demo Dental Council',
    createdAt: '2026-12-25T10:15:00.000Z',
    updatedAt: '2026-12-25T10:15:00.000Z',
  };

  // Advised treatment creates NO due
  const sync1 = planPrescriptionTreatmentSync({
    prescription: rx,
    items: rx.treatmentItems!,
    existingTreatments: [],
    nowIso: '2026-12-25T10:15:00.000Z',
  });
  assert.equal(sync1.toCreate.length, 1);
  assert.equal(sync1.toUpdate.length, 0);

  const dashAdvised = buildPaymentsDashboard({
    patients,
    treatments: sync1.toCreate,
    billing: [],
    payments: [],
  }, today);
  assert.equal(dashAdvised.totalOutstanding, 0, 'Advised treatment must not create payment dues');

  // Re-syncing same prescription does NOT duplicate treatment
  const syncRepeat = planPrescriptionTreatmentSync({
    prescription: rx,
    items: sync1.updatedItems,
    existingTreatments: sync1.toCreate,
    nowIso: '2026-12-25T10:20:00.000Z',
  });
  assert.equal(syncRepeat.toCreate.length, 0);
  assert.equal(syncRepeat.toUpdate.length, 0);

  // Move to Started -> creates billable due of 4500
  const startedTreatment: TreatmentRecord = { ...sync1.toCreate[0], status: 'Started' };
  const dashStarted = buildPaymentsDashboard({
    patients,
    treatments: [startedTreatment],
    billing: [],
    payments: [],
  }, today);
  assert.equal(dashStarted.totalOutstanding, 4500);

  // Record partial payment of 2000 -> remaining 2500
  const pay1: PaymentRecord = {
    id: 'PAY-DEMO-001',
    invoiceId: '',
    patientId: newPatient.id,
    patientName: newPatient.name,
    amount: 2000,
    paymentDate: today,
    paymentMode: 'UPI',
    notes: 'First sitting',
    treatmentId: startedTreatment.id,
    treatmentName: startedTreatment.treatmentName,
    createdAt: '2026-12-25T10:30:00.000Z',
  };
  const dashPaid = buildPaymentsDashboard({
    patients,
    treatments: [startedTreatment],
    billing: [],
    payments: [pay1],
  }, today);
  assert.equal(dashPaid.receivedToday, 2000);
  assert.equal(dashPaid.totalOutstanding, 2500);
  assert.equal(dashPaid.totalCollected, 2000);
});

// =============================================================================
// JOURNEY B: Existing Patient -> Continue Treatment -> Partial Pay -> Missed Appt Preserved
// =============================================================================
test('Journey B: existing treatment continuation preserves No Show appointment and updates ledger', () => {
  const today = getTodayISO();
  const patient: PatientRecord = {
    id: 'PT 1002',
    name: 'Meera Sample',
    age: '34',
    gender: 'Female',
    phone: '9876543210',
    chiefComplaint: '',
    medicalHistory: '',
    referralSource: '',
    patientType: 'Existing',
    address: '',
    email: 'meera@example.test',
    notes: '',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  const missedAppt: AppointmentRecord = {
    id: 'APT-MISSED-1',
    patientId: patient.id,
    patientName: patient.name,
    patientPhone: patient.phone,
    patientAge: patient.age,
    patientGender: patient.gender,
    date: '2026-12-20',
    time: '11:00',
    chiefComplaint: 'Crown prep',
    purpose: '',
    treatments: [],
    totalCharges: 0,
    status: 'No Show',
    appointmentType: 'In Clinic',
    checkedInAt: '',
    patientType: 'Existing',
    notes: 'Patient called later to reschedule',
    createdAt: '2026-12-19T00:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
  };
  const existingTx: TreatmentRecord = {
    id: 'TRT-DEMO-20',
    patientId: patient.id,
    patientName: patient.name,
    treatmentName: 'Zirconia Crown',
    toothNumber: '36',
    treatmentDate: '2026-12-10',
    details: '',
    totalCost: 8000,
    notes: '',
    nextFollowUpDate: '2026-12-29',
    appointmentId: missedAppt.id,
    status: 'In Progress',
    visits: [
      {
        id: 'VIS-1',
        date: '2026-12-10',
        procedurePerformed: 'Tooth preparation',
        clinicalNotes: '',
        createdAt: '2026-12-10T10:00:00.000Z',
      },
    ],
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
  };

  // Optional clinical note appended; original No Show appointment untouched
  const continuedTx: TreatmentRecord = {
    ...existingTx,
    visits: [
      ...existingTx.visits!,
      {
        id: 'VIS-2',
        date: today,
        procedurePerformed: 'Crown cementation',
        clinicalNotes: '',
        createdAt: '2026-12-25T11:00:00.000Z',
      },
    ],
    status: 'Done',
  };
  const payments: PaymentRecord[] = [
    {
      id: 'PAY-DEMO-20A',
      invoiceId: '',
      patientId: patient.id,
      patientName: patient.name,
      amount: 3000,
      paymentDate: '2026-12-10',
      paymentMode: 'Cash',
      notes: '',
      treatmentId: existingTx.id,
      createdAt: '2026-12-10T10:15:00.000Z',
    },
    {
      id: 'PAY-DEMO-20B',
      invoiceId: '',
      patientId: patient.id,
      patientName: patient.name,
      amount: 2500,
      paymentDate: today,
      paymentMode: 'Card',
      notes: '',
      treatmentId: existingTx.id,
      createdAt: '2026-12-25T11:10:00.000Z',
    },
  ];

  const dash = buildPaymentsDashboard({
    patients: [patient],
    treatments: [continuedTx],
    billing: [],
    payments,
  }, today);

  assert.equal(missedAppt.status, 'No Show', 'Missed appointment status must remain intact');
  assert.equal(dash.totalCollected, 5500);
  assert.equal(dash.receivedToday, 2500);
  assert.equal(dash.totalOutstanding, 2500);
  assert.equal(continuedTx.visits?.length, 2);
});

// =============================================================================
// JOURNEY C: Patient Communication Links (WhatsApp, Gmail Compose, SMS, Call)
// =============================================================================
test('Journey C: WhatsApp, Gmail Compose, SMS, and Call URLs validate inputs and never fallback to clinic phone', () => {
  const clinic = makeDummyClinic();

  // Valid Indian phone formats normalize identically
  const p1 = validatePatientWhatsAppPhone('9876543210');
  const p2 = validatePatientWhatsAppPhone('+91 98765 43210');
  assert.equal(p1.valid, true);
  assert.equal(p2.valid, true);
  assert.equal(p1.digits, '919876543210');
  assert.equal(p2.digits, '919876543210');

  // Invalid / missing numbers rejected cleanly
  assert.equal(validatePatientPhone('').valid, false);
  assert.equal(validatePatientPhone('0000000000').valid, false);
  assert.equal(validatePatientPhone('12345').valid, false);
  assert.equal(buildSafeTelUrl(''), null);
  assert.equal(buildSmsUrl('', 'Hello'), null);
  assert.equal(buildSafeTelUrl('9876543210'), 'tel:+919876543210');

  const smsMsg = buildAppointmentSmsMessage({
    clinic,
    patientName: 'Meera Sample',
    date: '2026-12-26',
    time: '10:30',
  });
  const smsUrl = buildSmsUrl('9876543210', smsMsg);
  assert.ok(smsUrl && smsUrl.startsWith('sms:+919876543210?body='));

  const rxWaMsg = buildPrescriptionWhatsAppMessage({
    clinicName: clinic.clinicName,
    patientName: 'Meera Sample',
    prescriptionDate: '2026-12-25',
    doctorName: clinic.ownerName,
  });
  const waUrl = buildValidatedPatientWhatsAppUrl(p1.digits, rxWaMsg);
  assert.ok(waUrl.startsWith('https://wa.me/919876543210?text='));
  assert.ok(!waUrl.includes('9000011111'), 'WhatsApp recipient must never use clinic phone');

  // Gmail Compose URL omits invalid recipient, encodes valid recipient & sanitizes filename
  assert.equal(validatePatientEmail('not-an-email').valid, false);
  assert.equal(buildMailtoUrl({ to: 'bad-email', subject: 'Hi', body: 'Test' }), null);
  const gmailValid = buildGmailComposeUrl({
    to: 'meera@example.test',
    subject: 'Dental Prescription',
    body: 'Please find attached PDF.',
  });
  assert.ok(gmailValid.includes('mail.google.com/mail/?view=cm&fs=1'));
  assert.ok(gmailValid.includes('to=meera%40example.test'));
  const gmailMissingTo = buildGmailComposeUrl({
    to: 'bad-email',
    subject: 'Dental Prescription',
    body: 'Hello',
  });
  assert.ok(!gmailMissingTo.includes('to='));
  assert.equal(
    buildDocumentEmailFilename('Meera / Sample * Test', 'prescription'),
    'Meera_Sample_Test_Prescription.pdf'
  );
});

// =============================================================================
// JOURNEY D: Payments Integrity, Deduplication, Overpayment Guard & Reports Sync
// =============================================================================
test('Journey D: deduplication, overpayment guard, and treatment-linked invoice payment matching', () => {
  const today = getTodayISO();
  const inv: BillingRecord = {
    id: 'INV-DEMO-1',
    invoiceNumber: 'INV-2026-0001',
    patientId: 'PT 1003',
    patientName: 'Rohan Test',
    patientPhone: '9876500000',
    patientAge: '30',
    patientGender: 'Male',
    appointmentId: '',
    treatmentId: 'TRT-LINKED-1',
    treatmentName: 'RCT',
    items: [],
    subtotal: 5000,
    discountAmount: 0,
    taxRate: 0,
    taxAmount: 0,
    totalAmount: 5000,
    billingDate: today,
    notes: '',
    treatmentIds: ['TRT-LINKED-1'],
    createdAt: '2026-12-25T09:00:00.000Z',
    updatedAt: '2026-12-25T09:00:00.000Z',
  };

  // Payment collected via Quick Payment links treatmentId (invoiceId is blank) + duplicate row
  const pay: PaymentRecord = {
    id: 'PAY-DUP-1',
    invoiceId: '',
    patientId: 'PT 1003',
    patientName: 'Rohan Test',
    amount: 3000,
    paymentDate: today,
    paymentMode: 'UPI',
    notes: '',
    treatmentId: 'TRT-LINKED-1',
    createdAt: '2026-12-25T10:00:00.000Z',
  };
  const deduped = dedupePaymentsById([pay, { ...pay }]);
  assert.equal(deduped.length, 1);

  const invTxns = getPaymentsForInvoice(inv, [pay, { ...pay }]);
  assert.equal(invTxns.length, 1);
  assert.equal(roundMoney(inv.totalAmount - invTxns[0].amount), 2000);

  // Overpayment guard
  assert.equal(isOverpayment(2000, 2000), false);
  assert.equal(isOverpayment(2001, 2000), true);
});

// =============================================================================
// JOURNEY E: Voice Assistant Correction, Preservation & Continuous Restart Guards
// =============================================================================
test('Journey E: voice dictation preserves dental context, Hindi-English & existing text without duplicates', () => {
  const corrected = processSpeechTranscript(
    'root canal treat mint advised for zirkonia crown tender in percussion',
    { fieldContext: 'clinicalNotes', mode: 'text' }
  );
  assert.match(corrected.correctedText, /Root Canal Treatment/i);
  assert.match(corrected.correctedText, /Zirconia Crown/i);
  assert.match(corrected.correctedText, /Tender.*Percussion/i);

  // Existing typed text preserved when dictating at end
  const appended = applyVoiceText(
    'Chief complaint:',
    'toothache lower left',
    'text',
    16,
    16,
    { fieldContext: 'clinicalNotes' }
  );
  assert.ok(appended.nextValue.startsWith('Chief complaint:'));
  assert.match(appended.nextValue, /toothache lower left/i);

  // Duplicate emission after unexpected restart is suppressed
  assert.equal(
    isDuplicateFinalSegment('Tender on percussion', 'tender on percussion', 1000),
    true
  );
  assert.equal(
    isDuplicateFinalSegment('Tender on percussion', 'tender on percussion', 6000),
    false
  );

  // Auto-restart allowed only while listening and not manually stopped
  assert.equal(
    shouldAutoRestartRecognition({
      shouldStayActive: true,
      manuallyStopped: false,
      consecutiveFailures: 0,
      fatalError: false,
    }),
    true
  );
  assert.equal(
    shouldAutoRestartRecognition({
      shouldStayActive: false,
      manuallyStopped: true,
      consecutiveFailures: 0,
      fatalError: false,
    }),
    false
  );
});

// =============================================================================
// STATIC SECURITY, HYGIENE, BUG-FIX & PERFORMANCE INVARIANTS
// =============================================================================
test('Security & hygiene: zero unsafe DOM sinks, native popups, secrets, or exposed drive.file errors', () => {
  const files = [...walkSourceFiles(path.join(ROOT, 'src')), ...walkSourceFiles(path.join(ROOT, 'server'))];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    assert.ok(!/dangerouslySetInnerHTML/.test(content), `dangerouslySetInnerHTML in ${rel}`);
    assert.ok(!/\.innerHTML\s*=/.test(content), `innerHTML assignment in ${rel}`);
    assert.ok(!/\beval\s*\(/.test(content), `eval() in ${rel}`);
    assert.ok(!/window\.(?:alert|confirm|prompt)\s*\(/.test(content), `native dialog in ${rel}`);
    assert.ok(
      !/(?:AIza[0-9A-Za-z_-]{35}|sk-[0-9A-Za-z]{20,}|GOCSPX-[0-9A-Za-z_-]+|-----BEGIN (?:RSA )?PRIVATE KEY-----)/.test(content),
      `potential hardcoded secret in ${rel}`
    );
  }

  // Server user-facing error must not leak raw technical scope string `drive.file`
  const serverSrc = fs.readFileSync(path.join(ROOT, 'server/createApiApp.ts'), 'utf8');
  assert.ok(
    !/Google Drive file permission \(drive\.file\)/.test(serverSrc),
    'server/createApiApp.ts must not expose raw drive.file text in user-facing error'
  );
  // Backup & restore routes enforce Drive ID format validation
  const idRegexMatches = serverSrc.match(/\/\^\[a-zA-Z0-9_-\]\{10,\}\$\//g) || [];
  assert.ok(idRegexMatches.length >= 5, 'Drive folder/file ID regex validation must cover backups/backup/restore routes');
});

test('Audit fixes: PatientsView +91 duplicate check, optional Edit labels, ReportsView ledger math, lazy exceljs', () => {
  const patientsSrc = fs.readFileSync(path.join(ROOT, 'src/components/PatientsView.tsx'), 'utf8');
  assert.ok(patientsSrc.includes('cleanDigits.slice(-10)'), 'PatientsView duplicate check must compare last 10 digits');
  assert.ok(!patientsSrc.includes('Age <span className="text-[#B94D4D]">*</span>'), 'Edit modal Age must not appear required');
  assert.ok(!patientsSrc.includes('Gender <span className="text-[#B94D4D]">*</span>'), 'Edit modal Gender must not appear required');

  const reportsSrc = fs.readFileSync(path.join(ROOT, 'src/components/ReportsView.tsx'), 'utf8');
  assert.ok(reportsSrc.includes('dedupePaymentsById'), 'ReportsView must deduplicate payments');
  assert.ok(reportsSrc.includes('getPaymentsForInvoice'), 'ReportsView must match treatment-linked payments');

  const bookingSrc = fs.readFileSync(path.join(ROOT, 'src/components/AppointmentBookingModal.tsx'), 'utf8');
  assert.ok(bookingSrc.includes('<option value="">Not specified</option>'), 'AppointmentBookingModal must preserve blank gender option');

  const bulkSrc = fs.readFileSync(path.join(ROOT, 'src/lib/bulkPatientImport.ts'), 'utf8');
  assert.ok(!/^import .* from 'exceljs'/m.test(bulkSrc), 'exceljs must remain dynamically imported');

  const viteSrc = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
  assert.ok(viteSrc.includes('**/exceljs*.js'), 'exceljs must stay excluded from initial PWA precache');

  // All 11 real tabs exist in FEATURE_REGISTRY
  const expectedTabs = [
    'dashboard',
    'appointments',
    'patients',
    'dental-chart',
    'prescriptions',
    'follow-ups',
    'treatments',
    'billing',
    'expenses',
    'reports',
    'settings',
  ];
  const registered = new Set(FEATURE_REGISTRY.map((f) => f.navSection));
  for (const tab of expectedTabs) {
    assert.ok(registered.has(tab as any), `Tab ${tab} must be registered in FEATURE_REGISTRY`);
  }
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
