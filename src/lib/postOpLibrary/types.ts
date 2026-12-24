export type PostOpCategory =
  | 'Tooth Extraction'
  | 'Surgical Extraction'
  | 'Impacted Tooth Removal'
  | 'Dental Implant Placement'
  | 'Bone Grafting'
  | 'Sinus Lift'
  | 'Incision and Drainage'
  | 'Oral Biopsy'
  | 'Frenectomy'
  | 'Alveoloplasty'
  | 'Minor Oral Surgery'
  | 'Root Canal Treatment'
  | 'Re-RCT'
  | 'Zirconia Crown'
  | 'PFM Crown'
  | 'Metal Crown'
  | 'Temporary Crown'
  | 'Ceramic / E.max Crown'
  | 'Crown Preparation'
  | 'Crown Placement'
  | 'Composite Filling'
  | 'GIC Filling'
  | 'Dental Filling'
  | 'Porcelain Veneers'
  | 'Composite Veneers'
  | 'Complete Dentures'
  | 'Removable Partial Dentures'
  | 'Fixed Braces'
  | 'Clear Aligners'
  | 'Scaling and Polishing'
  | 'Deep Scaling and Root Planing'
  | 'Tooth Whitening'
  | 'Other dental procedures';

export type PostOpLibraryGroup =
  | 'Extractions & Implants'
  | 'Minor Oral Surgery'
  | 'Root Canal & Restorative'
  | 'Crowns & Veneers'
  | 'Dentures'
  | 'Preventive & Whitening'
  | 'Orthodontics'
  | 'General';

export interface PostOpInstructionEntry {
  key: string;
  heading: string;
  text: string;
  /** Optional grouping tag used for conflict resolution / deduplication across multiple procedures */
  dedupeTag?:
    | 'emergency_warning'
    | 'medication_adherence'
    | 'numbness_wait'
    | 'smoking_avoidance'
    | 'no_spit_rinse_24h'
    | 'no_straw_24h'
    | 'saltwater_rinse_24h'
    | 'cold_compress'
    | 'strenuous_activity'
    | 'anticoagulant_note';
  defaultSelected?: boolean;
}

export interface PostOpAddOnDefinition {
  key: string;
  label: string;
  clinicalSummary: string;
  instructions: PostOpInstructionEntry[];
}

export interface PostOpTemplateDefinition {
  category: PostOpCategory;
  displayName: string;
  libraryGroup: PostOpLibraryGroup;
  clinicalNote: string;
  isSurgical?: boolean;
  instructions: PostOpInstructionEntry[];
  addOns?: PostOpAddOnDefinition[];
}
