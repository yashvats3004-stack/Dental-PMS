import type { AiSafetyWarning, PrescriptionMedicine } from '../types/pms';

export type FoodInstructionOption =
  | 'Before Food'
  | 'After Food'
  | 'With Food'
  | 'Empty Stomach'
  | 'Not Applicable'
  | 'As directed'
  | '';

export type RxStatus = 'Rx' | 'Controlled' | 'OTC';

export interface ManualMedicineReference {
  /** Complete display text saved into prescription (Brand/Generic + Strength + Dosage Form) */
  name: string;
  /** Optional brand name if branded Indian formulation */
  brandName?: string;
  /** Exact active ingredient composition + strength */
  genericName: string;
  /** Canonical lowercase active ingredients for cross-brand duplicate ingredient checks */
  activeIngredients: string[];
  category: string;
  defaultStrength: string;
  dosageForm: string;
  defaultRoute: string;
  /** Clearly separates paediatric oral suspensions/syrups from adult tablets/capsules */
  isPediatric?: boolean;
  /** Prescription / controlled classification */
  rxStatus: RxStatus;
  /** Optional extra searchable aliases */
  brandAliases?: string[];
  /** Kept optional for backwards compatibility — NEVER auto-populated into dose/frequency */
  defaultDosage?: string;
  defaultFrequency?: string;
  defaultFood?: FoodInstructionOption;
  defaultDuration?: string;
  defaultQuantity?: string;
  defaultInstructions?: string;
}

/**
 * Verified Indian Dental Medicine Catalogue (Search & Prescription-Entry Aid Only)
 * - Compositions checked against recognized Indian pharmaceutical references.
 * - Distinct brand entries are NOT treated as interchangeable without active-ingredient review.
 * - NO automatic doses or frequencies are prescribed or populated.
 */
export const DENTAL_MANUAL_FORMULARY: ManualMedicineReference[] = [
  // =========================================================================
  // A. ANTIBIOTICS — PENICILLINS & BETA-LACTAMASE INHIBITORS (Adult)
  // =========================================================================
  {
    name: 'Amoxicillin 500 mg Capsule',
    genericName: 'Amoxicillin 500 mg',
    activeIngredients: ['amoxicillin'],
    category: 'Antibiotics – Penicillin',
    defaultStrength: '500 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
    brandAliases: ['amoxycillin'],
  },
  {
    name: 'Amoxicillin 250 mg Capsule',
    genericName: 'Amoxicillin 250 mg',
    activeIngredients: ['amoxicillin'],
    category: 'Antibiotics – Penicillin',
    defaultStrength: '250 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
    brandAliases: ['amoxycillin'],
  },
  {
    name: 'Mox 500 mg Capsule',
    brandName: 'Mox 500',
    genericName: 'Amoxicillin 500 mg',
    activeIngredients: ['amoxicillin'],
    category: 'Antibiotics – Penicillin',
    defaultStrength: '500 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Mox 250 mg Capsule',
    brandName: 'Mox 250',
    genericName: 'Amoxicillin 250 mg',
    activeIngredients: ['amoxicillin'],
    category: 'Antibiotics – Penicillin',
    defaultStrength: '250 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Novamox 500 mg Capsule',
    brandName: 'Novamox 500',
    genericName: 'Amoxicillin 500 mg',
    activeIngredients: ['amoxicillin'],
    category: 'Antibiotics – Penicillin',
    defaultStrength: '500 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg Tablet',
    genericName: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Antibiotics – Penicillin + BLI',
    defaultStrength: '625 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
    brandAliases: ['co-amoxiclav', 'amoxiclav'],
  },
  {
    name: 'Augmentin 625 Duo Tablet',
    brandName: 'Augmentin 625 Duo',
    genericName: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Antibiotics – Penicillin + BLI',
    defaultStrength: '625 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
    brandAliases: ['amoxiclav', 'co-amoxiclav'],
  },
  {
    name: 'Augmentin 375 Tablet',
    brandName: 'Augmentin 375',
    genericName: 'Amoxicillin 250 mg + Clavulanic Acid 125 mg',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Antibiotics – Penicillin + BLI',
    defaultStrength: '375 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Augmentin 1000 Duo Tablet',
    brandName: 'Augmentin 1000 Duo',
    genericName: 'Amoxicillin 875 mg + Clavulanic Acid 125 mg',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Antibiotics – Penicillin + BLI',
    defaultStrength: '1000 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Moxikind-CV 625 Tablet',
    brandName: 'Moxikind-CV 625',
    genericName: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Antibiotics – Penicillin + BLI',
    defaultStrength: '625 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Moxikind-CV 375 Tablet',
    brandName: 'Moxikind-CV 375',
    genericName: 'Amoxicillin 250 mg + Clavulanic Acid 125 mg',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Antibiotics – Penicillin + BLI',
    defaultStrength: '375 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Clavam 625 Tablet',
    brandName: 'Clavam 625',
    genericName: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Antibiotics – Penicillin + BLI',
    defaultStrength: '625 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
    brandAliases: ['clavum'],
  },
  {
    name: 'Clavam 375 Tablet',
    brandName: 'Clavam 375',
    genericName: 'Amoxicillin 250 mg + Clavulanic Acid 125 mg',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Antibiotics – Penicillin + BLI',
    defaultStrength: '375 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
    brandAliases: ['clavum'],
  },

  // =========================================================================
  // A. ANTIBIOTICS — CEPHALOSPORINS (Adult)
  // =========================================================================
  {
    name: 'Cefixime 200 mg Tablet',
    genericName: 'Cefixime 200 mg',
    activeIngredients: ['cefixime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '200 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Zifi 200 Tablet',
    brandName: 'Zifi 200',
    genericName: 'Cefixime 200 mg',
    activeIngredients: ['cefixime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '200 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Zifi 100 DT Dispersible Tablet',
    brandName: 'Zifi 100 DT',
    genericName: 'Cefixime 100 mg',
    activeIngredients: ['cefixime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '100 mg',
    dosageForm: 'DT',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Taxim-O 200 Tablet',
    brandName: 'Taxim-O 200',
    genericName: 'Cefixime 200 mg',
    activeIngredients: ['cefixime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '200 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Cefuroxime Axetil 500 mg Tablet',
    genericName: 'Cefuroxime Axetil 500 mg',
    activeIngredients: ['cefuroxime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Ceftum 500 Tablet',
    brandName: 'Ceftum 500',
    genericName: 'Cefuroxime Axetil 500 mg',
    activeIngredients: ['cefuroxime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Ceftum 250 Tablet',
    brandName: 'Ceftum 250',
    genericName: 'Cefuroxime Axetil 250 mg',
    activeIngredients: ['cefuroxime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '250 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Cefpodoxime Proxetil 200 mg Tablet',
    genericName: 'Cefpodoxime Proxetil 200 mg',
    activeIngredients: ['cefpodoxime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '200 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Gudcef 200 Tablet',
    brandName: 'Gudcef 200',
    genericName: 'Cefpodoxime Proxetil 200 mg',
    activeIngredients: ['cefpodoxime'],
    category: 'Antibiotics – Cephalosporin',
    defaultStrength: '200 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },

  // =========================================================================
  // A. ANTIBIOTICS — MACROLIDES, NITROIMIDAZOLES, LINCOSAMIDES & OTHERS
  // =========================================================================
  {
    name: 'Azithromycin 500 mg Tablet',
    genericName: 'Azithromycin 500 mg',
    activeIngredients: ['azithromycin'],
    category: 'Antibiotics – Macrolide',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Azithromycin 250 mg Tablet',
    genericName: 'Azithromycin 250 mg',
    activeIngredients: ['azithromycin'],
    category: 'Antibiotics – Macrolide',
    defaultStrength: '250 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Azee 500 Tablet',
    brandName: 'Azee 500',
    genericName: 'Azithromycin 500 mg',
    activeIngredients: ['azithromycin'],
    category: 'Antibiotics – Macrolide',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Azee 250 Tablet',
    brandName: 'Azee 250',
    genericName: 'Azithromycin 250 mg',
    activeIngredients: ['azithromycin'],
    category: 'Antibiotics – Macrolide',
    defaultStrength: '250 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Azithral 500 Tablet',
    brandName: 'Azithral 500',
    genericName: 'Azithromycin 500 mg',
    activeIngredients: ['azithromycin'],
    category: 'Antibiotics – Macrolide',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Metronidazole 400 mg Tablet',
    genericName: 'Metronidazole 400 mg',
    activeIngredients: ['metronidazole'],
    category: 'Antibiotics – Nitroimidazole',
    defaultStrength: '400 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Metronidazole 200 mg Tablet',
    genericName: 'Metronidazole 200 mg',
    activeIngredients: ['metronidazole'],
    category: 'Antibiotics – Nitroimidazole',
    defaultStrength: '200 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Flagyl 400 Tablet',
    brandName: 'Flagyl 400',
    genericName: 'Metronidazole 400 mg',
    activeIngredients: ['metronidazole'],
    category: 'Antibiotics – Nitroimidazole',
    defaultStrength: '400 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Metrogyl 400 Tablet',
    brandName: 'Metrogyl 400',
    genericName: 'Metronidazole 400 mg',
    activeIngredients: ['metronidazole'],
    category: 'Antibiotics – Nitroimidazole',
    defaultStrength: '400 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Ornidazole 500 mg Tablet',
    genericName: 'Ornidazole 500 mg',
    activeIngredients: ['ornidazole'],
    category: 'Antibiotics – Nitroimidazole',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Ofloxacin 200 mg + Ornidazole 500 mg Tablet',
    genericName: 'Ofloxacin 200 mg + Ornidazole 500 mg',
    activeIngredients: ['ofloxacin', 'ornidazole'],
    category: 'Antibiotics – Fluoroquinolone + Nitroimidazole',
    defaultStrength: '200/500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Ornof Tablet',
    brandName: 'Ornof',
    genericName: 'Ofloxacin 200 mg + Ornidazole 500 mg',
    activeIngredients: ['ofloxacin', 'ornidazole'],
    category: 'Antibiotics – Fluoroquinolone + Nitroimidazole',
    defaultStrength: '200/500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'O2 Tablet',
    brandName: 'O2',
    genericName: 'Ofloxacin 200 mg + Ornidazole 500 mg',
    activeIngredients: ['ofloxacin', 'ornidazole'],
    category: 'Antibiotics – Fluoroquinolone + Nitroimidazole',
    defaultStrength: '200/500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Clindamycin 300 mg Capsule',
    genericName: 'Clindamycin 300 mg',
    activeIngredients: ['clindamycin'],
    category: 'Antibiotics – Lincosamide',
    defaultStrength: '300 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Dalacin C 300 Capsule',
    brandName: 'Dalacin C 300',
    genericName: 'Clindamycin 300 mg',
    activeIngredients: ['clindamycin'],
    category: 'Antibiotics – Lincosamide',
    defaultStrength: '300 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Dalacin C 150 Capsule',
    brandName: 'Dalacin C 150',
    genericName: 'Clindamycin 150 mg',
    activeIngredients: ['clindamycin'],
    category: 'Antibiotics – Lincosamide',
    defaultStrength: '150 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Doxycycline 100 mg Capsule',
    genericName: 'Doxycycline 100 mg',
    activeIngredients: ['doxycycline'],
    category: 'Antibiotics – Tetracycline',
    defaultStrength: '100 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },

  // =========================================================================
  // B. ANALGESICS & PAINKILLERS (Adult)
  // =========================================================================
  {
    name: 'Ibuprofen 400 mg Tablet',
    genericName: 'Ibuprofen 400 mg',
    activeIngredients: ['ibuprofen'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '400 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'OTC',
  },
  {
    name: 'Ibuprofen 200 mg Tablet',
    genericName: 'Ibuprofen 200 mg',
    activeIngredients: ['ibuprofen'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '200 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'OTC',
  },
  {
    name: 'Brufen 400 Tablet',
    brandName: 'Brufen 400',
    genericName: 'Ibuprofen 400 mg',
    activeIngredients: ['ibuprofen'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '400 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'OTC',
  },
  {
    name: 'Paracetamol 500 mg Tablet',
    genericName: 'Paracetamol 500 mg',
    activeIngredients: ['paracetamol'],
    category: 'Analgesics / Antipyretic',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'OTC',
    brandAliases: ['acetaminophen'],
  },
  {
    name: 'Paracetamol 650 mg Tablet',
    genericName: 'Paracetamol 650 mg',
    activeIngredients: ['paracetamol'],
    category: 'Analgesics / Antipyretic',
    defaultStrength: '650 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'OTC',
    brandAliases: ['acetaminophen'],
  },
  {
    name: 'Dolo 650 Tablet',
    brandName: 'Dolo 650',
    genericName: 'Paracetamol 650 mg',
    activeIngredients: ['paracetamol'],
    category: 'Analgesics / Antipyretic',
    defaultStrength: '650 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'OTC',
  },
  {
    name: 'Calpol 500 Tablet',
    brandName: 'Calpol 500',
    genericName: 'Paracetamol 500 mg',
    activeIngredients: ['paracetamol'],
    category: 'Analgesics / Antipyretic',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'OTC',
  },
  {
    name: 'Ibuprofen 400 mg + Paracetamol 325 mg Tablet',
    genericName: 'Ibuprofen 400 mg + Paracetamol 325 mg',
    activeIngredients: ['ibuprofen', 'paracetamol'],
    category: 'Analgesics / Combination',
    defaultStrength: '400/325 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Combiflam Tablet',
    brandName: 'Combiflam',
    genericName: 'Ibuprofen 400 mg + Paracetamol 325 mg',
    activeIngredients: ['ibuprofen', 'paracetamol'],
    category: 'Analgesics / Combination',
    defaultStrength: '400/325 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Diclofenac Sodium 50 mg Tablet',
    genericName: 'Diclofenac Sodium 50 mg',
    activeIngredients: ['diclofenac'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '50 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Voveran 50 GE Tablet',
    brandName: 'Voveran 50 GE',
    genericName: 'Diclofenac Sodium 50 mg',
    activeIngredients: ['diclofenac'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '50 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Voveran SR 100 Tablet',
    brandName: 'Voveran SR 100',
    genericName: 'Diclofenac Sodium 100 mg (Sustained Release)',
    activeIngredients: ['diclofenac'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '100 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Diclofenac Potassium 50 mg + Paracetamol 325 mg Tablet',
    genericName: 'Diclofenac Potassium 50 mg + Paracetamol 325 mg',
    activeIngredients: ['diclofenac', 'paracetamol'],
    category: 'Analgesics / Combination',
    defaultStrength: '50/325 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Enzoflam Tablet',
    brandName: 'Enzoflam',
    genericName: 'Diclofenac Potassium 50 mg + Paracetamol 325 mg + Serratiopeptidase 15 mg',
    activeIngredients: ['diclofenac', 'paracetamol', 'serratiopeptidase'],
    category: 'Analgesics / Combination',
    defaultStrength: '50/325/15 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Aceclofenac 100 mg Tablet',
    genericName: 'Aceclofenac 100 mg',
    activeIngredients: ['aceclofenac'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '100 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Zerodol 100 Tablet',
    brandName: 'Zerodol 100',
    genericName: 'Aceclofenac 100 mg',
    activeIngredients: ['aceclofenac'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '100 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Aceclofenac 100 mg + Paracetamol 325 mg Tablet',
    genericName: 'Aceclofenac 100 mg + Paracetamol 325 mg',
    activeIngredients: ['aceclofenac', 'paracetamol'],
    category: 'Analgesics / Combination',
    defaultStrength: '100/325 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Zerodol-P Tablet',
    brandName: 'Zerodol-P',
    genericName: 'Aceclofenac 100 mg + Paracetamol 325 mg',
    activeIngredients: ['aceclofenac', 'paracetamol'],
    category: 'Analgesics / Combination',
    defaultStrength: '100/325 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Zerodol-SP Tablet',
    brandName: 'Zerodol-SP',
    genericName: 'Aceclofenac 100 mg + Paracetamol 325 mg + Serratiopeptidase 15 mg',
    activeIngredients: ['aceclofenac', 'paracetamol', 'serratiopeptidase'],
    category: 'Analgesics / Combination',
    defaultStrength: '100/325/15 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Ketorolac Tromethamine 10 mg Dispersible Tablet',
    genericName: 'Ketorolac Tromethamine 10 mg',
    activeIngredients: ['ketorolac'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '10 mg',
    dosageForm: 'Dispersible Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Ketorol DT 10 mg Tablet',
    brandName: 'Ketorol DT',
    genericName: 'Ketorolac Tromethamine 10 mg',
    activeIngredients: ['ketorolac'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '10 mg',
    dosageForm: 'DT',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Ultracet Tablet',
    brandName: 'Ultracet',
    genericName: 'Tramadol Hydrochloride 37.5 mg + Paracetamol 325 mg',
    activeIngredients: ['tramadol', 'paracetamol'],
    category: 'Analgesics / Opioid Combination',
    defaultStrength: '37.5/325 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Controlled',
  },
  {
    name: 'Tramadol 50 mg Capsule',
    genericName: 'Tramadol Hydrochloride 50 mg',
    activeIngredients: ['tramadol'],
    category: 'Analgesics / Opioid',
    defaultStrength: '50 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Controlled',
  },
  {
    name: 'Naproxen 500 mg Tablet',
    genericName: 'Naproxen 500 mg',
    activeIngredients: ['naproxen'],
    category: 'Analgesics / NSAIDs',
    defaultStrength: '500 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },

  // =========================================================================
  // C. ANTI-INFLAMMATORY MEDICINES & CORTICOSTEROIDS (Prescription Only)
  // =========================================================================
  {
    name: 'Prednisolone 10 mg Tablet',
    genericName: 'Prednisolone 10 mg',
    activeIngredients: ['prednisolone'],
    category: 'Corticosteroids',
    defaultStrength: '10 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Prednisolone 5 mg Tablet',
    genericName: 'Prednisolone 5 mg',
    activeIngredients: ['prednisolone'],
    category: 'Corticosteroids',
    defaultStrength: '5 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Wysolone 10 Tablet',
    brandName: 'Wysolone 10',
    genericName: 'Prednisolone 10 mg',
    activeIngredients: ['prednisolone'],
    category: 'Corticosteroids',
    defaultStrength: '10 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Wysolone 20 Tablet',
    brandName: 'Wysolone 20',
    genericName: 'Prednisolone 20 mg',
    activeIngredients: ['prednisolone'],
    category: 'Corticosteroids',
    defaultStrength: '20 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Methylprednisolone 4 mg Tablet',
    genericName: 'Methylprednisolone 4 mg',
    activeIngredients: ['methylprednisolone'],
    category: 'Corticosteroids',
    defaultStrength: '4 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Medrol 4 Tablet',
    brandName: 'Medrol 4',
    genericName: 'Methylprednisolone 4 mg',
    activeIngredients: ['methylprednisolone'],
    category: 'Corticosteroids',
    defaultStrength: '4 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Dexamethasone 0.5 mg Tablet',
    genericName: 'Dexamethasone 0.5 mg',
    activeIngredients: ['dexamethasone'],
    category: 'Corticosteroids',
    defaultStrength: '0.5 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Dexona 0.5 Tablet',
    brandName: 'Dexona',
    genericName: 'Dexamethasone 0.5 mg',
    activeIngredients: ['dexamethasone'],
    category: 'Corticosteroids',
    defaultStrength: '0.5 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Dexamethasone 4 mg/ml Injection',
    genericName: 'Dexamethasone Sodium Phosphate 4 mg/ml',
    activeIngredients: ['dexamethasone'],
    category: 'Corticosteroids',
    defaultStrength: '4 mg/ml',
    dosageForm: 'Injection',
    defaultRoute: 'IM / IV',
    rxStatus: 'Rx',
  },

  // =========================================================================
  // D. GASTRIC PROTECTION / ACID-RELATED MEDICINES
  // =========================================================================
  {
    name: 'Pantoprazole 40 mg Tablet',
    genericName: 'Pantoprazole 40 mg',
    activeIngredients: ['pantoprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '40 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Pantocid 40 Tablet',
    brandName: 'Pantocid 40',
    genericName: 'Pantoprazole 40 mg',
    activeIngredients: ['pantoprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '40 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Pantoprazole 40 mg + Domperidone 30 mg Capsule',
    genericName: 'Pantoprazole 40 mg + Domperidone 30 mg (SR)',
    activeIngredients: ['pantoprazole', 'domperidone'],
    category: 'Gastric Protection / PPI + Prokinetic',
    defaultStrength: '40/30 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Pantop DSR Capsule',
    brandName: 'Pantop DSR',
    genericName: 'Pantoprazole 40 mg + Domperidone 30 mg (SR)',
    activeIngredients: ['pantoprazole', 'domperidone'],
    category: 'Gastric Protection / PPI + Prokinetic',
    defaultStrength: '40/30 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Pan-D Capsule',
    brandName: 'Pan-D',
    genericName: 'Pantoprazole 40 mg + Domperidone 30 mg (SR)',
    activeIngredients: ['pantoprazole', 'domperidone'],
    category: 'Gastric Protection / PPI + Prokinetic',
    defaultStrength: '40/30 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Rabeprazole 20 mg Tablet',
    genericName: 'Rabeprazole 20 mg',
    activeIngredients: ['rabeprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '20 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Razo 20 Tablet',
    brandName: 'Razo 20',
    genericName: 'Rabeprazole 20 mg',
    activeIngredients: ['rabeprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '20 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Rablet 20 Tablet',
    brandName: 'Rablet 20',
    genericName: 'Rabeprazole 20 mg',
    activeIngredients: ['rabeprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '20 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Omeprazole 20 mg Capsule',
    genericName: 'Omeprazole 20 mg',
    activeIngredients: ['omeprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '20 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Omez 20 Capsule',
    brandName: 'Omez 20',
    genericName: 'Omeprazole 20 mg',
    activeIngredients: ['omeprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '20 mg',
    dosageForm: 'Capsule',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Esomeprazole 40 mg Tablet',
    genericName: 'Esomeprazole 40 mg',
    activeIngredients: ['esomeprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '40 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },
  {
    name: 'Nexpro 40 Tablet',
    brandName: 'Nexpro 40',
    genericName: 'Esomeprazole 40 mg',
    activeIngredients: ['esomeprazole'],
    category: 'Gastric Protection / PPI',
    defaultStrength: '40 mg',
    dosageForm: 'Tablet',
    defaultRoute: 'Oral',
    rxStatus: 'Rx',
  },

  // =========================================================================
  // E. OTHER COMMON DENTAL MEDICINES (Mouthwashes, Gels, Antifungals, Care)
  // =========================================================================
  {
    name: 'Chlorhexidine Gluconate 0.2% Mouthwash',
    genericName: 'Chlorhexidine Gluconate 0.2% w/v',
    activeIngredients: ['chlorhexidine'],
    category: 'Antiseptic / Mouthwash',
    defaultStrength: '0.2%',
    dosageForm: 'Mouthwash',
    defaultRoute: 'Topical Rinse',
    rxStatus: 'OTC',
  },
  {
    name: 'Hexidine 0.2% Mouthwash',
    brandName: 'Hexidine',
    genericName: 'Chlorhexidine Gluconate 0.2% w/v',
    activeIngredients: ['chlorhexidine'],
    category: 'Antiseptic / Mouthwash',
    defaultStrength: '0.2%',
    dosageForm: 'Mouthwash',
    defaultRoute: 'Topical Rinse',
    rxStatus: 'OTC',
  },
  {
    name: 'Clohex 0.2% Mouthwash',
    brandName: 'Clohex',
    genericName: 'Chlorhexidine Gluconate 0.2% w/v',
    activeIngredients: ['chlorhexidine'],
    category: 'Antiseptic / Mouthwash',
    defaultStrength: '0.2%',
    dosageForm: 'Mouthwash',
    defaultRoute: 'Topical Rinse',
    rxStatus: 'OTC',
  },
  {
    name: 'Povidone-Iodine 2% Gargle',
    genericName: 'Povidone-Iodine 2% w/v',
    activeIngredients: ['povidone-iodine'],
    category: 'Antiseptic / Mouthwash',
    defaultStrength: '2%',
    dosageForm: 'Mouthwash',
    defaultRoute: 'Topical Gargle',
    rxStatus: 'OTC',
  },
  {
    name: 'Betadine 2% Gargle',
    brandName: 'Betadine',
    genericName: 'Povidone-Iodine 2% w/v',
    activeIngredients: ['povidone-iodine'],
    category: 'Antiseptic / Mouthwash',
    defaultStrength: '2%',
    dosageForm: 'Mouthwash',
    defaultRoute: 'Topical Gargle',
    rxStatus: 'OTC',
  },
  {
    name: 'Benzydamine 0.15% Mouthwash',
    genericName: 'Benzydamine Hydrochloride 0.15% w/v',
    activeIngredients: ['benzydamine'],
    category: 'Anti-inflammatory Oral Rinse',
    defaultStrength: '0.15%',
    dosageForm: 'Mouthwash',
    defaultRoute: 'Topical Rinse',
    rxStatus: 'Rx',
    brandAliases: ['tantum'],
  },
  {
    name: 'Metrogyl DG Gel',
    brandName: 'Metrogyl DG',
    genericName: 'Metronidazole 1% + Chlorhexidine Gluconate 0.25%',
    activeIngredients: ['metronidazole', 'chlorhexidine'],
    category: 'Topical Dental Gel',
    defaultStrength: '1%/0.25%',
    dosageForm: 'Gel',
    defaultRoute: 'Topical',
    rxStatus: 'Rx',
  },
  {
    name: 'Hexigel Dental Gel',
    brandName: 'Hexigel',
    genericName: 'Chlorhexidine Gluconate 1% w/w',
    activeIngredients: ['chlorhexidine'],
    category: 'Topical Dental Gel',
    defaultStrength: '1%',
    dosageForm: 'Gel',
    defaultRoute: 'Topical',
    rxStatus: 'OTC',
  },
  {
    name: 'Choline Salicylate + Lidocaine Oral Gel',
    genericName: 'Choline Salicylate 8.7% + Lidocaine 2%',
    activeIngredients: ['choline salicylate', 'lidocaine'],
    category: 'Topical Oral Gel',
    defaultStrength: '8.7%/2%',
    dosageForm: 'Gel',
    defaultRoute: 'Topical',
    rxStatus: 'Rx',
    brandAliases: ['zytee', 'orasep', 'dologel'],
  },
  {
    name: 'Triamcinolone Acetonide 0.1% Oral Paste',
    genericName: 'Triamcinolone Acetonide 0.1%',
    activeIngredients: ['triamcinolone'],
    category: 'Corticosteroids – Topical',
    defaultStrength: '0.1%',
    dosageForm: 'Cream',
    defaultRoute: 'Topical',
    rxStatus: 'Rx',
    brandAliases: ['kenacort'],
  },
  {
    name: 'Clotrimazole 1% Mouth Paint',
    genericName: 'Clotrimazole 1% w/v',
    activeIngredients: ['clotrimazole'],
    category: 'Antifungal',
    defaultStrength: '1%',
    dosageForm: 'Syrup',
    defaultRoute: 'Topical Paint',
    rxStatus: 'Rx',
    brandAliases: ['candid mouth paint'],
  },
  {
    name: 'Potassium Nitrate 5% Desensitizing Paste',
    genericName: 'Potassium Nitrate 5% w/w',
    activeIngredients: ['potassium nitrate'],
    category: 'Oral Care',
    defaultStrength: '5%',
    dosageForm: 'Cream',
    defaultRoute: 'Topical',
    rxStatus: 'OTC',
    brandAliases: ['sensodyne'],
  },

  // =========================================================================
  // F. PAEDIATRIC FORMULATIONS (Syrups / Oral Suspensions — NO auto-doses)
  // =========================================================================
  {
    name: 'Amoxicillin 125 mg/5 ml Oral Suspension',
    genericName: 'Amoxicillin 125 mg per 5 ml',
    activeIngredients: ['amoxicillin'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '125 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Amoxicillin 250 mg/5 ml Oral Suspension',
    genericName: 'Amoxicillin 250 mg per 5 ml',
    activeIngredients: ['amoxicillin'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '250 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Mox 250 mg/5 ml Syrup',
    brandName: 'Mox 250',
    genericName: 'Amoxicillin 250 mg per 5 ml',
    activeIngredients: ['amoxicillin'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '250 mg/5 ml',
    dosageForm: 'Syrup',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Augmentin Duo 228.5 mg/5 ml Oral Suspension',
    brandName: 'Augmentin Duo',
    genericName: 'Amoxicillin 200 mg + Clavulanic Acid 28.5 mg per 5 ml',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '228.5 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Augmentin DDS 457 mg/5 ml Oral Suspension',
    brandName: 'Augmentin DDS',
    genericName: 'Amoxicillin 400 mg + Clavulanic Acid 57 mg per 5 ml',
    activeIngredients: ['amoxicillin', 'clavulanic acid'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '457 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Cefixime 100 mg/5 ml Oral Suspension',
    genericName: 'Cefixime 100 mg per 5 ml',
    activeIngredients: ['cefixime'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '100 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Zifi 100 DS Oral Suspension',
    brandName: 'Zifi 100 DS',
    genericName: 'Cefixime 100 mg per 5 ml',
    activeIngredients: ['cefixime'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '100 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Azithromycin 200 mg/5 ml Oral Suspension',
    genericName: 'Azithromycin 200 mg per 5 ml',
    activeIngredients: ['azithromycin'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '200 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Azee 200 XL Oral Suspension',
    brandName: 'Azee 200 XL',
    genericName: 'Azithromycin 200 mg per 5 ml',
    activeIngredients: ['azithromycin'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '200 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Metronidazole 200 mg/5 ml Oral Suspension',
    genericName: 'Metronidazole 200 mg per 5 ml',
    activeIngredients: ['metronidazole'],
    category: 'Paediatric – Antibiotic',
    defaultStrength: '200 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
  {
    name: 'Paracetamol 120 mg/5 ml Oral Suspension',
    genericName: 'Paracetamol 120 mg per 5 ml',
    activeIngredients: ['paracetamol'],
    category: 'Paediatric – Analgesic',
    defaultStrength: '120 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'OTC',
  },
  {
    name: 'Calpol 250 mg/5 ml Oral Suspension',
    brandName: 'Calpol 250',
    genericName: 'Paracetamol 250 mg per 5 ml',
    activeIngredients: ['paracetamol'],
    category: 'Paediatric – Analgesic',
    defaultStrength: '250 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'OTC',
  },
  {
    name: 'Ibuprofen 100 mg/5 ml Oral Suspension',
    genericName: 'Ibuprofen 100 mg per 5 ml',
    activeIngredients: ['ibuprofen'],
    category: 'Paediatric – Analgesic',
    defaultStrength: '100 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'OTC',
  },
  {
    name: 'Ibugesic Plus Oral Suspension',
    brandName: 'Ibugesic Plus',
    genericName: 'Ibuprofen 100 mg + Paracetamol 162.5 mg per 5 ml',
    activeIngredients: ['ibuprofen', 'paracetamol'],
    category: 'Paediatric – Analgesic',
    defaultStrength: '100/162.5 mg/5 ml',
    dosageForm: 'Oral Suspension',
    defaultRoute: 'Oral',
    isPediatric: true,
    rxStatus: 'Rx',
  },
];

// Keyword-based fallback extractor so custom/typed medicines also trigger duplicate ingredient alerts
const ACTIVE_INGREDIENT_PATTERNS: Array<{ key: string; pattern: RegExp }> = [
  { key: 'amoxicillin', pattern: /\b(amoxicillin|amoxycillin|augmentin|moxikind|clavam|clavum|novamox|\bmox\b)/i },
  { key: 'clavulanic acid', pattern: /\b(clavulan|augmentin|moxikind-cv|clavam|clavum|amoxiclav)/i },
  { key: 'cefixime', pattern: /\b(cefixime|zifi|taxim-o)/i },
  { key: 'cefuroxime', pattern: /\b(cefuroxime|ceftum)/i },
  { key: 'cefpodoxime', pattern: /\b(cefpodoxime|gudcef)/i },
  { key: 'azithromycin', pattern: /\b(azithromycin|azee|azithral)/i },
  { key: 'metronidazole', pattern: /\b(metronidazole|flagyl|metrogyl)/i },
  { key: 'ornidazole', pattern: /\b(ornidazole|ornof|\bo2\b)/i },
  { key: 'ofloxacin', pattern: /\b(ofloxacin|ornof|\bo2\b)/i },
  { key: 'clindamycin', pattern: /\b(clindamycin|dalacin)/i },
  { key: 'doxycycline', pattern: /\bdoxycycline\b/i },
  { key: 'paracetamol', pattern: /\b(paracetamol|acetaminophen|dolo|calpol|combiflam|enzoflam|zerodol-p|zerodol-sp|ultracet|ibugesic\s*plus)/i },
  { key: 'ibuprofen', pattern: /\b(ibuprofen|brufen|combiflam|ibugesic)/i },
  { key: 'diclofenac', pattern: /\b(diclofenac|voveran|enzoflam)/i },
  { key: 'aceclofenac', pattern: /\b(aceclofenac|zerodol)/i },
  { key: 'serratiopeptidase', pattern: /\b(serratiopeptidase|enzoflam|zerodol-sp)/i },
  { key: 'ketorolac', pattern: /\b(ketorolac|ketorol)/i },
  { key: 'tramadol', pattern: /\b(tramadol|ultracet)/i },
  { key: 'naproxen', pattern: /\bnaproxen\b/i },
  { key: 'prednisolone', pattern: /\b(prednisolone|wysolone)\b/i },
  { key: 'methylprednisolone', pattern: /\b(methylprednisolone|medrol)\b/i },
  { key: 'dexamethasone', pattern: /\b(dexamethasone|dexona)\b/i },
  { key: 'pantoprazole', pattern: /\b(pantoprazole|pantop|pantocid|pan-d)/i },
  { key: 'domperidone', pattern: /\b(domperidone|pantop\s*dsr|pan-d)\b/i },
  { key: 'rabeprazole', pattern: /\b(rabeprazole|razo|rablet)/i },
  { key: 'omeprazole', pattern: /\b(omeprazole|omez)/i },
  { key: 'esomeprazole', pattern: /\b(esomeprazole|nexpro)/i },
  { key: 'chlorhexidine', pattern: /\b(chlorhexidine|hexidine|clohex|hexigel|metrogyl\s*dg)/i },
];

export function extractActiveIngredients(medicineName: string): string[] {
  const clean = (medicineName || '').trim();
  if (!clean) return [];
  const exact = DENTAL_MANUAL_FORMULARY.find(
    (m) => m.name.toLowerCase() === clean.toLowerCase()
  );
  if (exact) return [...exact.activeIngredients];
  const found = new Set<string>();
  for (const entry of ACTIVE_INGREDIENT_PATTERNS) {
    if (entry.pattern.test(clean)) {
      found.add(entry.key);
    }
  }
  return Array.from(found);
}

export function findDuplicateActiveIngredients(
  medicines: PrescriptionMedicine[]
): Array<{ ingredient: string; medicineNames: string[] }> {
  const byIngredient = new Map<string, string[]>();
  for (const med of medicines) {
    const nm = (med.name || '').trim();
    if (!nm) continue;
    const ingredients = extractActiveIngredients(nm);
    for (const ing of ingredients) {
      const list = byIngredient.get(ing) || [];
      if (!list.includes(nm)) list.push(nm);
      byIngredient.set(ing, list);
    }
  }
  const duplicates: Array<{ ingredient: string; medicineNames: string[] }> = [];
  for (const [ingredient, medicineNames] of byIngredient.entries()) {
    if (medicineNames.length > 1) {
      duplicates.push({ ingredient, medicineNames });
    }
  }
  return duplicates;
}

export function searchDentalMedicines(
  query: string,
  limit = 14
): ManualMedicineReference[] {
  const q = (query || '').trim().toLowerCase();
  const seenNames = new Set<string>();
  const uniqueList = DENTAL_MANUAL_FORMULARY.filter((m) => {
    const key = m.name.toLowerCase();
    if (seenNames.has(key)) return false;
    seenNames.add(key);
    return true;
  });

  if (!q) {
    return uniqueList.slice(0, limit);
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ med: ManualMedicineReference; score: number }> = [];

  for (const med of uniqueList) {
    const nameL = med.name.toLowerCase();
    const brandL = (med.brandName || '').toLowerCase();
    const genericL = med.genericName.toLowerCase();
    const catL = med.category.toLowerCase();
    const formL = med.dosageForm.toLowerCase();
    const strengthL = med.defaultStrength.toLowerCase();
    const aliasesL = (med.brandAliases || []).map((b) => b.toLowerCase());
    const ingL = med.activeIngredients.join(' ');
    const haystack = [nameL, brandL, genericL, ingL, catL, formL, strengthL, ...aliasesL].join(' ');

    if (!tokens.every((t) => haystack.includes(t))) continue;

    let score = 0;
    if (brandL && brandL.startsWith(q)) score += 120;
    else if (brandL && brandL.includes(q)) score += 75;
    if (nameL.startsWith(q)) score += 100;
    else if (nameL.includes(q)) score += 60;
    if (genericL.startsWith(q)) score += 85;
    else if (genericL.includes(q)) score += 50;
    if (ingL.includes(q)) score += 35;
    if (aliasesL.some((b) => b.startsWith(q))) score += 70;
    else if (aliasesL.some((b) => b.includes(q))) score += 45;
    if (catL.includes(q)) score += 15;
    if (med.isPediatric && /(syrup|susp|kid|paed|ped|child|drop)/.test(q)) score += 40;

    scored.push({ med, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.med.name.localeCompare(b.med.name))
    .slice(0, limit)
    .map((s) => s.med);
}

const FOOD_PREFIXES: Array<{ value: Exclude<FoodInstructionOption, ''>; pattern: RegExp }> = [
  { value: 'Before Food', pattern: /^(before\s+food|before\s+meals?|before\s+breakfast)\s*[—\-:;,.]*\s*/i },
  { value: 'After Food', pattern: /^(after\s+food|after\s+meals?|after\s+breakfast)\s*[—\-:;,.]*\s*/i },
  { value: 'With Food', pattern: /^(with\s+food|with\s+meals?)\s*[—\-:;,.]*\s*/i },
  { value: 'Empty Stomach', pattern: /^(empty\s+stomach)\s*[—\-:;,.]*\s*/i },
  { value: 'Not Applicable', pattern: /^(not\s+applicable|n\/?a)\s*[—\-:;,.]*\s*/i },
  { value: 'As directed', pattern: /^(as\s+directed)\s*[—\-:;,.]*\s*/i },
];

export function parseMedicineFoodInstructions(raw: string): {
  food: FoodInstructionOption;
  extra: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { food: '', extra: '' };
  for (const entry of FOOD_PREFIXES) {
    if (entry.pattern.test(trimmed)) {
      return {
        food: entry.value,
        extra: trimmed.replace(entry.pattern, '').trim(),
      };
    }
  }
  return { food: '', extra: trimmed };
}

export function formatMedicineFoodInstructions(
  food: FoodInstructionOption,
  extra: string
): string {
  const cleanExtra = (extra || '').trim();
  if (food && cleanExtra) return `${food} — ${cleanExtra}`;
  if (food) return food;
  return cleanExtra;
}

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
        'Patient age is required to verify paediatric, adult, or geriatric dosing limits before prescribing.',
      missingInfoNotice: 'Update Patient Age in Patient Profile or verify with the patient.',
    });
  } else if (parsedAge < 12) {
    warnings.push({
      severity: 'warning',
      title: `Paediatric Patient (Age ${parsedAge})`,
      detail:
        'Verify weight-based paediatric dosing and contraindications (e.g., tetracyclines, ketorolac, fluoroquinolones) manually. This app does not generate automatic paediatric doses.',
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

  // Exact duplicate medicine check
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

  // Cross-brand / combination duplicate active ingredient check
  const dupIngredients = findDuplicateActiveIngredients(params.currentMedicines);
  for (const dup of dupIngredients) {
    const label = dup.ingredient.replace(/\b\w/g, (c) => c.toUpperCase());
    warnings.push({
      severity: 'critical',
      title: `Duplicate Active Ingredient: ${label}`,
      detail: `${dup.medicineNames.join(' and ')} both contain ${dup.ingredient}. Verify cumulative dose to prevent accidental overdose.`,
    });
  }

  const lowerHistory = combinedHistory.toLowerCase();
  const medJoined = allActiveMedNames.join(' | ').toLowerCase();

  // Controlled / opioid & corticosteroid prescription reminders
  if (/(tramadol|ultracet)/i.test(medJoined)) {
    warnings.push({
      severity: 'warning',
      title: 'Controlled / Opioid Analgesic Selected',
      detail:
        'Verify clinical indication, short-term duration, patient history, and local Schedule H/H1 prescription requirements before issuing tramadol-containing products.',
    });
  }

  if (/(prednisolone|methylprednisolone|dexamethasone|wysolone|medrol|dexona)/i.test(medJoined)) {
    warnings.push({
      severity: 'warning',
      title: 'Systemic Corticosteroid Selected (Rx Only)',
      detail:
        'Confirm indication, contraindications (uncontrolled diabetes, active infection, peptic ulcer), and appropriate tapering/short course before prescribing.',
    });
  }

  if (
    /(penicillin|amoxicillin|augmentin|ampicillin|beta[- ]?lactam)/i.test(lowerHistory) &&
    /(amoxicillin|amoxycillin|ampicillin|penicillin|augmentin|clavulan|moxikind|clavam|novamox|\bmox\b)/i.test(medJoined)
  ) {
    warnings.push({
      severity: 'critical',
      title: 'Potential Penicillin / Beta-Lactam Allergy Conflict',
      detail:
        'Recorded medical history or allergy field mentions penicillin/amoxicillin sensitivity, while a beta-lactam antibiotic is present in the draft.',
    });
  }

  if (
    /(nsaid|ibuprofen|aspirin|diclofenac|aceclofenac|ketorolac|sulfa|ulcer|gastritis|renal|kidney)/i.test(
      lowerHistory
    ) &&
    /(ibuprofen|brufen|combiflam|diclofenac|voveran|enzoflam|aceclofenac|zerodol|ketorolac|ketorol|naproxen|piroxicam)/i.test(medJoined)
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
    /(ibuprofen|diclofenac|aceclofenac|ketorolac|metronidazole|flagyl|metrogyl|aspirin|naproxen)/i.test(medJoined)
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
    return normExisting === normCandidate;
  });
}
