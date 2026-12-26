/**
 * DentFlow PMS — Free, Local, Field-Aware Smart Speech Auto-Correction Engine
 *
 * Three strict correction levels:
 *  - Level 1: High-priority dental terminology (context-aware, Indian English phonetics).
 *  - Level 2: Dedicated spoken phone number parser (digits, double/triple, leading zeros, E.164).
 *  - Level 3: Conservative English / Hindi / Hinglish cleanup (preserves meaning, names & script).
 *
 * Zero paid APIs, zero external network calls, lightweight O(N) incremental segment processing.
 */

export type SpeechFieldContext =
  | 'phone'
  | 'name'
  | 'chiefComplaint'
  | 'medicalHistory'
  | 'diagnosis'
  | 'toothNumber'
  | 'treatment'
  | 'prescription'
  | 'clinicalNotes'
  | 'age'
  | 'number'
  | 'general';

export type CorrectionConfidence = 'high' | 'medium';

export interface AppliedCorrection {
  original: string;
  corrected: string;
  level: 1 | 2 | 3;
  reason: string;
}

export interface SpeechSuggestion {
  original: string;
  suggested: string;
  reason: string;
  confidence: CorrectionConfidence;
  /** When true, accepting replaces the entire field value rather than a single token. */
  replaceFullText?: boolean;
}

export interface PhoneParseResult {
  digits: string;
  formatted: string;
  hasExplicitPlus: boolean;
  needsVerification: boolean;
  verificationReason: string | null;
  unrecognizedTokens: string[];
  usedPhoneticFallback: boolean;
}

export interface SpeechCorrectionResult {
  originalText: string;
  correctedText: string;
  fieldContext: SpeechFieldContext;
  appliedCorrections: AppliedCorrection[];
  suggestions: SpeechSuggestion[];
  phoneMeta?: PhoneParseResult;
  wasModified: boolean;
  /** When true, correctedText is intended to replace existingValue (e.g. spoken self-correction across pauses). */
  replacesPreviousText?: boolean;
}

// --- Field Context Inference ---

export function inferSpeechFieldContext(
  mode: 'text' | 'age' | 'phone' | 'number' = 'text',
  label?: string,
  explicit?: SpeechFieldContext
): SpeechFieldContext {
  if (explicit) return explicit;
  if (mode === 'phone') return 'phone';
  if (mode === 'age') return 'age';
  if (mode === 'number') return 'number';

  const l = (label || '').trim().toLowerCase();
  if (!l) return 'general';

  if (/\b(phone|mobile|whatsapp|contact\s*(?:no|number)|tel(?:ephone)?)\b/.test(l)) {
    return 'phone';
  }
  if (/\b(tooth\s*(?:no|number|num|#)|fdi|teeth\s*number)\b/.test(l)) {
    return 'toothNumber';
  }
  if (/\b(chief\s*complaint|complaint|symptom|problem)\b/.test(l)) {
    return 'chiefComplaint';
  }
  if (/\b(medical\s*history|allerg(?:y|ies)|systemic|comorbid)\b/.test(l)) {
    return 'medicalHistory';
  }
  if (/\b(diagnosis|clinical\s*finding|clinical\s*exam|examination|finding|investigation|xray|x-ray|radiograph)\b/.test(l)) {
    return 'diagnosis';
  }
  if (
    /\b(treatment|procedure|post-?op|post-?treatment|oral\s*hygiene|tooth|teeth|service)\b/.test(
      l
    )
  ) {
    return 'treatment';
  }
  if (
    /\b(medicine|medication|drug|rx|prescription|dosage|dose|strength|frequency|duration|tablet|capsule|syrup)\b/.test(
      l
    )
  ) {
    return 'prescription';
  }
  if (/\b(note|notes|advice|remark|follow-?up|instruction|comment|summary)\b/.test(l)) {
    return 'clinicalNotes';
  }
  if (/\b(patient\s*name|doctor\s*name|full\s*name|name|referral|address|email)\b/.test(l)) {
    return 'name';
  }

  return 'general';
}

// --- Level 2: Dedicated Smart Spoken Phone Number Engine ---

const DEVANAGARI_DIGITS_MAP: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const STRICT_DIGIT_WORDS: Record<string, string> = {
  zero: '0',
  nil: '0',
  nought: '0',
  oh: '0',
  shunya: '0',
  soonya: '0',
  sifar: '0',
  'शून्य': '0',
  'सिफर': '0',
  'जीरो': '0',
  one: '1',
  ek: '1',
  'एक': '1',
  'वन': '1',
  two: '2',
  do: '2',
  'दो': '2',
  'टू': '2',
  three: '3',
  teen: '3',
  tin: '3',
  'तीन': '3',
  'थ्री': '3',
  four: '4',
  char: '4',
  chaar: '4',
  'चार': '4',
  'फोर': '4',
  five: '5',
  paanch: '5',
  panch: '5',
  'पांच': '5',
  'पाँच': '5',
  'फाइव': '5',
  six: '6',
  chhe: '6',
  che: '6',
  chah: '6',
  'छह': '6',
  'छे': '6',
  'सिक्स': '6',
  seven: '7',
  saat: '7',
  sat: '7',
  'सात': '7',
  'सेवन': '7',
  eight: '8',
  aath: '8',
  ath: '8',
  'आठ': '8',
  'एट': '8',
  nine: '9',
  nau: '9',
  'नौ': '9',
  'नाइन': '9',
};

// Phonetic homophones used strictly inside phone-number mode (flagged for verification)
const PHONE_FALLBACK_WORDS: Record<string, string> = {
  o: '0',
  to: '2',
  too: '2',
  tu: '2',
  tree: '3',
  for: '4',
  fore: '4',
  ate: '8',
  nein: '9',
};

const MULTIPLIER_WORDS: Record<string, number> = {
  double: 2,
  dabal: 2,
  dubble: 2,
  'डबल': 2,
  triple: 3,
  tripal: 3,
  tripple: 3,
  'ट्रिपल': 3,
};

const IGNORABLE_PHONE_FILLERS = new Set([
  'dash',
  'hyphen',
  'space',
  'number',
  'phone',
  'mobile',
  'is',
  'and',
  'comma',
  'dot',
  'stop',
]);

function normalizeDevanagariDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS_MAP[ch] ?? ch);
}

/**
 * Converts spoken phone number expressions into exact digits:
 *  - Preserves leading zeros and all repeated digits.
 *  - Handles double / triple multipliers (e.g. "double five" -> "55", "triple zero" -> "000").
 *  - Preserves "+" ONLY when explicitly dictated ("plus" / "+").
 *  - Never inserts country codes, adds digits, or strips digits.
 *  - Flags incomplete, overly long, ambiguous, or phonetic-fallback results for user verification.
 */
export function parseSpokenPhoneNumber(raw: string): PhoneParseResult {
  const original = (raw || '').trim();
  if (!original) {
    return {
      digits: '',
      formatted: '',
      hasExplicitPlus: false,
      needsVerification: false,
      verificationReason: null,
      unrecognizedTokens: [],
      usedPhoneticFallback: false,
    };
  }

  const normalized = normalizeDevanagariDigits(original)
    .replace(/[(),.\-–—_/]+/g, ' ')
    .replace(/\+/g, ' + ')
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = normalized.split(' ').filter(Boolean);
  let hasExplicitPlus = false;
  let usedPhoneticFallback = false;
  const unrecognizedTokens: string[] = [];
  const outputParts: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const rawToken = tokens[i];
    const tok = rawToken.toLowerCase();

    // Explicit leading international plus prefix ONLY at the very start (before any digits)
    if (outputParts.length === 0 && (tok === '+' || tok === 'plus' || tok === 'प्लस')) {
      hasExplicitPlus = true;
      continue;
    }

    // Multiplier expression: "double five", "triple zero", "double 5", "double oh"
    const multiplier = MULTIPLIER_WORDS[tok];
    if (multiplier) {
      const nextRaw = tokens[i + 1];
      if (!nextRaw) {
        unrecognizedTokens.push(rawToken);
        continue;
      }
      const nextLower = nextRaw.toLowerCase();
      if (/^\d$/.test(nextRaw)) {
        outputParts.push(nextRaw.repeat(multiplier));
        i += 1;
        continue;
      }
      if (STRICT_DIGIT_WORDS[nextLower] !== undefined) {
        outputParts.push(STRICT_DIGIT_WORDS[nextLower].repeat(multiplier));
        i += 1;
        continue;
      }
      if (PHONE_FALLBACK_WORDS[nextLower] !== undefined) {
        usedPhoneticFallback = true;
        outputParts.push(PHONE_FALLBACK_WORDS[nextLower].repeat(multiplier));
        i += 1;
        continue;
      }
      // Handle "double 12" gracefully only as ambiguity — do NOT invent digits
      unrecognizedTokens.push(`${rawToken} ${nextRaw}`);
      i += 1;
      continue;
    }

    // Pure numeric chunks (preserves leading zeros and repeated digits exactly)
    if (/^\d+$/.test(rawToken)) {
      outputParts.push(rawToken);
      continue;
    }

    // Strict English / Hindi spoken digit words
    if (STRICT_DIGIT_WORDS[tok] !== undefined) {
      outputParts.push(STRICT_DIGIT_WORDS[tok]);
      continue;
    }

    // Phonetic homophones (only in phone mode; mark for user verification)
    if (PHONE_FALLBACK_WORDS[tok] !== undefined) {
      usedPhoneticFallback = true;
      outputParts.push(PHONE_FALLBACK_WORDS[tok]);
      continue;
    }

    if (IGNORABLE_PHONE_FILLERS.has(tok)) {
      continue;
    }

    unrecognizedTokens.push(rawToken);
  }

  const digits = outputParts.join('');
  const formatted = digits ? (hasExplicitPlus ? `+${digits}` : digits) : '';

  let needsVerification = false;
  let verificationReason: string | null = null;

  if (unrecognizedTokens.length > 0) {
    needsVerification = true;
    verificationReason = `Could not confirm "${unrecognizedTokens.slice(0, 2).join(', ')}" — please verify the phone number.`;
  } else if (usedPhoneticFallback) {
    needsVerification = true;
    verificationReason =
      'Converted similar-sounding words to digits — please double-check this phone number.';
  } else if (digits.length > 0 && digits.length < 7) {
    needsVerification = true;
    verificationReason = `Only ${digits.length} digit${digits.length === 1 ? '' : 's'} heard — continue dictating or verify the complete number.`;
  } else if (digits.length > 15) {
    needsVerification = true;
    verificationReason = `${digits.length} digits entered (international numbers usually have up to 15) — please verify.`;
  }

  return {
    digits,
    formatted,
    hasExplicitPlus,
    needsVerification,
    verificationReason,
    unrecognizedTokens,
    usedPhoneticFallback,
  };
}

// --- Level 1: High-Priority Dental Terminology Dictionary ---

interface PhraseRule {
  pattern: RegExp;
  replacement: string;
  label: string;
  requiresClinicalContext?: boolean;
}

const CLINICAL_CONTEXT_FIELDS = new Set<SpeechFieldContext>([
  'chiefComplaint',
  'diagnosis',
  'toothNumber',
  'treatment',
  'clinicalNotes',
]);

const DENTAL_CONTEXT_KEYWORDS =
  /\b(tooth|teeth|molar|premolar|incisor|canine|gum|gums|gingiva|gingivitis|pulp|pulpitis|necrosis|root|canal|crown|bridge|implant|denture|cavity|caries|percussion|palpation|abscess|lesion|mobility|restoration|scaling|polishing|extraction|rct|opg|iopa|rvg|cbct|apical|periapical|mesial|distal|occlusal|occlusion|malocclusion|buccal|lingual|palatal|fdi|endodontic|endodontics|periodontal|periodontitis|probing|daant|masooda|dard|sujan)\b/i;

const DENTAL_PHRASE_RULES: PhraseRule[] = [
  // Core requested examples & frequent Indian-English speech errors
  {
    pattern: /\broot\s+canal\s+(?:treat\s+mint|treat\s+meant|treat\s+ment|treatment|treatmint)\b/gi,
    replacement: 'Root Canal Treatment',
    label: 'Dental procedure',
  },
  {
    pattern: /\b(?:tenderness\s+(?:to|in|of|on)\s+(?:percussion|precursion|parkinson|per\s+cushion|percution))\b/gi,
    replacement: 'Tenderness to Percussion',
    label: 'Clinical sign',
  },
  {
    pattern: /\b(?:tender\s+(?:in|of|at|on)\s+(?:percussion|precursion|parkinson|per\s+cushion|percution))\b/gi,
    replacement: 'Tender on Percussion',
    label: 'Clinical sign',
  },
  {
    pattern: /\b(?:p\.?\s*o\.?\s*p\.?|t\.?\s*o\.?\s*p\.?)\s+(positive|negative|pos|neg)\b/gi,
    replacement: 'TOP $1',
    label: 'TOP (Tender on Percussion)',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:zirkonia|zurconia|zerconia|sir\s+conia|zirconium)\s+(crown|ground|cap)\b/gi,
    replacement: 'Zirconia Crown',
    label: 'Dental material',
  },
  {
    pattern: /\bzirkonia\b|\bzurconia\b|\bzerconia\b/gi,
    replacement: 'Zirconia',
    label: 'Dental material',
  },
  {
    pattern: /\b(?:irreversible)\s+(?:pulp\s+it\s+is|pulpy\s+this|pull\s+pitis|palpitis|pulpitus|pulpitis)\b/gi,
    replacement: 'Irreversible Pulpitis',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:reversible)\s+(?:pulp\s+it\s+is|pulpy\s+this|pull\s+pitis|palpitis|pulpitus|pulpitis)\b/gi,
    replacement: 'Reversible Pulpitis',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:pulp\s+it\s+is|pulpy\s+this|pull\s+pitis|palpitis|pulpitus|pulpitis)\b/gi,
    replacement: 'Pulpitis',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:skilling|scaling|scale\s+ing)\s+(?:and|&)\s+(?:polish(?:ing)?)\b/gi,
    replacement: 'Scaling and Polishing',
    label: 'Dental procedure',
  },
  {
    pattern: /\b(?:peri\s+apical|periapical)\s+(?:lesion|region\s+lesion|leasion|lision)\b/gi,
    replacement: 'Periapical Lesion',
    label: 'Radiographic finding',
  },
  {
    pattern: /\b(?:peri\s+apical|periapical)\s+(?:absces+s?|absess|access)\b/gi,
    replacement: 'Periapical Abscess',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:peri\s+apical|periapical)\s+(?:cyst|sist)\b/gi,
    replacement: 'Periapical Cyst',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:peri\s+apical|periapical)\b/gi,
    replacement: 'Periapical',
    label: 'Dental anatomy',
  },
  {
    pattern: /\b(?:gingiv\s+it\s+is|ginji\s+vitis|ginjivitus|gingivitus|gingivitis)\b/gi,
    replacement: 'Gingivitis',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:periodont\s+it\s+is|perio\s+dontitis|periodontitus|periodontitis)\b/gi,
    replacement: 'Periodontitis',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:dental\s+in\s+plant|dental\s+im\s+plant|dental\s+implant)\b/gi,
    replacement: 'Dental Implant',
    label: 'Dental procedure',
  },
  {
    pattern: /\b(?:p\.?\s*f\.?\s*m\.?)\s+(?:crown|ground|cap)\b/gi,
    replacement: 'PFM Crown',
    label: 'Dental prosthesis',
  },
  {
    pattern: /\b(?:p\.?\s*f\.?\s*m\.?)\b/gi,
    replacement: 'PFM',
    label: 'Dental prosthesis',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:e[\s-]*max)\s+(?:crown|veneer|cap)\b/gi,
    replacement: 'E-max Crown',
    label: 'Dental prosthesis',
  },
  {
    pattern: /\b(?:composite)\s+(?:rest\s+oration|restoration|filling)\b/gi,
    replacement: 'Composite Restoration',
    label: 'Dental procedure',
  },
  {
    pattern: /\b(?:g\.?\s*i\.?\s*c\.?|g\.?\s*i\.?\s*see)\s*(?:filling|restoration)?\b/gi,
    replacement: 'GIC',
    label: 'Glass Ionomer Cement',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:gutta|got\s+a|gata)\s+(?:percha|parcha|persha)\b/gi,
    replacement: 'Gutta Percha',
    label: 'Endodontic material',
  },
  {
    pattern: /\b(?:obtur\s+ation|opturation|obturation)\b/gi,
    replacement: 'Obturation',
    label: 'Endodontic step',
  },
  {
    pattern: /\b(?:pulpot\s*omy|pulp\s+o\s+tomy)\b/gi,
    replacement: 'Pulpotomy',
    label: 'Dental procedure',
  },
  {
    pattern: /\b(?:pulpect\s*omy|pulp\s+ec\s+tomy)\b/gi,
    replacement: 'Pulpectomy',
    label: 'Dental procedure',
  },
  {
    pattern: /\b(?:apicoect\s*omy|api\s+co\s+ectomy)\b/gi,
    replacement: 'Apicoectomy',
    label: 'Oral surgery',
  },
  {
    pattern: /\b(?:alveolect\s*omy|alveo\s+lectomy)\b/gi,
    replacement: 'Alveolectomy',
    label: 'Oral surgery',
  },
  {
    pattern: /\b(?:gingivect\s*omy|ginji\s+vectomy)\b/gi,
    replacement: 'Gingivectomy',
    label: 'Periodontal surgery',
  },
  {
    pattern: /\b(?:frenect\s*omy|fren\s+ectomy)\b/gi,
    replacement: 'Frenectomy',
    label: 'Oral surgery',
  },
  {
    pattern: /\b(?:crown\s+length(?:en)?ing)\b/gi,
    replacement: 'Crown Lengthening',
    label: 'Periodontal procedure',
  },
  {
    pattern: /\b(?:post\s+and\s+core|post\s+&\s+core)\b/gi,
    replacement: 'Post and Core',
    label: 'Dental procedure',
  },
  {
    pattern: /\b(?:dry\s+sock\s+it|dry\s+socket)\b/gi,
    replacement: 'Dry Socket',
    label: 'Post-op condition',
  },
  {
    pattern: /\b(?:dental\s+carrys|dental\s+caries|deep\s+carrys)\b/gi,
    replacement: 'Dental Caries',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:deep\s+dental\s+caries)\b/gi,
    replacement: 'Deep Dental Caries',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:furc\s+ation|furcation)\s+involvement\b/gi,
    replacement: 'Furcation Involvement',
    label: 'Periodontal finding',
  },
  {
    pattern: /\b(?:mal\s+occlusion|malocclusion)\b/gi,
    replacement: 'Malocclusion',
    label: 'Orthodontic diagnosis',
  },
  {
    pattern: /\b(?:brux\s+ism|brook\s+sism|bruxism)\b/gi,
    replacement: 'Bruxism',
    label: 'Dental condition',
  },
  {
    pattern: /\b(?:xero\s+stomia|zero\s+stomia|xerostomia)\b/gi,
    replacement: 'Xerostomia',
    label: 'Oral condition',
  },
  {
    pattern: /\b(?:hali\s+tosis|halitosis)\b/gi,
    replacement: 'Halitosis',
    label: 'Oral condition',
  },
  {
    pattern: /\b(?:leuko\s+plakia|leukoplakia)\b/gi,
    replacement: 'Leukoplakia',
    label: 'Oral pathology',
  },
  {
    pattern: /\b(?:aphthous|afthous|apthous)\s+ulcer\b/gi,
    replacement: 'Aphthous Ulcer',
    label: 'Oral pathology',
  },
  {
    pattern: /\b(?:fixed\s+partial\s+denture|f\.?\s*p\.?\s*d\.?)\b/gi,
    replacement: 'FPD',
    label: 'Fixed Partial Denture',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:removable\s+partial\s+denture|r\.?\s*p\.?\s*d\.?)\b/gi,
    replacement: 'RPD',
    label: 'Removable Partial Denture',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:i\.?\s*o\.?\s*p\.?\s*a\.?)\b/gi,
    replacement: 'IOPA',
    label: 'Intraoral radiograph',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:o\.?\s*p\.?\s*g\.?)\b/gi,
    replacement: 'OPG',
    label: 'Panoramic radiograph',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:c\.?\s*b\.?\s*c\.?\s*t\.?)\b/gi,
    replacement: 'CBCT',
    label: '3D Dental CT',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:r\.?\s*v\.?\s*g\.?)\b/gi,
    replacement: 'RVG',
    label: 'Digital radiograph',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:r\.?\s*c\.?\s*t\.?)\b/gi,
    replacement: 'RCT',
    label: 'Root Canal Treatment',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:local\s+anesthe(?:s|t)ia|local\s+anaesthe(?:s|t)ia)\b/gi,
    replacement: 'Local Anesthesia',
    label: 'Clinical term',
  },
  {
    pattern: /\b(?:i\.?\s*a\.?\s*n\.?\s*b\.?|inferior\s+alveolar\s+nerve\s+block)\b/gi,
    replacement: 'Inferior Alveolar Nerve Block',
    label: 'Anesthesia technique',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:full\s+mouth\s+rehab(?:ilitation)?)\b/gi,
    replacement: 'Full Mouth Rehabilitation',
    label: 'Dental procedure',
  },
  {
    pattern: /\b(?:pie\s+rhea|pyorrhoea|pyorrhea)\b/gi,
    replacement: 'Periodontitis',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:third|3rd)\s+molar\s+impaction\b/gi,
    replacement: 'Impacted Third Molar',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:tris\s+mus|trismus)\b/gi,
    replacement: 'Trismus',
    label: 'Clinical sign',
  },
  {
    pattern: /\b(?:cellul\s+it\s+is|cellulitus|cellulitis)\b/gi,
    replacement: 'Cellulitis',
    label: 'Clinical diagnosis',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:hypo\s+sensitivity|hyper\s+sensitivity)\b/gi,
    replacement: 'Hypersensitivity',
    label: 'Clinical symptom',
  },
  {
    pattern: /\b(?:enamel\s+caries|dentinal\s+caries|mesial\s+caries|distal\s+caries|occlusal\s+caries)\b/gi,
    replacement: '$&',
    label: 'Dental caries',
  },
  // Expanded endodontics, oral surgery, implantology, prosthodontics, periodontics & diagnosis
  {
    pattern: /\b(?:pulp\s+neck\s+roses?|pulp\s+necroses|pulp\s+necrosis|pulpal\s+necrosis)\b/gi,
    replacement: 'Pulp Necrosis',
    label: 'Dental diagnosis',
  },
  {
    pattern: /\b(?:symptomatic\s+apical\s+periodont\s*it\s*is|symptomatic\s+apical\s+periodontitis)\b/gi,
    replacement: 'Symptomatic Apical Periodontitis',
    label: 'Endodontic diagnosis',
  },
  {
    pattern: /\b(?:asymptomatic\s+apical\s+periodont\s*it\s*is|asymptomatic\s+apical\s+periodontitis)\b/gi,
    replacement: 'Asymptomatic Apical Periodontitis',
    label: 'Endodontic diagnosis',
  },
  {
    pattern: /\b(?:acute\s+apical\s+absces+s?|acute\s+apical\s+absess)\b/gi,
    replacement: 'Acute Apical Abscess',
    label: 'Endodontic diagnosis',
  },
  {
    pattern: /\b(?:chronic\s+apical\s+absces+s?|chronic\s+apical\s+absess)\b/gi,
    replacement: 'Chronic Apical Abscess',
    label: 'Endodontic diagnosis',
  },
  {
    pattern: /\b(?:single\s+visit\s+(?:r\.?\s*c\.?\s*t\.?|root\s+canal(?:\s+treatment)?))\b/gi,
    replacement: 'Single-visit RCT',
    label: 'Endodontic procedure',
  },
  {
    pattern: /\b(?:re[\s-]*(?:r\.?\s*c\.?\s*t\.?)|root\s+canal\s+retreat\s*ment)\b/gi,
    replacement: 'Re-RCT',
    label: 'Endodontic procedure',
  },
  {
    pattern: /\b(?:working\s+length|master\s+cone|calcium\s+hydroxide|sodium\s+hypochlorite|vitality\s+test|electric\s+pulp\s+test|bleeding\s+on\s+probing)\b/gi,
    replacement: '$&',
    label: 'Clinical term',
  },
  {
    pattern: /\b(?:trans\s*alveolar\s+extraction|transalveolar\s+extraction)\b/gi,
    replacement: 'Transalveolar Extraction',
    label: 'Oral surgery',
  },
  {
    pattern: /\b(?:impacted\s+(?:third|3rd)\s+molar|impacted\s+wisdom\s+tooth)\b/gi,
    replacement: 'Impacted Third Molar',
    label: 'Oral surgery',
  },
  {
    pattern: /\b(?:alveoloplast\s*y|alveo\s*loplasty)\b/gi,
    replacement: 'Alveoloplasty',
    label: 'Oral surgery',
  },
  {
    pattern: /\b(?:opercul\s*ectomy|operculum\s+removal)\b/gi,
    replacement: 'Operculectomy',
    label: 'Oral surgery',
  },
  {
    pattern: /\b(?:incision\s+(?:and|&)\s+drainage|i\s*&\s*d)\b/gi,
    replacement: 'Incision and Drainage',
    label: 'Oral surgery',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:osseo\s*integration|osseointegration)\b/gi,
    replacement: 'Osseointegration',
    label: 'Implantology term',
  },
  {
    pattern: /\b(?:healing\s+a\s*butment|healing\s+abutment)\b/gi,
    replacement: 'Healing Abutment',
    label: 'Implantology term',
  },
  {
    pattern: /\b(?:sinus\s+lift|bone\s+graft(?:ing)?|immediate\s+loading|cover\s+screw)\b/gi,
    replacement: '$&',
    label: 'Implantology term',
  },
  {
    pattern: /\b(?:scaling\s+(?:and|&)\s+root\s+plan(?:n)?ing|deep\s+scaling)\b/gi,
    replacement: 'Scaling and Root Planing',
    label: 'Periodontal procedure',
  },
  {
    pattern: /\b(?:gingival\s+recession|periodontal\s+pocket|sub\s*gingival\s+calculus|flap\s+surgery)\b/gi,
    replacement: '$&',
    label: 'Periodontal term',
  },
  {
    pattern: /\b(?:complete\s+denture|implant[\s-]supported\s+crown|crown\s+preparation|provisional\s+crown)\b/gi,
    replacement: '$&',
    label: 'Prosthodontic term',
  },
  {
    pattern: /\b(?:peri\s*apical\s+radiolucency|periapical\s+radiolucency)\b/gi,
    replacement: 'Periapical Radiolucency',
    label: 'Radiographic finding',
  },
  {
    pattern: /\b(?:widened\s+(?:p\.?\s*d\.?\s*l\.?|periodontal\s+ligament))\b/gi,
    replacement: 'Widened PDL',
    label: 'Radiographic finding',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:endo\s*dontic)\b/gi,
    replacement: 'Endodontic',
    label: 'Dental specialty',
  },
  {
    pattern: /\b(?:prostho\s*dontic)\b/gi,
    replacement: 'Prosthodontic',
    label: 'Dental specialty',
  },
  {
    pattern: /\b(?:periodont\s*al)\b/gi,
    replacement: 'Periodontal',
    label: 'Dental specialty',
  },
  {
    pattern: /\b(?:ortho\s*dontic)\b/gi,
    replacement: 'Orthodontic',
    label: 'Dental specialty',
  },
  {
    pattern: /\b(?:tender\s+on\s+palpation|tenderness\s+on\s+palpation)\b/gi,
    replacement: 'Tender on Palpation',
    label: 'Clinical sign',
  },
  {
    pattern: /\b(?:sinus\s+tract|drain(?:ing)?\s+sinus)\b/gi,
    replacement: 'Sinus Tract',
    label: 'Clinical sign',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:with\s+respect\s+to|w\.?\s*r\.?\s*t\.?)\b/gi,
    replacement: 'with respect to',
    label: 'Clinical phrasing',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:oclusion|occlution|acclusion|occlusion)\b/gi,
    replacement: 'Occlusion',
    label: 'Dental term',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:mobiliti|mobilty|mobillity)\b/gi,
    replacement: 'Mobility',
    label: 'Dental finding',
    requiresClinicalContext: true,
  },
  {
    pattern: /\b(?:probing\s+(?:death|dept|depth))\b/gi,
    replacement: 'Probing Depth',
    label: 'Periodontal measurement',
  },
  {
    pattern: /\b(?:chief\s+(?:complain|compliant|complaint))\b/gi,
    replacement: 'Chief Complaint',
    label: 'Clinical term',
  },
  {
    pattern: /\b(?:medical\s+(?:his\s+tree|histry|history))\b/gi,
    replacement: 'Medical History',
    label: 'Clinical term',
  },
  {
    pattern: /\b(?:endo\s*dontics)\b/gi,
    replacement: 'Endodontics',
    label: 'Dental specialty',
  },
  {
    pattern: /\b(?:ex\s+traction|extract\s+ion)\b/gi,
    replacement: 'Extraction',
    label: 'Oral surgery',
  },
];

// Uncertain clinical expressions: preserve original text & surface a 1-tap suggestion
interface SuggestionRule {
  pattern: RegExp;
  suggested: string;
  reason: string;
  fields: SpeechFieldContext[];
}

const UNCERTAIN_CLINICAL_SUGGESTIONS: SuggestionRule[] = [
  {
    pattern: /\bpop\b(?!\s+(?:positive|negative|pos|neg))/i,
    suggested: 'TOP',
    reason: 'Did you mean TOP (Tender on Percussion)?',
    fields: ['diagnosis', 'chiefComplaint', 'clinicalNotes'],
  },
  {
    pattern: /\bperio\b(?!\s*dont)/i,
    suggested: 'Periodontitis',
    reason: 'Expand shorthand "perio"?',
    fields: ['diagnosis', 'chiefComplaint', 'clinicalNotes'],
  },
  {
    pattern: /\b(?:rtc|rc)\b/i,
    suggested: 'RCT',
    reason: 'Did you mean RCT (Root Canal Treatment)?',
    fields: ['treatment', 'diagnosis', 'clinicalNotes'],
  },
  {
    pattern: /\b(?:cap|crown\s*ground)\b/i,
    suggested: 'Crown',
    reason: 'Standardize "cap" to "Crown"?',
    fields: ['treatment', 'clinicalNotes'],
  },
  {
    pattern: /\bpulp\s+issue\b/i,
    suggested: 'Pulpitis',
    reason: 'Did you mean Pulpitis?',
    fields: ['diagnosis'],
  },
];

// Safe medical history corrections (never invent or remove conditions/allergies)
const MEDICAL_HISTORY_RULES: PhraseRule[] = [
  { pattern: /\b(?:diabeties|diabities|diabetis)\b/gi, replacement: 'Diabetes', label: 'Medical term' },
  {
    pattern: /\b(?:high\s+per\s+tension|hyper\s+tension)\b/gi,
    replacement: 'Hypertension',
    label: 'Medical term',
  },
  { pattern: /\b(?:ass\s+ma|asthama)\b/gi, replacement: 'Asthma', label: 'Medical term' },
  { pattern: /\b(?:thy\s+roid|thiroid)\b/gi, replacement: 'Thyroid', label: 'Medical term' },
  { pattern: /\b(?:penicilin|penicylin)\b/gi, replacement: 'Penicillin', label: 'Allergy term' },
  { pattern: /\b(?:b\.?\s*p\.?)\b/gi, replacement: 'BP', label: 'Abbreviation' },
];

// --- Level 3: Conservative English / Hindi / Hinglish Corrections ---

const CONSERVATIVE_SPELLING_RULES: Array<[RegExp, string, string]> = [
  [/\brecieve\b/gi, 'receive', 'Spelling'],
  [/\bseperate\b/gi, 'separate', 'Spelling'],
  [/\boccured\b/gi, 'occurred', 'Spelling'],
  [/\bdefinately\b/gi, 'definitely', 'Spelling'],
  [/\baccomodate\b/gi, 'accommodate', 'Spelling'],
  [/\badress\b/gi, 'address', 'Spelling'],
  [/\bapointment\b/gi, 'appointment', 'Spelling'],
  [/\btommorow\b/gi, 'tomorrow', 'Spelling'],
  [/\bmedicin\b/gi, 'medicine', 'Spelling'],
  [/\bsweling\b/gi, 'swelling', 'Spelling'],
  [/\bbleading\b/gi, 'bleeding', 'Spelling'],
  [/\bsensitivty\b/gi, 'sensitivity', 'Spelling'],
  [/\bcavty\b/gi, 'cavity', 'Spelling'],
  [/\btoothake\b/gi, 'toothache', 'Spelling'],
  [/\bchekup\b/gi, 'checkup', 'Spelling'],
  [/\bfolow\s+up\b/gi, 'follow-up', 'Spelling'],
  [/\bpaytient\b/gi, 'patient', 'Spelling'],
];

function applyPhraseRules(
  input: string,
  rules: PhraseRule[],
  level: 1 | 3,
  hasClinicalContext: boolean,
  applied: AppliedCorrection[]
): string {
  let text = input;
  for (const rule of rules) {
    if (rule.requiresClinicalContext && !hasClinicalContext) continue;
    rule.pattern.lastIndex = 0;
    text = text.replace(rule.pattern, (match, ...args) => {
      // Skip self-matches where replacement === match exactly
      const resolved = rule.replacement
        .replace('$&', match)
        .replace(/\$(\d+)/g, (_, idx) => {
          const val = args[Number(idx) - 1];
          return typeof val === 'string' ? val : '';
        });
      // Normalize TOP positive / negative casing cleanly
      const finalText = resolved
        .replace(/^TOP\s+(pos)$/i, 'TOP positive')
        .replace(/^TOP\s+(neg)$/i, 'TOP negative')
        .replace(/^TOP\s+(Positive|POSITIVE)$/, 'TOP positive')
        .replace(/^TOP\s+(Negative|NEGATIVE)$/, 'TOP negative');
      if (finalText !== match) {
        applied.push({
          original: match,
          corrected: finalText,
          level,
          reason: rule.label,
        });
      }
      return finalText;
    });
  }
  return text;
}

function collapseSpeechEchoes(text: string): string {
  // Remove accidental immediate duplicate short English words from mobile Web Speech stutter
  return text.replace(
    /\b(the|a|an|is|are|was|on|in|at|to|of|and|or|for|with)\s+\1\b/gi,
    '$1'
  );
}

/**
 * Removes conversational fillers & hesitation sounds (umm, uh, er, ah, basically, actually,
 * repeated "no, no, no" hesitations before a clause) WITHOUT removing clinically meaningful
 * negations such as "no pain", "not tender", "negative", "absent", "denies", "without", "never".
 */
export function removeConversationalFillers(
  input: string,
  applied?: AppliedCorrection[]
): string {
  let text = input;

  // 1. Standalone vocal hesitations anywhere in text
  const beforeHesitation = text;
  text = text.replace(
    /(?:^|(?<=[\s,;:.!?]))(?:u+m+|u+h+|e+r+m*|a+h+|h+m+)(?:[,.\s…]+|$)/gi,
    ' '
  );
  // Also strip conversational "actually" / "basically" / "you know" ONLY when used as filler
  text = text.replace(
    /(?:^|(?<=[\s,;:.]))(?:you\s+know|i\s+mean\s*,?\s*(?=(?:u+m|u+h|like))|basically|actually)\s*,?\s*(?=[a-z\d])/gi,
    (match, offset) => {
      // Preserve "actually" if it appears right before "not" / "negative" / "absent" / "denies"
      const rest = text.slice(offset + match.length);
      if (/^(?:not|no|negative|absent|denies|never)\b/i.test(rest)) {
        return match;
      }
      return '';
    }
  );
  // Strip trailing "so..." filler ellipsis when preceded by another sentence or standalone
  text = text.replace(/(?:^|(?<=[\s,;:.!?]))so(?:\.{2,}|…)\s*/gi, '');
  // Strip leading "like," filler only when followed by a word or pause
  text = text.replace(/(?:^|(?<=[.!?]\s))like,\s+/gi, '');
  // Strip Hindi hesitation "मतलब" ONLY when repeated or surrounded by ellipsis/commas as filler
  text = text.replace(/(?:^|(?<=[\s,]))मतलब\s*(?:,\s*|\.{2,}|…)/g, ' ');

  text = text.replace(/\s{2,}/g, ' ').replace(/^\s*[,;.]+\s*/, '').trim();

  if (text !== beforeHesitation.trim() && applied) {
    applied.push({
      original: beforeHesitation.trim(),
      corrected: text,
      level: 3,
      reason: 'Removed filler words',
    });
  }

  return text;
}

const SELF_CORRECTION_TRIGGER_RE =
  /(?:[.,;…]+|\s+)(?:(?:no[\s,]*)+|nahi[\s,]*|nope[\s,]*|sorry[\s,]*|wait[\s,]*|i\s+mean[\s,]*|make\s+it[\s,]*|correction[\s,]*|change\s+(?:it|that)\s+to[\s,]*|not\s+)/i;

function isValidFdiTooth(n: string): boolean {
  return /^(?:1[1-8]|2[1-8]|3[1-8]|4[1-8]|5[1-5]|6[1-5]|7[1-5]|8[1-5])$/.test(n);
}

/**
 * Resolves explicit spoken self-corrections such as:
 *  - "Irreversible pulpitis with respect to 47... no, no, no, 47 nahi, 46." -> "...46."
 *  - "tooth 36 no wait 37" -> "tooth 37"
 *  - "47 sorry 46" -> "46"
 *  - "5 days no 7 days" -> "7 days"
 *  - "reversible pulpitis no irreversible pulpitis" -> "irreversible pulpitis"
 *
 * When a correction is ambiguous (e.g. "no, change it" or target token missing from base text),
 * NEVER silently overwrites — returns a medium-confidence suggestion for clinician confirmation.
 */
export function resolveSpokenSelfCorrection(
  rawSegment: string,
  existingValue?: string
): {
  resolvedText: string;
  applied: boolean;
  replacesPreviousText: boolean;
  reason?: string;
  originalSnippet?: string;
  ambiguousSuggestion?: SpeechSuggestion;
} {
  const segment = (rawSegment || '').trim();
  const existing = (existingValue || '').trim();

  if (!segment) {
    return { resolvedText: '', applied: false, replacesPreviousText: false };
  }

  // Pattern A: Explicit "X nahi, Y" / "not X, Y" / "X nahi Y" correction
  // Example: "Irreversible pulpitis with respect to 47... no, no, no, 47 nahi, 46."
  const explicitHindiPattern =
    /^(.*?)(?:(?:^|[.,;…\s]+)(?:(?:no|nahi|nope|sorry|wait|actually)[\s.,;…]*)+)?\b([A-Za-z0-9]+)\s+(?:nahi|nahin|नहीं)\s*[,.;…\s]+(?:it(?:'s|\s+is)\s+)?([A-Za-z0-9]+(?:\s+[A-Za-z0-9]+)?)\s*[.?!]*$/i;
  const mHindi = segment.match(explicitHindiPattern);
  if (mHindi) {
    const [, rawBase, wrongToken, rightToken] = mHindi;
    const baseText = (rawBase || '').trim().replace(/[.,;…\s]+$/, '');
    const rightClean = rightToken.trim().replace(/[.,;…]+$/, '');
    const targetSource = baseText || existing;

    // Only apply when the rejected token actually appears in the preceding text (unambiguous)
    const wrongRegex = new RegExp(`\\b${wrongToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (targetSource && wrongRegex.test(targetSource) && wrongToken.toLowerCase() !== rightClean.toLowerCase()) {
      const updated = targetSource.replace(wrongRegex, rightClean);
      const trailingDot = /[.!?]\s*$/.test(segment) && !/[.!?]\s*$/.test(updated) ? '.' : '';
      return {
        resolvedText: `${updated}${trailingDot}`,
        applied: true,
        replacesPreviousText: !baseText && Boolean(existing),
        reason: `Spoken self-correction (${wrongToken} → ${rightClean})`,
        originalSnippet: `${wrongToken} → ${rightClean}`,
      };
    }

    // Wrong token wasn't found clearly — ask dentist to confirm instead of silently editing
    if (targetSource && wrongToken.toLowerCase() !== rightClean.toLowerCase()) {
      return {
        resolvedText: segment,
        applied: false,
        replacesPreviousText: false,
        ambiguousSuggestion: {
          original: targetSource,
          suggested: `${targetSource} (${rightClean})`,
          reason: `Possible correction heard: replace with "${rightClean}"?`,
          confidence: 'medium',
          replaceFullText: false,
        },
      };
    }
  }

  // Pattern B: "not X, Y" / "instead of X, Y"
  const notInsteadMatch = segment.match(
    /^(.*?)(?:[.,;…\s]+)?(?:not|instead\s+of)\s+(\d{1,3}|[A-Za-z][A-Za-z0-9-]*)\s*[,;…\s]+(?:but\s+|use\s+|make\s+it\s+)?(\d{1,3}|[A-Za-z][A-Za-z0-9-]*)\s*[.?!]*$/i
  );
  if (notInsteadMatch) {
    const [, rawBase, wrongToken, rightToken] = notInsteadMatch;
    const baseText = (rawBase || '').trim().replace(/[.,;…\s]+$/, '');
    const targetSource = baseText || existing;
    const isNumericPair = /^\d+$/.test(wrongToken) && /^\d+$/.test(rightToken);
    const wrongRegex = new RegExp(`\\b${wrongToken.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    // Only auto-apply when numeric pair (tooth/date/dose) or exact token exists in prior text
    if (
      targetSource &&
      isNumericPair &&
      wrongRegex.test(targetSource) &&
      wrongToken !== rightToken
    ) {
      const updated = targetSource.replace(wrongRegex, rightToken);
      const trailingDot = /[.!?]\s*$/.test(segment) && !/[.!?]\s*$/.test(updated) ? '.' : '';
      return {
        resolvedText: `${updated}${trailingDot}`,
        applied: true,
        replacesPreviousText: !baseText && Boolean(existing),
        reason: `Spoken self-correction (${wrongToken} → ${rightToken})`,
        originalSnippet: `${wrongToken} → ${rightToken}`,
      };
    }
  }

  // Pattern C: General self-correction pivot ("no wait", "sorry", "i mean", "make it", "no, no,")
  const pivotMatch = segment.match(
    /^(.*?)(?:[.,;…]+|\s+)(?:(?:no[\s,]*){2,}|no\s+(?:wait|sorry)|sorry|i\s+mean|make\s+it|change\s+(?:it|that)\s+to|correction)\s*[,.;:…\s]+(.+)$/i
  );
  if (pivotMatch) {
    const [, rawBase, rawAfter] = pivotMatch;
    const baseText = (rawBase || '').trim().replace(/[.,;…\s]+$/, '');
    const afterText = (rawAfter || '').trim().replace(/[.,;…]+$/, '');
    const targetSource = baseText || existing;

    // Preserve pure clinical negations such as "no pain", "no swelling" (those don't match 2+ "no"s)
    // Check if the correction is just a new FDI tooth number or plain number replacing the last number
    const numericReplacement = afterText.match(/^(?:tooth\s+)?(\d{1,3})$/i);
    if (numericReplacement && targetSource) {
      const newNum = numericReplacement[1];
      const allNums = targetSource.match(/\b\d{1,3}\b/g) || [];
      if (allNums.length === 1) {
        const oldNum = allNums[0];
        if (oldNum !== newNum && (!isValidFdiTooth(oldNum) || isValidFdiTooth(newNum))) {
          const updated = targetSource.replace(new RegExp(`\\b${oldNum}\\b`), newNum);
          const trailingDot = /[.!?]\s*$/.test(segment) && !/[.!?]\s*$/.test(updated) ? '.' : '';
          return {
            resolvedText: `${updated}${trailingDot}`,
            applied: true,
            replacesPreviousText: !baseText && Boolean(existing),
            reason: `Spoken self-correction (${oldNum} → ${newNum})`,
            originalSnippet: `${oldNum} → ${newNum}`,
          };
        }
      } else if (allNums.length > 1) {
        // Multiple numbers in the sentence — ambiguous which one to replace! Ask dentist to confirm.
        const lastNum = allNums[allNums.length - 1];
        const candidate = targetSource.replace(new RegExp(`\\b${lastNum}\\b(?![\\s\\S]*\\b${lastNum}\\b)`), newNum);
        return {
          resolvedText: baseText ? `${baseText}. ${afterText}` : segment,
          applied: false,
          replacesPreviousText: false,
          ambiguousSuggestion: {
            original: targetSource,
            suggested: candidate,
            reason: `Multiple numbers found — replace "${lastNum}" with "${newNum}"?`,
            confidence: 'medium',
            replaceFullText: true,
          },
        };
      }
    }

    // Check duration correction: "5 days, sorry, 7 days"
    const durationReplacement = afterText.match(/^(\d+\s+(?:days?|weeks?|months?))$/i);
    if (durationReplacement && targetSource) {
      const durationRe = /\b\d+\s+(?:days?|weeks?|months?)\b/i;
      if (durationRe.test(targetSource)) {
        const updated = targetSource.replace(durationRe, durationReplacement[1]);
        return {
          resolvedText: updated,
          applied: true,
          replacesPreviousText: !baseText && Boolean(existing),
          reason: `Updated duration to ${durationReplacement[1]}`,
          originalSnippet: afterText,
        };
      }
    }

    // Check clear diagnosis / procedure replacement (e.g., "reversible pulpitis, sorry, irreversible pulpitis")
    if (
      targetSource &&
      /^(?:reversible\s+pulpitis|irreversible\s+pulpitis|pulp\s+necrosis|gingivitis|periodontitis|root\s+canal\s+treatment|extraction|scaling(?:\s+and\s+polishing)?|implant|crown)$/i.test(
        afterText
      )
    ) {
      const diagRe =
        /\b(?:reversible\s+pulpitis|irreversible\s+pulpitis|pulp\s+necrosis|gingivitis|periodontitis|root\s+canal\s+treatment|extraction|scaling(?:\s+and\s+polishing)?|dental\s+implant|implant|crown)\b/i;
      if (diagRe.test(targetSource)) {
        const oldTerm = targetSource.match(diagRe)?.[0] || '';
        const updated = targetSource.replace(diagRe, afterText);
        return {
          resolvedText: updated,
          applied: true,
          replacesPreviousText: !baseText && Boolean(existing),
          reason: `Spoken self-correction (${oldTerm} → ${afterText})`,
          originalSnippet: `${oldTerm} → ${afterText}`,
        };
      }
    }

    // Otherwise ambiguous self-correction (never silently overwrite!)
    if (targetSource && afterText && SELF_CORRECTION_TRIGGER_RE.test(segment)) {
      return {
        resolvedText: segment,
        applied: false,
        replacesPreviousText: false,
        ambiguousSuggestion: {
          original: targetSource,
          suggested: afterText,
          reason: `Possible correction heard: keep "${afterText}" instead?`,
          confidence: 'medium',
          replaceFullText: true,
        },
      };
    }
  }

  // Pattern D: Simple repeated "no, no, no" right before a pure negation or correction phrase
  // e.g., "no, no, no, 46" when existingValue has a single FDI tooth number -> confirm as suggestion
  const crossSegNumOnly = segment.match(
    /^(?:(?:no|nahi|nope)[\s.,;…]+){2,}(?:tooth\s+)?(\d{2})$/i
  );
  if (crossSegNumOnly && existing && isValidFdiTooth(crossSegNumOnly[1])) {
    const newTooth = crossSegNumOnly[1];
    const allNums = existing.match(/\b\d{2}\b/g) || [];
    if (allNums.length === 1 && allNums[0] !== newTooth && isValidFdiTooth(allNums[0])) {
      const updated = existing.replace(new RegExp(`\\b${allNums[0]}\\b`), newTooth);
      return {
        resolvedText: updated,
        applied: true,
        replacesPreviousText: true,
        reason: `Spoken self-correction (${allNums[0]} → ${newTooth})`,
        originalSnippet: `${allNums[0]} → ${newTooth}`,
      };
    }
  }

  return { resolvedText: segment, applied: false, replacesPreviousText: false };
}

function cleanupPunctuation(text: string, capitalizeStart: boolean): string {
  let next = text
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])([^\s\d])/g, '$1 $2')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (capitalizeStart && /^[a-z]/.test(next)) {
    next = next.charAt(0).toUpperCase() + next.slice(1);
  }
  return next;
}

/**
 * Main incremental entry point: processes a single newly finalized speech segment
 * according to the active field context. Never modifies previous manually typed text.
 */
export function processSpeechTranscript(
  rawSegment: string,
  options: {
    fieldContext?: SpeechFieldContext;
    mode?: 'text' | 'age' | 'phone' | 'number';
    label?: string;
    existingValue?: string;
  } = {}
): SpeechCorrectionResult {
  const originalText = (rawSegment || '').trim();
  const fieldContext = inferSpeechFieldContext(options.mode, options.label, options.fieldContext);
  const appliedCorrections: AppliedCorrection[] = [];
  const suggestions: SpeechSuggestion[] = [];

  if (!originalText) {
    return {
      originalText: '',
      correctedText: '',
      fieldContext,
      appliedCorrections,
      suggestions,
      wasModified: false,
    };
  }

  // --- LEVEL 2: Phone number mode ---
  if (fieldContext === 'phone') {
    const phoneMeta = parseSpokenPhoneNumber(originalText);
    const correctedText = phoneMeta.formatted;
    if (correctedText && correctedText !== originalText) {
      appliedCorrections.push({
        original: originalText,
        corrected: correctedText,
        level: 2,
        reason: 'Spoken phone number',
      });
    }
    return {
      originalText,
      correctedText,
      fieldContext,
      appliedCorrections,
      suggestions,
      phoneMeta,
      wasModified: correctedText !== originalText,
    };
  }

  // --- Age / plain numeric fields ---
  if (fieldContext === 'age' || fieldContext === 'number') {
    const phoneMeta = parseSpokenPhoneNumber(originalText);
    const rawAscii = normalizeDevanagariDigits(originalText);
    let correctedText = '';
    if (fieldContext === 'age') {
      const m = rawAscii.match(/\d{1,3}/);
      correctedText = m ? m[0] : phoneMeta.digits.slice(0, 3);
    } else {
      const m = rawAscii.match(/\d+(?:\.\d+)?/);
      correctedText = m ? m[0] : phoneMeta.digits;
    }
    if (correctedText && correctedText !== originalText) {
      appliedCorrections.push({
        original: originalText,
        corrected: correctedText,
        level: 2,
        reason: fieldContext === 'age' ? 'Spoken age' : 'Spoken number',
      });
    }
    return {
      originalText,
      correctedText,
      fieldContext,
      appliedCorrections,
      suggestions,
      wasModified: correctedText !== originalText,
    };
  }

  // --- NAME / ADDRESS / EMAIL: ultra-conservative, never alter names or apply clinical rules ---
  if (fieldContext === 'name') {
    const cleaned = originalText.replace(/\s{2,}/g, ' ').trim();
    return {
      originalText,
      correctedText: cleaned,
      fieldContext,
      appliedCorrections,
      suggestions,
      wasModified: cleaned !== originalText,
    };
  }

  let working = originalText;
  let replacesPreviousText = false;

  // --- Remove conversational fillers first (strictly preserves negations like no/not/negative/absent/denies) ---
  working = removeConversationalFillers(working, appliedCorrections);
  if (!working) {
    return {
      originalText,
      correctedText: '',
      fieldContext,
      appliedCorrections,
      suggestions,
      wasModified: true,
    };
  }

  // --- Spoken self-correction check (within-segment and cross-segment via existingValue) ---
  const selfCorr = resolveSpokenSelfCorrection(working, options.existingValue);
  if (selfCorr.applied) {
    appliedCorrections.push({
      original: selfCorr.originalSnippet || working,
      corrected: selfCorr.resolvedText,
      level: 1,
      reason: selfCorr.reason || 'Spoken self-correction',
    });
    working = selfCorr.resolvedText;
    replacesPreviousText = selfCorr.replacesPreviousText;
  } else if (selfCorr.ambiguousSuggestion) {
    suggestions.push(selfCorr.ambiguousSuggestion);
  }

  // --- PRESCRIPTION: protect drug names, strengths & dosages strictly ---
  if (fieldContext === 'prescription') {
    // Only safe dosage unit formatting (e.g., "500 m g" -> "500mg", "5 m l" -> "5ml")
    const unitCleaned = working.replace(
      /\b(\d+(?:\.\d+)?)\s*(?:m\s+g|mgs?)\b/gi,
      '$1mg'
    ).replace(
      /\b(\d+(?:\.\d+)?)\s*(?:m\s+l)\b/gi,
      '$1ml'
    );
    if (unitCleaned !== working) {
      appliedCorrections.push({
        original: working,
        corrected: unitCleaned,
        level: 3,
        reason: 'Dosage unit format',
      });
      working = unitCleaned;
    }
    working = cleanupPunctuation(working, false);
    return {
      originalText,
      correctedText: working,
      fieldContext,
      appliedCorrections,
      suggestions,
      wasModified: working !== originalText,
      replacesPreviousText,
    };
  }

  // --- TOOTH NUMBER: resolve clean FDI tooth numbers if dictated ---
  if (fieldContext === 'toothNumber') {
    const fdiMatches = (normalizeDevanagariDigits(working).match(/\b\d{2}\b/g) || []).filter(
      isValidFdiTooth
    );
    if (fdiMatches.length > 0 && !selfCorr.ambiguousSuggestion) {
      const cleaned = Array.from(new Set(fdiMatches)).join(', ');
      return {
        originalText,
        correctedText: cleaned,
        fieldContext,
        appliedCorrections,
        suggestions,
        wasModified: cleaned !== originalText,
        replacesPreviousText,
      };
    }
  }

  // --- LEVEL 1: Dental & Clinical terminology (only in clinical fields) ---
  const hasClinicalContext =
    CLINICAL_CONTEXT_FIELDS.has(fieldContext) ||
    DENTAL_CONTEXT_KEYWORDS.test(`${options.existingValue || ''} ${originalText}`);

  if (fieldContext === 'medicalHistory') {
    working = applyPhraseRules(working, MEDICAL_HISTORY_RULES, 1, true, appliedCorrections);
  } else if (CLINICAL_CONTEXT_FIELDS.has(fieldContext) || hasClinicalContext) {
    working = applyPhraseRules(
      working,
      DENTAL_PHRASE_RULES,
      1,
      hasClinicalContext,
      appliedCorrections
    );
    // Surface medium-confidence clinical suggestions without silently altering uncertain terms
    for (const rule of UNCERTAIN_CLINICAL_SUGGESTIONS) {
      if (!rule.fields.includes(fieldContext)) continue;
      const match = working.match(rule.pattern);
      if (match && match[0] && match[0].toLowerCase() !== rule.suggested.toLowerCase()) {
        suggestions.push({
          original: match[0],
          suggested: rule.suggested,
          reason: rule.reason,
          confidence: 'medium',
        });
      }
    }
  }

  // --- LEVEL 3: Conservative general language cleanup (English, Hindi & Hinglish preserved) ---
  const noEcho = collapseSpeechEchoes(working);
  if (noEcho !== working) {
    appliedCorrections.push({
      original: working,
      corrected: noEcho,
      level: 3,
      reason: 'Removed repeated word',
    });
    working = noEcho;
  }

  for (const [pattern, replacement, reason] of CONSERVATIVE_SPELLING_RULES) {
    pattern.lastIndex = 0;
    working = working.replace(pattern, (match) => {
      const cased =
        match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()
          ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
          : replacement;
      if (cased !== match) {
        appliedCorrections.push({
          original: match,
          corrected: cased,
          level: 3,
          reason,
        });
      }
      return cased;
    });
  }

  const existingTrimmed = (options.existingValue || '').trim();
  const shouldCapitalize =
    replacesPreviousText || existingTrimmed.length === 0 || /[.!?]\s*$/.test(existingTrimmed);
  working = cleanupPunctuation(working, shouldCapitalize);

  return {
    originalText,
    correctedText: working,
    fieldContext,
    appliedCorrections,
    suggestions,
    wasModified: working !== originalText,
    replacesPreviousText,
  };
}
