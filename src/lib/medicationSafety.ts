import type { AiSafetyWarning, PrescriptionMedicine } from '../types/pms';

export interface ManualMedicineReference {
  name: string;
  genericName: string;
  category: string;
  defaultStrength: string;
  defaultDosage: string;
  defaultRoute: string;
  defaultFrequency: string;
  defaultDuration: string;
  defaultQuantity: string;
  defaultInstructions: string;
}

export const DENTAL_MANUAL_FORMULARY: ManualMedicineReference[] = [
  {
    name: 'Amoxicillin + Clavulanate',
    genericName: 'Amoxicillin / Clavulanic Acid',
    category: 'Antibiotic (Penicillin)',
    defaultStrength: '625 mg',
    defaultDosage: '1 tablet',
    defaultRoute: 'Oral',
    defaultFrequency: '1-0-1 (Twice daily)',
    defaultDuration: '5 days',
    defaultQuantity: '10',
    defaultInstructions: 'After meals',
  },
  {
    name: 'Amoxicillin',
    genericName: 'Amoxicillin',
    category: 'Antibiotic (Penicillin)',
    defaultStrength: '500 mg',
    defaultDosage: '1 capsule',
    defaultRoute: 'Oral',
    defaultFrequency: '1-1-1 (Thrice daily)',
    defaultDuration: '5 days',
    defaultQuantity: '15',
    defaultInstructions: 'After meals',
  },
  {
    name: 'Metronidazole',
    genericName: 'Metronidazole',
    category: 'Antibiotic (Nitroimidazole)',
    defaultStrength: '400 mg',
    defaultDosage: '1 tablet',
    defaultRoute: 'Oral',
    defaultFrequency: '1-1-1 (Thrice daily)',
    defaultDuration: '5 days',
    defaultQuantity: '15',
    defaultInstructions: 'After meals; avoid alcohol',
  },
  {
    name: 'Azithromycin',
    genericName: 'Azithromycin',
    category: 'Antibiotic (Macrolide)',
    defaultStrength: '500 mg',
    defaultDosage: '1 tablet',
    defaultRoute: 'Oral',
    defaultFrequency: '1-0-0 (Once morning)',
    defaultDuration: '3 days',
    defaultQuantity: '3',
    defaultInstructions: 'Same time daily',
  },
  {
    name: 'Clindamycin',
    genericName: 'Clindamycin',
    category: 'Antibiotic (Lincosamide)',
    defaultStrength: '300 mg',
    defaultDosage: '1 capsule',
    defaultRoute: 'Oral',
    defaultFrequency: '1-1-1 (Thrice daily)',
    defaultDuration: '5 days',
    defaultQuantity: '15',
    defaultInstructions: 'With full glass of water after food',
  },
  {
    name: 'Ibuprofen',
    genericName: 'Ibuprofen',
    category: 'NSAID Analgesic',
    defaultStrength: '400 mg',
    defaultDosage: '1 tablet',
    defaultRoute: 'Oral',
    defaultFrequency: '1-0-1 (Twice daily)',
    defaultDuration: '3 days',
    defaultQuantity: '6',
    defaultInstructions: 'After meals',
  },
  {
    name: 'Aceclofenac + Paracetamol',
    genericName: 'Aceclofenac 100mg + Paracetamol 325mg',
    category: 'Analgesic / Anti-inflammatory',
    defaultStrength: '100mg / 325mg',
    defaultDosage: '1 tablet',
    defaultRoute: 'Oral',
    defaultFrequency: '1-0-1 (Twice daily)',
    defaultDuration: '3 days',
    defaultQuantity: '6',
    defaultInstructions: 'After meals',
  },
  {
    name: 'Paracetamol',
    genericName: 'Paracetamol (Acetaminophen)',
    category: 'Analgesic / Antipyretic',
    defaultStrength: '650 mg',
    defaultDosage: '1 tablet',
    defaultRoute: 'Oral',
    defaultFrequency: 'SOS (When needed)',
    defaultDuration: '3 days',
    defaultQuantity: '6',
    defaultInstructions: 'Max 3-4 doses in 24h',
  },
  {
    name: 'Ketorolac Tromethamine',
    genericName: 'Ketorolac',
    category: 'NSAID (Short-term severe dental pain)',
    defaultStrength: '10 mg',
    defaultDosage: '1 tablet',
    defaultRoute: 'Oral',
    defaultFrequency: '1-0-1 (Twice daily)',
    defaultDuration: '3 days',
    defaultQuantity: '6',
    defaultInstructions: 'After food; short-term use only',
  },
  {
    name: 'Pantoprazole',
    genericName: 'Pantoprazole',
    category: 'Proton Pump Inhibitor (Gastroprotective)',
    defaultStrength: '40 mg',
    defaultDosage: '1 tablet',
    defaultRoute: 'Oral',
    defaultFrequency: '1-0-0 (Once morning)',
    defaultDuration: '5 days',
    defaultQuantity: '5',
    defaultInstructions: 'Before breakfast',
  },
  {
    name: 'Chlorhexidine Gluconate 0.2% Mouthwash',
    genericName: 'Chlorhexidine Gluconate 0.2%',
    category: 'Antiseptic Mouthrinse',
    defaultStrength: '0.2% w/v',
    defaultDosage: '10 ml',
    defaultRoute: 'Mouthwash / Rinse',
    defaultFrequency: '1-0-1 (Twice daily)',
    defaultDuration: '7 days',
    defaultQuantity: '1 bottle',
    defaultInstructions: 'Swish for 30s and spit; do not swallow',
  },
  {
    name: 'Choline Salicylate + Lidocaine Gel',
    genericName: 'Choline Salicylate / Lidocaine Topical',
    category: 'Topical Oral Analgesic Gel',
    defaultStrength: '8.7% / 2%',
    defaultDosage: 'Pea-sized',
    defaultRoute: 'Topical / Gel',
    defaultFrequency: '1-1-1 (Thrice daily)',
    defaultDuration: '5 days',
    defaultQuantity: '1 tube',
    defaultInstructions: 'Apply gently on affected mucosa before meals',
  },
];

function normalizeMedToken(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/^(tab\.?|cap\.?|syp\.?|inj\.?|gel\.?)\s+/i, '')
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim();
}

export function runLocalMedicationSafetyChecks(params: {
  patientAge?: string;
  medicalHistory?: string;
  knownAllergies?: string;
  currentMedicines: PrescriptionMedicine[];
  candidateMedicines?: string[];
}): AiSafetyWarning[] {
  const warnings: AiSafetyWarning[] = [];

  const parsedAge = Number(params.patientAge);
  if (!params.patientAge?.trim() || Number.isNaN(parsedAge) || parsedAge <= 0) {
    warnings.push({
      severity: 'warning',
      title: 'Patient Age Missing or Unverified',
      detail:
        'Patient age is required to verify pediatric, adult, or geriatric dosing limits before prescribing.',
      missingInfoNotice: 'Update Patient Age in Patient Profile or verify with the patient.',
    });
  } else if (parsedAge < 12) {
    warnings.push({
      severity: 'warning',
      title: `Pediatric Patient (Age ${parsedAge})`,
      detail:
        'Pediatric weight-based dosing and contraindications (e.g., tetracyclines, aspirin, ketorolac) must be verified by the dentist.',
    });
  } else if (parsedAge >= 65) {
    warnings.push({
      severity: 'info',
      title: `Older Adult Patient (Age ${parsedAge})`,
      detail:
        'Review renal/hepatic function and concurrent systemic medications when selecting NSAIDs or systemic antibiotics.',
    });
  }

  const combinedHistory = `${params.medicalHistory || ''} ${params.knownAllergies || ''}`.trim();
  if (!combinedHistory) {
    warnings.push({
      severity: 'warning',
      title: 'Allergy & Medical History Not Recorded',
      detail:
        'No allergies or medical conditions are documented in the patient record. Confirm drug allergies (especially penicillins, NSAIDs, sulfa, local anesthetics), pregnancy/lactation, and systemic conditions prior to prescribing.',
      missingInfoNotice: 'Confirm allergies verbally and update patient chart.',
    });
  }

  const allActiveMedNames = [
    ...params.currentMedicines.map((m) => m.name).filter((n) => n.trim().length > 0),
    ...(params.candidateMedicines || []).filter((n) => n.trim().length > 0),
  ];

  // Duplicate check within current prescription list
  const seen = new Map<string, string>();
  const currentNames = params.currentMedicines
    .map((m) => m.name.trim())
    .filter(Boolean);
  for (const name of currentNames) {
    const norm = normalizeMedToken(name);
    if (!norm) continue;
    if (seen.has(norm)) {
      warnings.push({
        severity: 'critical',
        title: `Duplicate Medicine in Prescription: ${name}`,
        detail: `"${name}" appears multiple times in the prescription medication table. Review and remove duplicates before finalizing.`,
      });
    } else {
      seen.set(norm, name);
    }
  }

  // Known allergy keyword cross-check (basic local safeguard — never exhaustive)
  const lowerHistory = combinedHistory.toLowerCase();
  const medJoined = allActiveMedNames.join(' | ').toLowerCase();

  if (
    /(penicillin|amoxicillin|augmentin|ampicillin|beta[- ]?lactam)/i.test(lowerHistory) &&
    /(amoxicillin|ampicillin|penicillin|augmentin|clavulan)/i.test(medJoined)
  ) {
    warnings.push({
      severity: 'critical',
      title: 'Potential Penicillin / Beta-Lactam Allergy Conflict',
      detail:
        'Recorded medical history or allergy field mentions penicillin/amoxicillin sensitivity, while a beta-lactam antibiotic is present in the draft or suggestions.',
    });
  }

  if (
    /(nsaid|ibuprofen|aspirin|diclofenac|aceclofenac|ketorolac|sulfa|ulcer|gastritis|renal|kidney)/i.test(
      lowerHistory
    ) &&
    /(ibuprofen|diclofenac|aceclofenac|ketorolac|naproxen|piroxicam)/i.test(medJoined)
  ) {
    warnings.push({
      severity: 'critical',
      title: 'Potential NSAID Allergy / GI / Renal Precaution',
      detail:
        'Recorded history or allergy mentions NSAID sensitivity, gastric ulcer, or renal condition. Verify NSAID safety before prescribing.',
    });
  }

  if (
    /(pregnan|lactat|breastfeed)/i.test(lowerHistory) &&
    allActiveMedNames.length > 0
  ) {
    warnings.push({
      severity: 'critical',
      title: 'Pregnancy / Lactation Precaution Recorded',
      detail:
        'Patient history indicates pregnancy or lactation. Confirm category safety for every analgesic, antibiotic, and mouthrinse before issuing prescription.',
    });
  }

  if (
    /(warfarin|anticoagulant|blood thinner|clopidogrel|apixaban|bleeding)/i.test(lowerHistory) &&
    /(ibuprofen|diclofenac|aceclofenac|ketorolac|metronidazole|aspirin)/i.test(medJoined)
  ) {
    warnings.push({
      severity: 'critical',
      title: 'Anticoagulant / Bleeding Interaction Risk',
      detail:
        'Recorded history references blood thinners/bleeding risk. NSAIDs and metronidazole may interact significantly — verify with treating physician if needed.',
    });
  }

  return warnings;
}

export function isDuplicateMedicineName(
  candidateName: string,
  existingMedicines: PrescriptionMedicine[]
): boolean {
  const normCandidate = normalizeMedToken(candidateName);
  if (!normCandidate) return false;
  return existingMedicines.some((m) => {
    const normExisting = normalizeMedToken(m.name);
    return (
      normExisting === normCandidate ||
      (normExisting.length >= 5 &&
        normCandidate.length >= 5 &&
        (normExisting.includes(normCandidate) || normCandidate.includes(normExisting)))
    );
  });
}
