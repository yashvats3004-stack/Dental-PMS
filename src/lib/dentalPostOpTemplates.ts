import { ALL_TEETH_MAP } from './fdiData';
import type {
  PrescriptionPostOpGroup,
  PrescriptionTreatmentItem,
  TreatmentCatalogItem,
} from '../types/pms';

export type PostOpCategory =
  | 'Tooth Extraction'
  | 'Surgical Extraction'
  | 'Dental Implant Placement'
  | 'Root Canal Treatment'
  | 'Re-RCT'
  | 'Dental Filling'
  | 'Crown Preparation'
  | 'Crown Placement'
  | 'Scaling and Polishing'
  | 'Other dental procedures';

export const STANDARD_PROCEDURE_FALLBACKS: Array<{
  name: string;
  category: string;
  defaultCharge: number;
  description: string;
}> = [
  { name: 'Consultation', category: 'Consultation', defaultCharge: 300, description: 'Routine oral examination and treatment planning' },
  { name: 'Root Canal Treatment', category: 'Endodontics', defaultCharge: 4500, description: 'Root canal biomechanical preparation and obturation' },
  { name: 'Re-RCT', category: 'Endodontics', defaultCharge: 5500, description: 'Endodontic retreatment of previously treated tooth' },
  { name: 'Tooth Extraction', category: 'Oral Surgery', defaultCharge: 1000, description: 'Simple tooth extraction under local anesthesia' },
  { name: 'Surgical Extraction', category: 'Oral Surgery', defaultCharge: 3500, description: 'Surgical extraction of impacted or fractured tooth' },
  { name: 'Dental Implant', category: 'Implantology', defaultCharge: 22000, description: 'Dental implant fixture placement' },
  { name: 'Implant Crown', category: 'Implantology', defaultCharge: 9000, description: 'Prosthetic crown placement over dental implant' },
  { name: 'Scaling and Polishing', category: 'Preventive', defaultCharge: 1200, description: 'Ultrasonic scaling and polishing' },
  { name: 'Composite Filling', category: 'Restorative', defaultCharge: 1500, description: 'Tooth-colored composite restoration' },
  { name: 'GIC Filling', category: 'Restorative', defaultCharge: 1000, description: 'Glass ionomer cement restoration' },
  { name: 'Zirconia Crown', category: 'Prosthodontics', defaultCharge: 8500, description: 'Zirconia ceramic crown preparation / placement' },
  { name: 'PFM Crown', category: 'Prosthodontics', defaultCharge: 4500, description: 'Porcelain fused to metal crown preparation / placement' },
  { name: 'Crown Preparation', category: 'Prosthodontics', defaultCharge: 2500, description: 'Tooth preparation and temporary crown placement' },
  { name: 'Crown Placement', category: 'Prosthodontics', defaultCharge: 5000, description: 'Final crown cementation and occlusal adjustment' },
  { name: 'Veneers', category: 'Cosmetic', defaultCharge: 9500, description: 'Aesthetic dental veneer placement' },
  { name: 'Whitening', category: 'Cosmetic', defaultCharge: 6000, description: 'In-office clinical teeth whitening' },
  { name: 'Denture', category: 'Prosthodontics', defaultCharge: 15000, description: 'Complete or partial denture prosthesis' },
  { name: 'Orthodontic Treatment', category: 'Orthodontics', defaultCharge: 28000, description: 'Orthodontic alignment / appliance therapy' },
  { name: 'Other', category: 'General', defaultCharge: 500, description: 'Custom dental procedure' },
];

export interface TreatmentOption {
  id: string;
  name: string;
  category: string;
  defaultCharge: number;
  description: string;
}

export function buildMergedTreatmentOptions(catalog: TreatmentCatalogItem[]): TreatmentOption[] {
  const seen = new Set<string>();
  const options: TreatmentOption[] = [];

  for (const item of catalog) {
    if (item.active === false) continue;
    const key = item.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    options.push({
      id: item.id,
      name: item.name,
      category: item.category || 'General',
      defaultCharge: Number(item.defaultCharge) || 0,
      description: item.description || '',
    });
  }

  for (const fb of STANDARD_PROCEDURE_FALLBACKS) {
    const key = fb.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({
      id: `STD-${key.replace(/[^a-z0-9]+/g, '-').toUpperCase()}`,
      name: fb.name,
      category: fb.category,
      defaultCharge: fb.defaultCharge,
      description: fb.description,
    });
  }

  return options;
}

export function normalizeToothTokens(input: string): string[] {
  const rawTokens = input
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const tok of rawTokens) {
    const cleaned = tok.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    if (!cleaned || seen.has(cleaned)) continue;
    // Prefer canonical FDI codes (11-48, 51-85), while still allowing custom entries if valid alphanumeric
    if (ALL_TEETH_MAP[cleaned] || /^\d{2}$/.test(cleaned)) {
      seen.add(cleaned);
      unique.push(cleaned);
    }
  }
  return unique;
}

export function generateTreatmentDescription(treatmentName: string, toothNumbers: string[]): string {
  const cleanName = treatmentName.trim();
  if (!cleanName) return '';
  if (!toothNumbers || toothNumbers.length === 0) {
    return `${cleanName}.`;
  }
  if (toothNumbers.length === 1) {
    return `${cleanName} with respect to tooth ${toothNumbers[0]}.`;
  }
  return `${cleanName} with respect to teeth ${toothNumbers.join(', ')}.`;
}

export function mapTreatmentToPostOpCategory(treatmentName: string): PostOpCategory {
  const n = treatmentName.trim().toLowerCase();
  if (!n) return 'Other dental procedures';
  if (n.includes('surgical') && n.includes('extract')) return 'Surgical Extraction';
  if (n.includes('wisdom') && (n.includes('extract') || n.includes('remov'))) return 'Surgical Extraction';
  if (n.includes('extract') || n.includes('exo')) return 'Tooth Extraction';
  if (n.includes('implant crown')) return 'Crown Placement';
  if (n.includes('implant')) return 'Dental Implant Placement';
  if (n.includes('re-rct') || n.includes('rerct') || n.includes('retreat')) return 'Re-RCT';
  if (n.includes('root canal') || n.includes('rct') || n.includes('endodont')) return 'Root Canal Treatment';
  if (n.includes('filling') || n.includes('composite') || n.includes('gic') || n.includes('restor')) {
    return 'Dental Filling';
  }
  if (n.includes('crown prep') || n.includes('preparation') || n.includes('temp crown')) {
    return 'Crown Preparation';
  }
  if (n.includes('crown') || n.includes('cap') || n.includes('zirconia') || n.includes('pfm') || n.includes('bridge')) {
    return 'Crown Placement';
  }
  if (n.includes('scal') || n.includes('polish') || n.includes('clean') || n.includes('prophylax')) {
    return 'Scaling and Polishing';
  }
  return 'Other dental procedures';
}

export const CLINICALLY_REVIEWED_POST_OP_TEMPLATES: Record<PostOpCategory, string[]> = {
  'Tooth Extraction': [
    'Bite firmly on the sterile gauze pack placed over the extraction site for 30–45 minutes to control bleeding.',
    'Do not spit forcefully, rinse vigorously, or drink through a straw for the first 24 hours so the healing blood clot stays undisturbed.',
    'Eat soft, cool or lukewarm foods today; avoid hot, spicy, crunchy, or hard foods on the extraction side.',
    'Avoid smoking, tobacco, and alcohol for at least 48–72 hours after extraction.',
    'After 24 hours, rinse gently with warm salt water (1/2 teaspoon salt in a glass of lukewarm water) 2–3 times daily after meals.',
    'Contact the clinic promptly if heavy bleeding persists, severe pain worsens after 2–3 days, or swelling increases significantly.',
  ],
  'Surgical Extraction': [
    'Keep firm, steady pressure on the gauze pack for 45–60 minutes; replace with fresh sterile gauze if slight oozing continues.',
    'Apply an external ice pack wrapped in a cloth over the cheek (15 minutes on, 15 minutes off) during the first 6–8 hours to minimize swelling.',
    'Do not spit, rinse vigorously, or use a straw for the first 24 hours to protect the blood clot and sutures.',
    'Follow a soft, cool-to-lukewarm diet for 2–3 days and chew on the opposite side.',
    'Avoid smoking, tobacco, alcohol, and strenuous physical exertion for 48–72 hours.',
    'Starting after 24 hours, perform gentle warm saline rinses after meals; attend suture removal/review as scheduled.',
  ],
  'Dental Implant Placement': [
    'Apply an external cold compress on the cheek over the implant site (15 minutes on, 15 minutes off) for the first 6–8 hours.',
    'Do not disturb the surgical site or healing abutment with your tongue or fingers, and avoid chewing over the implant area.',
    'Consume soft, nutritious, lukewarm foods for the first 3–5 days; avoid hard, sticky, or seedy foods near the surgical site.',
    'Do not spit forcefully or use a drinking straw for 24 hours; avoid smoking and alcohol to protect osseointegration and healing.',
    'Use prescribed antimicrobial mouthwash gently (swish softly without vigorous gargling) starting 24 hours post-surgery, unless advised otherwise.',
    'Keep scheduled follow-up visits for suture review and healing check; report persistent fever, severe throbbing pain, or mobility immediately.',
  ],
  'Root Canal Treatment': [
    'Avoid chewing or biting on the treated tooth until numbness wears off completely and until the final permanent restoration/crown is placed.',
    'Mild tenderness or discomfort while biting for 2–4 days is normal; take only the prescribed medications if advised.',
    'Maintain normal brushing and flossing gently around the treated tooth without dislodging any temporary filling.',
    'Do not delay the follow-up appointment for permanent restoration or protective crown placement, as the tooth can fracture without final coverage.',
    'Contact the clinic if you notice severe swelling, fever, a high bite feeling, or if the temporary filling falls out.',
  ],
  'Re-RCT': [
    'Avoid biting hard foods on the retreated tooth while healing is underway and until permanent crown/restoration coverage is completed.',
    'Mild post-operative soreness or bite sensitivity may occur for a few days; follow the prescribed medication schedule if provided.',
    'Keep the area clean with gentle brushing and warm water rinses; avoid picking at the temporary seal.',
    'Report promptly if swelling develops, pain intensifies after 72 hours, or the temporary dressing loosens.',
  ],
  'Dental Filling': [
    'If local anesthesia was used, wait until full lip/tongue sensation returns before eating or drinking hot beverages to avoid accidental cheek/lip biting.',
    'For tooth-colored composite fillings, you may chew gently once numbness fades; for GIC fillings, avoid hard chewing on that side for 24 hours.',
    'Mild sensitivity to cold or pressure for a few days is common and usually settles gradually.',
    'Contact the clinic if your bite feels uneven/high when closing your teeth or if sensitivity persists beyond 1–2 weeks.',
  ],
  'Crown Preparation': [
    'Take extra care around the temporary crown: avoid sticky, chewy foods (caramel, chewing gum) and hard crunchy foods on that side.',
    'Brush gently around the temporary crown; when flossing, slide the floss out sideways rather than pulling upward so the temporary crown does not loosen.',
    'Mild gum or temperature sensitivity around the prepared tooth is normal while the final crown is being fabricated.',
    'If the temporary crown loosens or comes off, keep it safe and contact the clinic promptly to have it re-cemented.',
  ],
  'Crown Placement': [
    'Avoid sticky or very hard foods for the first 24 hours while final luting cement reaches full strength.',
    'Once numbness subsides, chew normally and check how your teeth meet; contact the clinic for a quick bite adjustment if the crown feels high.',
    'Brush twice daily and floss carefully around the crown margins to keep the surrounding gums healthy.',
  ],
  'Scaling and Polishing': [
    'Mild gum tenderness or slight sensitivity to cold water for 24–48 hours after scaling is common and temporary.',
    'Wait 30–60 minutes after polishing before eating or drinking dark-staining items (tea, coffee, turmeric, red sauces) for the rest of the day.',
    'Brush twice daily with a soft-bristled toothbrush, floss/use interdental aids as advised, and use a desensitizing toothpaste if recommended.',
    'Warm saline rinses once or twice daily for 2–3 days help soothe mildly inflamed gums.',
  ],
  'Other dental procedures': [
    'Wait until any local anesthesia numbness wears off completely before eating or drinking hot liquids.',
    'Keep the treated area clean with gentle brushing and lukewarm rinses unless specifically instructed otherwise.',
    'Take prescribed medications only as directed and contact the clinic if unusual swelling, bleeding, or severe pain occurs.',
  ],
};

function isSurgicalSiteCategory(cat: PostOpCategory): boolean {
  return (
    cat === 'Tooth Extraction' ||
    cat === 'Surgical Extraction' ||
    cat === 'Dental Implant Placement'
  );
}

/**
 * Generates grouped, deduplicated, non-contradictory post-op instructions from the prescription's treatments.
 * Preserves existing dentist-edited/approved groups where labels match.
 */
export function buildMergedPostOpGroups(
  treatments: PrescriptionTreatmentItem[],
  existingGroups: PrescriptionPostOpGroup[] = []
): PrescriptionPostOpGroup[] {
  const validTreatments = treatments.filter((t) => t.treatmentName.trim().length > 0);
  if (validTreatments.length === 0) {
    return existingGroups.filter((g) => g.source === 'custom');
  }

  const hasSurgicalSite = validTreatments.some((t) =>
    isSurgicalSiteCategory(mapTreatmentToPostOpCategory(t.treatmentName))
  );

  // Deduplicate by (category + tooth list or treatment label) so identical category items merge cleanly
  const groupedByCategory = new Map<
    PostOpCategory,
    { labels: string[]; teeth: string[] }
  >();

  for (const item of validTreatments) {
    const cat = mapTreatmentToPostOpCategory(item.treatmentName);
    const toothSuffix =
      item.toothNumbers.length > 0 ? `Tooth ${item.toothNumbers.join(', ')}` : '';
    const label = toothSuffix ? `${item.treatmentName} (${toothSuffix})` : item.treatmentName;
    const prev = groupedByCategory.get(cat) || { labels: [], teeth: [] };
    if (!prev.labels.includes(label)) prev.labels.push(label);
    for (const t of item.toothNumbers) {
      if (!prev.teeth.includes(t)) prev.teeth.push(t);
    }
    groupedByCategory.set(cat, prev);
  }

  const existingByCat = new Map<string, PrescriptionPostOpGroup>();
  for (const g of existingGroups) {
    if (g.source !== 'custom') {
      existingByCat.set(g.category, g);
    }
  }

  const seenRules = new Set<string>();
  const result: PrescriptionPostOpGroup[] = [];

  for (const [category, info] of groupedByCategory.entries()) {
    const treatmentLabel = info.labels.join(' · ');
    const prev = existingByCat.get(category);
    if (prev && (prev.source === 'ai' || prev.approved)) {
      result.push({
        ...prev,
        treatmentLabel,
      });
      prev.instructions.forEach((line) => seenRules.add(line.trim().toLowerCase()));
      continue;
    }

    const rawTemplateLines = CLINICALLY_REVIEWED_POST_OP_TEMPLATES[category] || [];
    const filteredLines: string[] = [];

    for (const line of rawTemplateLines) {
      const normalized = line.trim().toLowerCase();
      // Conflict avoidance: when an extraction or implant surgery is also on the same prescription,
      // omit "chew normally" or immediate vigorous brushing instructions from restorative/crown/scaling templates.
      if (
        hasSurgicalSite &&
        !isSurgicalSiteCategory(category) &&
        (normalized.includes('chew normally') ||
          normalized.includes('chew gently once numbness fades'))
      ) {
        continue;
      }
      if (seenRules.has(normalized)) continue;
      seenRules.add(normalized);
      filteredLines.push(line);
    }

    // If surgical site conflicted out normal chewing on restoration, inject a harmonious reminder
    if (
      hasSurgicalSite &&
      !isSurgicalSiteCategory(category) &&
      (category === 'Dental Filling' || category === 'Crown Placement')
    ) {
      const harmonized =
        'Follow the surgical soft-diet precautions above and avoid chewing near the surgical site on the first day.';
      if (!seenRules.has(harmonized.toLowerCase())) {
        seenRules.add(harmonized.toLowerCase());
        filteredLines.unshift(harmonized);
      }
    }

    result.push({
      id: prev?.id || `POSTOP-${category.replace(/[^A-Z0-9]+/gi, '-').toUpperCase()}`,
      category,
      treatmentLabel,
      instructions:
        filteredLines.length > 0
          ? filteredLines
          : ['Follow the primary post-surgical care instructions listed above.'],
      approved: prev?.approved ?? false,
      source: 'template',
    });
  }

  for (const custom of existingGroups.filter((g) => g.source === 'custom')) {
    result.push(custom);
  }

  return result;
}
