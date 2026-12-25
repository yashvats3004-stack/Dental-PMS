import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Info, Pill, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { VoiceInputButton, VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import {
  findDuplicateActiveIngredients,
  findMedicineReferenceByName,
  formatMedicineFoodInstructions,
  getFrequentMedicines,
  getRecentMedicines,
  getSmartMedicineDefaults,
  isFieldApplicableToMedicine,
  parseMedicineFoodInstructions,
  recordMedicineUsage,
  removeCustomClinicMedicine,
  saveCustomClinicMedicine,
  searchDentalMedicines,
  type FoodInstructionOption,
  type ManualMedicineReference,
} from '../lib/medicationSafety';
import type { PrescriptionMedicine } from '../types/pms';

export const DEFAULT_BLANK_MEDICINE_ROWS = 4;

export function createBlankMedicineRow(): PrescriptionMedicine {
  return {
    name: '',
    strength: '',
    dosage: '',
    route: 'Oral',
    frequency: '',
    duration: '',
    quantity: '',
    instructions: '',
  };
}

export function createBlankMedicineRows(count = DEFAULT_BLANK_MEDICINE_ROWS): PrescriptionMedicine[] {
  return Array.from({ length: count }, () => createBlankMedicineRow());
}

export interface FrequencyOption {
  value: string;
  label: string;
  meaning: string;
}

export const MEDICAL_FREQUENCY_OPTIONS: FrequencyOption[] = [
  { value: 'OD', label: 'OD – Once daily', meaning: 'Once daily' },
  { value: 'BD', label: 'BD – Twice a day', meaning: 'Twice a day' },
  { value: 'TDS', label: 'TDS – Three times a day', meaning: 'Three times a day' },
  { value: 'QDS', label: 'QDS – Four times a day', meaning: 'Four times a day' },
  { value: 'SOS', label: 'SOS – When required', meaning: 'When required' },
  { value: 'HS', label: 'HS – At bedtime', meaning: 'At bedtime' },
  { value: 'Mane', label: 'Mane – In the morning', meaning: 'In the morning' },
  { value: 'Nocte', label: 'Nocte – At night', meaning: 'At night' },
];

// Exported alias for backwards compatibility
export const STANDARD_FREQUENCY_OPTIONS: FrequencyOption[] = MEDICAL_FREQUENCY_OPTIONS;

const CUSTOM_FREQUENCY_SENTINEL = '__CUSTOM__';
const CUSTOM_DURATION_SENTINEL = '__CUSTOM_DURATION__';

const PRESET_FREQUENCY_VALUES = new Set<string>(
  MEDICAL_FREQUENCY_OPTIONS.map((o) => o.value)
);

export const DURATION_PRESET_OPTIONS: string[] = ['3 Days', '5 Days', '7 Days'];

const PRESET_DURATION_VALUES = new Set<string>(DURATION_PRESET_OPTIONS);

const DOSAGE_OPTIONS = [
  '1',
  '2',
  '½',
  '1½',
  '5 ml',
  '10 ml',
  '15 ml',
  '5 drops',
];

export const FOOD_INSTRUCTION_OPTIONS: string[] = [
  'Before Food',
  'After Food',
  'With Food',
  'Empty Stomach',
  'As Directed',
];

export type ApplyAllField = 'dosage' | 'frequency' | 'instructions' | 'duration';

export const APPLY_ALL_FIELD_LABELS: Record<ApplyAllField, string> = {
  dosage: 'Dosage',
  frequency: 'Frequency',
  instructions: 'Food Instructions',
  duration: 'Duration',
};

export interface ApplyAllFieldResult {
  nextMedicines: PrescriptionMedicine[];
  nextCustomizedIndices: Set<number>;
  conflictingIndices: number[];
  skippedRows: Array<{ index: number; reason: string }>;
  updatedCount: number;
}

function getNormalizedFoodValue(instructions: string): string {
  const { food } = parseMedicineFoodInstructions(instructions);
  if (!food) return '';
  return food === 'As directed' ? 'As Directed' : food;
}

function foodOptionForFormatter(val: string): FoodInstructionOption {
  if (val === 'As Directed') return 'As directed';
  return (val || '') as FoodInstructionOption;
}

/**
 * Pure helper to apply row 1's value for a single prescription field independently
 * across all other applicable active medicine rows.
 * - Never modifies any other field.
 * - Preserves extra SOS notes when applying Food Instructions.
 * - Skips medicines where the field value is clinically inappropriate.
 * - Detects customized target values so the UI can ask inline before overwriting.
 */
export function applyFieldToAllMedicines(
  medicines: PrescriptionMedicine[],
  field: ApplyAllField,
  sourceValue: string,
  customizedIndices: ReadonlySet<number>,
  overwriteCustom: boolean
): ApplyAllFieldResult {
  const cleanSource =
    field === 'instructions'
      ? getNormalizedFoodValue(sourceValue) || (sourceValue || '').trim()
      : (sourceValue || '').trim();
  const nextCustomizedIndices = new Set<number>(customizedIndices);

  if (!cleanSource) {
    return {
      nextMedicines: medicines,
      nextCustomizedIndices,
      conflictingIndices: [],
      skippedRows: [],
      updatedCount: 0,
    };
  }

  const conflictingIndices: number[] = [];
  const skippedRows: Array<{ index: number; reason: string }> = [];

  for (let i = 1; i < medicines.length; i++) {
    const row = medicines[i];
    const isActive =
      row.name.trim().length > 0 || (field === 'duration' && row.duration.trim().length > 0);
    if (!isActive) continue;

    const ref = findMedicineReferenceByName(row.name);
    const applicability = isFieldApplicableToMedicine(ref, field, cleanSource, row.name);
    if (!applicability.applicable) {
      skippedRows.push({ index: i, reason: applicability.reason || 'not applicable' });
      continue;
    }

    const existingVal =
      field === 'instructions'
        ? getNormalizedFoodValue(row.instructions)
        : (row[field] || '').trim();

    if (
      customizedIndices.has(i) &&
      existingVal.length > 0 &&
      existingVal.toLowerCase() !== cleanSource.toLowerCase()
    ) {
      conflictingIndices.push(i);
    }
  }

  const skippedSet = new Set(skippedRows.map((s) => s.index));
  const shouldKeepCustom = !overwriteCustom && conflictingIndices.length > 0;
  let updatedCount = 0;

  const nextMedicines = medicines.map((row, i) => {
    if (i === 0) return row;
    const isActive =
      row.name.trim().length > 0 || (field === 'duration' && row.duration.trim().length > 0);
    if (!isActive) return row;
    if (skippedSet.has(i)) return row;
    if (shouldKeepCustom && conflictingIndices.includes(i)) return row;

    if (field === 'instructions') {
      const { extra } = parseMedicineFoodInstructions(row.instructions);
      const currentFood = getNormalizedFoodValue(row.instructions);
      if (overwriteCustom) nextCustomizedIndices.delete(i);
      if (currentFood.toLowerCase() === cleanSource.toLowerCase()) return row;
      updatedCount += 1;
      return {
        ...row,
        instructions: formatMedicineFoodInstructions(foodOptionForFormatter(cleanSource), extra),
      };
    }

    if (overwriteCustom) nextCustomizedIndices.delete(i);
    if ((row[field] || '').trim() === cleanSource) return row;
    updatedCount += 1;
    return { ...row, [field]: cleanSource };
  });

  return {
    nextMedicines,
    nextCustomizedIndices,
    conflictingIndices: shouldKeepCustom ? conflictingIndices : [],
    skippedRows,
    updatedCount,
  };
}

export interface GlobalDurationResult {
  nextMedicines: PrescriptionMedicine[];
  nextCustomizedIndices: Set<number>;
  conflictingIndices: number[];
  updatedCount: number;
}

/** Backwards-compatible wrapper used by existing duration tests */
export function applyGlobalDuration(
  medicines: PrescriptionMedicine[],
  sourceDuration: string,
  customizedIndices: ReadonlySet<number>,
  overwriteCustom: boolean
): GlobalDurationResult {
  const res = applyFieldToAllMedicines(
    medicines,
    'duration',
    sourceDuration,
    customizedIndices,
    overwriteCustom
  );
  return {
    nextMedicines: res.nextMedicines,
    nextCustomizedIndices: res.nextCustomizedIndices,
    conflictingIndices: res.conflictingIndices,
    updatedCount: res.updatedCount,
  };
}

/**
 * Pure helper computing what patch to apply when the dentist picks a medicine from autocomplete.
 * - Preserves manually customized frequency (never silently overwrites).
 * - Updates suggested frequency when the previous frequency was blank or still an unconfirmed suggestion.
 * - Sets editable adult unit dosage "1" only for suitable adult solid tablets/capsules when blank.
 */
export function computeMedicineSelectionPatch(params: {
  selectedRef: ManualMedicineReference;
  currentRow: PrescriptionMedicine;
  isFrequencyManuallyCustomized: boolean;
  isFrequencyCurrentlySuggested: boolean;
}): {
  patch: Partial<PrescriptionMedicine>;
  nextFrequencyIsSuggested: boolean;
  suggestedReason?: string;
} {
  const { selectedRef, currentRow, isFrequencyManuallyCustomized, isFrequencyCurrentlySuggested } =
    params;
  const defaults = getSmartMedicineDefaults(selectedRef);
  const patch: Partial<PrescriptionMedicine> = {
    name: selectedRef.name,
    strength: selectedRef.defaultStrength,
    route: selectedRef.defaultRoute || currentRow.route || 'Oral',
  };

  if (!currentRow.dosage.trim() && defaults.dosage) {
    patch.dosage = defaults.dosage;
  }

  let nextFrequencyIsSuggested = isFrequencyCurrentlySuggested;
  let suggestedReason: string | undefined;

  const canUpdateFrequency =
    !isFrequencyManuallyCustomized &&
    (!currentRow.frequency.trim() || isFrequencyCurrentlySuggested);

  if (canUpdateFrequency) {
    if (defaults.frequency) {
      patch.frequency = defaults.frequency;
      nextFrequencyIsSuggested = true;
      suggestedReason = defaults.frequencyReason;
    } else if (isFrequencyCurrentlySuggested) {
      // Switching from e.g. Ketorol DT (SOS) to Corticosteroid/Pediatric clears unconfirmed suggestion
      patch.frequency = '';
      nextFrequencyIsSuggested = false;
    }
  }

  return { patch, nextFrequencyIsSuggested, suggestedReason };
}

function normalizeFoodForSelect(parsed: FoodInstructionOption): string {
  if (!parsed) return '';
  if (parsed === 'As directed') return 'As Directed';
  return parsed;
}

const CUSTOM_MEDICINE_FORMS = [
  'Tablet',
  'Capsule',
  'DT',
  'Syrup',
  'Dry Syrup',
  'Oral Suspension',
  'Pediatric Drops',
  'Mouthwash',
  'Gel',
  'Ointment',
  'Injection',
];

const CUSTOM_MEDICINE_CATEGORIES = [
  'Clinic Custom',
  'Antibiotics',
  'Analgesics / NSAIDs',
  'Gastric Protection / Acid Suppression',
  'Corticosteroids',
  'Supplements / Nutrition',
  'Pediatric Formulations',
  'Oral Topical / Mouthwash',
];

// Compact single horizontal row grid shared by header & every medicine row
const MEDICINE_ROW_GRID_CLASS =
  'grid grid-cols-[minmax(204px,2.25fr)_minmax(96px,0.88fr)_minmax(166px,1.32fr)_minmax(128px,1.02fr)_minmax(144px,1.15fr)_28px] gap-1.5 items-center min-w-[814px]';

interface MedicineRowProps {
  index: number;
  medicine: PrescriptionMedicine;
  canRemove: boolean;
  catalogueVersion: number;
  hasOtherActiveRows: boolean;
  isFrequencySuggested: boolean;
  suggestedFreqReason?: string;
  isDurationCustomized: boolean;
  onUpdate: (
    index: number,
    patch: Partial<PrescriptionMedicine>,
    options?: { manualField?: ApplyAllField; clearSuggestedFreq?: boolean }
  ) => void;
  onSelectMedicine: (index: number, ref: ManualMedicineReference) => void;
  onRemove: (index: number) => void;
  onApplyAll: (field: ApplyAllField) => void;
  onOpenCustomForm: (prefillName: string) => void;
  onDeleteCustomMedicine: (name: string) => void;
}

function ApplyAllMiniButton({
  label,
  title,
  onClick,
}: {
  label: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={`Apply ${label} to all medicines`}
      className="inline-flex h-[34px] shrink-0 items-center rounded-md border border-[#C6A46A]/55 bg-[#E8D6B3]/40 px-1.5 text-[9px] leading-tight font-bold text-[#142B3C] hover:bg-[#E8D6B3]/75 transition-colors whitespace-nowrap"
    >
      Apply All
    </button>
  );
}

function MedicineEntryRow({
  index,
  medicine,
  canRemove,
  catalogueVersion,
  hasOtherActiveRows,
  isFrequencySuggested,
  suggestedFreqReason,
  isDurationCustomized,
  onUpdate,
  onSelectMedicine,
  onRemove,
  onApplyAll,
  onOpenCustomForm,
  onDeleteCustomMedicine,
}: MedicineRowProps) {
  const [openDropdown, setOpenDropdown] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [dropdownRect, setDropdownRect] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const [customFreqMode, setCustomFreqMode] = useState<boolean>(
    () => Boolean(medicine.frequency) && !PRESET_FREQUENCY_VALUES.has(medicine.frequency)
  );
  const [customDurationMode, setCustomDurationMode] = useState<boolean>(
    () => Boolean(medicine.duration) && !PRESET_DURATION_VALUES.has(medicine.duration)
  );

  const inputRef = useRef<HTMLInputElement | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (medicine.frequency && !PRESET_FREQUENCY_VALUES.has(medicine.frequency)) {
      setCustomFreqMode(true);
    } else if (medicine.frequency && PRESET_FREQUENCY_VALUES.has(medicine.frequency)) {
      setCustomFreqMode(false);
    }
  }, [medicine.frequency]);

  useEffect(() => {
    if (medicine.duration && !PRESET_DURATION_VALUES.has(medicine.duration)) {
      setCustomDurationMode(true);
    } else if (medicine.duration && PRESET_DURATION_VALUES.has(medicine.duration)) {
      setCustomDurationMode(false);
    }
  }, [medicine.duration]);

  const suggestions = useMemo(
    () => searchDentalMedicines(medicine.name, 16),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [medicine.name, catalogueVersion]
  );

  const selectedRef = useMemo(
    () => findMedicineReferenceByName(medicine.name),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [medicine.name, catalogueVersion]
  );

  const { food, extra: sosOrExtraNote } = useMemo(
    () => parseMedicineFoodInstructions(medicine.instructions),
    [medicine.instructions]
  );
  const selectedFoodValue = normalizeFoodForSelect(food);

  const updateDropdownPosition = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setDropdownRect({
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 360),
    });
  }, []);

  useEffect(() => {
    if (!openDropdown) return;
    updateDropdownPosition();
    const handleScrollOrResize = () => updateDropdownPosition();
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [openDropdown, updateDropdownPosition]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) {
        window.clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  const selectSuggestion = (ref: ManualMedicineReference) => {
    onSelectMedicine(index, ref);
    setOpenDropdown(false);
    setActiveIdx(-1);
  };

  const handleFocus = () => {
    if (blurTimerRef.current) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    updateDropdownPosition();
    setOpenDropdown(true);
    setActiveIdx(-1);
  };

  const handleBlur = () => {
    blurTimerRef.current = window.setTimeout(() => {
      setOpenDropdown(false);
      setActiveIdx(-1);
    }, 160);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!openDropdown || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && openDropdown && activeIdx >= 0 && suggestions[activeIdx]) {
      e.preventDefault();
      selectSuggestion(suggestions[activeIdx]);
    } else if (e.key === 'Escape') {
      setOpenDropdown(false);
      setActiveIdx(-1);
    }
  };

  const handleFrequencySelect = (val: string) => {
    if (val === CUSTOM_FREQUENCY_SENTINEL) {
      setCustomFreqMode(true);
      onUpdate(index, { frequency: '' }, { manualField: 'frequency', clearSuggestedFreq: true });
      return;
    }
    setCustomFreqMode(false);
    onUpdate(index, { frequency: val }, { manualField: 'frequency', clearSuggestedFreq: true });
  };

  const handleExitCustomFrequency = () => {
    setCustomFreqMode(false);
    if (!PRESET_FREQUENCY_VALUES.has(medicine.frequency)) {
      onUpdate(index, { frequency: '' }, { manualField: 'frequency', clearSuggestedFreq: true });
    }
  };

  const handleDurationSelect = (val: string) => {
    if (val === CUSTOM_DURATION_SENTINEL) {
      setCustomDurationMode(true);
      onUpdate(index, { duration: '' }, { manualField: 'duration' });
      return;
    }
    setCustomDurationMode(false);
    onUpdate(index, { duration: val }, { manualField: 'duration' });
  };

  const handleExitCustomDuration = () => {
    setCustomDurationMode(false);
    if (!PRESET_DURATION_VALUES.has(medicine.duration)) {
      onUpdate(index, { duration: '' }, { manualField: 'duration' });
    }
  };

  const handleFoodChange = (nextFood: string) => {
    const formatted = formatMedicineFoodInstructions(
      foodOptionForFormatter(nextFood),
      sosOrExtraNote
    );
    onUpdate(index, { instructions: formatted }, { manualField: 'instructions' });
  };

  const handleSosNoteChange = (nextNote: string) => {
    const formatted = formatMedicineFoodInstructions(
      foodOptionForFormatter(selectedFoodValue),
      nextNote
    );
    onUpdate(index, { instructions: formatted });
  };

  const showCustomFreqInput =
    customFreqMode || (Boolean(medicine.frequency) && !PRESET_FREQUENCY_VALUES.has(medicine.frequency));

  const showCustomDurationInput =
    customDurationMode || (Boolean(medicine.duration) && !PRESET_DURATION_VALUES.has(medicine.duration));

  const hasName = medicine.name.trim().length > 0;
  const missingDosage = hasName && !medicine.dosage.trim();
  const missingFrequency = hasName && !medicine.frequency.trim();
  const missingDuration = hasName && !medicine.duration.trim();
  const missingFood = hasName && !selectedFoodValue;
  const isSosSelected = medicine.frequency.trim().toUpperCase() === 'SOS';

  const baseControlClass =
    'w-full h-[34px] rounded-md border px-2 text-xs text-[#172B3A] placeholder:text-[#68747C] focus:border-[#C6A46A] focus:outline-none focus:ring-1 focus:ring-[#C6A46A]/25';
  const normalControl = `${baseControlClass} border-[#DDD5C7] bg-[#FFFEFB]`;
  const incompleteControl = `${baseControlClass} border-[#C6A46A]/75 bg-[#FBF6EC]`;

  const showRowNote =
    hasName &&
    selectedRef &&
    (selectedRef.isPediatric ||
      selectedRef.rxStatus === 'Controlled' ||
      selectedRef.category === 'Corticosteroids' ||
      Boolean(selectedRef.safetyNote));

  const isLegacyNotApplicable = selectedFoodValue === 'Not Applicable';

  return (
    <div className="border-t border-[#EFECE4] bg-[#FFFEFB] hover:bg-[#F9F6F0] transition-colors">
      <div className={`${MEDICINE_ROW_GRID_CLASS} px-2 py-1.5`}>
        {/* 1. Medicine Name */}
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-5 text-[11px] font-mono font-semibold text-[#68747C] shrink-0 text-right">
            {index + 1}.
          </span>
          <div className="relative flex-1 min-w-0">
            <input
              ref={inputRef}
              type="text"
              value={medicine.name}
              onFocus={handleFocus}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              onChange={(e) => {
                onUpdate(index, { name: e.target.value });
                updateDropdownPosition();
                setOpenDropdown(true);
                setActiveIdx(-1);
              }}
              placeholder="Search brand or generic (e.g., Ketorol DT, Augmentin)"
              aria-label={`Medicine ${index + 1} name, strength, and formulation`}
              autoComplete="off"
              className={`${normalControl} pr-7 font-medium placeholder:font-normal`}
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 z-10">
              <VoiceInputButton
                value={medicine.name}
                onChangeValue={(next) => {
                  onUpdate(index, { name: next });
                  updateDropdownPosition();
                  setOpenDropdown(true);
                  setActiveIdx(-1);
                }}
                targetRef={inputRef}
                size="xs"
                label={`Medicine ${index + 1} name`}
              />
            </div>
          </div>
        </div>

        {/* Portal dropdown so overflow-x-auto never clips suggestions */}
        {openDropdown &&
          dropdownRect &&
          (suggestions.length > 0 || medicine.name.trim().length >= 2) &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="listbox"
              style={{
                position: 'fixed',
                top: `${dropdownRect.top}px`,
                left: `${dropdownRect.left}px`,
                width: `${dropdownRect.width}px`,
                zIndex: 9999,
              }}
              className="max-h-64 overflow-y-auto rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] shadow-xl divide-y divide-[#EFECE4]"
            >
              {suggestions.length === 0 ? (
                <div className="p-3 text-xs text-[#68747C] space-y-2">
                  <p>No matching medicine found for &ldquo;{medicine.name.trim()}&rdquo;.</p>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setOpenDropdown(false);
                      onOpenCustomForm(medicine.name.trim());
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#C6A46A]/45 bg-[#E8D6B3]/35 px-2.5 py-1.5 text-xs font-semibold text-[#142B3C] hover:bg-[#E8D6B3]/60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Save as custom clinic medicine
                  </button>
                </div>
              ) : (
                <>
                  {suggestions.map((sug, sIdx) => {
                    const sugDefaults = getSmartMedicineDefaults(sug);
                    return (
                      <div
                        key={`${sug.name}-${sIdx}`}
                        role="option"
                        aria-selected={sIdx === activeIdx}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectSuggestion(sug);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs cursor-pointer transition-colors ${
                          sIdx === activeIdx ? 'bg-[#E8D6B3]/40' : 'hover:bg-[#EFECE4]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-semibold text-[#172B3A] block leading-snug">
                              {sug.name}
                            </span>
                            <span className="text-[11px] text-[#68747C] block truncate">
                              {sug.genericName}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 pt-0.5">
                            {sugDefaults.frequency && (
                              <span className="rounded bg-[#E8D6B3]/65 px-1.5 py-0.5 text-[9px] font-bold text-[#142B3C]">
                                {sugDefaults.frequency}
                              </span>
                            )}
                            {sug.isCustom && (
                              <span className="rounded bg-[#142B3C]/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#142B3C]">
                                Clinic
                              </span>
                            )}
                            {sug.isPediatric && (
                              <span className="rounded bg-[#247A63]/14 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#1B5E4C]">
                                Paed
                              </span>
                            )}
                            {sug.category === 'Corticosteroids' && (
                              <span className="rounded bg-[#B98742]/18 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#8C6328]">
                                Steroid
                              </span>
                            )}
                            {sug.rxStatus === 'Controlled' && (
                              <span className="rounded bg-[#B94D4D]/16 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#9B3A3A]">
                                Controlled
                              </span>
                            )}
                            {sug.rxStatus === 'Rx' && (
                              <span className="rounded bg-[#B98742]/12 border border-[#B98742]/30 px-1 py-0.5 text-[9px] font-semibold text-[#8C6328]">
                                Rx
                              </span>
                            )}
                            <span className="rounded bg-[#F4F0E7] px-1.5 py-0.5 text-[10px] font-medium text-[#3C4D58]">
                              {sug.dosageForm}
                            </span>
                            {sug.isCustom && (
                              <button
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onDeleteCustomMedicine(sug.name);
                                }}
                                title="Delete custom clinic medicine"
                                aria-label={`Delete custom medicine ${sug.name}`}
                                className="ml-0.5 rounded p-0.5 text-[#68747C] hover:bg-[#B94D4D]/15 hover:text-[#B94D4D]"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-[#68747C]">
                          <span>{sug.category}</span>
                          {sug.defaultStrength && (
                            <>
                              <span>·</span>
                              <span className="font-mono">{sug.defaultStrength}</span>
                            </>
                          )}
                          {sug.brandName && (
                            <>
                              <span>·</span>
                              <span className="text-[#9B7B42] font-medium">Brand: {sug.brandName}</span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {medicine.name.trim().length >= 2 && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setOpenDropdown(false);
                        onOpenCustomForm(medicine.name.trim());
                      }}
                      className="w-full flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold text-[#142B3C] bg-[#F7F5F0] hover:bg-[#E8D6B3]/35 transition-colors"
                    >
                      <Plus className="h-3 w-3 text-[#9B7B42]" />
                      Save &ldquo;{medicine.name.trim()}&rdquo; as custom clinic medicine
                    </button>
                  )}
                </>
              )}
            </div>,
            document.body
          )}

        {/* 2. Dosage + independent Apply All on row 1 */}
        <div className="min-w-0 flex items-center gap-1">
          <div className="flex-1 min-w-0">
            <VoiceInputField
              value={medicine.dosage}
              onChangeValue={(next) =>
                onUpdate(index, { dosage: next }, { manualField: 'dosage' })
              }
              size="xs"
              label={`Medicine ${index + 1} dosage`}
            >
              {(ref) => (
                <input
                  ref={ref}
                  type="text"
                  list={`rx-dosage-list-${index}`}
                  value={medicine.dosage}
                  onChange={(e) =>
                    onUpdate(index, { dosage: e.target.value }, { manualField: 'dosage' })
                  }
                  placeholder="1 / 5 ml"
                  aria-label={`Medicine ${index + 1} dosage quantity`}
                  title="Quantity per dose (e.g., 1 tablet, not 1 mg)"
                  className={`${missingDosage ? incompleteControl : normalControl} pr-7`}
                />
              )}
            </VoiceInputField>
            <datalist id={`rx-dosage-list-${index}`}>
              {DOSAGE_OPTIONS.map((opt) => (
                <option key={opt} value={opt} />
              ))}
            </datalist>
          </div>
          {index === 0 && medicine.dosage.trim().length > 0 && hasOtherActiveRows && (
            <ApplyAllMiniButton
              label="Dosage"
              title={`Apply dosage "${medicine.dosage.trim()}" to all applicable medicines`}
              onClick={() => onApplyAll('dosage')}
            />
          )}
        </div>

        {/* 3. Frequency (8 medical abbreviations + Custom) + independent Apply All on row 1 */}
        <div className="min-w-0 flex items-center gap-1">
          <div className="flex-1 min-w-0">
            {showCustomFreqInput ? (
              <div className="flex items-center gap-1">
                <VoiceInputField
                  value={medicine.frequency}
                  onChangeValue={(next) =>
                    onUpdate(
                      index,
                      { frequency: next },
                      { manualField: 'frequency', clearSuggestedFreq: true }
                    )
                  }
                  size="xs"
                  label={`Medicine ${index + 1} custom frequency`}
                  className="flex-1 min-w-0"
                >
                  {(ref) => (
                    <input
                      ref={ref}
                      type="text"
                      value={medicine.frequency}
                      onChange={(e) =>
                        onUpdate(
                          index,
                          { frequency: e.target.value },
                          { manualField: 'frequency', clearSuggestedFreq: true }
                        )
                      }
                      placeholder="Custom frequency..."
                      aria-label={`Medicine ${index + 1} custom frequency`}
                      className={`${missingFrequency ? incompleteControl : normalControl} pr-7`}
                    />
                  )}
                </VoiceInputField>
                <button
                  type="button"
                  onClick={handleExitCustomFrequency}
                  title="Switch back to frequency list"
                  aria-label={`Use preset frequency list for medicine ${index + 1}`}
                  className="inline-flex h-[34px] w-6 shrink-0 items-center justify-center rounded-md border border-[#DDD5C7] bg-[#EFECE4] text-[#68747C] hover:bg-[#E8D6B3]/40 hover:text-[#142B3C]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <select
                value={PRESET_FREQUENCY_VALUES.has(medicine.frequency) ? medicine.frequency : ''}
                onChange={(e) => handleFrequencySelect(e.target.value)}
                aria-label={`Medicine ${index + 1} frequency`}
                title={
                  isFrequencySuggested
                    ? `Suggested default${suggestedFreqReason ? `: ${suggestedFreqReason}` : ''} — edit to confirm or change`
                    : undefined
                }
                className={`${missingFrequency ? incompleteControl : normalControl} px-1.5 ${
                  isFrequencySuggested ? 'border-dashed border-[#C6A46A]' : ''
                }`}
              >
                <option value="">Select...</option>
                {MEDICAL_FREQUENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                <option value={CUSTOM_FREQUENCY_SENTINEL}>Custom Frequency</option>
              </select>
            )}
          </div>
          {index === 0 && medicine.frequency.trim().length > 0 && hasOtherActiveRows && (
            <ApplyAllMiniButton
              label="Frequency"
              title={`Apply frequency "${medicine.frequency.trim()}" to all applicable medicines`}
              onClick={() => onApplyAll('frequency')}
            />
          )}
        </div>

        {/* 4. Duration + independent Apply All on row 1 */}
        <div className="min-w-0 flex items-center gap-1">
          <div className="flex-1 min-w-0">
            {showCustomDurationInput ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={medicine.duration}
                  onChange={(e) =>
                    onUpdate(index, { duration: e.target.value }, { manualField: 'duration' })
                  }
                  placeholder="e.g., 10 Days"
                  aria-label={`Medicine ${index + 1} custom duration`}
                  className={`${missingDuration ? incompleteControl : normalControl} px-1.5`}
                />
                <button
                  type="button"
                  onClick={handleExitCustomDuration}
                  title="Switch back to duration presets"
                  aria-label={`Use preset duration list for medicine ${index + 1}`}
                  className="inline-flex h-[34px] w-6 shrink-0 items-center justify-center rounded-md border border-[#DDD5C7] bg-[#EFECE4] text-[#68747C] hover:bg-[#E8D6B3]/40 hover:text-[#142B3C]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <select
                value={PRESET_DURATION_VALUES.has(medicine.duration) ? medicine.duration : ''}
                onChange={(e) => handleDurationSelect(e.target.value)}
                aria-label={`Medicine ${index + 1} duration`}
                title={isDurationCustomized && index > 0 ? 'Custom duration set for this row' : undefined}
                className={`${missingDuration ? incompleteControl : normalControl} px-1.5 ${
                  isDurationCustomized && index > 0 ? 'border-[#C6A46A]' : ''
                }`}
              >
                <option value="">Select...</option>
                {DURATION_PRESET_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                <option value={CUSTOM_DURATION_SENTINEL}>Custom Duration</option>
              </select>
            )}
          </div>
          {index === 0 && medicine.duration.trim().length > 0 && hasOtherActiveRows && (
            <ApplyAllMiniButton
              label="Duration"
              title={`Apply duration "${medicine.duration.trim()}" to all applicable medicines`}
              onClick={() => onApplyAll('duration')}
            />
          )}
        </div>

        {/* 5. Food Instructions + independent Apply All on row 1 */}
        <div className="min-w-0 flex items-center gap-1">
          <select
            value={selectedFoodValue}
            onChange={(e) => handleFoodChange(e.target.value)}
            aria-label={`Medicine ${index + 1} food instructions`}
            className={`${missingFood ? incompleteControl : normalControl} px-1.5 flex-1 min-w-0`}
          >
            <option value="">Select...</option>
            {FOOD_INSTRUCTION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            {isLegacyNotApplicable && <option value="Not Applicable">Not Applicable</option>}
          </select>
          {index === 0 && selectedFoodValue && hasOtherActiveRows && (
            <ApplyAllMiniButton
              label="Food Instructions"
              title={`Apply "${selectedFoodValue}" to all applicable medicines`}
              onClick={() => onApplyAll('instructions')}
            />
          )}
        </div>

        {/* Delete row icon */}
        <div className="flex justify-center">
          <button
            type="button"
            disabled={!canRemove}
            onClick={() => onRemove(index)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#68747C] hover:bg-[#B94D4D]/12 hover:text-[#B94D4D] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#68747C]"
            title={canRemove ? 'Remove medicine row' : 'At least one row required'}
            aria-label={`Remove medicine row ${index + 1}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Subtle Suggested Default badge & editable SOS instructions line */}
      {(isFrequencySuggested || isSosSelected) && hasName && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 px-3 pb-2">
          {isFrequencySuggested && (
            <span className="inline-flex items-center gap-1 shrink-0 rounded border border-[#C6A46A]/45 bg-[#FBF6EC] px-1.5 py-0.5 text-[10px] font-semibold text-[#8C6328]">
              Suggested default: {medicine.frequency}
              {suggestedFreqReason ? ` · ${suggestedFreqReason}` : ''}
            </span>
          )}
          {isSosSelected && (
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <label
                htmlFor={`sos-note-${index}`}
                className="text-[10px] font-bold uppercase tracking-wide text-[#9B7B42] shrink-0"
              >
                SOS Notes:
              </label>
              <input
                id={`sos-note-${index}`}
                type="text"
                value={sosOrExtraNote}
                onChange={(e) => handleSosNoteChange(e.target.value)}
                placeholder="When to take, max permitted dose/frequency as prescribed, precautions..."
                aria-label={`Medicine ${index + 1} SOS instructions`}
                className="h-7 flex-1 min-w-0 rounded border border-[#DDD5C7] bg-[#FAF8F3] px-2 text-[11px] text-[#172B3A] placeholder:text-[#68747C] focus:border-[#C6A46A] focus:outline-none"
              />
            </div>
          )}
        </div>
      )}

      {/* Subtle clinical safety note row — only shown for pediatric, steroid, controlled, or annotated entries */}
      {showRowNote && selectedRef && (
        <div
          className={`flex items-start gap-1.5 px-3 pb-2 text-[11px] leading-snug ${
            selectedRef.isPediatric
              ? 'text-[#1B5E4C]'
              : selectedRef.rxStatus === 'Controlled'
              ? 'text-[#9B3A3A]'
              : 'text-[#8C6328]'
          }`}
        >
          {selectedRef.rxStatus === 'Controlled' || selectedRef.category === 'Corticosteroids' ? (
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          ) : (
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          )}
          <span className="min-w-0">
            {selectedRef.isPediatric && !selectedRef.safetyNote
              ? 'Pediatric formulation: verify age & weight-based dosing manually before prescribing. Do not apply adult doses.'
              : selectedRef.safetyNote}
          </span>
        </div>
      )}
    </div>
  );
}

interface PrescriptionMedicinesSectionProps {
  medicines: PrescriptionMedicine[];
  onChange: React.Dispatch<React.SetStateAction<PrescriptionMedicine[]>>;
}

function emptyCustomMap(): Record<ApplyAllField, Set<number>> {
  return {
    dosage: new Set(),
    frequency: new Set(),
    instructions: new Set(),
    duration: new Set(),
  };
}

export function PrescriptionMedicinesSection({
  medicines,
  onChange,
}: PrescriptionMedicinesSectionProps) {
  const nextKeyRef = useRef(0);
  const rowKeysRef = useRef<number[]>([]);
  const [catalogueVersion, setCatalogueVersion] = useState(0);
  const [customFieldRows, setCustomFieldRows] = useState<Record<ApplyAllField, Set<number>>>(
    emptyCustomMap
  );
  const [suggestedFreqRows, setSuggestedFreqRows] = useState<Map<number, string>>(() => new Map());
  const [manualFreqRows, setManualFreqRows] = useState<Set<number>>(() => new Set());
  const [pendingApplyConfirm, setPendingApplyConfirm] = useState<{
    field: ApplyAllField;
    value: string;
    conflictingIndices: number[];
    skippedCount: number;
  } | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Custom clinic medicine inline mini-form state
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customDraft, setCustomDraft] = useState({
    name: '',
    genericName: '',
    defaultStrength: '',
    dosageForm: 'Tablet',
    category: 'Clinic Custom',
    isPediatric: false,
  });
  const [customFormError, setCustomFormError] = useState<string | null>(null);

  while (rowKeysRef.current.length < medicines.length) {
    rowKeysRef.current.push(nextKeyRef.current++);
  }
  if (rowKeysRef.current.length > medicines.length) {
    rowKeysRef.current.length = medicines.length;
  }

  useEffect(() => {
    if (!feedbackMessage) return;
    const t = window.setTimeout(() => setFeedbackMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [feedbackMessage]);

  const handleUpdate = (
    idx: number,
    patch: Partial<PrescriptionMedicine>,
    options?: { manualField?: ApplyAllField; clearSuggestedFreq?: boolean }
  ) => {
    if (options?.clearSuggestedFreq) {
      setSuggestedFreqRows((prev) => {
        if (!prev.has(idx)) return prev;
        const next = new Map(prev);
        next.delete(idx);
        return next;
      });
      setManualFreqRows((prev) => {
        const next = new Set(prev);
        if ((patch.frequency ?? '').trim().length > 0) {
          next.add(idx);
        } else {
          next.delete(idx);
        }
        return next;
      });
    }

    if (options?.manualField && idx > 0) {
      const f = options.manualField;
      const val =
        f === 'instructions'
          ? getNormalizedFoodValue(patch.instructions ?? '')
          : (patch[f] ?? '').trim();
      setCustomFieldRows((prev) => {
        const nextSet = new Set(prev[f]);
        if (val.length > 0) {
          nextSet.add(idx);
        } else {
          nextSet.delete(idx);
        }
        return { ...prev, [f]: nextSet };
      });
    }

    if (idx === 0 && pendingApplyConfirm && pendingApplyConfirm.field in patch) {
      setPendingApplyConfirm(null);
    }

    onChange((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleSelectMedicine = (idx: number, ref: ManualMedicineReference) => {
    const currentRow = medicines[idx] || createBlankMedicineRow();
    recordMedicineUsage(ref.name);
    setCatalogueVersion((v) => v + 1);
    const { patch, nextFrequencyIsSuggested, suggestedReason } = computeMedicineSelectionPatch({
      selectedRef: ref,
      currentRow,
      isFrequencyManuallyCustomized: manualFreqRows.has(idx),
      isFrequencyCurrentlySuggested: suggestedFreqRows.has(idx),
    });

    setSuggestedFreqRows((prev) => {
      const next = new Map(prev);
      if (nextFrequencyIsSuggested && patch.frequency) {
        next.set(idx, suggestedReason || '');
      } else if (!manualFreqRows.has(idx)) {
        next.delete(idx);
      }
      return next;
    });

    onChange((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleQuickAddMedicine = (ref: ManualMedicineReference) => {
    const emptyIdx = medicines.findIndex((m) => !m.name.trim());
    if (emptyIdx >= 0) {
      handleSelectMedicine(emptyIdx, ref);
      return;
    }
    const newIdx = medicines.length;
    rowKeysRef.current = [...rowKeysRef.current, nextKeyRef.current++];
    recordMedicineUsage(ref.name);
    setCatalogueVersion((v) => v + 1);
    const { patch, nextFrequencyIsSuggested, suggestedReason } = computeMedicineSelectionPatch({
      selectedRef: ref,
      currentRow: createBlankMedicineRow(),
      isFrequencyManuallyCustomized: false,
      isFrequencyCurrentlySuggested: false,
    });
    if (nextFrequencyIsSuggested && patch.frequency) {
      setSuggestedFreqRows((prev) => {
        const next = new Map(prev);
        next.set(newIdx, suggestedReason || '');
        return next;
      });
    }
    onChange((prev) => [...prev, { ...createBlankMedicineRow(), ...patch }]);
  };

  const recentMeds = useMemo(
    () => getRecentMedicines(5),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogueVersion]
  );
  const frequentMeds = useMemo(
    () => getFrequentMedicines(4),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogueVersion]
  );
  const quickPickMeds = useMemo(() => {
    const seen = new Set<string>();
    const combined: Array<{ med: ManualMedicineReference; tag: 'Frequent' | 'Recent' }> = [];
    for (const m of frequentMeds) {
      const k = m.name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      combined.push({ med: m, tag: 'Frequent' });
    }
    for (const m of recentMeds) {
      const k = m.name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      combined.push({ med: m, tag: 'Recent' });
    }
    return combined.slice(0, 6);
  }, [frequentMeds, recentMeds]);

  const handleRemove = (idx: number) => {
    setPendingApplyConfirm(null);
    const shiftSet = (prev: Set<number>) => {
      const next = new Set<number>();
      prev.forEach((rowIdx) => {
        if (rowIdx < idx) next.add(rowIdx);
        else if (rowIdx > idx) next.add(rowIdx - 1);
      });
      return next;
    };
    setCustomFieldRows((prev) => ({
      dosage: shiftSet(prev.dosage),
      frequency: shiftSet(prev.frequency),
      instructions: shiftSet(prev.instructions),
      duration: shiftSet(prev.duration),
    }));
    setManualFreqRows(shiftSet);
    setSuggestedFreqRows((prev) => {
      const next = new Map<number, string>();
      prev.forEach((reason, rowIdx) => {
        if (rowIdx < idx) next.set(rowIdx, reason);
        else if (rowIdx > idx) next.set(rowIdx - 1, reason);
      });
      return next;
    });
    onChange((prev) => {
      if (prev.length <= 1) {
        rowKeysRef.current = [nextKeyRef.current++];
        return [createBlankMedicineRow()];
      }
      rowKeysRef.current = rowKeysRef.current.filter((_, i) => i !== idx);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleAddRow = () => {
    rowKeysRef.current = [...rowKeysRef.current, nextKeyRef.current++];
    onChange((prev) => [...prev, createBlankMedicineRow()]);
  };

  const executeApplyAll = (
    field: ApplyAllField,
    overwriteCustom: boolean,
    valueOverride?: string
  ) => {
    const firstRow = medicines[0];
    if (!firstRow) return;
    const rawValue =
      valueOverride !== undefined
        ? valueOverride
        : field === 'instructions'
        ? getNormalizedFoodValue(firstRow.instructions)
        : (firstRow[field] || '').trim();
    if (!rawValue) return;

    const result = applyFieldToAllMedicines(
      medicines,
      field,
      rawValue,
      customFieldRows[field],
      overwriteCustom
    );

    if (!overwriteCustom && result.conflictingIndices.length > 0 && !pendingApplyConfirm) {
      setPendingApplyConfirm({
        field,
        value: rawValue,
        conflictingIndices: result.conflictingIndices,
        skippedCount: result.skippedRows.length,
      });
      return;
    }

    onChange(result.nextMedicines);
    setCustomFieldRows((prev) => ({ ...prev, [field]: result.nextCustomizedIndices }));
    if (field === 'frequency' && result.updatedCount > 0) {
      // Updated rows now reflect an explicit clinician Apply All action, not an unconfirmed suggestion
      setSuggestedFreqRows((prev) => {
        const next = new Map(prev);
        for (let i = 1; i < result.nextMedicines.length; i++) {
          if (result.nextMedicines[i].frequency !== medicines[i].frequency) {
            next.delete(i);
          }
        }
        return next;
      });
    }
    setPendingApplyConfirm(null);

    if (result.skippedRows.length > 0) {
      setFeedbackMessage(
        `Applied to all medicines. (${result.skippedRows.length} skipped where not applicable.)`
      );
    } else if (result.updatedCount > 0) {
      setFeedbackMessage('Applied to all medicines.');
    } else {
      setFeedbackMessage('All applicable medicines kept their existing values.');
    }
  };

  const openCustomMedicineForm = (prefillName = '') => {
    setCustomDraft({
      name: prefillName,
      genericName: '',
      defaultStrength: '',
      dosageForm: 'Tablet',
      category: 'Clinic Custom',
      isPediatric: false,
    });
    setCustomFormError(null);
    setShowCustomForm(true);
  };

  const handleSaveCustomMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDraft.name.trim()) {
      setCustomFormError('Please enter a medicine name.');
      return;
    }
    saveCustomClinicMedicine(customDraft);
    setCatalogueVersion((v) => v + 1);
    setShowCustomForm(false);
    setCustomFormError(null);
    setFeedbackMessage(`Saved "${customDraft.name.trim()}" to clinic medicine list.`);
  };

  const handleDeleteCustomMedicine = (name: string) => {
    removeCustomClinicMedicine(name);
    setCatalogueVersion((v) => v + 1);
  };

  const filledCount = medicines.filter((m) => m.name.trim().length > 0).length;
  const hasOtherActiveRows = medicines.some(
    (m, i) => i > 0 && (m.name.trim().length > 0 || m.duration.trim().length > 0)
  );
  const incompleteRowCount = medicines.filter((m) => {
    if (!m.name.trim()) return false;
    return !m.dosage.trim() || !m.frequency.trim() || !m.duration.trim() || !m.instructions.trim();
  }).length;
  const duplicateIngredients = useMemo(
    () => findDuplicateActiveIngredients(medicines),
    [medicines]
  );

  return (
    <div className="rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3.5 sm:p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Pill className="h-4 w-4 text-[#9B7B42] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#172B3A] flex flex-wrap items-center gap-x-2">
              <span>Medicines (Rx)</span>
              {filledCount > 0 && (
                <span className="text-xs font-medium text-[#9B7B42]">
                  {filledCount} entered
                </span>
              )}
              {incompleteRowCount > 0 && (
                <span className="text-[11px] font-medium text-[#B98742]">
                  · {incompleteRowCount} incomplete
                </span>
              )}
            </h3>
            <p className="text-[11px] text-[#68747C]">
              Search Indian brand or generic. Suggested defaults are editable and distinguished until confirmed; use Apply All on row 1 for any field independently.
            </p>
          </div>
        </div>
        <VoiceLanguageToggle className="shrink-0" />
      </div>

      {duplicateIngredients.length > 0 && (
        <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/10 px-3 py-2 text-xs text-[#9B3A3A] flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-[#B94D4D] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            {duplicateIngredients.map((dup) => (
              <p key={dup.ingredient}>
                <strong>Duplicate active ingredient ({dup.ingredient}):</strong>{' '}
                {dup.medicineNames.join(' + ')}. Verify cumulative dose before prescribing.
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Inline confirmation when Apply All encounters customized values */}
      {pendingApplyConfirm && (
        <div className="rounded-lg border border-[#C6A46A]/60 bg-[#FBF6EC] px-3 py-2 text-xs text-[#172B3A] flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0">
            Row{pendingApplyConfirm.conflictingIndices.length > 1 ? 's' : ''}{' '}
            <strong>
              {pendingApplyConfirm.conflictingIndices.map((i) => i + 1).join(', ')}
            </strong>{' '}
            already ha{pendingApplyConfirm.conflictingIndices.length > 1 ? 've' : 's'} custom{' '}
            <strong>{APPLY_ALL_FIELD_LABELS[pendingApplyConfirm.field]}</strong> value
            {pendingApplyConfirm.conflictingIndices.length > 1 ? 's' : ''}. Apply{' '}
            <strong>&ldquo;{pendingApplyConfirm.value}&rdquo;</strong> to all applicable medicines?
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                executeApplyAll(pendingApplyConfirm.field, true, pendingApplyConfirm.value)
              }
              className="rounded-md bg-[#142B3C] px-2.5 py-1 text-[11px] font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
            >
              Overwrite all
            </button>
            <button
              type="button"
              onClick={() =>
                executeApplyAll(pendingApplyConfirm.field, false, pendingApplyConfirm.value)
              }
              className="rounded-md border border-[#C6A46A]/55 bg-[#FFFEFB] px-2.5 py-1 text-[11px] font-semibold text-[#172B3A] hover:bg-[#E8D6B3]/35"
            >
              Keep custom values
            </button>
            <button
              type="button"
              onClick={() => setPendingApplyConfirm(null)}
              className="rounded-md px-2 py-1 text-[11px] font-medium text-[#68747C] hover:text-[#172B3A]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {feedbackMessage && (
        <div className="flex items-center gap-1.5 rounded-md border border-[#247A63]/30 bg-[#247A63]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#1B5E4C]">
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {/* Compact Recent & Frequent quick-select medicine chips */}
      {quickPickMeds.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#68747C] mr-0.5">
            Quick add:
          </span>
          {quickPickMeds.map(({ med, tag }) => (
            <button
              key={med.name}
              type="button"
              onClick={() => handleQuickAddMedicine(med)}
              title={`${tag} medicine — click to add`}
              className="inline-flex items-center gap-1 rounded-md border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1 text-[11px] font-medium text-[#142B3C] hover:border-[#C6A46A] hover:bg-[#E8D6B3]/30 transition-colors"
            >
              <Plus className="h-3 w-3 text-[#9B7B42]" />
              <span className="truncate max-w-[165px]">{med.brandName || med.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Compact single-line prescription table (horizontal scroll on narrow viewports) */}
      <div className="overflow-x-auto rounded-lg border border-[#E5DFD3] bg-[#FFFEFB]">
        <div
          className={`${MEDICINE_ROW_GRID_CLASS} bg-[#F4F0E7]/90 px-2 py-2 text-[10px] font-bold uppercase tracking-wide text-[#68747C]`}
        >
          <span className="pl-6">Medicine Name</span>
          <span>Dosage</span>
          <span>Frequency</span>
          <span>Duration</span>
          <span>Food Instructions</span>
          <span className="sr-only">Delete</span>
        </div>

        <div>
          {medicines.map((med, idx) => (
            <MedicineEntryRow
              key={rowKeysRef.current[idx] ?? idx}
              index={idx}
              medicine={med}
              canRemove={medicines.length > 1}
              catalogueVersion={catalogueVersion}
              hasOtherActiveRows={hasOtherActiveRows}
              isFrequencySuggested={suggestedFreqRows.has(idx)}
              suggestedFreqReason={suggestedFreqRows.get(idx)}
              isDurationCustomized={customFieldRows.duration.has(idx)}
              onUpdate={handleUpdate}
              onSelectMedicine={handleSelectMedicine}
              onRemove={handleRemove}
              onApplyAll={(field) => executeApplyAll(field, false)}
              onOpenCustomForm={openCustomMedicineForm}
              onDeleteCustomMedicine={handleDeleteCustomMedicine}
            />
          ))}
        </div>
      </div>

      {/* Add Medicine + & Custom Clinic Medicine controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-[#C6A46A]/40 bg-[#E8D6B3]/45 px-3 text-xs font-semibold text-[#142B3C] hover:bg-[#E8D6B3]/70 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-[#8F6F36]" />
            <span>Add Medicine</span>
          </button>
          <button
            type="button"
            onClick={() => (showCustomForm ? setShowCustomForm(false) : openCustomMedicineForm(''))}
            className="inline-flex items-center gap-1 h-8 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 text-xs font-medium text-[#68747C] hover:border-[#C6A46A]/45 hover:text-[#142B3C] transition-colors whitespace-nowrap"
          >
            <Plus className="h-3 w-3" />
            <span>Custom Clinic Medicine</span>
          </button>
        </div>
        <span className="text-[10px] text-[#68747C] sm:hidden">
          Swipe table sideways to view all columns
        </span>
      </div>

      {/* Inline Custom Clinic Medicine saver */}
      {showCustomForm && (
        <form
          onSubmit={handleSaveCustomMedicine}
          className="rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-[#142B3C]">Save Custom Clinic Medicine</h4>
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="text-[#68747C] hover:text-[#172B3A]"
              aria-label="Close custom medicine form"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {customFormError && (
            <p className="text-[11px] font-medium text-[#B94D4D]">{customFormError}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="text"
              value={customDraft.name}
              onChange={(e) => setCustomDraft((p) => ({ ...p, name: e.target.value }))}
              placeholder="Display / Brand name *"
              className="h-8 rounded-md border border-[#DDD5C7] bg-[#FFFEFB] px-2 text-xs text-[#172B3A] focus:border-[#C6A46A] focus:outline-none"
            />
            <input
              type="text"
              value={customDraft.genericName}
              onChange={(e) => setCustomDraft((p) => ({ ...p, genericName: e.target.value }))}
              placeholder="Generic / Ingredients"
              className="h-8 rounded-md border border-[#DDD5C7] bg-[#FFFEFB] px-2 text-xs text-[#172B3A] focus:border-[#C6A46A] focus:outline-none"
            />
            <input
              type="text"
              value={customDraft.defaultStrength}
              onChange={(e) => setCustomDraft((p) => ({ ...p, defaultStrength: e.target.value }))}
              placeholder="Strength (e.g., 500 mg)"
              className="h-8 rounded-md border border-[#DDD5C7] bg-[#FFFEFB] px-2 text-xs text-[#172B3A] focus:border-[#C6A46A] focus:outline-none"
            />
            <select
              value={customDraft.dosageForm}
              onChange={(e) => setCustomDraft((p) => ({ ...p, dosageForm: e.target.value }))}
              aria-label="Custom medicine dosage form"
              className="h-8 rounded-md border border-[#DDD5C7] bg-[#FFFEFB] px-2 text-xs text-[#172B3A] focus:border-[#C6A46A] focus:outline-none"
            >
              {CUSTOM_MEDICINE_FORMS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <select
              value={customDraft.category}
              onChange={(e) => setCustomDraft((p) => ({ ...p, category: e.target.value }))}
              aria-label="Custom medicine category"
              className="h-8 rounded-md border border-[#DDD5C7] bg-[#FFFEFB] px-2 text-xs text-[#172B3A] focus:border-[#C6A46A] focus:outline-none"
            >
              {CUSTOM_MEDICINE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[#172B3A] cursor-pointer">
              <input
                type="checkbox"
                checked={customDraft.isPediatric}
                onChange={(e) => setCustomDraft((p) => ({ ...p, isPediatric: e.target.checked }))}
                className="rounded border-[#DDD5C7]"
              />
              <span>Pediatric formulation (no adult default dose)</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCustomForm(false)}
                className="h-7 rounded-md px-2.5 text-xs text-[#68747C] hover:text-[#172B3A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-7 rounded-md bg-[#142B3C] px-3 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
              >
                Save to Clinic List
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
