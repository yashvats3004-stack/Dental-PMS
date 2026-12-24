import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, ShieldAlert, X } from 'lucide-react';
import { VoiceInputField } from './VoiceInputButton';

export const CHIEF_COMPLAINT_OPTIONS = [
  'Toothache',
  'Swelling',
  'Sensitivity',
  'Bleeding gums',
  'Broken tooth',
  'Missing tooth',
  'Difficulty chewing',
  'Loose tooth',
  'Other complaints',
] as const;

export const MEDICAL_HISTORY_CATEGORIES = [
  {
    key: 'systemic',
    label: 'Systemic Conditions',
    options: [
      'Hypertension',
      'Diabetes Mellitus',
      'Heart Disease',
      'Asthma',
      'Thyroid Disorders',
      'Kidney Disease',
      'Liver Disease',
      'Epilepsy / Seizure Disorders',
      'Bleeding Disorders',
      'Anaemia',
      'Immunocompromised Conditions',
      'Tuberculosis',
      'Hepatitis B',
      'Hepatitis C',
      'HIV',
      'Other Medical Conditions',
    ],
  },
  {
    key: 'medication_allergy',
    label: 'Medication & Allergy History',
    options: [
      'Current Medications',
      'Drug Allergies',
      'Penicillin Allergy',
      'Other Antibiotic Allergies',
      'Latex Allergy',
      'Previous Adverse Drug Reactions',
    ],
  },
  {
    key: 'additional',
    label: 'Additional History',
    options: [
      'Previous Surgeries',
      'Previous Hospitalization',
      'Pregnancy / Breastfeeding',
      'Smoking / Tobacco Use',
      'Alcohol Use',
      'Previous Dental Treatment History',
    ],
  },
] as const;

export const NONE_OF_THE_ABOVE_LABEL = 'None of the Above';

const ALL_KNOWN_CHIEF_COMPLAINTS = new Set<string>(CHIEF_COMPLAINT_OPTIONS);
const ALL_KNOWN_HISTORY_OPTIONS = new Set<string>(
  MEDICAL_HISTORY_CATEGORIES.flatMap((c) => [...c.options])
);

export function parseStructuredSelection(
  raw: string,
  knownSet: Set<string>,
  noneLabel?: string
): { selected: string[]; customText: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { selected: [], customText: '' };

  if (noneLabel && trimmed.toLowerCase() === noneLabel.toLowerCase()) {
    return { selected: [noneLabel], customText: '' };
  }

  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const selected: string[] = [];
  const customParts: string[] = [];
  const lowerLookup = new Map<string, string>();
  knownSet.forEach((item) => lowerLookup.set(item.toLowerCase(), item));

  for (const part of parts) {
    if (noneLabel && part.toLowerCase() === noneLabel.toLowerCase()) {
      return { selected: [noneLabel], customText: '' };
    }
    const matched = lowerLookup.get(part.toLowerCase());
    if (matched) {
      if (!selected.includes(matched)) selected.push(matched);
    } else {
      customParts.push(part);
    }
  }

  return {
    selected,
    customText: customParts.join(', '),
  };
}

export function serializeStructuredSelection(
  selected: string[],
  customText: string,
  noneLabel?: string
): string {
  if (noneLabel && selected.includes(noneLabel)) {
    return noneLabel;
  }
  const items = [...selected];
  const cleanCustom = (customText || '').trim();
  if (cleanCustom) {
    items.push(cleanCustom);
  }
  return items.join(', ');
}

interface ChiefComplaintSelectorProps {
  value: string;
  onChange: (nextValue: string) => void;
}

export function ChiefComplaintSelector({ value, onChange }: ChiefComplaintSelectorProps) {
  const parsed = useMemo(
    () => parseStructuredSelection(value, ALL_KNOWN_CHIEF_COMPLAINTS),
    [value]
  );

  const toggleOption = (option: string) => {
    const exists = parsed.selected.includes(option);
    const nextSelected = exists
      ? parsed.selected.filter((item) => item !== option)
      : [...parsed.selected, option];
    onChange(serializeStructuredSelection(nextSelected, parsed.customText));
  };

  const handleCustomChange = (nextCustom: string) => {
    onChange(serializeStructuredSelection(parsed.selected, nextCustom));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {CHIEF_COMPLAINT_OPTIONS.map((option) => {
          const active = parsed.selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              onClick={() => toggleOption(option)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[#D6B46A]/65 bg-[#D6B46A] text-[#0B0D10]'
                  : 'border-white/[0.08] bg-[#171C22] text-[#C7CDD6] hover:border-[#D6B46A]/45 hover:bg-[#D6B46A]/10'
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
      <VoiceInputField
        value={parsed.customText}
        onChangeValue={handleCustomChange}
        label="Chief complaint"
      >
        {(ref) => (
          <input
            ref={ref}
            type="text"
            value={parsed.customText}
            onChange={(e) => handleCustomChange(e.target.value)}
            placeholder="Additional / custom chief complaint details (optional)..."
            className="w-full rounded-lg border border-white/14 bg-[#171C22] pl-3 pr-9 py-2 text-xs text-[#E4E7EC] placeholder:text-[#778190]"
          />
        )}
      </VoiceInputField>
      {value && (
        <div className="flex items-start justify-between gap-2 text-[11px] text-[#8E96A4]">
          <span className="truncate">
            Saved as: <strong className="text-[#C7CDD6]">{value}</strong>
          </span>
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[#778190] hover:text-[#E36B6B] shrink-0"
            title="Clear chief complaint"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

interface MedicalHistorySelectorProps {
  value: string;
  onChange: (nextValue: string) => void;
  defaultExpanded?: boolean;
}

export function MedicalHistorySelector({
  value,
  onChange,
  defaultExpanded = false,
}: MedicalHistorySelectorProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const parsed = useMemo(
    () => parseStructuredSelection(value, ALL_KNOWN_HISTORY_OPTIONS, NONE_OF_THE_ABOVE_LABEL),
    [value]
  );

  const hasNoneSelected = parsed.selected.includes(NONE_OF_THE_ABOVE_LABEL);
  const selectedCount = hasNoneSelected
    ? 0
    : parsed.selected.length + (parsed.customText.trim() ? 1 : 0);

  const toggleNone = () => {
    if (hasNoneSelected) {
      onChange('');
    } else {
      // Clears all conflicting medical conditions and custom text
      onChange(NONE_OF_THE_ABOVE_LABEL);
    }
  };

  const toggleOption = (option: string) => {
    const baseSelected = hasNoneSelected ? [] : parsed.selected;
    const exists = baseSelected.includes(option);
    const nextSelected = exists
      ? baseSelected.filter((item) => item !== option)
      : [...baseSelected, option];
    onChange(
      serializeStructuredSelection(nextSelected, hasNoneSelected ? '' : parsed.customText, NONE_OF_THE_ABOVE_LABEL)
    );
  };

  const handleCustomChange = (nextCustom: string) => {
    const baseSelected = hasNoneSelected ? [] : parsed.selected;
    onChange(serializeStructuredSelection(baseSelected, nextCustom, NONE_OF_THE_ABOVE_LABEL));
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#12161B] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#1D242C] transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-[#D6B46A] shrink-0" />
          ) : (
            <Plus className="h-4 w-4 text-[#D6B46A] shrink-0" />
          )}
          <span className="text-xs font-semibold text-[#F5F5F2]">
            Medical History (Optional)
            {!expanded && ' – Add Medical History +'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {hasNoneSelected ? (
            <span className="rounded bg-[#42B883]/18 px-2 py-0.5 text-[10px] font-semibold text-[#7ED9B0]">
              None of the Above
            </span>
          ) : selectedCount > 0 ? (
            <span className="rounded bg-[#E6AE52]/18 px-2 py-0.5 text-[10px] font-semibold text-[#F5D391]">
              {selectedCount} recorded
            </span>
          ) : (
            <span className="text-[11px] text-[#8E96A4]">Optional</span>
          )}
          {expanded && <ChevronDown className="h-4 w-4 text-[#778190] rotate-180" />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-white/[0.08] bg-[#171C22] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
            <p className="text-[11px] text-[#8E96A4] flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-[#E6AE52] shrink-0" />
              Select any applicable conditions, allergies, or history. Leave blank if unknown.
            </p>
            <button
              type="button"
              onClick={toggleNone}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                hasNoneSelected
                  ? 'border-emerald-600 bg-[#42B883] text-[#0B0D10]'
                  : 'border-[#42B883]/30 bg-[#42B883]/12 text-[#7ED9B0] hover:bg-[#42B883]/18'
              }`}
            >
              {hasNoneSelected ? '✓ None of the Above' : 'None of the Above'}
            </button>
          </div>

          {MEDICAL_HISTORY_CATEGORIES.map((category) => (
            <div key={category.key} className="space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wide text-[#A6ADB7]">
                {category.label}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {category.options.map((option) => {
                  const checked = !hasNoneSelected && parsed.selected.includes(option);
                  return (
                    <label
                      key={option}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#D6B46A]/65 bg-[#D6B46A]/10 text-[#E8CC8D] font-medium'
                          : 'border-white/[0.08] bg-[#171C22] text-[#C7CDD6] hover:bg-[#12161B]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOption(option)}
                        className="h-3.5 w-3.5 rounded accent-[#D6B46A] shrink-0"
                      />
                      <span className="leading-snug">{option}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
            <label className="block text-[11px] font-bold uppercase tracking-wide text-[#A6ADB7]">
              Additional / Custom Medical History Details
            </label>
            <VoiceInputField
              value={hasNoneSelected ? '' : parsed.customText}
              onChangeValue={handleCustomChange}
              label="Medical history and allergies"
            >
              {(ref) => (
                <input
                  ref={ref}
                  type="text"
                  value={hasNoneSelected ? '' : parsed.customText}
                  onChange={(e) => handleCustomChange(e.target.value)}
                  placeholder="e.g., Taking Aspirin 75 mg daily, Penicillin rash in 2021, HbA1c 7.2%..."
                  className="w-full rounded-lg border border-white/14 bg-[#171C22] pl-3 pr-9 py-2 text-xs text-[#E4E7EC] placeholder:text-[#778190]"
                />
              )}
            </VoiceInputField>
          </div>

          {value && (
            <div className="flex items-start justify-between gap-2 rounded-lg bg-[#12161B] border border-white/[0.08] px-3 py-2 text-[11px] text-[#A6ADB7]">
              <span>
                Recorded summary: <strong className="text-[#F5F5F2]">{value}</strong>
              </span>
              <button
                type="button"
                onClick={() => onChange('')}
                className="text-[#778190] hover:text-[#E36B6B] shrink-0 font-semibold"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
