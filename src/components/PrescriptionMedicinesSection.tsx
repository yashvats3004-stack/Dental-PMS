import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Pill, Plus, Trash2, X } from 'lucide-react';
import { VoiceInputButton, VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import {
  findDuplicateActiveIngredients,
  parseMedicineFoodInstructions,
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
}

export const STANDARD_FREQUENCY_OPTIONS: FrequencyOption[] = [
  { value: 'OD', label: 'OD – Once Daily' },
  { value: 'BD', label: 'BD – Twice Daily' },
  { value: 'TDS', label: 'TDS – Three Times Daily' },
  { value: 'QID', label: 'QID – Four Times Daily' },
  { value: 'HS', label: 'HS – At Bedtime / Night' },
  { value: 'SOS', label: 'SOS – When Required' },
  { value: 'STAT', label: 'STAT – Immediately / Single Dose' },
  { value: 'PRN', label: 'PRN – As Needed' },
  { value: 'Every 4 Hours', label: 'Every 4 Hours' },
  { value: 'Every 6 Hours', label: 'Every 6 Hours' },
  { value: 'Every 8 Hours', label: 'Every 8 Hours' },
  { value: 'Every 12 Hours', label: 'Every 12 Hours' },
  { value: 'Once Weekly', label: 'Once Weekly' },
];

export const TIME_BASED_FREQUENCY_OPTIONS: FrequencyOption[] = [
  { value: 'Morning', label: 'Morning' },
  { value: 'Afternoon', label: 'Afternoon' },
  { value: 'Evening', label: 'Evening' },
  { value: 'Night', label: 'Night' },
  { value: 'Morning and Night', label: 'Morning and Night' },
  { value: 'Morning, Afternoon and Night', label: 'Morning, Afternoon and Night' },
  { value: 'Before Bedtime', label: 'Before Bedtime' },
  { value: 'Once Daily in the Morning', label: 'Once Daily in the Morning' },
  { value: 'Once Daily at Night', label: 'Once Daily at Night' },
];

const CUSTOM_FREQUENCY_SENTINEL = '__CUSTOM__';

const PRESET_FREQUENCY_VALUES = new Set<string>([
  ...STANDARD_FREQUENCY_OPTIONS.map((o) => o.value),
  ...TIME_BASED_FREQUENCY_OPTIONS.map((o) => o.value),
]);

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

const DURATION_OPTIONS = [
  '1 Day',
  '2 Days',
  '3 Days',
  '5 Days',
  '7 Days',
  '10 Days',
  '14 Days',
  '30 Days',
  'SOS',
];

export const FOOD_INSTRUCTION_OPTIONS: Exclude<FoodInstructionOption, '' | 'As directed'>[] = [
  'Before Food',
  'After Food',
  'With Food',
  'Empty Stomach',
  'Not Applicable',
];

// Single horizontal row grid strictly shared by header & every medicine row:
// 1. Medicine Name | 2. Dosage | 3. Frequency | 4. Duration | 5. Food Instructions | Delete
const MEDICINE_ROW_GRID_CLASS =
  'grid grid-cols-[minmax(206px,2.5fr)_minmax(98px,0.9fr)_minmax(156px,1.3fr)_minmax(94px,0.85fr)_minmax(122px,1fr)_30px] gap-1.5 items-center min-w-[742px]';

interface MedicineRowProps {
  index: number;
  medicine: PrescriptionMedicine;
  canRemove: boolean;
  onUpdate: (index: number, patch: Partial<PrescriptionMedicine>) => void;
  onRemove: (index: number) => void;
}

function MedicineEntryRow({
  index,
  medicine,
  canRemove,
  onUpdate,
  onRemove,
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

  const inputRef = useRef<HTMLInputElement | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  // If a loaded/edited prescription has a non-preset frequency, keep custom mode active
  useEffect(() => {
    if (medicine.frequency && !PRESET_FREQUENCY_VALUES.has(medicine.frequency)) {
      setCustomFreqMode(true);
    }
  }, [medicine.frequency]);

  const suggestions = useMemo(
    () => searchDentalMedicines(medicine.name, 14),
    [medicine.name]
  );

  const { food } = useMemo(
    () => parseMedicineFoodInstructions(medicine.instructions),
    [medicine.instructions]
  );

  const updateDropdownPosition = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setDropdownRect({
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 340),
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
    // Only populate the formulation identity (Brand/Generic + Strength + Form) and route.
    // NEVER auto-populate dosage or frequency — the dentist must explicitly choose them.
    onUpdate(index, {
      name: ref.name,
      strength: ref.defaultStrength,
      route: ref.defaultRoute || medicine.route || 'Oral',
    });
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
    }, 150);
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
      onUpdate(index, { frequency: '' });
      return;
    }
    setCustomFreqMode(false);
    onUpdate(index, { frequency: val });
  };

  const handleExitCustomFrequency = () => {
    setCustomFreqMode(false);
    if (!PRESET_FREQUENCY_VALUES.has(medicine.frequency)) {
      onUpdate(index, { frequency: '' });
    }
  };

  const handleFoodChange = (nextFood: string) => {
    onUpdate(index, { instructions: nextFood });
  };

  const showCustomFreqInput =
    customFreqMode || (Boolean(medicine.frequency) && !PRESET_FREQUENCY_VALUES.has(medicine.frequency));

  const controlClass =
    'w-full h-[34px] rounded-md border border-white/14 bg-[#171C22] px-2 text-xs text-[#F5F5F2] placeholder:text-[#778190] focus:border-[#D6B46A]/65 focus:outline-none focus:ring-1 focus:ring-[#D6B46A]/25';

  return (
    <div className={`${MEDICINE_ROW_GRID_CLASS} border-t border-white/[0.06] bg-[#171C22] px-2 py-1.5 hover:bg-[#12161B] transition-colors`}>
      {/* 1. Medicine Name (widest column, searchable autocomplete via portal) */}
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="w-5 text-[11px] font-mono font-semibold text-[#778190] shrink-0 text-right">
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
            placeholder="Search brand or generic (e.g., Augmentin, Amoxicillin)"
            aria-label={`Medicine ${index + 1} name, strength, and formulation`}
            autoComplete="off"
            className={`${controlClass} pr-7 font-medium placeholder:font-normal`}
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
        suggestions.length > 0 &&
        dropdownRect &&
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
            className="max-h-60 overflow-y-auto rounded-lg border border-white/[0.08] bg-[#171C22] shadow-xl divide-y divide-white/[0.06]"
          >
            {suggestions.map((sug, sIdx) => (
              <button
                key={`${sug.name}-${sIdx}`}
                type="button"
                role="option"
                aria-selected={sIdx === activeIdx}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectSuggestion(sug);
                }}
                className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                  sIdx === activeIdx ? 'bg-[#D6B46A]/10' : 'hover:bg-[#12161B]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-[#F5F5F2] block leading-snug">
                      {sug.name}
                    </span>
                    <span className="text-[11px] text-[#A6ADB7] block truncate">
                      {sug.genericName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    {sug.isPediatric && (
                      <span className="rounded bg-[#38A8A0]/18 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#7CE0D8]">
                        Paed
                      </span>
                    )}
                    {sug.rxStatus === 'Controlled' && (
                      <span className="rounded bg-[#E36B6B]/18 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F3A5A5]">
                        Controlled
                      </span>
                    )}
                    {sug.rxStatus === 'Rx' && (
                      <span className="rounded bg-[#E6AE52]/12 border border-[#E6AE52]/30 px-1 py-0.5 text-[9px] font-semibold text-[#F5D391]">
                        Rx
                      </span>
                    )}
                    <span className="rounded bg-[#1D242C] px-1.5 py-0.5 text-[10px] font-medium text-[#C7CDD6]">
                      {sug.dosageForm}
                    </span>
                  </div>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-[#8E96A4]">
                  <span>{sug.category}</span>
                  <span>·</span>
                  <span className="font-mono">{sug.defaultStrength}</span>
                  {sug.brandName && (
                    <>
                      <span>·</span>
                      <span className="text-[#D6B46A] font-medium">Brand: {sug.brandName}</span>
                    </>
                  )}
                </div>
              </button>
            ))}
          </div>,
          document.body
        )}

      {/* 2. Dosage (numerical amount / quantity only — form is in Medicine Name) */}
      <div className="min-w-0">
        <VoiceInputField
          value={medicine.dosage}
          onChangeValue={(next) => onUpdate(index, { dosage: next })}
          size="xs"
          label={`Medicine ${index + 1} dosage`}
        >
          {(ref) => (
            <input
              ref={ref}
              type="text"
              list={`rx-dosage-list-${index}`}
              value={medicine.dosage}
              onChange={(e) => onUpdate(index, { dosage: e.target.value })}
              placeholder="1 / 2 / 5 ml"
              aria-label={`Medicine ${index + 1} dosage quantity`}
              className={`${controlClass} pr-7`}
            />
          )}
        </VoiceInputField>
        <datalist id={`rx-dosage-list-${index}`}>
          {DOSAGE_OPTIONS.map((opt) => (
            <option key={opt} value={opt} />
          ))}
        </datalist>
      </div>

      {/* 3. Frequency (comprehensive dropdown + inline custom entry) */}
      <div className="min-w-0">
        {showCustomFreqInput ? (
          <div className="flex items-center gap-1">
            <VoiceInputField
              value={medicine.frequency}
              onChangeValue={(next) => onUpdate(index, { frequency: next })}
              size="xs"
              label={`Medicine ${index + 1} custom frequency`}
              className="flex-1 min-w-0"
            >
              {(ref) => (
                <input
                  ref={ref}
                  type="text"
                  value={medicine.frequency}
                  onChange={(e) => onUpdate(index, { frequency: e.target.value })}
                  placeholder="Custom frequency..."
                  aria-label={`Medicine ${index + 1} custom frequency`}
                  className={`${controlClass} pr-7`}
                />
              )}
            </VoiceInputField>
            <button
              type="button"
              onClick={handleExitCustomFrequency}
              title="Switch back to frequency list"
              aria-label={`Use preset frequency list for medicine ${index + 1}`}
              className="inline-flex h-[34px] w-7 shrink-0 items-center justify-center rounded-md border border-white/14 bg-[#12161B] text-[#8E96A4] hover:bg-[#1D242C] hover:text-[#E4E7EC]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <select
            value={PRESET_FREQUENCY_VALUES.has(medicine.frequency) ? medicine.frequency : ''}
            onChange={(e) => handleFrequencySelect(e.target.value)}
            aria-label={`Medicine ${index + 1} frequency`}
            className={`${controlClass} px-1.5`}
          >
            <option value="">Select frequency...</option>
            <optgroup label="Standard Frequencies">
              {STANDARD_FREQUENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Time-Based Schedules">
              {TIME_BASED_FREQUENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Other">
              <option value={CUSTOM_FREQUENCY_SENTINEL}>Custom Frequency</option>
            </optgroup>
          </select>
        )}
      </div>

      {/* 4. Duration */}
      <div className="min-w-0">
        <VoiceInputField
          value={medicine.duration}
          onChangeValue={(next) => onUpdate(index, { duration: next })}
          size="xs"
          label={`Medicine ${index + 1} duration`}
        >
          {(ref) => (
            <input
              ref={ref}
              type="text"
              list={`rx-duration-list-${index}`}
              value={medicine.duration}
              onChange={(e) => onUpdate(index, { duration: e.target.value })}
              placeholder="5 Days"
              aria-label={`Medicine ${index + 1} duration`}
              className={`${controlClass} pr-7`}
            />
          )}
        </VoiceInputField>
        <datalist id={`rx-duration-list-${index}`}>
          {DURATION_OPTIONS.map((opt) => (
            <option key={opt} value={opt} />
          ))}
        </datalist>
      </div>

      {/* 5. Food Instructions */}
      <div className="min-w-0">
        <select
          value={
            FOOD_INSTRUCTION_OPTIONS.includes(food as any)
              ? food
              : food === 'As directed'
              ? 'As directed'
              : ''
          }
          onChange={(e) => handleFoodChange(e.target.value)}
          aria-label={`Medicine ${index + 1} food instructions`}
          className={`${controlClass} px-1.5`}
        >
          <option value="">Select...</option>
          {FOOD_INSTRUCTION_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
          {food === 'As directed' && <option value="As directed">As directed</option>}
        </select>
      </div>

      {/* Delete row icon */}
      <div className="flex justify-center">
        <button
          type="button"
          disabled={!canRemove}
          onClick={() => onRemove(index)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#778190] hover:bg-[#E36B6B]/12 hover:text-[#E36B6B] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#778190]"
          title={canRemove ? 'Remove medicine row' : 'At least one row required'}
          aria-label={`Remove medicine row ${index + 1}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

interface PrescriptionMedicinesSectionProps {
  medicines: PrescriptionMedicine[];
  onChange: React.Dispatch<React.SetStateAction<PrescriptionMedicine[]>>;
}

export function PrescriptionMedicinesSection({
  medicines,
  onChange,
}: PrescriptionMedicinesSectionProps) {
  const nextKeyRef = useRef(0);
  const rowKeysRef = useRef<number[]>([]);

  // Keep stable React keys aligned with medicines array length
  while (rowKeysRef.current.length < medicines.length) {
    rowKeysRef.current.push(nextKeyRef.current++);
  }
  if (rowKeysRef.current.length > medicines.length) {
    rowKeysRef.current.length = medicines.length;
  }

  const handleUpdate = (idx: number, patch: Partial<PrescriptionMedicine>) => {
    onChange((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleRemove = (idx: number) => {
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

  const filledCount = medicines.filter((m) => m.name.trim().length > 0).length;
  const duplicateIngredients = useMemo(
    () => findDuplicateActiveIngredients(medicines),
    [medicines]
  );

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#12161B] p-3.5 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Pill className="h-4 w-4 text-[#D6B46A] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#F5F5F2] truncate">
              Medicines (Rx)
              {filledCount > 0 && (
                <span className="ml-2 text-xs font-medium text-[#D6B46A]">
                  {filledCount} entered
                </span>
              )}
            </h3>
            <p className="text-[11px] text-[#8E96A4] truncate">
              Search Indian brand or generic name. Dosage = quantity only (e.g., 1, 2, ½, 5 ml).
            </p>
          </div>
        </div>
        <VoiceLanguageToggle className="shrink-0" />
      </div>

      {duplicateIngredients.length > 0 && (
        <div className="rounded-lg border border-[#E36B6B]/30 bg-[#E36B6B]/12 px-3 py-2 text-xs text-[#F3A5A5] flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-[#E36B6B] shrink-0 mt-0.5" />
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

      {/* Compact single-line prescription table (horizontal scroll on narrow viewports) */}
      <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#171C22]">
        {/* Column Headers */}
        <div
          className={`${MEDICINE_ROW_GRID_CLASS} bg-[#1D242C]/90 px-2 py-2 text-[10px] font-bold uppercase tracking-wide text-[#A6ADB7]`}
        >
          <span className="pl-6">Medicine Name</span>
          <span>Dosage</span>
          <span>Frequency</span>
          <span>Duration</span>
          <span>Food Instructions</span>
          <span className="sr-only">Delete</span>
        </div>

        {/* Medicine Entry Rows */}
        <div>
          {medicines.map((med, idx) => (
            <MedicineEntryRow
              key={rowKeysRef.current[idx] ?? idx}
              index={idx}
              medicine={med}
              canRemove={medicines.length > 1}
              onUpdate={handleUpdate}
              onRemove={handleRemove}
            />
          ))}
        </div>
      </div>

      {/* Add Medicine + button below the list */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-3 text-xs font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/16 transition-colors whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Medicine +</span>
        </button>
        <span className="text-[10px] text-[#778190] sm:hidden">
          Swipe row sideways to view all 5 fields
        </span>
      </div>
    </div>
  );
}
