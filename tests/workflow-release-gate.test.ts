import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildAppointmentConfirmationMessage,
  buildWhatsAppUrl,
  formatCurrency,
  formatDisplayDate,
  generateSequentialInvoiceNumber,
  inferLocaleFromCurrency,
  normalizeWhatsAppDigits,
  sortAppointmentsByPriority,
} from '../src/lib/utils';
import {
  buildPaymentsDashboard,
  buildTreatmentPaymentReminderMessage,
  dedupePaymentsById,
  isOverpayment,
  isTreatmentBillable,
  planPrescriptionTreatmentSync,
  roundMoney,
} from '../src/lib/treatmentLedger';
import {
  buildAppointmentSmsMessage,
  buildGmailComposeUrl,
  buildSafeTelUrl,
  buildSmsUrl,
  validatePatientPhone,
} from '../src/lib/communication';
import {
  formatPostOpInstructionString,
  normalizeToothTokens,
  parsePostOpInstructionString,
} from '../src/lib/postOpTextUtils';
import type {
  AppointmentRecord,
  BillingRecord,
  ClinicSettings,
  PaymentRecord,
  PrescriptionRecord,
  TreatmentRecord,
} from '../src/types/pms';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void): void {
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

const sampleClinic = {
  clinicName: 'Oracle Dental Clinic',
  ownerName: 'Dr. Test',
  address: '12 Main St',
  mapsLink: 'https://maps.google.com/?q=Oracle+Dental+Clinic',
  clinicPhone: '9876543210',
  whatsappNumber: '9876543210',
  currencySymbol: '₹',
} as ClinicSettings;

// --- 1. Utility & Currency Formatting Tests ---
test('inferLocaleFromCurrency resolves standard currencies accurately', () => {
  assert.equal(inferLocaleFromCurrency('₹'), 'en-IN');
  assert.equal(inferLocaleFromCurrency('$'), 'en-US');
  assert.equal(inferLocaleFromCurrency('£'), 'en-GB');
  assert.equal(inferLocaleFromCurrency('€'), 'en-IE');
  assert.equal(inferLocaleFromCurrency('AED'), 'en-AE');
});

test('formatCurrency formats INR and USD cleanly', () => {
  const inr = formatCurrency(125000, '₹');
  assert.ok(inr.includes('₹') && inr.includes('1,25,000'), `Unexpected INR format: ${inr}`);
  const usd = formatCurrency(125000, '$');
  assert.ok(usd.includes('$') && usd.includes('125,000'), `Unexpected USD format: ${usd}`);
});

test('formatDisplayDate handles valid ISO dates and rejects blank gracefully', () => {
  const out = formatDisplayDate('2026-05-14', { locale: 'en-US', timeZone: 'UTC' });
  assert.ok(out.includes('2026') && out.includes('14'), `Unexpected date format: ${out}`);
  assert.equal(formatDisplayDate(''), '—');
});

test('normalizeWhatsAppDigits & buildWhatsAppUrl handle 10-digit Indian and E.164 numbers', () => {
  assert.equal(normalizeWhatsAppDigits('9876543210'), '919876543210');
  assert.equal(normalizeWhatsAppDigits('+1 415 555 2671'), '14155552671');
  const url = buildWhatsAppUrl('9876543210', 'Hello Dental Patient');
  assert.ok(url !== null && url.startsWith('https://wa.me/919876543210?text='), `Unexpected WA URL: ${url}`);
  assert.ok(url.includes('Hello%20Dental%20Patient'));
});

test('generateSequentialInvoiceNumber increments without duplicates', () => {
  const year = new Date().getFullYear();
  const next = generateSequentialInvoiceNumber('INV', [
    `INV-${year}-0001`,
    `INV-${year}-0004`,
  ]);
  assert.equal(next, `INV-${year}-0005`);
});

test('sortAppointmentsByPriority orders Scheduled before Completed chronologically', () => {
  const list: AppointmentRecord[] = [
    {
      id: 'APT-2',
      patientId: 'P1',
      patientName: 'B',
      patientPhone: '',
      patientAge: '30',
      patientGender: 'Male',
      patientType: 'New',
      date: '2026-05-10',
      time: '09:00',
      chiefComplaint: 'Checkup',
      purpose: 'Checkup',
      treatments: [],
      totalCharges: 0,
      status: 'Completed',
      notes: '',
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'APT-1',
      patientId: 'P2',
      patientName: 'A',
      patientPhone: '',
      patientAge: '28',
      patientGender: 'Female',
      patientType: 'New',
      date: '2026-05-10',
      time: '11:00',
      chiefComplaint: 'RCT',
      purpose: 'RCT',
      treatments: [],
      totalCharges: 0,
      status: 'Scheduled',
      notes: '',
      createdAt: '',
      updatedAt: '',
    },
  ];
  const sorted = sortAppointmentsByPriority(list, '2026-05-10');
  assert.equal(sorted[0].id, 'APT-1');
  assert.equal(sorted[1].id, 'APT-2');
});

// --- 2. Treatment Ledger & Billing Integrity Tests ---
test('dedupePaymentsById prevents duplicate payment double counting', () => {
  const p: PaymentRecord = {
    id: 'PAY-1',
    invoiceId: 'INV-1',
    patientId: 'P1',
    patientName: 'Asha',
    amount: 2000,
    paymentDate: '2026-05-10',
    paymentMode: 'UPI',
    notes: '',
    createdAt: '2026-05-10T10:00:00Z',
  };
  const deduped = dedupePaymentsById([p, { ...p }]);
  assert.equal(deduped.length, 1);
  assert.equal(roundMoney(deduped.reduce((s, x) => s + x.amount, 0)), 2000);
});

test('isTreatmentBillable excludes Advised treatments', () => {
  const base: TreatmentRecord = {
    id: 'T1',
    patientId: 'P1',
    patientName: 'Rohan',
    treatmentName: 'RCT',
    toothNumber: '36',
    treatmentDate: '2026-05-10',
    details: '',
    totalCost: 6000,
    notes: '',
    nextFollowUpDate: '',
    status: 'Advised',
    visits: [],
    createdAt: '',
    updatedAt: '',
  };
  assert.equal(isTreatmentBillable(base), false);
  assert.equal(isTreatmentBillable({ ...base, status: 'In Progress' }), true);
  assert.equal(isTreatmentBillable({ ...base, status: 'Done' }), true);
});

test('buildPaymentsDashboard avoids double counting linked invoices and excludes Advised treatments', () => {
  const treatments: TreatmentRecord[] = [
    {
      id: 'TRT-1',
      patientId: 'P1',
      patientName: 'Meera',
      treatmentName: 'RCT',
      toothNumber: '46',
      treatmentDate: '2026-05-01',
      details: '',
      totalCost: 8000,
      notes: '',
      nextFollowUpDate: '',
      status: 'In Progress',
      visits: [],
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'TRT-2',
      patientId: 'P1',
      patientName: 'Meera',
      treatmentName: 'Crown',
      toothNumber: '46',
      treatmentDate: '2026-05-01',
      details: '',
      totalCost: 12000,
      notes: '',
      nextFollowUpDate: '',
      status: 'Advised',
      visits: [],
      createdAt: '',
      updatedAt: '',
    },
  ];
  const invoices: BillingRecord[] = [
    {
      id: 'INV-1',
      invoiceNumber: 'INV-2026-0001',
      patientId: 'P1',
      patientName: 'Meera',
      patientPhone: '9876543210',
      patientAge: '32',
      patientGender: 'Female',
      appointmentId: '',
      treatmentId: 'TRT-1',
      treatmentIds: ['TRT-1'],
      treatmentName: 'RCT (#46)',
      items: [],
      subtotal: 8000,
      discountAmount: 0,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: 8000,
      billingDate: '2026-05-01',
      notes: '',
      createdAt: '',
      updatedAt: '',
    },
  ];
  const payments: PaymentRecord[] = [
    {
      id: 'PAY-1',
      invoiceId: 'INV-1',
      treatmentId: 'TRT-1',
      patientId: 'P1',
      patientName: 'Meera',
      amount: 3000,
      paymentDate: '2026-05-01',
      paymentMode: 'Cash',
      notes: '',
      createdAt: '',
    },
    // Duplicate row simulating repeated sync
    {
      id: 'PAY-1',
      invoiceId: 'INV-1',
      treatmentId: 'TRT-1',
      patientId: 'P1',
      patientName: 'Meera',
      amount: 3000,
      paymentDate: '2026-05-01',
      paymentMode: 'Cash',
      notes: '',
      createdAt: '',
    },
  ];
  const dash = buildPaymentsDashboard(
    {
      patients: [{ id: 'P1', name: 'Meera', phone: '9876543210' } as never],
      treatments,
      billing: invoices,
      payments,
    },
    '2026-05-01'
  );
  assert.equal(dash.totalCollected, 3000, 'Duplicate payment must not be double counted');
  assert.equal(
    dash.totalOutstanding,
    5000,
    'Advised treatment and linked invoice must not inflate due'
  );
  assert.equal(dash.receivedToday, 3000);
});

test('isOverpayment accurately detects amounts exceeding remaining balance', () => {
  assert.equal(isOverpayment(5000, 5000), false);
  assert.equal(isOverpayment(5000.01, 5000), true);
  assert.equal(isOverpayment(100, 0), true);
});

test('planPrescriptionTreatmentSync is idempotent and preserves existing visits', () => {
  const rx: PrescriptionRecord = {
    id: 'RX-100',
    patientId: 'P1',
    patientName: 'Kabir',
    patientAge: '34',
    patientGender: 'Male',
    patientPhone: '9876543210',
    appointmentId: '',
    prescriptionDate: '2026-05-10',
    chiefComplaint: '',
    medicalHistory: '',
    clinicalFindings: '',
    diagnosis: 'Pulpitis',
    investigationAdvice: '',
    treatmentPlan: 'RCT',
    treatmentItems: [
      {
        id: 'ITEM-1',
        treatmentId: 'TRT-EXIST',
        treatmentName: 'Root Canal Treatment',
        toothNumbers: ['36'],
        description: 'RCT tooth 36',
        charges: 7500,
        status: 'In Progress',
        notes: '',
      },
    ],
    totalTreatmentCharges: 7500,
    medicines: [],
    postTreatmentAdvice: '',
    oralHygieneAdvice: '',
    postOpInstructions: [],
    followUpDate: '',
    additionalAdvice: '',
    version: 1,
    parentPrescriptionId: '',
    doctorName: 'Dr. Test',
    doctorQualifications: 'BDS',
    doctorMrn: '123',
    doctorAuthority: 'SDC',
    createdAt: '2026-05-10T09:00:00Z',
    updatedAt: '2026-05-10T09:00:00Z',
  };
  const existing: TreatmentRecord[] = [
    {
      id: 'TRT-EXIST',
      patientId: 'P1',
      patientName: 'Kabir',
      treatmentName: 'Root Canal Treatment',
      toothNumber: '36',
      treatmentDate: '2026-05-10',
      details: 'RCT tooth 36',
      totalCost: 7500,
      notes: '',
      nextFollowUpDate: '',
      status: 'In Progress',
      prescriptionId: 'RX-100',
      visits: [
        {
          id: 'V1',
          date: '2026-05-10',
          procedurePerformed: 'Access opening',
          clinicalNotes: 'Uneventful',
          createdAt: '2026-05-10T09:30:00Z',
        },
      ],
      createdAt: '2026-05-10T09:00:00Z',
      updatedAt: '2026-05-10T09:00:00Z',
    },
  ];
  const plan = planPrescriptionTreatmentSync({
    prescription: rx,
    items: rx.treatmentItems || [],
    existingTreatments: existing,
  });
  assert.equal(plan.toCreate.length, 0, 'Must not duplicate existing linked treatment');
  for (const pair of plan.toUpdate) {
    assert.equal(pair.updated.visits?.length, 1, 'Existing visits must be preserved');
  }
});

test('buildTreatmentPaymentReminderMessage uses inferred currency formatting', () => {
  const msg = buildTreatmentPaymentReminderMessage({
    clinic: sampleClinic,
    patientName: 'Ananya',
    treatmentName: 'Crown',
    toothNumber: '11',
    remainingBalance: 4500,
  });
  assert.ok(msg.includes('Ananya') && msg.includes('Oracle Dental Clinic') && msg.includes('₹'));
});

// --- 3. Communication & Sharing Tests ---
test('validatePatientPhone, buildSafeTelUrl, buildSmsUrl reject invalid numbers safely', () => {
  assert.equal(validatePatientPhone('123').valid, false);
  assert.equal(buildSafeTelUrl('invalid'), null);
  assert.equal(buildSmsUrl('invalid', 'hi'), null);
  assert.equal(validatePatientPhone('9876543210').valid, true);
  assert.ok(buildSafeTelUrl('9876543210')?.startsWith('tel:+919876543210'));
  assert.ok(buildSmsUrl('9876543210', 'Reminder')?.includes('body=Reminder'));
});

test('buildAppointmentConfirmationMessage & SMS include patient, clinic, date and time', () => {
  const waMsg = buildAppointmentConfirmationMessage({
    clinic: sampleClinic,
    patientName: 'Vikram',
    date: '2026-05-20',
    time: '10:30',
  });
  assert.ok(waMsg.includes('Vikram') && waMsg.includes('Oracle Dental Clinic'));
  const smsMsg = buildAppointmentSmsMessage({
    clinic: sampleClinic,
    patientName: 'Vikram',
    date: '2026-05-20',
    time: '10:30',
  });
  assert.ok(smsMsg.includes('Vikram') && smsMsg.includes('Oracle Dental Clinic'));
});

test('buildGmailComposeUrl uses exact Gmail Compose URL format with encoded params', () => {
  const url = buildGmailComposeUrl({
    to: 'patient@example.com',
    subject: 'Prescription from Oracle Dental Clinic',
    body: 'Please attach the downloaded PDF.',
  });
  assert.ok(url.startsWith('https://mail.google.com/mail/?view=cm&fs=1'));
  assert.ok(url.includes('to=patient%40example.com'));
  assert.ok(
    url.includes('Prescription+from+Oracle+Dental+Clinic') ||
      url.includes('Prescription%20from%20Oracle%20Dental%20Clinic')
  );
});

// --- 4. Post-Op Text Utility Tests ---
test('parsePostOpInstructionString, formatPostOpInstructionString & normalizeToothTokens work cleanly', () => {
  assert.equal(formatPostOpInstructionString('Bleeding:', 'Bite on gauze'), 'Bleeding: Bite on gauze');
  assert.deepEqual(parsePostOpInstructionString('Bleeding: Bite on gauze'), {
    heading: 'Bleeding',
    text: 'Bite on gauze',
  });
  assert.deepEqual(normalizeToothTokens('36, 46; 36 11'), ['36', '46', '11']);
});

// --- 5. Release Gate Static Invariants (OAuth, Auth Persistence, Branding, Decorative Image, Security) ---
const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

test('OAuth scope strictly uses drive.file with zero broad spreadsheets/drive scopes in src/', () => {
  const googleAuth = read('src/lib/googleAuth.ts');
  assert.ok(googleAuth.includes('https://www.googleapis.com/auth/drive.file'));
  assert.ok(!googleAuth.includes('auth/spreadsheets'));
  assert.ok(!googleAuth.includes('localStorage.setItem'));
  assert.ok(!googleAuth.includes('sessionStorage.setItem'));
});

test('Firebase Auth persistence chain & authStateReady() are preserved', () => {
  const googleAuth = read('src/lib/googleAuth.ts');
  assert.ok(googleAuth.includes('browserLocalPersistence'));
  assert.ok(googleAuth.includes('indexedDBLocalPersistence'));
  assert.ok(googleAuth.includes('authStateReady'));
  assert.ok(googleAuth.includes('login_hint'));
});

test('Official branding & tagline enforced; International removed; hero image removed; drive.file hidden from UI', () => {
  const landing = read('src/components/LandingPage.tsx');
  const login = read('src/components/LoginScreen.tsx');
  const html = read('index.html');
  assert.ok(landing.includes('Designed by Dentists, for Dentists.'));
  assert.ok(landing.includes('Dental Clinic Management Software'));
  assert.ok(!/international/i.test(landing), 'LandingPage must not contain International');
  assert.ok(!landing.includes('dentflow_clinic_hero'), 'LandingPage must not reference decorative hero image');
  assert.ok(!landing.includes('<img'), 'LandingPage must not contain decorative <img>');
  assert.ok(login.includes('Designed by Dentists, for Dentists.'));
  assert.ok(login.includes('Dental Clinic Management Software'));
  assert.ok(!/international/i.test(login), 'LoginScreen must not contain International');
  assert.ok(html.includes('Designed by Dentists, for Dentists.'));
  assert.ok(html.includes('Dental Clinic Management Software'));
  assert.ok(!/international/i.test(html), 'index.html must not contain International');
  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), 'src/assets/images/dentflow_clinic_hero_1797877579918.jpg')),
    false,
    'Deleted decorative hero image must not exist in src/assets/images/'
  );

  const componentsDir = path.resolve(process.cwd(), 'src/components');
  for (const file of fs.readdirSync(componentsDir)) {
    if (!file.endsWith('.tsx')) continue;
    const content = fs.readFileSync(path.join(componentsDir, file), 'utf8');
    assert.ok(!/drive\.file/i.test(content), `${file} must not visibly expose drive.file`);
    assert.ok(!/backdrop-blur|blur-\[/.test(content), `${file} must not use heavy GPU blur effects`);
  }
  const appTsxNoComments = read('src/App.tsx')
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('//'))
    .join('\n');
  assert.ok(!/drive\.file/i.test(appTsxNoComments), 'App.tsx must not expose drive.file in UI messages');
  assert.ok(!/backdrop-blur/.test(appTsxNoComments), 'App.tsx must not use heavy backdrop-blur');
});

test('No bg-[#F4F8FA] stale light wrapper, broken retry idempotency, or missing Netlify clearance', () => {
  const css = read('src/index.css');
  assert.ok(css.includes('--netlify-badge-clearance: 48px'));
  assert.ok(css.includes('#F7F5F0'), 'index.css must define Warm Pearl White #F7F5F0');
  assert.ok(css.includes('#142B3C'), 'index.css must define Midnight Navy #142B3C');
  assert.ok(css.includes('#C6A46A'), 'index.css must define Champagne Gold #C6A46A');
  const wizard = read('src/components/ClinicSetupWizard.tsx');
  assert.ok(!wizard.includes('bg-[#F4F8FA]'));
  assert.ok(!wizard.includes('requestIdRef.current = generateRequestId();'));
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
if (failed > 0) {
  process.exit(1);
}
