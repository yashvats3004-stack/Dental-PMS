import assert from 'node:assert/strict';

import {
  canDefaultAdultUnitDose,
  findMedicineReferenceByName,
  getAllCatalogueMedicines,
  getMedicineFrequencyDefault,
  getSmartMedicineDefaults,
  removeCustomClinicMedicine,
  runLocalMedicationSafetyChecks,
  saveCustomClinicMedicine,
  searchDentalMedicines,
} from '../src/lib/medicationSafety';
import {
  DURATION_PRESET_OPTIONS,
  FOOD_INSTRUCTION_OPTIONS,
  MEDICAL_FREQUENCY_OPTIONS,
  applyFieldToAllMedicines,
  applyGlobalDuration,
  computeMedicineSelectionPatch,
} from '../src/components/PrescriptionMedicinesSection';
import { POST_OP_LIBRARY_LIST } from '../src/lib/dentalPostOpTemplates';
import type { PrescriptionMedicine } from '../src/types/pms';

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

function makeMed(overrides: Partial<PrescriptionMedicine>): PrescriptionMedicine {
  return {
    name: '',
    strength: '',
    dosage: '',
    route: 'Oral',
    frequency: '',
    duration: '',
    quantity: '',
    instructions: '',
    ...overrides,
  };
}

// --- 1. Curated Indian dental medicine database search scenarios ---
test('Search finds Pantoprazole and Pantop brands', () => {
  const res1 = searchDentalMedicines('pantoprazole');
  assert.ok(res1.some((m) => /pantoprazole/i.test(m.genericName) || /pantoprazole/i.test(m.name)));
  const res2 = searchDentalMedicines('pantop');
  assert.ok(res2.some((m) => /pantop/i.test(m.name)));
});

test('Search finds Domperidone, Domstal, and maps Aciloc accurately to Ranitidine (NOT PPI)', () => {
  const dom = searchDentalMedicines('domperidone');
  assert.ok(dom.some((m) => /domperidone/i.test(m.genericName)));

  const domstal = searchDentalMedicines('domstal');
  assert.ok(domstal.some((m) => /domstal/i.test(m.name)));

  const aciloc = searchDentalMedicines('aciloc');
  assert.ok(aciloc.length > 0, 'Aciloc must be searchable');
  const acilocEntry = aciloc.find((m) => /aciloc/i.test(m.name));
  assert.ok(acilocEntry, 'Aciloc entry must exist');
  assert.ok(/ranitidine/i.test(acilocEntry.genericName), 'Aciloc must map to Ranitidine');
  assert.ok(!/pantoprazole|omeprazole|rabeprazole|esomeprazole/i.test(acilocEntry.genericName), 'Aciloc must NOT map to a PPI');
  assert.ok(acilocEntry.safetyNote && /not interchangeable|h2/i.test(acilocEntry.safetyNote));
});

test('Search finds Metronidazole, Metrogyl, and Flagyl', () => {
  for (const q of ['metronidazole', 'metrogyl', 'flagyl']) {
    const res = searchDentalMedicines(q);
    assert.ok(res.length > 0, `Expected search results for "${q}"`);
    assert.ok(
      res.some((m) => /metronidazole/i.test(m.genericName) || /metronidazole/i.test(m.name)),
      `Expected Metronidazole match for "${q}"`
    );
  }
});

test('Search finds Doxycycline and common Indian brands', () => {
  const res = searchDentalMedicines('doxy');
  assert.ok(res.some((m) => /doxycycline/i.test(m.genericName)));
});

test('Search finds Augmentin adult and pediatric Augmentin DDS distinctly', () => {
  const adult = searchDentalMedicines('augmentin');
  assert.ok(adult.some((m) => /augmentin 625/i.test(m.name) && !m.isPediatric));
  const dds = searchDentalMedicines('augmentin dds');
  assert.ok(dds.some((m) => /augmentin dds/i.test(m.name) && m.isPediatric));
});

test('Search finds Ibuprofen, Paracetamol, and distinct adult vs pediatric Ibugesic Plus', () => {
  assert.ok(searchDentalMedicines('ibuprofen').length > 0);
  assert.ok(searchDentalMedicines('paracetamol').length > 0);
  const ibuPlus = searchDentalMedicines('ibugesic plus');
  assert.ok(ibuPlus.some((m) => !m.isPediatric && /tablet/i.test(m.dosageForm)), 'Adult Ibugesic Plus Tablet must exist');
  assert.ok(ibuPlus.some((m) => m.isPediatric && /suspension|syrup/i.test(m.dosageForm)), 'Pediatric Ibugesic Plus Oral Suspension must exist');
});

test('Search finds Ketorolac and Ultracet/Tramadol', () => {
  assert.ok(searchDentalMedicines('ketorolac').length > 0);
  assert.ok(searchDentalMedicines('ultracet').some((m) => /tramadol/i.test(m.genericName)));
});

test('Search finds Corticosteroids in separate category', () => {
  for (const q of ['dexamethasone', 'prednisolone', 'wysolone']) {
    const res = searchDentalMedicines(q);
    assert.ok(
      res.some((m) => m.category === 'Corticosteroids'),
      `Expected Corticosteroids entry for "${q}"`
    );
  }
});

test('Search finds Multivitamins, Iron, and Calcium supplements', () => {
  assert.ok(searchDentalMedicines('becosules').length > 0);
  assert.ok(searchDentalMedicines('zincovit').length > 0);
  assert.ok(searchDentalMedicines('orofer').length > 0);
  assert.ok(searchDentalMedicines('shelcal').length > 0);
});

test('Catalogue has zero duplicate display names and supports custom clinic medicines', () => {
  const all = getAllCatalogueMedicines();
  const names = all.map((m) => m.name.toLowerCase());
  assert.equal(new Set(names).size, names.length, 'Catalogue must not contain duplicate medicine names');

  saveCustomClinicMedicine({
    name: 'TestClinicGel Alpha 1%',
    genericName: 'Chlorhexidine Test',
    defaultStrength: '1%',
    dosageForm: 'Gel',
    category: 'Clinic Custom',
    isPediatric: false,
  });
  const found = searchDentalMedicines('TestClinicGel');
  assert.ok(found.some((m) => m.name === 'TestClinicGel Alpha 1%' && m.isCustom));
  removeCustomClinicMedicine('TestClinicGel Alpha 1%');
  assert.ok(!searchDentalMedicines('TestClinicGel').some((m) => m.name === 'TestClinicGel Alpha 1%'));
});

// --- 2. Medicine-specific frequency defaults & smart dosage safety ---
test('Ketorol DT and Ultracet suggest SOS without auto-filling adult dosage', () => {
  const ketorol = searchDentalMedicines('ketorol dt').find((m) => /ketorol/i.test(m.name));
  assert.ok(ketorol, 'Ketorol DT missing');
  assert.equal(canDefaultAdultUnitDose(ketorol), false);
  const kDef = getSmartMedicineDefaults(ketorol);
  assert.equal(kDef.dosage, undefined);
  assert.equal(kDef.frequency, 'SOS');
  assert.equal(kDef.frequencySuggested, true);

  const ultracet = searchDentalMedicines('ultracet').find((m) => /ultracet/i.test(m.name));
  assert.ok(ultracet, 'Ultracet missing');
  assert.equal(canDefaultAdultUnitDose(ultracet), false);
  const uDef = getSmartMedicineDefaults(ultracet);
  assert.equal(uDef.dosage, undefined);
  assert.equal(uDef.frequency, 'SOS');
  assert.equal(uDef.frequencySuggested, true);
});

test('Antibiotics, gastric protection, analgesics, and supplements receive medicine-specific defaults (NOT blanket BD/SOS)', () => {
  const aug = findMedicineReferenceByName('Augmentin 625 Duo Tablet');
  assert.ok(aug);
  assert.equal(getSmartMedicineDefaults(aug).dosage, '1');
  assert.equal(getSmartMedicineDefaults(aug).frequency, 'BD');

  const amox = findMedicineReferenceByName('Amoxicillin 500 mg Capsule');
  assert.ok(amox);
  assert.equal(getMedicineFrequencyDefault(amox)?.frequency, 'TDS');

  const azithro = findMedicineReferenceByName('Azithromycin 500 mg Tablet');
  assert.ok(azithro);
  assert.equal(getMedicineFrequencyDefault(azithro)?.frequency, 'OD');

  const metro = findMedicineReferenceByName('Metronidazole 400 mg Tablet');
  assert.ok(metro);
  assert.equal(getMedicineFrequencyDefault(metro)?.frequency, 'TDS');

  const zerodol = searchDentalMedicines('zerodol-p').find((m) => /zerodol-p/i.test(m.name));
  assert.ok(zerodol);
  assert.equal(getMedicineFrequencyDefault(zerodol)?.frequency, 'BD', 'Scheduled NSAID must not default to SOS');

  const combiflam = searchDentalMedicines('combiflam').find((m) => /combiflam/i.test(m.name) && !m.isPediatric);
  assert.ok(combiflam);
  assert.equal(getMedicineFrequencyDefault(combiflam)?.frequency, 'SOS');

  const pantop = searchDentalMedicines('pantop 40').find((m) => /pantop 40/i.test(m.name));
  assert.ok(pantop);
  assert.equal(getSmartMedicineDefaults(pantop).dosage, '1');
  assert.equal(getSmartMedicineDefaults(pantop).frequency, 'OD');

  const aciloc150 = searchDentalMedicines('aciloc 150').find((m) => /aciloc 150/i.test(m.name));
  assert.ok(aciloc150);
  assert.equal(getMedicineFrequencyDefault(aciloc150)?.frequency, 'BD');

  const aciloc300 = searchDentalMedicines('aciloc 300').find((m) => /aciloc 300/i.test(m.name));
  assert.ok(aciloc300);
  assert.equal(getMedicineFrequencyDefault(aciloc300)?.frequency, 'HS');

  const shelcal = searchDentalMedicines('shelcal 500').find((m) => /shelcal/i.test(m.name));
  assert.ok(shelcal);
  assert.equal(getMedicineFrequencyDefault(shelcal)?.frequency, 'OD');

  // Pediatric & Corticosteroids must have NO automatic fixed frequency or dose
  const dds = searchDentalMedicines('augmentin dds').find((m) => m.isPediatric);
  assert.ok(dds);
  assert.deepEqual(getSmartMedicineDefaults(dds), {});

  const steroid = searchDentalMedicines('wysolone').find((m) => m.category === 'Corticosteroids');
  assert.ok(steroid);
  assert.deepEqual(getSmartMedicineDefaults(steroid), {});
});

test('Manual frequency customization is preserved when changing medicine, while unconfirmed suggestion updates', () => {
  const ketorol = searchDentalMedicines('ketorol dt').find((m) => /ketorol/i.test(m.name))!;
  const aug = findMedicineReferenceByName('Augmentin 625 Duo Tablet')!;
  const steroid = searchDentalMedicines('wysolone').find((m) => m.category === 'Corticosteroids')!;

  // Case A: frequency was only an unconfirmed suggestion -> changing medicine updates it
  const suggestedUpdate = computeMedicineSelectionPatch({
    selectedRef: aug,
    currentRow: makeMed({ name: ketorol.name, frequency: 'SOS' }),
    isFrequencyManuallyCustomized: false,
    isFrequencyCurrentlySuggested: true,
  });
  assert.equal(suggestedUpdate.patch.frequency, 'BD');
  assert.equal(suggestedUpdate.nextFrequencyIsSuggested, true);

  // Case B: switching from unconfirmed suggestion to steroid clears unconfirmed suggestion
  const clearOnSteroid = computeMedicineSelectionPatch({
    selectedRef: steroid,
    currentRow: makeMed({ name: ketorol.name, frequency: 'SOS' }),
    isFrequencyManuallyCustomized: false,
    isFrequencyCurrentlySuggested: true,
  });
  assert.equal(clearOnSteroid.patch.frequency, '');
  assert.equal(clearOnSteroid.nextFrequencyIsSuggested, false);

  // Case C: frequency was manually customized -> changing medicine preserves manual selection
  const manualPreserved = computeMedicineSelectionPatch({
    selectedRef: aug,
    currentRow: makeMed({ name: ketorol.name, frequency: 'TDS' }),
    isFrequencyManuallyCustomized: true,
    isFrequencyCurrentlySuggested: false,
  });
  assert.equal(manualPreserved.patch.frequency, undefined, 'Manual frequency must NOT be overwritten');
});

// --- 3. Independent Apply All for all 4 fields ---
test('Frequency, duration, and food dropdowns expose the exact requested clinical options', () => {
  assert.deepEqual(
    MEDICAL_FREQUENCY_OPTIONS.map((o) => o.value),
    ['OD', 'BD', 'TDS', 'QDS', 'SOS', 'HS', 'Mane', 'Nocte']
  );
  assert.deepEqual(DURATION_PRESET_OPTIONS, ['3 Days', '5 Days', '7 Days']);
  assert.deepEqual(FOOD_INSTRUCTION_OPTIONS, [
    'Before Food',
    'After Food',
    'With Food',
    'Empty Stomach',
    'As Directed',
  ]);
});

test('Apply All works independently for Dosage, Frequency, Food Instructions (preserving SOS note), and Duration', () => {
  const baseRows = [
    makeMed({ name: 'Augmentin 625 Duo Tablet', dosage: '1', frequency: 'BD', duration: '5 Days', instructions: 'After Food' }),
    makeMed({ name: 'Pantop 40 Tablet', dosage: '', frequency: 'OD', duration: '', instructions: 'Empty Stomach' }),
    makeMed({ name: 'Ketorol DT Tablet', dosage: '', frequency: 'SOS', duration: '', instructions: 'After Food — Severe pain only' }),
    makeMed({ name: 'Augmentin DDS Oral Suspension', dosage: '', frequency: '', duration: '', instructions: '' }),
    makeMed({ name: '' }), // blank row must stay untouched
  ];

  // 1. Dosage Apply All: applies only to applicable adult solid tablets (skips Ketorol DT & pediatric DDS)
  const doseRes = applyFieldToAllMedicines(baseRows, 'dosage', '1', new Set(), false);
  assert.equal(doseRes.nextMedicines[1].dosage, '1');
  assert.equal(doseRes.nextMedicines[1].frequency, 'OD', 'Dosage Apply All must not touch frequency');
  assert.equal(doseRes.nextMedicines[1].instructions, 'Empty Stomach', 'Dosage Apply All must not touch food');
  assert.equal(doseRes.nextMedicines[2].dosage, '', 'Ketorol DT dosage must be skipped');
  assert.equal(doseRes.nextMedicines[3].dosage, '', 'Pediatric DDS dosage must be skipped');
  assert.equal(doseRes.nextMedicines[4].dosage, '', 'Blank row must be skipped');

  // 2. Frequency Apply All: skips pediatric DDS; respects custom frequency conflict
  const freqRes = applyFieldToAllMedicines(baseRows, 'frequency', 'BD', new Set([2]), false);
  assert.equal(freqRes.nextMedicines[1].frequency, 'BD');
  assert.equal(freqRes.nextMedicines[2].frequency, 'SOS', 'Custom frequency kept when overwriteCustom=false');
  assert.deepEqual(freqRes.conflictingIndices, [2]);
  assert.equal(freqRes.nextMedicines[3].frequency, '', 'Pediatric DDS frequency must be skipped');
  assert.equal(freqRes.nextMedicines[1].duration, '', 'Frequency Apply All must not touch duration');

  // 3. Food Instructions Apply All: preserves SOS extra note on Ketorol DT
  const foodRes = applyFieldToAllMedicines(baseRows, 'instructions', 'After Food', new Set(), true);
  assert.equal(foodRes.nextMedicines[1].instructions, 'After Food');
  assert.equal(
    foodRes.nextMedicines[2].instructions,
    'After Food — Severe pain only',
    'SOS notes must be preserved when applying food instructions'
  );
  assert.equal(foodRes.nextMedicines[1].frequency, 'OD', 'Food Apply All must not touch frequency');

  // 4. Duration Apply All: skips Ketorol DT if > 5 days
  const dur7 = applyFieldToAllMedicines(baseRows, 'duration', '7 Days', new Set(), true);
  assert.equal(dur7.nextMedicines[1].duration, '7 Days');
  assert.equal(dur7.nextMedicines[2].duration, '', 'Ketorol DT must skip duration > 5 days');
});

test('applyGlobalDuration updates active rows without changing dosage/frequency and detects custom conflicts', () => {
  const rows = [
    makeMed({ name: 'Augmentin 625 Duo Tablet', dosage: '1', frequency: 'BD', duration: '5 Days', instructions: 'After Food' }),
    makeMed({ name: 'Pantop 40 Tablet', dosage: '1', frequency: 'OD', duration: '', instructions: 'Empty Stomach' }),
    makeMed({ name: 'Ibuprofen 400 mg Tablet', dosage: '1', frequency: 'SOS', duration: '3 Days', instructions: 'After Food' }),
    makeMed({ name: '' }),
  ];

  const firstPass = applyGlobalDuration(rows, '5 Days', new Set([2]), false);
  assert.deepEqual(firstPass.conflictingIndices, [2]);
  assert.equal(firstPass.nextMedicines[1].duration, '5 Days');
  assert.equal(firstPass.nextMedicines[1].frequency, 'OD');
  assert.equal(firstPass.nextMedicines[1].dosage, '1');
  assert.equal(firstPass.nextMedicines[2].duration, '3 Days');
  assert.equal(firstPass.nextMedicines[3].duration, '');

  const overwritePass = applyGlobalDuration(rows, '5 Days', new Set([2]), true);
  assert.deepEqual(overwritePass.conflictingIndices, []);
  assert.equal(overwritePass.nextMedicines[1].duration, '5 Days');
  assert.equal(overwritePass.nextMedicines[2].duration, '5 Days');
  assert.equal(overwritePass.nextMedicines[2].frequency, 'SOS');
  assert.equal(overwritePass.nextMedicines[2].dosage, '1');
  assert.equal(overwritePass.nextCustomizedIndices.has(2), false);
});

// --- 4. Local clinical safety checks ---
test('runLocalMedicationSafetyChecks triggers pediatric, Aciloc, Ketorolac, and Doxycycline checks', () => {
  const paedWarnings = runLocalMedicationSafetyChecks({
    patientAge: '6',
    medicalHistory: 'No known allergies',
    currentMedicines: [makeMed({ name: 'Augmentin DDS Oral Suspension' })],
  });
  assert.ok(paedWarnings.some((w) => /pediatric formulation/i.test(w.title)));

  const acilocWarnings = runLocalMedicationSafetyChecks({
    patientAge: '35',
    medicalHistory: 'Healthy',
    currentMedicines: [makeMed({ name: 'Aciloc 150 Tablet' })],
  });
  assert.ok(acilocWarnings.some((w) => /ranitidine/i.test(w.title) && /not interchangeable/i.test(w.title)));

  const ketorolWarnings = runLocalMedicationSafetyChecks({
    patientAge: '35',
    medicalHistory: 'Healthy',
    currentMedicines: [makeMed({ name: 'Ketorol DT Tablet' })],
  });
  assert.ok(ketorolWarnings.some((w) => /ketorolac/i.test(w.title) && /5 days/i.test(w.title)));

  const doxyAgeWarnings = runLocalMedicationSafetyChecks({
    patientAge: '6',
    medicalHistory: 'Healthy',
    currentMedicines: [makeMed({ name: 'Doxycycline 100 mg Capsule' })],
  });
  assert.ok(doxyAgeWarnings.some((w) => w.severity === 'critical' && /doxycycline/i.test(w.title)));

  const doxyChelation = runLocalMedicationSafetyChecks({
    patientAge: '32',
    medicalHistory: 'Healthy',
    currentMedicines: [
      makeMed({ name: 'Doxycycline 100 mg Capsule' }),
      makeMed({ name: 'Shelcal 500 Tablet' }),
    ],
  });
  assert.ok(doxyChelation.some((w) => /doxycycline.*iron.*calcium/i.test(w.title)));
});

// --- 5. Concise Post-Op Library verification ---
test('All post-op categories are present, non-empty, concise, and include urgent warning guidance', () => {
  assert.ok(POST_OP_LIBRARY_LIST.length >= 30, `Expected >=30 post-op categories, got ${POST_OP_LIBRARY_LIST.length}`);
  for (const tpl of POST_OP_LIBRARY_LIST) {
    assert.ok(tpl.category && tpl.displayName, 'Each post-op template needs category and displayName');
    assert.ok(tpl.instructions.length > 0, `${tpl.category} must include instruction entries`);
    for (const item of tpl.instructions) {
      assert.ok(item.heading.trim().length > 0, `${tpl.category}/${item.key} missing heading`);
      assert.ok(item.text.trim().length >= 15, `${tpl.category}/${item.key} text unexpectedly short`);
      assert.ok(item.text.trim().length <= 420, `${tpl.category}/${item.key} should stay concise (was ${item.text.trim().length} chars)`);
    }
    if (tpl.isSurgical) {
      assert.ok(
        tpl.instructions.some((item) => item.dedupeTag === 'emergency_warning'),
        `Surgical category ${tpl.category} must retain urgent warning signs`
      );
    }
  }
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
if (failed > 0) {
  process.exit(1);
}
