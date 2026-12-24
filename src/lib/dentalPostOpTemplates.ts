import { ALL_TEETH_MAP } from './fdiData';
import { EXTRACTIONS_AND_SURGERY_TEMPLATES } from './postOpLibrary/extractionsAndSurgery';
import { PREVENTIVE_ORTHO_COSMETIC_TEMPLATES } from './postOpLibrary/preventiveOrthoCosmetic';
import { RESTORATIVE_AND_PROSTHO_TEMPLATES } from './postOpLibrary/restorativeAndProsthodontics';
import type {
  PostOpAddOnDefinition,
  PostOpCategory,
  PostOpInstructionEntry,
  PostOpLibraryGroup,
  PostOpTemplateDefinition,
} from './postOpLibrary/types';
import type {
  PrescriptionPostOpGroup,
  PrescriptionPostOpItem,
  PrescriptionTreatmentItem,
  TreatmentCatalogItem,
} from '../types/pms';

export type {
  PostOpAddOnDefinition,
  PostOpCategory,
  PostOpInstructionEntry,
  PostOpLibraryGroup,
  PostOpTemplateDefinition,
};

export const POST_OP_LIBRARY_LIST: PostOpTemplateDefinition[] = [
  ...EXTRACTIONS_AND_SURGERY_TEMPLATES,
  ...RESTORATIVE_AND_PROSTHO_TEMPLATES,
  ...PREVENTIVE_ORTHO_COSMETIC_TEMPLATES,
];

export const POST_OP_TEMPLATE_MAP: Record<PostOpCategory, PostOpTemplateDefinition> =
  POST_OP_LIBRARY_LIST.reduce(
    (acc, tpl) => {
      acc[tpl.category] = tpl;
      return acc;
    },
    {} as Record<PostOpCategory, PostOpTemplateDefinition>
  );

export const POST_OP_LIBRARY_GROUPS: PostOpLibraryGroup[] = [
  'Extractions & Implants',
  'Minor Oral Surgery',
  'Root Canal & Restorative',
  'Crowns & Veneers',
  'Dentures',
  'Preventive & Whitening',
  'Orthodontics',
  'General',
];

export function formatPostOpInstructionString(heading: string | undefined, text: string): string {
  const cleanText = text.trim();
  const cleanHeading = (heading || '').trim().replace(/:+$/, '');
  if (!cleanText) return '';
  if (!cleanHeading) return cleanText;
  return `${cleanHeading}: ${cleanText}`;
}

export function parsePostOpInstructionString(raw: string): { heading: string; text: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { heading: '', text: '' };
  // Split only when prefix looks like a short descriptive heading (<= 75 chars before colon)
  const colonIdx = trimmed.indexOf(': ');
  if (colonIdx > 0 && colonIdx <= 75) {
    const candidate = trimmed.slice(0, colonIdx).trim();
    const rest = trimmed.slice(colonIdx + 2).trim();
    // Avoid splitting normal sentences that happen to contain a colon mid-clause
    if (rest && !candidate.includes('.')) {
      return { heading: candidate, text: rest };
    }
  }
  return { heading: '', text: trimmed };
}

export function buildInstructionStringsFromItems(items: PrescriptionPostOpItem[]): string[] {
  return items
    .filter((item) => item.selected && item.text.trim().length > 0)
    .map((item) => formatPostOpInstructionString(item.heading, item.text));
}

export function ensureGroupItems(group: PrescriptionPostOpGroup): PrescriptionPostOpItem[] {
  if (Array.isArray(group.items) && group.items.length > 0) {
    return group.items;
  }
  return (group.instructions || [])
    .filter((s) => typeof s === 'string' && s.trim().length > 0)
    .map((raw, idx) => {
      const parsed = parsePostOpInstructionString(raw);
      return {
        id: `${group.id}-I${idx}`,
        heading: parsed.heading,
        text: parsed.text,
        selected: true,
      };
    });
}

export function syncGroupInstructionsFromItems(
  group: PrescriptionPostOpGroup,
  nextItems: PrescriptionPostOpItem[]
): PrescriptionPostOpGroup {
  return {
    ...group,
    items: nextItems,
    instructions: buildInstructionStringsFromItems(nextItems),
  };
}

export const CLINICALLY_REVIEWED_POST_OP_TEMPLATES: Record<PostOpCategory, string[]> =
  POST_OP_LIBRARY_LIST.reduce(
    (acc, tpl) => {
      acc[tpl.category] = tpl.instructions.map((entry) =>
        formatPostOpInstructionString(entry.heading, entry.text)
      );
      return acc;
    },
    {} as Record<PostOpCategory, string[]>
  );

export const STANDARD_PROCEDURE_FALLBACKS: Array<{
  name: string;
  category: string;
  defaultCharge: number;
  description: string;
}> = [
  { name: 'Consultation', category: 'Consultation', defaultCharge: 300, description: 'Routine oral examination and treatment planning' },
  { name: 'Tooth Extraction', category: 'Oral Surgery', defaultCharge: 1000, description: 'Simple tooth extraction under local anesthesia' },
  { name: 'Surgical Extraction', category: 'Oral Surgery', defaultCharge: 3500, description: 'Surgical extraction of fractured or complex tooth' },
  { name: 'Impacted Tooth Removal', category: 'Oral Surgery', defaultCharge: 4500, description: 'Surgical removal of impacted / wisdom tooth' },
  { name: 'Incision and Drainage', category: 'Oral Surgery', defaultCharge: 2000, description: 'Surgical incision and drainage of dental abscess' },
  { name: 'Oral Biopsy', category: 'Oral Surgery', defaultCharge: 3500, description: 'Incisional or excisional soft-tissue biopsy' },
  { name: 'Frenectomy', category: 'Oral Surgery', defaultCharge: 4000, description: 'Labial or lingual frenectomy release procedure' },
  { name: 'Alveoloplasty', category: 'Oral Surgery', defaultCharge: 3500, description: 'Surgical ridge bone contouring and smoothing' },
  { name: 'Minor Oral Surgery', category: 'Oral Surgery', defaultCharge: 3000, description: 'Minor intraoral surgical procedure' },
  { name: 'Dental Implant', category: 'Implantology', defaultCharge: 22000, description: 'Dental implant fixture placement' },
  { name: 'Implant Crown', category: 'Implantology', defaultCharge: 9000, description: 'Prosthetic crown placement over dental implant' },
  { name: 'Root Canal Treatment', category: 'Endodontics', defaultCharge: 4500, description: 'Root canal biomechanical preparation and obturation' },
  { name: 'Re-RCT', category: 'Endodontics', defaultCharge: 5500, description: 'Endodontic retreatment of previously treated tooth' },
  { name: 'Scaling and Polishing', category: 'Preventive', defaultCharge: 1200, description: 'Ultrasonic scaling and polishing' },
  { name: 'Deep Scaling and Root Planing', category: 'Preventive', defaultCharge: 2500, description: 'Subgingival scaling and root planing (SRP)' },
  { name: 'Composite Filling', category: 'Restorative', defaultCharge: 1500, description: 'Tooth-colored composite restoration' },
  { name: 'GIC Filling', category: 'Restorative', defaultCharge: 1000, description: 'Glass ionomer cement restoration' },
  { name: 'Zirconia Crown', category: 'Prosthodontics', defaultCharge: 8500, description: 'Zirconia ceramic crown cementation' },
  { name: 'PFM Crown', category: 'Prosthodontics', defaultCharge: 4500, description: 'Porcelain fused to metal crown cementation' },
  { name: 'Metal Crown', category: 'Prosthodontics', defaultCharge: 3000, description: 'Full-metal / alloy crown cementation' },
  { name: 'Temporary Crown', category: 'Prosthodontics', defaultCharge: 1000, description: 'Interim provisional crown placement' },
  { name: 'Ceramic / E.max Crown', category: 'Prosthodontics', defaultCharge: 11000, description: 'All-ceramic / E.max crown cementation' },
  { name: 'Crown Preparation', category: 'Prosthodontics', defaultCharge: 2500, description: 'Tooth preparation and temporary crown placement' },
  { name: 'Crown Placement', category: 'Prosthodontics', defaultCharge: 5000, description: 'Final crown cementation and occlusal adjustment' },
  { name: 'Porcelain Veneers', category: 'Cosmetic', defaultCharge: 12000, description: 'Bonded ceramic / porcelain labial veneer' },
  { name: 'Composite Veneers', category: 'Cosmetic', defaultCharge: 4500, description: 'Direct sculpted composite resin veneer' },
  { name: 'Tooth Whitening', category: 'Cosmetic', defaultCharge: 6000, description: 'In-office clinical teeth whitening' },
  { name: 'Complete Denture', category: 'Prosthodontics', defaultCharge: 18000, description: 'Full removable complete denture prosthesis' },
  { name: 'Removable Partial Denture', category: 'Prosthodontics', defaultCharge: 8000, description: 'Removable partial denture prosthesis (RPD)' },
  { name: 'Fixed Braces', category: 'Orthodontics', defaultCharge: 28000, description: 'Fixed bracket orthodontic appliance therapy' },
  { name: 'Clear Aligners', category: 'Orthodontics', defaultCharge: 65000, description: 'Removable clear aligner orthodontic therapy' },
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

  // Minor oral surgery & impacted teeth
  if (
    n.includes('impacted') ||
    (n.includes('wisdom') && (n.includes('extract') || n.includes('remov') || n.includes('surg') || n.includes('tooth')))
  ) {
    return 'Impacted Tooth Removal';
  }
  if (n.includes('surgical') && n.includes('extract')) return 'Surgical Extraction';
  if (n.includes('transalveolar') || n.includes('disimpaction')) return 'Impacted Tooth Removal';
  if ((n.includes('incision') && n.includes('drain')) || n.includes('i&d') || n.includes('abscess drain')) {
    return 'Incision and Drainage';
  }
  if (n.includes('biopsy')) return 'Oral Biopsy';
  if (n.includes('frenect') || n.includes('tongue tie') || n.includes('lip tie')) return 'Frenectomy';
  if (n.includes('alveoloplast') || n.includes('bone contour') || n.includes('ridge smooth')) {
    return 'Alveoloplasty';
  }
  if (n.includes('minor oral surg') || n.includes('apicoect') || n.includes('cyst') || n.includes('opercul')) {
    return 'Minor Oral Surgery';
  }
  if (n.includes('extract') || n.includes('exo')) return 'Tooth Extraction';

  // Implants (implant crown handled as crown placement below)
  if (n.includes('implant') && (n.includes('crown') || n.includes('cap'))) {
    if (n.includes('zircon')) return 'Zirconia Crown';
    if (n.includes('pfm')) return 'PFM Crown';
    if (n.includes('e.max') || n.includes('emax') || n.includes('ceramic')) return 'Ceramic / E.max Crown';
    if (n.includes('metal')) return 'Metal Crown';
    if (n.includes('temp')) return 'Temporary Crown';
    return 'Crown Placement';
  }
  if (n.includes('implant')) return 'Dental Implant Placement';

  // Endodontics
  if (n.includes('re-rct') || n.includes('rerct') || n.includes('retreat')) return 'Re-RCT';
  if (n.includes('root canal') || n.includes('rct') || n.includes('endodont') || n.includes('post and core') || n.includes('post & core')) {
    return 'Root Canal Treatment';
  }

  // Veneers (before composite/ceramic generic checks)
  if (n.includes('composite veneer')) return 'Composite Veneers';
  if (n.includes('veneer') || n.includes('laminate')) return 'Porcelain Veneers';

  // Crowns (5 specific types + prep + generic)
  if (n.includes('temp') && (n.includes('crown') || n.includes('cap') || n.includes('provisional'))) {
    return 'Temporary Crown';
  }
  if (n.includes('crown prep') || n.includes('tooth prep')) return 'Crown Preparation';
  if (n.includes('zircon')) return 'Zirconia Crown';
  if (n.includes('pfm') || n.includes('porcelain fused')) return 'PFM Crown';
  if (n.includes('e.max') || n.includes('emax') || n.includes('lithium disilicate') || n.includes('all-ceramic') || n.includes('all ceramic') || (n.includes('ceramic') && (n.includes('crown') || n.includes('cap')))) {
    return 'Ceramic / E.max Crown';
  }
  if ((n.includes('metal') || n.includes('ss crown') || n.includes('stainless steel')) && (n.includes('crown') || n.includes('cap'))) {
    return 'Metal Crown';
  }
  if (n.includes('crown') || n.includes('cap') || n.includes('bridge')) return 'Crown Placement';

  // Fillings
  if (n.includes('gic') || n.includes('glass ionomer')) return 'GIC Filling';
  if (n.includes('composite')) return 'Composite Filling';
  if (n.includes('filling') || n.includes('restor')) return 'Dental Filling';

  // Dentures
  if (n.includes('partial denture') || n.includes('rpd') || n.includes('flipper')) {
    return 'Removable Partial Dentures';
  }
  if (n.includes('complete denture') || n.includes('full denture') || n.includes('denture')) {
    return 'Complete Dentures';
  }

  // Orthodontics
  if (n.includes('aligner') || n.includes('invisalign')) return 'Clear Aligners';
  if (n.includes('brace') || n.includes('bracket') || n.includes('orthodont')) return 'Fixed Braces';

  // Preventive & Whitening
  if (n.includes('deep scal') || n.includes('root plan') || n.includes('srp') || n.includes('curett')) {
    return 'Deep Scaling and Root Planing';
  }
  if (n.includes('scal') || n.includes('polish') || n.includes('clean') || n.includes('prophylax')) {
    return 'Scaling and Polishing';
  }
  if (n.includes('whiten') || n.includes('bleach')) return 'Tooth Whitening';

  return 'Other dental procedures';
}

function isSurgicalSiteCategory(cat: PostOpCategory): boolean {
  return Boolean(POST_OP_TEMPLATE_MAP[cat]?.isSurgical);
}

export function createGroupFromTemplate(
  category: PostOpCategory,
  treatmentLabel?: string,
  options?: {
    id?: string;
    selectedAddOns?: string[];
    approved?: boolean;
    skipDedupeTags?: Set<string>;
    hasSurgicalSiteOnVisit?: boolean;
    excludedFromPrescription?: boolean;
  }
): PrescriptionPostOpGroup {
  const tpl = POST_OP_TEMPLATE_MAP[category] || POST_OP_TEMPLATE_MAP['Other dental procedures'];
  const groupId = options?.id || `POSTOP-${category.replace(/[^A-Z0-9]+/gi, '-').toUpperCase()}`;
  const skipTags = options?.skipDedupeTags;
  const activeAddOns = options?.selectedAddOns || [];

  const items: PrescriptionPostOpItem[] = [];

  for (const entry of tpl.instructions) {
    // Conflict guard: when a surgical procedure is also present in the same visit,
    // skip generic restorative "chew normally" or "chew gently once numbness fades" wording
    if (
      options?.hasSurgicalSiteOnVisit &&
      !tpl.isSurgical &&
      /chew normally|chew gently once numbness fades|gradually chew normally/i.test(entry.text)
    ) {
      continue;
    }
    if (skipTags && entry.dedupeTag && skipTags.has(entry.dedupeTag)) {
      continue;
    }
    if (skipTags && entry.dedupeTag) {
      skipTags.add(entry.dedupeTag);
    }
    items.push({
      id: `${groupId}-${entry.key}`,
      heading: entry.heading,
      text: entry.text,
      selected: entry.defaultSelected !== false,
      dedupeTag: entry.dedupeTag,
    });
  }

  // Harmonize non-surgical crown/filling groups when paired with a surgical extraction/implant
  if (
    options?.hasSurgicalSiteOnVisit &&
    !tpl.isSurgical &&
    (category === 'Dental Filling' ||
      category === 'Composite Filling' ||
      category === 'GIC Filling' ||
      category === 'Crown Placement' ||
      category === 'Zirconia Crown' ||
      category === 'PFM Crown' ||
      category === 'Metal Crown' ||
      category === 'Ceramic / E.max Crown')
  ) {
    items.unshift({
      id: `${groupId}-harmonized-soft-diet`,
      heading: 'Follow Surgical Soft-Diet Precautions First',
      text: 'Because you also had a surgical procedure today, follow the soft-diet and chewing precautions listed under your surgical instructions above and avoid chewing near the surgical site.',
      selected: true,
    });
  }

  // Append explicitly enabled optional add-on instructions
  if (tpl.addOns && activeAddOns.length > 0) {
    for (const addOn of tpl.addOns) {
      if (!activeAddOns.includes(addOn.key)) continue;
      for (const entry of addOn.instructions) {
        items.push({
          id: `${groupId}-${addOn.key}-${entry.key}`,
          heading: entry.heading,
          text: entry.text,
          selected: true,
          addOnKey: addOn.key,
          addOnLabel: addOn.label,
          dedupeTag: entry.dedupeTag,
        });
      }
    }
  }

  return {
    id: groupId,
    category: tpl.category,
    treatmentLabel: treatmentLabel || tpl.displayName,
    items,
    instructions: buildInstructionStringsFromItems(items),
    approved: options?.approved ?? true,
    source: 'template',
    templateKey: tpl.category,
    selectedAddOns: [...activeAddOns],
    excludedFromPrescription: options?.excludedFromPrescription,
  };
}

export function toggleTemplateAddOnInGroup(
  group: PrescriptionPostOpGroup,
  addOnKey: string,
  enabled: boolean
): PrescriptionPostOpGroup {
  const cat = (group.templateKey || group.category) as PostOpCategory;
  const tpl = POST_OP_TEMPLATE_MAP[cat];
  if (!tpl || !tpl.addOns) return group;
  const addOn = tpl.addOns.find((a) => a.key === addOnKey);
  if (!addOn) return group;

  const prevAddOns = new Set(group.selectedAddOns || []);
  const currentItems = ensureGroupItems(group);

  let nextItems: PrescriptionPostOpItem[];
  if (enabled) {
    prevAddOns.add(addOnKey);
    const existingKeys = new Set(currentItems.map((i) => i.id));
    const additions: PrescriptionPostOpItem[] = addOn.instructions
      .map((entry) => ({
        id: `${group.id}-${addOnKey}-${entry.key}`,
        heading: entry.heading,
        text: entry.text,
        selected: true,
        addOnKey,
        addOnLabel: addOn.label,
        dedupeTag: entry.dedupeTag,
      }))
      .filter((item) => !existingKeys.has(item.id));
    nextItems = [...currentItems, ...additions];
  } else {
    prevAddOns.delete(addOnKey);
    nextItems = currentItems.filter((item) => item.addOnKey !== addOnKey);
  }

  return {
    ...group,
    selectedAddOns: Array.from(prevAddOns),
    items: nextItems,
    instructions: buildInstructionStringsFromItems(nextItems),
  };
}

/**
 * Generates grouped, deduplicated, non-contradictory post-op instructions from the prescription's treatments.
 * Preserves dentist edits, unchecked items, enabled add-ons, AI drafts, and custom groups.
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

  // Order surgical categories first so primary surgical precautions (no spit/rinse, cold compress, emergency warning)
  // are placed at the top and deduplicated cleanly across secondary procedures.
  const groupedByCategory = new Map<PostOpCategory, { labels: string[]; teeth: string[] }>();

  const sortedTreatments = [...validTreatments].sort((a, b) => {
    const aSurg = isSurgicalSiteCategory(mapTreatmentToPostOpCategory(a.treatmentName)) ? 0 : 1;
    const bSurg = isSurgicalSiteCategory(mapTreatmentToPostOpCategory(b.treatmentName)) ? 0 : 1;
    return aSurg - bSurg;
  });

  for (const item of sortedTreatments) {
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

  const masterExcluded = existingGroups.some((g) => g.excludedFromPrescription);
  const usedDedupeTags = new Set<string>();
  const result: PrescriptionPostOpGroup[] = [];

  for (const [category, info] of groupedByCategory.entries()) {
    const treatmentLabel = info.labels.join(' · ');
    const prev = existingByCat.get(category);

    if (prev) {
      const prevItems = ensureGroupItems(prev);
      for (const it of prevItems) {
        if (it.selected && it.dedupeTag) {
          usedDedupeTags.add(it.dedupeTag);
        }
      }
      result.push({
        ...prev,
        treatmentLabel,
        items: prevItems,
        instructions: buildInstructionStringsFromItems(prevItems),
      });
      continue;
    }

    // Automatically enable optional surgical add-on ONLY when the user explicitly chose a surgical/wisdom extraction label
    const autoAddOns: string[] = [];
    const joinedLabelsLower = info.labels.join(' ').toLowerCase();
    if (
      category === 'Tooth Extraction' &&
      (joinedLabelsLower.includes('wisdom') || joinedLabelsLower.includes('surgical'))
    ) {
      autoAddOns.push('surgical_wisdom_ext');
    }

    const built = createGroupFromTemplate(category, treatmentLabel, {
      selectedAddOns: autoAddOns,
      approved: true,
      skipDedupeTags: usedDedupeTags,
      hasSurgicalSiteOnVisit: hasSurgicalSite,
      excludedFromPrescription: masterExcluded || undefined,
    });
    result.push(built);
  }

  // Keep manually added library templates and custom groups intact
  for (const extra of existingGroups.filter(
    (g) => g.source === 'custom' || (g.id.startsWith('POSTOP-LIB-') && !groupedByCategory.has(g.category as PostOpCategory))
  )) {
    result.push(extra);
  }

  return result;
}
