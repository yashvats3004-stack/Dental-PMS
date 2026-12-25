import assert from 'node:assert/strict';

import {
  CLINIC_DEFAULT_TIMEZONE,
  determineSmartAppointmentStatus,
  getAppointmentDisplayStatusLabel,
  getCurrentDateTimeInTimeZone,
  normalizeAppointmentType,
} from '../src/lib/utils';
import { SHEET_HEADERS } from '../src/lib/sheetSchema';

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

// Fixed reference instant: 2026-12-25T04:30:00Z === 2026-12-25 10:00 AM IST (Asia/Kolkata = UTC+05:30)
const FIXED_NOW_IST_10AM = new Date('2026-12-25T04:30:00.000Z');

test('getCurrentDateTimeInTimeZone converts UTC to Asia/Kolkata accurately', () => {
  const ist = getCurrentDateTimeInTimeZone(FIXED_NOW_IST_10AM, CLINIC_DEFAULT_TIMEZONE);
  assert.equal(ist.dateISO, '2026-12-25');
  assert.equal(ist.timeHHMM, '10:00');
});

test('Appointment at current time, +15m, +20m, and +30m in IST => Confirmed', () => {
  assert.equal(
    determineSmartAppointmentStatus('2026-12-25', '10:00', FIXED_NOW_IST_10AM).status,
    'Confirmed'
  );
  assert.equal(
    determineSmartAppointmentStatus('2026-12-25', '10:15', FIXED_NOW_IST_10AM).status,
    'Confirmed'
  );
  assert.equal(
    determineSmartAppointmentStatus('2026-12-25', '10:20', FIXED_NOW_IST_10AM).status,
    'Confirmed'
  );
  assert.equal(
    determineSmartAppointmentStatus('2026-12-25', '10:30', FIXED_NOW_IST_10AM).status,
    'Confirmed'
  );
});

test('Appointment at +45m, tomorrow, or future date in IST => Scheduled', () => {
  assert.equal(
    determineSmartAppointmentStatus('2026-12-25', '10:45', FIXED_NOW_IST_10AM).status,
    'Scheduled'
  );
  assert.equal(
    determineSmartAppointmentStatus('2026-12-26', '09:00', FIXED_NOW_IST_10AM).status,
    'Scheduled'
  );
  assert.equal(
    determineSmartAppointmentStatus('2027-01-10', '11:00', FIXED_NOW_IST_10AM).status,
    'Scheduled'
  );
});

test('Cross-midnight IST rollover works cleanly (23:50 IST + 20 min = 00:10 next day IST => Confirmed)', () => {
  // 2026-12-25T18:20:00Z === 2026-12-25 23:50 IST
  const lateIst = new Date('2026-12-25T18:20:00.000Z');
  assert.equal(
    determineSmartAppointmentStatus('2026-12-26', '00:10', lateIst).status,
    'Confirmed'
  );
  assert.equal(
    determineSmartAppointmentStatus('2026-12-26', '00:35', lateIst).status,
    'Scheduled'
  );
});

test('In Clinic vs Tele Consultation display status labels keep Waiting in Clinic strictly post check-in', () => {
  // Confirmed booking MUST NOT show Waiting in Clinic
  assert.equal(
    getAppointmentDisplayStatusLabel({ status: 'Confirmed', appointmentType: 'In Clinic' }),
    'Confirmed'
  );
  assert.equal(
    getAppointmentDisplayStatusLabel({ status: 'Confirmed', appointmentType: 'Tele Consultation' }),
    'Confirmed'
  );
  assert.equal(
    getAppointmentDisplayStatusLabel({ status: 'Scheduled', appointmentType: 'Tele Consultation' }),
    'Scheduled'
  );

  // Checked In / Waiting shows Waiting in Clinic ONLY for In Clinic
  assert.equal(
    getAppointmentDisplayStatusLabel({ status: 'Checked In', appointmentType: 'In Clinic' }),
    'Waiting in Clinic'
  );
  assert.equal(
    getAppointmentDisplayStatusLabel({ status: 'Waiting', appointmentType: 'In Clinic' }),
    'Waiting in Clinic'
  );

  // Tele Consultation NEVER displays Waiting in Clinic
  assert.equal(
    getAppointmentDisplayStatusLabel({ status: 'Checked In', appointmentType: 'Tele Consultation' }),
    'Ready for Tele Consultation'
  );
  assert.equal(
    getAppointmentDisplayStatusLabel({ status: 'Waiting', appointmentType: 'Tele Consultation' }),
    'Ready for Tele Consultation'
  );
});

test('Older appointments without appointmentType safely default to In Clinic and schema preserves columns', () => {
  assert.equal(normalizeAppointmentType(undefined), 'In Clinic');
  assert.equal(normalizeAppointmentType(''), 'In Clinic');
  assert.equal(normalizeAppointmentType('Tele Consultation'), 'Tele Consultation');
  assert.equal(normalizeAppointmentType('tele consultation'), 'Tele Consultation');
  assert.equal(SHEET_HEADERS.Appointments[17], 'appointmentType');
  assert.equal(SHEET_HEADERS.Appointments[18], 'checkedInAt');
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
if (failed > 0) {
  process.exit(1);
}
