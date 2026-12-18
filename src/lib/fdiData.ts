import type { ToothCondition } from '../types/pms';

export type ToothMorphology = 'molar' | 'premolar' | 'canine' | 'incisor';
export type ArchPosition = 'upper' | 'lower';
export type DentitionType = 'Permanent' | 'Primary';

export interface ToothMeta {
  fdi: string;
  name: string;
  quadrant: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  arch: ArchPosition;
  dentition: DentitionType;
  morphology: ToothMorphology;
}

const PERMANENT_NAMES: Record<number, { name: string; morphology: ToothMorphology }> = {
  1: { name: 'Central Incisor', morphology: 'incisor' },
  2: { name: 'Lateral Incisor', morphology: 'incisor' },
  3: { name: 'Canine', morphology: 'canine' },
  4: { name: 'First Premolar', morphology: 'premolar' },
  5: { name: 'Second Premolar', morphology: 'premolar' },
  6: { name: 'First Molar', morphology: 'molar' },
  7: { name: 'Second Molar', morphology: 'molar' },
  8: { name: 'Third Molar (Wisdom)', morphology: 'molar' },
};

const PRIMARY_NAMES: Record<number, { name: string; morphology: ToothMorphology }> = {
  1: { name: 'Primary Central Incisor', morphology: 'incisor' },
  2: { name: 'Primary Lateral Incisor', morphology: 'incisor' },
  3: { name: 'Primary Canine', morphology: 'canine' },
  4: { name: 'Primary First Molar', morphology: 'molar' },
  5: { name: 'Primary Second Molar', morphology: 'molar' },
};

const QUADRANT_LABELS: Record<number, { label: string; arch: ArchPosition; dentition: DentitionType }> = {
  1: { label: 'Upper Right', arch: 'upper', dentition: 'Permanent' },
  2: { label: 'Upper Left', arch: 'upper', dentition: 'Permanent' },
  3: { label: 'Lower Left', arch: 'lower', dentition: 'Permanent' },
  4: { label: 'Lower Right', arch: 'lower', dentition: 'Permanent' },
  5: { label: 'Upper Right', arch: 'upper', dentition: 'Primary' },
  6: { label: 'Upper Left', arch: 'upper', dentition: 'Primary' },
  7: { label: 'Lower Left', arch: 'lower', dentition: 'Primary' },
  8: { label: 'Lower Right', arch: 'lower', dentition: 'Primary' },
};

function buildTooth(quadrant: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, pos: number): ToothMeta {
  const q = QUADRANT_LABELS[quadrant];
  const def = q.dentition === 'Permanent' ? PERMANENT_NAMES[pos] : PRIMARY_NAMES[pos];
  return {
    fdi: `${quadrant}${pos}`,
    name: `${q.label} ${def.name}`,
    quadrant,
    arch: q.arch,
    dentition: q.dentition,
    morphology: def.morphology,
  };
}

export const UPPER_PERMANENT_RIGHT: ToothMeta[] = [8, 7, 6, 5, 4, 3, 2, 1].map((p) => buildTooth(1, p));
export const UPPER_PERMANENT_LEFT: ToothMeta[] = [1, 2, 3, 4, 5, 6, 7, 8].map((p) => buildTooth(2, p));
export const LOWER_PERMANENT_RIGHT: ToothMeta[] = [8, 7, 6, 5, 4, 3, 2, 1].map((p) => buildTooth(4, p));
export const LOWER_PERMANENT_LEFT: ToothMeta[] = [1, 2, 3, 4, 5, 6, 7, 8].map((p) => buildTooth(3, p));

export const UPPER_PRIMARY_RIGHT: ToothMeta[] = [5, 4, 3, 2, 1].map((p) => buildTooth(5, p));
export const UPPER_PRIMARY_LEFT: ToothMeta[] = [1, 2, 3, 4, 5].map((p) => buildTooth(6, p));
export const LOWER_PRIMARY_RIGHT: ToothMeta[] = [5, 4, 3, 2, 1].map((p) => buildTooth(8, p));
export const LOWER_PRIMARY_LEFT: ToothMeta[] = [1, 2, 3, 4, 5].map((p) => buildTooth(7, p));

export const ALL_TEETH_MAP: Record<string, ToothMeta> = [
  ...UPPER_PERMANENT_RIGHT,
  ...UPPER_PERMANENT_LEFT,
  ...LOWER_PERMANENT_RIGHT,
  ...LOWER_PERMANENT_LEFT,
  ...UPPER_PRIMARY_RIGHT,
  ...UPPER_PRIMARY_LEFT,
  ...LOWER_PRIMARY_RIGHT,
  ...LOWER_PRIMARY_LEFT,
].reduce((acc, tooth) => {
  acc[tooth.fdi] = tooth;
  return acc;
}, {} as Record<string, ToothMeta>);

export interface ConditionStyle {
  label: string;
  shortCode: string;
  dotColor: string;
  textColor: string;
  crownFill: string;
  strokeColor: string;
}

export const TOOTH_CONDITIONS: Record<ToothCondition, ConditionStyle> = {
  Healthy: {
    label: 'Healthy',
    shortCode: 'OK',
    dotColor: '#10B981',
    textColor: 'text-emerald-800',
    crownFill: '#FFFFFF',
    strokeColor: '#475569',
  },
  Caries: {
    label: 'Caries',
    shortCode: 'CAR',
    dotColor: '#DC2626',
    textColor: 'text-rose-800',
    crownFill: '#FFF5F5',
    strokeColor: '#B91C1C',
  },
  Restoration: {
    label: 'Restoration / Filling',
    shortCode: 'RST',
    dotColor: '#2563EB',
    textColor: 'text-blue-800',
    crownFill: '#EFF6FF',
    strokeColor: '#1D4ED8',
  },
  RCT: {
    label: 'Root Canal (RCT)',
    shortCode: 'RCT',
    dotColor: '#9333EA',
    textColor: 'text-purple-800',
    crownFill: '#FAF5FF',
    strokeColor: '#7E22CE',
  },
  Crown: {
    label: 'Crown / Cap',
    shortCode: 'CRN',
    dotColor: '#D97706',
    textColor: 'text-amber-800',
    crownFill: '#FEF3C7',
    strokeColor: '#B45309',
  },
  Implant: {
    label: 'Dental Implant',
    shortCode: 'IMP',
    dotColor: '#0D9488',
    textColor: 'text-teal-800',
    crownFill: '#CCFBF1',
    strokeColor: '#0F766E',
  },
  Extraction: {
    label: 'Planned / Done Extraction',
    shortCode: 'EXT',
    dotColor: '#E11D48',
    textColor: 'text-rose-800',
    crownFill: '#FFE4E6',
    strokeColor: '#BE123C',
  },
  Missing: {
    label: 'Missing Tooth',
    shortCode: 'MIS',
    dotColor: '#64748B',
    textColor: 'text-slate-600',
    crownFill: '#F1F5F9',
    strokeColor: '#94A3B8',
  },
  Fracture: {
    label: 'Tooth Fracture',
    shortCode: 'FRC',
    dotColor: '#EA580C',
    textColor: 'text-orange-800',
    crownFill: '#FFF7ED',
    strokeColor: '#C2410C',
  },
  Periodontal: {
    label: 'Periodontal Issue',
    shortCode: 'PER',
    dotColor: '#C026D3',
    textColor: 'text-fuchsia-800',
    crownFill: '#FDF4FF',
    strokeColor: '#A21CAF',
  },
  Other: {
    label: 'Other Finding',
    shortCode: 'OTH',
    dotColor: '#4F46E5',
    textColor: 'text-indigo-800',
    crownFill: '#EEF2FF',
    strokeColor: '#4338CA',
  },
};

export const TOOTH_SURFACES = [
  { code: 'O', label: 'Occlusal / Incisal' },
  { code: 'M', label: 'Mesial' },
  { code: 'D', label: 'Distal' },
  { code: 'B', label: 'Buccal / Labial' },
  { code: 'L', label: 'Lingual / Palatal' },
];
