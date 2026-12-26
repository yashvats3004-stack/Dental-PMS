import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  inferSpeechFieldContext,
  parseSpokenPhoneNumber,
  processSpeechTranscript,
  removeConversationalFillers,
  resolveSpokenSelfCorrection,
} from '../src/lib/speechCorrection';
import {
  applyVoiceText,
  hasContinuousSilenceQuirk,
  isDuplicateFinalSegment,
  shouldAutoRestartRecognition,
} from '../src/hooks/useVoiceRecognition';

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

// --- 1. Field context inference ---
test('inferSpeechFieldContext detects phone, name, clinical, prescription, and general fields', () => {
  assert.equal(inferSpeechFieldContext('phone', 'Anything'), 'phone');
  assert.equal(inferSpeechFieldContext('text', 'WhatsApp number'), 'phone');
  assert.equal(inferSpeechFieldContext('text', 'Patient name'), 'name');
  assert.equal(inferSpeechFieldContext('text', 'Chief complaint'), 'chiefComplaint');
  assert.equal(inferSpeechFieldContext('text', 'Medical history'), 'medicalHistory');
  assert.equal(inferSpeechFieldContext('text', 'Diagnosis'), 'diagnosis');
  assert.equal(inferSpeechFieldContext('text', 'Treatment name'), 'treatment');
  assert.equal(inferSpeechFieldContext('text', 'Medicine name'), 'prescription');
  assert.equal(inferSpeechFieldContext('text', 'Clinical notes'), 'clinicalNotes');
  assert.equal(inferSpeechFieldContext('text', 'Random box'), 'general');
});

// --- 2. Level 1: High-priority dental terminology ---
test('Dental terminology corrects POP positive -> TOP positive in clinical context', () => {
  const res = processSpeechTranscript('pop positive in lower right molar', {
    fieldContext: 'diagnosis',
  });
  assert.equal(res.correctedText, 'TOP positive in lower right molar');
  assert.ok(res.appliedCorrections.some((c) => c.level === 1));
});

test('Dental terminology corrects core procedures, diagnoses, and materials', () => {
  assert.equal(
    processSpeechTranscript('root canal treat mint advised', { fieldContext: 'treatment' })
      .correctedText,
    'Root Canal Treatment advised'
  );
  assert.equal(
    processSpeechTranscript('tender in percussion on 36', { fieldContext: 'diagnosis' })
      .correctedText,
    'Tender on Percussion on 36'
  );
  assert.equal(
    processSpeechTranscript('zirkonia crown planned', { fieldContext: 'treatment' }).correctedText,
    'Zirconia Crown planned'
  );
  assert.equal(
    processSpeechTranscript('acute pulp it is', { fieldContext: 'diagnosis' }).correctedText,
    'Acute Pulpitis'
  );
  assert.equal(
    processSpeechTranscript('skilling and polishing', { fieldContext: 'treatment' }).correctedText,
    'Scaling and Polishing'
  );
  assert.equal(
    processSpeechTranscript('peri apical lesion seen on IOPA', { fieldContext: 'diagnosis' })
      .correctedText,
    'Periapical Lesion seen on IOPA'
  );
  assert.equal(
    processSpeechTranscript('ginji vitis and perio dontitis', { fieldContext: 'diagnosis' })
      .correctedText,
    'Gingivitis and Periodontitis'
  );
  assert.equal(
    processSpeechTranscript('dental in plant with p f m crown', { fieldContext: 'treatment' })
      .correctedText,
    'Dental Implant with PFM Crown'
  );
});

test('Uncertain standalone clinical shorthand is preserved with a suggestion chip', () => {
  const res = processSpeechTranscript('mild pop observed', { fieldContext: 'diagnosis' });
  assert.ok(res.correctedText.includes('pop'), 'Ambiguous "pop" must not be silently altered');
  assert.ok(res.suggestions.some((s) => s.suggested === 'TOP'));
});

test('Dental corrections stay disabled inside general/non-clinical text without dental context', () => {
  const res = processSpeechTranscript('pop positive attitude', { fieldContext: 'general' });
  assert.equal(res.correctedText, 'Pop positive attitude');
});

// --- 3. Level 2: Smart Spoken Phone Number Engine ---
test('Spoken individual digits convert accurately with zero extra digits', () => {
  const parsed = parseSpokenPhoneNumber('Nine eight seven six five four three two one zero');
  assert.equal(parsed.formatted, '9876543210');
  assert.equal(parsed.needsVerification, false);
});

test('Leading zero and double/triple digit expressions preserve every digit accurately', () => {
  const p1 = parseSpokenPhoneNumber('Zero double one nine six five five');
  assert.equal(p1.formatted, '0119655');
  assert.equal(p1.needsVerification, false);

  const p2 = parseSpokenPhoneNumber('Nine eight double five six seven eight nine zero one');
  assert.equal(p2.formatted, '9855678901');
  assert.equal(p2.needsVerification, false);

  const p3 = parseSpokenPhoneNumber('oh triple zero double nine one two three');
  assert.equal(p3.formatted, '000099123');
  assert.equal(p3.needsVerification, false);
});

test('International phone numbers keep explicit plus prefix and never auto-add country codes', () => {
  const intl = parseSpokenPhoneNumber('plus one four one five double five five two six seven one');
  assert.equal(intl.formatted, '+14155552671');
  assert.equal(intl.hasExplicitPlus, true);
  assert.equal(intl.needsVerification, false);

  const local = parseSpokenPhoneNumber('zero zero four four two zero seven nine four six zero nine five eight');
  assert.equal(local.formatted, '00442079460958');
  assert.equal(local.hasExplicitPlus, false);
});

test('Hindi spoken digits and Devanagari numerals parse cleanly in phone mode', () => {
  const hindi = parseSpokenPhoneNumber('नौ आठ डबल पांच छह सात आठ नौ शून्य एक');
  assert.equal(hindi.formatted, '9855678901');
  assert.equal(hindi.needsVerification, false);

  const dev = parseSpokenPhoneNumber('९८७६५४३२१०');
  assert.equal(dev.formatted, '9876543210');
});

test('Incomplete or ambiguous phone numbers trigger needsVerification without guessing', () => {
  const shortNum = parseSpokenPhoneNumber('nine eight seven six');
  assert.equal(shortNum.formatted, '9876');
  assert.equal(shortNum.needsVerification, true);

  const ambig = parseSpokenPhoneNumber('nine eight hello five five four three');
  assert.equal(ambig.needsVerification, true);
  assert.ok(ambig.unrecognizedTokens.includes('hello'));

  const phonetic = parseSpokenPhoneNumber('nine eight to five four three for two one zero');
  assert.equal(phonetic.formatted, '9825434210');
  assert.equal(phonetic.usedPhoneticFallback, true);
  assert.equal(phonetic.needsVerification, true);
});

test('Normal text fields do NOT convert spoken numbers into phone digits', () => {
  const res = processSpeechTranscript('patient waited zero double one minutes', {
    fieldContext: 'clinicalNotes',
  });
  assert.ok(res.correctedText.includes('zero double one'));
});

// --- 4. Field safety: names, prescriptions, medical history, Hindi/Hinglish, English ---
test('Patient names are strictly preserved untouched', () => {
  const res = processSpeechTranscript('Pop Sharma', { fieldContext: 'name' });
  assert.equal(res.correctedText, 'Pop Sharma');
  assert.equal(res.appliedCorrections.length, 0);
  assert.equal(res.suggestions.length, 0);
});

test('Medication names and dosages stay strictly preserved (unit spacing only)', () => {
  const res = processSpeechTranscript('Tab Amoxycillin 500 m g TDS', {
    fieldContext: 'prescription',
  });
  assert.equal(res.correctedText, 'Tab Amoxycillin 500mg TDS');
});

test('Medical history applies safe spelling fixes without dropping/inventing conditions', () => {
  const res = processSpeechTranscript('diabeties and high per tension, allergy to penicilin', {
    fieldContext: 'medicalHistory',
  });
  assert.equal(res.correctedText, 'Diabetes and Hypertension, allergy to Penicillin');
});

test('Normal Hindi and Hinglish sentences preserve script and original meaning', () => {
  const hindi = processSpeechTranscript('दांत में तीन दिन से तेज दर्द और सूजन है', {
    fieldContext: 'chiefComplaint',
  });
  assert.equal(hindi.correctedText, 'दांत में तीन दिन से तेज दर्द और सूजन है');

  const hinglish = processSpeechTranscript('daant mein dard hai kal aayenge', {
    fieldContext: 'chiefComplaint',
  });
  assert.equal(hinglish.correctedText, 'Daant mein dard hai kal aayenge');
});

test('Normal English sentence gets conservative spelling & stutter echo cleanup', () => {
  const res = processSpeechTranscript('patient will recieve the the apointment tommorow', {
    fieldContext: 'general',
  });
  assert.equal(res.correctedText, 'Patient will receive the appointment tomorrow');
});

// --- 5. Incremental insertion safety & zero paid APIs ---
test('applyVoiceText inserts incrementally without overwriting manual text or adding stray +', () => {
  const textRes = applyVoiceText(
    'Existing note.',
    'root canal treat mint planned',
    'text',
    14,
    14,
    { label: 'Clinical notes' }
  );
  assert.equal(textRes.nextValue, 'Existing note. Root Canal Treatment planned');

  const phoneRes = applyVoiceText(
    '+91',
    'plus nine eight double five six seven eight nine zero one',
    'phone',
    null,
    null,
    { label: 'Phone number' }
  );
  assert.equal(phoneRes.nextValue, '+919855678901');
});

test('speechCorrection.ts is strictly local with zero external APIs or fetch calls', () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/speechCorrection.ts'), 'utf8');
  assert.ok(!/\bfetch\s*\(/.test(src), 'speechCorrection must not call fetch');
  assert.ok(!/openai|gemini|anthropic|axios/i.test(src), 'speechCorrection must not depend on paid AI APIs');
});

// --- 6. Continuous voice assistant & smart self-correction ---
test('removeConversationalFillers removes hesitations while preserving clinical negations', () => {
  const cleaned = removeConversationalFillers('umm, basically patient has no pain and uh not tender on percussion, actually negative');
  assert.ok(!/\bumm\b|\buh\b|\bbasically\b/i.test(cleaned), `Fillers remained: "${cleaned}"`);
  assert.ok(/no pain/i.test(cleaned), 'Clinical negation "no pain" must be preserved');
  assert.ok(/not tender/i.test(cleaned), 'Clinical negation "not tender" must be preserved');
  assert.ok(/negative/i.test(cleaned), 'Clinical negation "negative" must be preserved');

  const denies = removeConversationalFillers('um denies swelling, actually absent pus');
  assert.ok(/denies swelling/i.test(denies));
  assert.ok(/absent pus/i.test(denies));
});

test('resolveSpokenSelfCorrection handles same-utterance and cross-segment Hindi/English self-corrections', () => {
  const same = resolveSpokenSelfCorrection('Irreversible pulpitis with respect to 47... no, no, no, 47 nahi, 46.');
  assert.equal(same.applied, true);
  assert.ok(same.resolvedText.includes('46'), `Expected 46 in "${same.resolvedText}"`);
  assert.ok(!same.resolvedText.includes('47'), `Did not expect 47 in "${same.resolvedText}"`);

  const cross = resolveSpokenSelfCorrection(
    'no, no, no, 47 nahi, 46.',
    'Irreversible pulpitis with respect to 47.'
  );
  assert.equal(cross.applied, true);
  assert.equal(cross.replacesPreviousText, true);
  assert.ok(cross.resolvedText.includes('46'));
  assert.ok(!cross.resolvedText.includes('47'));
});

test('Ambiguous self-correction returns medium-confidence suggestion instead of silent overwrite', () => {
  const ambig = resolveSpokenSelfCorrection('Irreversible pulpitis 47... no, change it', undefined);
  assert.ok(
    ambig.applied === false || Boolean(ambig.ambiguousSuggestion),
    'Ambiguous self-correction must not silently overwrite without clear target'
  );
});

test('toothNumber context and Pulp Necrosis terminology work accurately', () => {
  assert.equal(inferSpeechFieldContext('text', 'Tooth number'), 'toothNumber');
  const necrosis = processSpeechTranscript('pulp necrosis with periapical lesion', {
    fieldContext: 'diagnosis',
  });
  assert.ok(/Pulp Necrosis/i.test(necrosis.correctedText));
  assert.ok(/Periapical Lesion/i.test(necrosis.correctedText));
});

test('shouldAutoRestartRecognition restarts only when active, not manually stopped, and under retry cap', () => {
  assert.equal(
    shouldAutoRestartRecognition({ shouldStayActive: true, manuallyStopped: false, consecutiveFailures: 0 }),
    true
  );
  assert.equal(
    shouldAutoRestartRecognition({ shouldStayActive: true, manuallyStopped: true, consecutiveFailures: 0 }),
    false
  );
  assert.equal(
    shouldAutoRestartRecognition({ shouldStayActive: false, manuallyStopped: false, consecutiveFailures: 0 }),
    false
  );
  assert.equal(
    shouldAutoRestartRecognition({ shouldStayActive: true, manuallyStopped: false, consecutiveFailures: 0, fatalError: true }),
    false
  );
  assert.equal(
    shouldAutoRestartRecognition({ shouldStayActive: true, manuallyStopped: false, consecutiveFailures: 5, maxFailures: 5 }),
    false
  );
});

test('isDuplicateFinalSegment suppresses restarted duplicate emissions without blocking new speech', () => {
  assert.equal(isDuplicateFinalSegment('Root canal treatment', 'root canal treatment', 400), true);
  assert.equal(isDuplicateFinalSegment('Root canal treatment', 'Root canal treatment', 3500), false);
  assert.equal(isDuplicateFinalSegment('Second phrase', 'Root canal treatment', 400), false);
  assert.equal(isDuplicateFinalSegment('', 'Root canal treatment', 400), false);
});

test('hasContinuousSilenceQuirk detects mobile Safari and Android Chrome accurately', () => {
  assert.equal(hasContinuousSilenceQuirk('safari-ios'), true);
  assert.equal(hasContinuousSilenceQuirk('chrome-android'), true);
  assert.equal(hasContinuousSilenceQuirk('chrome-desktop'), false);
});

test('Expanded dental terminology corrects cleanly and produces single Irreversible Pulpitis correction', () => {
  assert.equal(
    processSpeechTranscript('tenderness to percussion on 46', { fieldContext: 'diagnosis' }).correctedText,
    'Tenderness to Percussion on 46'
  );
  const irrev = processSpeechTranscript('irreversible pulp it is', { fieldContext: 'diagnosis' });
  assert.equal(irrev.correctedText, 'Irreversible Pulpitis');
  assert.equal(irrev.appliedCorrections.filter((c) => c.level === 1).length, 1);

  assert.equal(
    processSpeechTranscript('oclusion checked and probing death 4mm', { fieldContext: 'clinicalNotes' }).correctedText,
    'Occlusion checked and Probing Depth 4mm'
  );
  assert.equal(
    processSpeechTranscript('grade 1 mobiliti noted', { fieldContext: 'clinicalNotes' }).correctedText,
    'Grade 1 Mobility noted'
  );
  assert.equal(
    processSpeechTranscript('endo dontics consultation for ex traction', { fieldContext: 'treatment' }).correctedText,
    'Endodontics consultation for Extraction'
  );
  assert.equal(
    processSpeechTranscript('tooth 36 pop positive', { fieldContext: 'general' }).correctedText,
    'Tooth 36 TOP positive'
  );
  assert.equal(
    processSpeechTranscript('chief complain and medical his tree', { fieldContext: 'clinicalNotes' }).correctedText,
    'Chief Complaint and Medical History'
  );
});

test('Clinical negations are strictly preserved (No pain, No tenderness, No mobility)', () => {
  const res = processSpeechTranscript('umm, no pain, no tenderness, no mobility observed', {
    fieldContext: 'clinicalNotes',
  });
  assert.ok(/no pain/i.test(res.correctedText), `Lost "no pain": ${res.correctedText}`);
  assert.ok(/no tenderness/i.test(res.correctedText), `Lost "no tenderness": ${res.correctedText}`);
  assert.ok(/no mobility/i.test(res.correctedText), `Lost "no mobility": ${res.correctedText}`);
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
if (failed > 0) {
  process.exit(1);
}
