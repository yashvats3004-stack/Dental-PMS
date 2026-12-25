import type { PostOpInstructionEntry, PostOpTemplateDefinition } from './types';

function makePermanentCrownInstructions(
  materialNote: string,
  careSpecificLine: string,
  keyPrefix: string
): PostOpInstructionEntry[] {
  return [
    {
      key: `${keyPrefix}-numbness`,
      heading: 'Wait Until Numbness Fades',
      text: 'Wait until full feeling returns to lips, tongue, and cheeks before eating or drinking hot liquids.',
      dedupeTag: 'numbness_wait',
    },
    {
      key: `${keyPrefix}-sensitivity`,
      heading: 'Mild Gum Tenderness',
      text: `Slight gum soreness or awareness around your new ${materialNote} is normal for a few days.`,
    },
    {
      key: `${keyPrefix}-thermal`,
      heading: 'Temporary Hot/Cold Sensitivity',
      text: 'If the tooth has not had a root canal, mild cold sensitivity can last a few days. Desensitizing toothpaste helps.',
    },
    {
      key: `${keyPrefix}-diet`,
      heading: 'First 24 Hours Diet',
      text: 'Avoid sticky (gum, toffee, caramel) or very hard foods on that tooth for 24 hours while the cement fully sets.',
    },
    {
      key: `${keyPrefix}-material`,
      heading: 'Material Care',
      text: careSpecificLine,
    },
    {
      key: `${keyPrefix}-hygiene`,
      heading: 'Brush Along the Gumline',
      text: 'Brush twice daily with a soft brush and fluoride toothpaste to prevent decay under the crown edge.',
    },
    {
      key: `${keyPrefix}-floss`,
      heading: 'Floss Daily',
      text: 'Floss gently once daily between the crown and nearby teeth to keep gums healthy.',
    },
    {
      key: `${keyPrefix}-hard-objects`,
      heading: 'Protect Against Hard Biting',
      text: 'Never bite ice, pens, fingernails, bones, or packets with the crown. Ask about a nightguard if you grind your teeth.',
    },
    {
      key: `${keyPrefix}-bite`,
      heading: 'Check Bite Comfort',
      text: 'If the crown feels “high” or sore when biting once numbness wears off, call us for a quick adjustment.',
    },
    {
      key: `${keyPrefix}-loose`,
      heading: 'If Loose or Chipped',
      text: 'Keep a loose or detached crown in a clean box and call promptly. Never use household glue.',
    },
    {
      key: `${keyPrefix}-checkup`,
      heading: 'Regular Check-Ups',
      text: 'Keep routine 6-month check-ups to protect the crown edges and gums.',
    },
    {
      key: `${keyPrefix}-warning`,
      heading: 'Warning Signs',
      text: 'Call promptly for throbbing pain, sharp pain on biting, gum swelling, or a loose/chipped crown.',
    },
  ];
}

export const RESTORATIVE_AND_PROSTHO_TEMPLATES: PostOpTemplateDefinition[] = [
  {
    category: 'Zirconia Crown',
    displayName: 'Zirconia Crown Placement',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Permanent monolithic or layered zirconia crown cementation.',
    instructions: makePermanentCrownInstructions(
      'zirconia crown',
      'Zirconia is very strong and stain-resistant, but still avoid biting ice or bones. Use non-abrasive toothpaste.',
      'zc'
    ),
  },
  {
    category: 'PFM Crown',
    displayName: 'PFM Crown (Porcelain Fused to Metal)',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Permanent porcelain-fused-to-metal crown cementation.',
    instructions: makePermanentCrownInstructions(
      'PFM crown',
      'The porcelain outer layer can chip on very hard foods (ice, nuts, bones). Keep the gumline gently brushed.',
      'pfm'
    ),
  },
  {
    category: 'Metal Crown',
    displayName: 'Metal Crown Placement',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Permanent full-metal / stainless steel / cast alloy crown cementation.',
    instructions: makePermanentCrownInstructions(
      'metal crown',
      'Metal crowns are highly durable. Brief hot/cold awareness is normal if the tooth is vital; avoid sticky foods on day 1.',
      'mc'
    ),
  },
  {
    category: 'Ceramic / E.max Crown',
    displayName: 'Ceramic / E.max Crown Placement',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Permanent lithium disilicate (E.max) or all-ceramic crown.',
    instructions: makePermanentCrownInstructions(
      'all-ceramic / E.max crown',
      'Avoid tearing hard crusts or biting ice. Use a soft brush and non-abrasive toothpaste to preserve its polish.',
      'emax'
    ),
  },
  {
    category: 'Temporary Crown',
    displayName: 'Temporary Crown Care',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Interim provisional crown held with softer temporary cement.',
    instructions: [
      {
        key: 'tc-vs-perm',
        heading: 'Temporary Only',
        text: 'Your temporary crown uses gentle cement and needs extra care until your permanent crown is placed.',
      },
      {
        key: 'tc-numbness',
        heading: 'Wait Until Numbness Fades',
        text: 'Do not eat or drink hot liquids until numbness completely wears off.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'tc-sensitivity',
        heading: 'Mild Sensitivity',
        text: 'Light gum soreness or temperature sensitivity is normal. Gentle warm salt-water rinses can soothe gums.',
      },
      {
        key: 'tc-diet',
        heading: 'Avoid Sticky & Hard Foods',
        text: 'Skip gum, caramel, toffee, nuts, ice, and crunchy snacks. Chew mainly on the opposite side.',
      },
      {
        key: 'tc-brushing',
        heading: 'Gentle Brushing',
        text: 'Brush gently twice daily with a soft toothbrush around the gumline.',
      },
      {
        key: 'tc-floss',
        heading: 'Floss Sideways',
        text: 'Slide floss out sideways instead of snapping upward so you do not pull off the temporary crown.',
      },
      {
        key: 'tc-hard-objects',
        heading: 'No Hard Objects',
        text: 'Do not bite nails, pens, or wrappers with the temporary tooth.',
      },
      {
        key: 'tc-bite',
        heading: 'High or Sharp Spot',
        text: 'Call us if the crown feels high, uneven, or sharp against your tongue or cheek.',
      },
      {
        key: 'tc-comes-off',
        heading: 'If It Comes Off',
        text: 'Save it in a clean box and call promptly for re-cementation so nearby teeth do not shift. Never swallow it or use household glue.',
      },
      {
        key: 'tc-next-visit',
        heading: 'Keep Final Crown Visit',
        text: 'Do not delay your permanent crown appointment—temporaries are for short-term protection only.',
      },
      {
        key: 'tc-warning',
        heading: 'Warning Signs',
        text: 'Call for worsening pain, gum swelling, lingering sensitivity, or repeated looseness.',
      },
    ],
  },
  {
    category: 'Crown Preparation',
    displayName: 'Crown Preparation (With Temporary Crown)',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Tooth preparation and interim provisional crown delivery.',
    instructions: [
      {
        key: 'cp-temp',
        heading: 'Temporary Crown Protection',
        text: 'Your temporary crown uses softer cement—treat it gently until your final crown is ready.',
      },
      {
        key: 'cp-diet',
        heading: 'Avoid Sticky & Hard Foods',
        text: 'Skip gum, caramel, nuts, ice, and crunchy foods. Chew mainly on the opposite side.',
      },
      {
        key: 'cp-floss',
        heading: 'Brush Gently & Floss Sideways',
        text: 'Brush softly twice daily. Slide floss out sideways rather than pulling straight up.',
      },
      {
        key: 'cp-sens',
        heading: 'Mild Sensitivity',
        text: 'Light gum tenderness or hot/cold sensitivity is normal. Warm salt-water rinses help.',
      },
      {
        key: 'cp-off',
        heading: 'If Loose or High',
        text: 'Save a detached temporary crown and call promptly to re-cement it. Never use household glue.',
      },
      {
        key: 'cp-warning',
        heading: 'Warning Signs',
        text: 'Call for worsening pain, night throbbing, or gum swelling.',
      },
    ],
  },
  {
    category: 'Crown Placement',
    displayName: 'Crown / Cap Placement (Permanent)',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'General permanent crown/bridge cementation template.',
    instructions: makePermanentCrownInstructions(
      'crown',
      'Avoid biting ice, hard nuts, or opening packets with your teeth to keep your crown intact.',
      'cg'
    ),
  },
  {
    category: 'Root Canal Treatment',
    displayName: 'Root Canal Treatment (RCT)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'Single-visit or multi-visit endodontic therapy.',
    instructions: [
      {
        key: 'rct-tenderness',
        heading: 'Normal Soreness',
        text: 'Mild ache or tenderness when biting is common for a few days as surrounding tissues calm down.',
      },
      {
        key: 'rct-duration',
        heading: 'Gradual Improvement',
        text: 'Discomfort should steadily improve over several days rather than getting worse.',
      },
      {
        key: 'rct-no-chew',
        heading: 'Do Not Chew on Treated Tooth',
        text: 'Wait until numbness fades, and avoid chewing on this tooth until the final filling or crown is placed.',
      },
      {
        key: 'rct-temp-fill',
        heading: 'Protect Temporary Filling',
        text: 'Do not pick at the temporary filling with your tongue, nails, or toothpicks so the seal stays tight.',
      },
      {
        key: 'rct-diet',
        heading: 'Avoid Hard & Sticky Foods',
        text: 'Chew on the opposite side. Avoid nuts, ice, gum, caramel, and crunchy snacks on that tooth.',
      },
      {
        key: 'rct-hygiene',
        heading: 'Gentle Brushing',
        text: 'Brush gently twice daily with a soft brush and fluoride toothpaste.',
      },
      {
        key: 'rct-floss',
        heading: 'Careful Flossing',
        text: 'Slide floss out sideways around a temporary filling instead of snapping upward.',
      },
      {
        key: 'rct-meds',
        heading: 'Medicines',
        text: 'Take only prescribed medicines on schedule. Not every root canal needs antibiotics.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'rct-visits',
        heading: 'Attend All Visits',
        text: 'Keep every scheduled RCT visit so bacteria do not re-enter the canals.',
      },
      {
        key: 'rct-final-crown',
        heading: 'Get Final Filling / Crown',
        text: 'Do not delay the final restoration or crown—unprotected RCT teeth can crack or fracture.',
      },
      {
        key: 'rct-temp-lost',
        heading: 'If Temporary Filling Falls Out',
        text: 'Rinse gently with lukewarm water, avoid chewing on that side, and call us promptly to reseal it.',
      },
      {
        key: 'rct-worsening-pain',
        heading: 'If Pain Worsens',
        text: 'Call promptly if pain grows sharper after 2 days, wakes you at night, or feels high when biting.',
      },
      {
        key: 'rct-swelling',
        heading: 'Urgent Warning Signs',
        text: 'Call urgently for gum/cheek swelling, pus, bad taste, or fever. Seek emergency care for rapid face/neck swelling or trouble swallowing/breathing.',
        dedupeTag: 'emergency_warning',
      },
      {
        key: 'rct-contact',
        heading: 'Other Concerns',
        text: 'Contact us for medicine rash/allergy, prolonged numbness, or uneven bite.',
      },
      {
        key: 'rct-longterm',
        heading: 'Long-Term Care',
        text: 'Keep twice-daily brushing, daily flossing, and regular check-ups/X-rays after the final crown.',
      },
    ],
    addOns: [
      {
        key: 'rct_retreatment',
        label: 'Retreatment (Re-RCT)',
        clinicalSummary: 'Additional healing/flare-up guidance for previously filled canals.',
        instructions: [
          {
            key: 'rerct-flare',
            heading: 'Possible Flare-Up',
            text: 'Tenderness can be slightly stronger after retreatment. Call promptly if swelling or worsening pain appears.',
          },
          {
            key: 'rerct-guarded',
            heading: 'Follow-Up X-Rays',
            text: 'Attend periodic reviews/X-rays to confirm bone healing, and place the final crown promptly.',
          },
        ],
      },
      {
        key: 'post_and_core',
        label: 'Post and Core Procedure',
        clinicalSummary: 'Extra protection for structural build-up before final crown.',
        instructions: [
          {
            key: 'pc-protect',
            heading: 'Protect Core Build-Up',
            text: 'The core is not built for heavy chewing alone—avoid hard foods and get your final crown promptly.',
          },
          {
            key: 'pc-loose',
            heading: 'Report Looseness',
            text: 'Call right away if the core or temporary cover feels loose, sharp, or chipped.',
          },
        ],
      },
    ],
  },
  {
    category: 'Re-RCT',
    displayName: 'Root Canal Retreatment (Re-RCT)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'Endodontic retreatment of previously obturated tooth.',
    instructions: [
      {
        key: 'rr-tenderness',
        heading: 'Expected Soreness',
        text: 'Mild to moderate bite tenderness is common after retreatment and usually settles steadily.',
      },
      {
        key: 'rr-no-chew',
        heading: 'Do Not Chew on Tooth',
        text: 'Avoid hard or sticky foods on this tooth until the final filling or crown is placed.',
      },
      {
        key: 'rr-temp',
        heading: 'Protect Temporary Seal',
        text: 'Do not pick at the temporary filling and slide floss out sideways. Call promptly if it falls out.',
      },
      {
        key: 'rr-hygiene',
        heading: 'Gentle Hygiene',
        text: 'Brush softly twice daily and rinse gently with lukewarm water after meals.',
      },
      {
        key: 'rr-meds',
        heading: 'Medicines',
        text: 'Take prescribed medicines strictly as directed. Do not alter daily medicines without advice.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'rr-followup',
        heading: 'Follow-Up & X-Rays',
        text: 'Attend all visits for final crown placement and periodic X-ray checks.',
      },
      {
        key: 'rr-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call urgently for worsening pain after 2–3 days, swelling, pus, fever, or high bite. Seek emergency care for breathing or swallowing trouble.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Composite Filling',
    displayName: 'Composite Filling (Tooth-Colored)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'Light-cured direct resin composite restoration.',
    instructions: [
      {
        key: 'cf-numb',
        heading: 'Wait Until Numbness Fades',
        text: 'Do not eat or drink hot liquids until numbness completely wears off.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'cf-biting',
        heading: 'Avoid Lip/Cheek Biting',
        text: 'Take care not to accidentally bite or chew your numb lip, cheek, or tongue (watch children closely).',
      },
      {
        key: 'cf-sens',
        heading: 'Temporary Sensitivity',
        text: 'Mild cold or pressure sensitivity can last a few days to weeks. Desensitizing toothpaste helps.',
      },
      {
        key: 'cf-pressure',
        heading: 'Gentle First Day',
        text: 'Avoid heavy biting force on the newly filled tooth on day 1.',
      },
      {
        key: 'cf-hard',
        heading: 'Avoid Very Hard Items',
        text: 'Do not bite ice, hard nuts, bones, or packets with the filling.',
      },
      {
        key: 'cf-stain',
        heading: 'Avoid Heavy Stains (24 Hours)',
        text: 'Limit tea, coffee, turmeric, red sauces, and tobacco today to keep the polish bright.',
      },
      {
        key: 'cf-hygiene',
        heading: 'Brush & Floss',
        text: 'Resume gentle twice-daily brushing and daily flossing to prevent new decay.',
      },
      {
        key: 'cf-bite',
        heading: 'High Bite Check',
        text: 'Call us if the tooth hits first, feels “high,” or hurts when biting down.',
      },
      {
        key: 'cf-fracture',
        heading: 'If Chipped or Rough',
        text: 'Avoid chewing on that side and call promptly if a piece breaks off or feels sharp.',
      },
      {
        key: 'cf-followup',
        heading: 'Routine Check-Ups',
        text: 'Maintain regular check-ups so we can check the seal and polish.',
      },
      {
        key: 'cf-warning',
        heading: 'Warning Signs',
        text: 'Call for worsening pain, lingering hot/cold ache, night pain, or gum swelling.',
      },
    ],
  },
  {
    category: 'GIC Filling',
    displayName: 'GIC Filling (Glass Ionomer Cement)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'Glass ionomer restoration requiring 24-hour maturation.',
    instructions: [
      {
        key: 'gic-numb',
        heading: 'Wait Until Numbness Fades',
        text: 'Do not eat or drink hot liquids until numbness completely wears off.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'gic-24h',
        heading: 'Soft Food for 24 Hours',
        text: 'GIC finishes hardening over 24 hours. Eat soft food and chew on the opposite side today.',
      },
      {
        key: 'gic-sens',
        heading: 'Mild Sensitivity',
        text: 'Light cold or biting sensitivity usually settles within a few days.',
      },
      {
        key: 'gic-hygiene',
        heading: 'Gentle Hygiene',
        text: 'Brush gently twice daily with a soft brush and avoid picking at the filling edge.',
      },
      {
        key: 'gic-bite',
        heading: 'High Bite or Chip',
        text: 'Call promptly if the filling feels high, rough, sharp, chipped, or loose.',
      },
      {
        key: 'gic-warning',
        heading: 'Warning Signs',
        text: 'Contact us for throbbing pain, lingering sensitivity, or gum swelling.',
      },
    ],
  },
  {
    category: 'Dental Filling',
    displayName: 'Dental Filling (General)',
    libraryGroup: 'Root Canal & Restorative',
    clinicalNote: 'General direct restoration template.',
    instructions: [
      {
        key: 'df-numb',
        heading: 'Wait Until Numbness Fades',
        text: 'Wait until full feeling returns before eating or drinking hot liquids.',
        dedupeTag: 'numbness_wait',
      },
      {
        key: 'df-load',
        heading: 'Gentle Chewing Initially',
        text: 'Chew softly once numbness fades (for GIC fillings, avoid hard chewing on that side for 24 hours).',
      },
      {
        key: 'df-sens',
        heading: 'Mild Sensitivity',
        text: 'Brief cold or biting sensitivity is common and settles gradually.',
      },
      {
        key: 'df-hygiene',
        heading: 'Brush & Floss',
        text: 'Brush twice daily and floss gently around the filling.',
      },
      {
        key: 'df-bite',
        heading: 'High Bite or Chip',
        text: 'Call promptly if the tooth feels high, sharp, chipped, or loses filling material.',
      },
      {
        key: 'df-warning',
        heading: 'Warning Signs',
        text: 'Call for worsening pain, lingering hot/cold ache, or gum swelling.',
      },
    ],
  },
  {
    category: 'Porcelain Veneers',
    displayName: 'Porcelain Veneers',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Bonded ceramic/porcelain labial veneers.',
    instructions: [
      {
        key: 'pv-sens',
        heading: 'Mild Sensitivity',
        text: 'Brief cold or gumline sensitivity is normal for 1–2 weeks. Desensitizing paste helps.',
      },
      {
        key: 'pv-hard-obj',
        heading: 'Do Not Bite Directly Into Hard Foods',
        text: 'Slice apples, carrots, and crusty bread into small pieces and chew with back teeth.',
      },
      {
        key: 'pv-tools',
        heading: 'No Nails or Packets',
        text: 'Avoid biting nails, pens, or tearing wrappers with veneered teeth.',
      },
      {
        key: 'pv-hard-foods',
        heading: 'Soft Foods (24 Hours)',
        text: 'Choose softer foods and avoid extreme hot/cold back-to-back on day 1.',
      },
      {
        key: 'pv-hygiene',
        heading: 'Non-Abrasive Brushing',
        text: 'Brush gently twice daily with soft bristles and non-abrasive toothpaste (skip charcoal/gritty pastes).',
      },
      {
        key: 'pv-floss',
        heading: 'Daily Flossing',
        text: 'Floss gently once daily without snapping hard under the veneer edge.',
      },
      {
        key: 'pv-trauma',
        heading: 'Protect From Grinding/Sports',
        text: 'Wear a mouthguard for sports and ask about a nightguard if you grind your teeth.',
      },
      {
        key: 'pv-temp',
        heading: 'Temporary Veneers (If Worn)',
        text: 'Avoid sticky, crunchy, and staining foods; call promptly if a temporary comes off.',
      },
      {
        key: 'pv-chip',
        heading: 'If Chipped or Loose',
        text: 'Save the piece in a clean box and call us immediately. Never use household glue.',
      },
      {
        key: 'pv-maintenance',
        heading: 'Regular Cleanings',
        text: 'Remind your dentist/hygienist about veneers during routine cleanings.',
      },
    ],
  },
  {
    category: 'Composite Veneers',
    displayName: 'Composite Veneers',
    libraryGroup: 'Crowns & Veneers',
    clinicalNote: 'Direct sculpted resin composite veneers.',
    instructions: [
      {
        key: 'cv-sens',
        heading: 'Mild Sensitivity',
        text: 'Light cold or gumline sensitivity usually settles within a few days.',
      },
      {
        key: 'cv-stain',
        heading: 'Prevent Staining',
        text: 'Avoid coffee, tea, turmeric, wine, soy sauce, and tobacco for 48 hours. Rinse with water after them later.',
      },
      {
        key: 'cv-hard',
        heading: 'No Direct Hard Biting',
        text: 'Cut firm foods small and chew with back teeth—avoid biting ice, nuts, or bones with front teeth.',
      },
      {
        key: 'cv-tools',
        heading: 'No Nails or Tools',
        text: 'Do not chew nails/pens or tear packets with your front teeth.',
      },
      {
        key: 'cv-hygiene',
        heading: 'Soft Brush & Gentle Paste',
        text: 'Brush gently with non-abrasive fluoride toothpaste; avoid harsh whitening or charcoal pastes.',
      },
      {
        key: 'cv-floss',
        heading: 'Daily Flossing',
        text: 'Floss gently once daily to keep edges clean and decay-free.',
      },
      {
        key: 'cv-trauma',
        heading: 'Sports & Night Protection',
        text: 'Use a mouthguard for sports and ask about a nightguard if you clench or grind.',
      },
      {
        key: 'cv-chip',
        heading: 'Easy Repair if Chipped',
        text: 'Call us for any chip, rough edge, or stain—do not file or glue it yourself.',
      },
      {
        key: 'cv-temp',
        heading: 'Check Comfort',
        text: 'Call if edges feel sharp or catch when you bite.',
      },
      {
        key: 'cv-maintenance',
        heading: 'Periodic Polishing',
        text: 'Routine dental polishing keeps composite veneers smooth and bright.',
      },
    ],
  },
  {
    category: 'Complete Dentures',
    displayName: 'Complete Dentures',
    libraryGroup: 'Dentures',
    clinicalNote: 'Removable complete denture insertion and adaptation guidance.',
    instructions: [
      {
        key: 'cd-adapt',
        heading: 'Adaptation Period',
        text: 'New dentures may feel bulky with extra saliva at first. Comfort improves over 2–3 weeks.',
      },
      {
        key: 'cd-speech',
        heading: 'Speech Practice',
        text: 'Read aloud slowly for a few minutes daily to adjust quickly to “s,” “f,” and “th” sounds.',
      },
      {
        key: 'cd-chew',
        heading: 'Chew on Both Sides',
        text: 'Cut food into small pieces and chew slowly on BOTH sides together to keep dentures steady.',
      },
      {
        key: 'cd-diet',
        heading: 'Start With Soft Foods',
        text: 'Choose soft foods (khichdi, dal, soft rice, curd, oats) initially; avoid biting whole apples at first.',
      },
      {
        key: 'cd-clean-denture',
        heading: 'Clean Daily (No Hot Water)',
        text: 'Rinse after meals and brush daily with mild soap or denture cleanser over a towel-lined sink. Skip gritty toothpaste, bleach, and hot water.',
      },
      {
        key: 'cd-clean-mouth',
        heading: 'Clean Gums & Tongue',
        text: 'Gently brush your bare gums, tongue, and palate daily with a very soft brush or damp cloth.',
      },
      {
        key: 'cd-overnight',
        heading: 'Remove at Night',
        text: 'Remove dentures while sleeping (6–8 hours rest) unless advised otherwise for an immediate denture.',
      },
      {
        key: 'cd-storage',
        heading: 'Soak in Cool Water',
        text: 'Store dentures submerged in plain cool water in a covered box—never let them dry out or put in hot water.',
      },
      {
        key: 'cd-no-adjust',
        heading: 'No Home Repairs',
        text: 'Never bend, file, or glue dentures yourself.',
      },
      {
        key: 'cd-sore',
        heading: 'Sore Spots',
        text: 'Call us for quick professional relief if any spot rubs or hurts.',
      },
      {
        key: 'cd-followup',
        heading: 'Routine Check-Ups',
        text: 'Attend follow-ups—gums reshape over time and dentures may need relining later.',
      },
      {
        key: 'cd-warning',
        heading: 'Warning Signs',
        text: 'Call for lasting ulcers, red/white patches, cracks, looseness, gagging, or jaw discomfort.',
      },
    ],
  },
  {
    category: 'Removable Partial Dentures',
    displayName: 'Removable Partial Dentures (RPD)',
    libraryGroup: 'Dentures',
    clinicalNote: 'Acrylic or cast-metal RPD insertion and clasp care.',
    instructions: [
      {
        key: 'rpd-adapt',
        heading: 'Insert With Fingers Only',
        text: 'Insert and remove gently with your fingers—NEVER bite it into place, as that bends clasps.',
      },
      {
        key: 'rpd-speech',
        heading: 'Speech Practice',
        text: 'Read aloud slowly for a few minutes daily to adapt comfortably.',
      },
      {
        key: 'rpd-diet',
        heading: 'Soft Foods & Both Sides',
        text: 'Start with small bites of soft food chewed evenly on both sides. Skip sticky or very hard items initially.',
      },
      {
        key: 'rpd-clean-rpd',
        heading: 'Clean Daily (No Bleach/Hot Water)',
        text: 'Rinse after meals and clean with a soft brush and mild soap over a towel-lined sink. Avoid toothpaste, bleach, and hot water.',
      },
      {
        key: 'rpd-clean-teeth',
        heading: 'Protect Natural Anchor Teeth',
        text: 'With the denture OUT, brush and floss your natural teeth thoroughly twice daily.',
      },
      {
        key: 'rpd-overnight',
        heading: 'Remove Overnight',
        text: 'Remove before sleep (unless advised otherwise) so gums and supporting teeth rest.',
      },
      {
        key: 'rpd-storage',
        heading: 'Store in Cool Water',
        text: 'Soak in plain cool water inside a covered container whenever out of your mouth.',
      },
      {
        key: 'rpd-no-adjust',
        heading: 'Never Bend Clasps',
        text: 'Do not bend, file, or glue clasps or acrylic yourself.',
      },
      {
        key: 'rpd-sore',
        heading: 'Sore Spots or Pinching',
        text: 'Call us for a quick adjustment if gums feel sore or a clasp pinches.',
      },
      {
        key: 'rpd-followup',
        heading: 'Follow-Up Visits',
        text: 'Attend regular check-ups to protect clasps and anchor teeth.',
      },
      {
        key: 'rpd-warning',
        heading: 'Warning Signs',
        text: 'Call promptly for lasting sores, bent/broken clasps, cracks, loose anchor teeth, or red/white gum patches.',
      },
    ],
  },
];
