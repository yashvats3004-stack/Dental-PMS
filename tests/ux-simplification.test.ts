import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { generateNextPatientId } from '../src/lib/utils';
import {
  getFrequentMedicines,
  getRecentMedicines,
  recordMedicineUsage,
} from '../src/lib/medicationSafety';
import {
  FEATURE_REGISTRY,
  getAvailableFeatures,
  getFeatureHelp,
  getTourSteps,
  hasCompletedTour,
  markTourCompleted,
  resetTourCompletion,
} from '../src/lib/featureRegistry';

// Provide minimal in-memory window.localStorage mock for Node tests
const store = new Map<string, string>();
const mockStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => {
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
};
Object.defineProperty(globalThis, 'window', {
  value: { localStorage: mockStorage },
  configurable: true,
});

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

test('generateNextPatientId starts at PT 1001 and ignores legacy PAT-* IDs', () => {
  assert.equal(generateNextPatientId([]), 'PT 1001');
  assert.equal(generateNextPatientId([{ id: 'PAT-261224-ABCD' }]), 'PT 1001');
  assert.equal(
    generateNextPatientId([{ id: 'PT 1001' }, { id: 'PT 1002' }]),
    'PT 1003'
  );
  assert.equal(
    generateNextPatientId([{ id: 'PAT-261224-WXYZ' }, { id: 'PT 1005' }, { id: 'PT 1003' }]),
    'PT 1006'
  );
});

test('Recent and frequent medicines track usage and respect order', () => {
  mockStorage.clear();
  recordMedicineUsage('Pantop 20 Tablet');
  recordMedicineUsage('Pantop DSR Capsule');
  recordMedicineUsage('Pantop 20 Tablet');
  recordMedicineUsage('Razo 20 Tablet');
  recordMedicineUsage('Pantop 20 Tablet');

  const frequentNames = getFrequentMedicines(3).map((m) => m.name);
  assert.equal(frequentNames[0], 'Pantop 20 Tablet');

  const recentNames = getRecentMedicines(3).map((m) => m.name);
  assert.equal(recentNames[0], 'Pantop 20 Tablet');
  assert.ok(recentNames.includes('Razo 20 Tablet'));
  assert.ok(recentNames.includes('Pantop DSR Capsule'));
});

test('Feature registry exposes all real app sections and dynamic tour steps', () => {
  const all = getAvailableFeatures();
  assert.equal(all.length, FEATURE_REGISTRY.length);
  assert.ok(all.length >= 11);
  assert.equal(getFeatureHelp('billing').navSection, 'billing');
  assert.equal(getFeatureHelp('patients').title, 'Patients Directory');
  const tour = getTourSteps();
  assert.ok(tour.length >= 5);
  assert.equal(tour[0].navSection, 'dashboard');
});

test('Onboarding tour persistence is isolated per authenticated Gmail email', () => {
  mockStorage.clear();
  const drA = 'clinic.a@gmail.com';
  const drB = 'clinic.b@gmail.com';

  assert.equal(hasCompletedTour(drA), false);
  assert.equal(hasCompletedTour(drB), false);

  markTourCompleted(drA);
  assert.equal(hasCompletedTour(drA), true);
  assert.equal(hasCompletedTour(drB), false);

  markTourCompleted(drB);
  assert.equal(hasCompletedTour(drB), true);

  resetTourCompletion(drA);
  assert.equal(hasCompletedTour(drA), false);
  assert.equal(hasCompletedTour(drB), true);
});

test('AppShell mobile bottom navigation matches Home, Appointments, Patients, Payments', () => {
  const appShellSrc = fs.readFileSync(path.resolve('src/components/AppShell.tsx'), 'utf8');
  assert.ok(
    appShellSrc.includes("['dashboard', 'appointments', 'patients', 'billing']"),
    'Expected MOBILE_TABS to include dashboard, appointments, patients, billing'
  );
  assert.ok(appShellSrc.includes('onOpenHelp'), 'Expected Help button wiring in AppShell');
});

test('Patient registration keeps Age and Gender optional in PatientsView and AppointmentBookingModal', () => {
  const patientsSrc = fs.readFileSync(path.resolve('src/components/PatientsView.tsx'), 'utf8');
  const bookingSrc = fs.readFileSync(
    path.resolve('src/components/AppointmentBookingModal.tsx'),
    'utf8'
  );
  assert.ok(
    patientsSrc.includes('generateNextPatientId'),
    'PatientsView should generate sequential PT IDs'
  );
  assert.ok(
    patientsSrc.includes('<option value="">Not specified</option>'),
    'PatientsView Add Gender should allow Not specified'
  );
  assert.ok(
    bookingSrc.includes('generateNextPatientId'),
    'AppointmentBookingModal should generate sequential PT IDs'
  );
});

test('Zero backdrop-blur introduced in new UX components', () => {
  const files = [
    'src/components/OneVisitWorkspaceModal.tsx',
    'src/components/HelpAndOnboarding.tsx',
    'src/components/AppShell.tsx',
    'src/components/DashboardView.tsx',
    'src/components/AppointmentsView.tsx',
    'src/components/SettingsView.tsx',
  ];
  for (const f of files) {
    const src = fs.readFileSync(path.resolve(f), 'utf8');
    assert.ok(!src.includes('backdrop-blur'), `${f} must not use backdrop-blur`);
    assert.ok(!src.includes('blur-['), `${f} must not use blur-[...]`);
  }
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
if (failed > 0) {
  process.exit(1);
}
