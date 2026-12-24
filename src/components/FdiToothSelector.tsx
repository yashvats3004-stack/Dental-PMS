import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronUp, Grid, X } from 'lucide-react';
import {
  ALL_TEETH_MAP,
  LOWER_PERMANENT_LEFT,
  LOWER_PERMANENT_RIGHT,
  LOWER_PRIMARY_LEFT,
  LOWER_PRIMARY_RIGHT,
  UPPER_PERMANENT_LEFT,
  UPPER_PERMANENT_RIGHT,
  UPPER_PRIMARY_LEFT,
  UPPER_PRIMARY_RIGHT,
  type ToothMeta,
} from '../lib/fdiData';
import { normalizeToothTokens } from '../lib/postOpTextUtils';

interface FdiToothSelectorProps {
  selectedTeeth: string[];
  onChange: (teeth: string[]) => void;
  compact?: boolean;
  /** When true, renders a single compact Tooth Number field that opens the existing FDI chart in a portal overlay. */
  inlineTrigger?: boolean;
  placeholder?: string;
}

export function FdiToothSelector({
  selectedTeeth,
  onChange,
  compact = false,
  inlineTrigger = false,
  placeholder = 'Select FDI teeth',
}: FdiToothSelectorProps) {
  const [open, setOpen] = useState(false);
  const [dentitionTab, setDentitionTab] = useState<'Permanent' | 'Primary' | 'Both'>('Permanent');
  const [manualText, setManualText] = useState(selectedTeeth.join(', '));
  const [draftTeeth, setDraftTeeth] = useState<string[]>(selectedTeeth);

  useEffect(() => {
    setManualText(selectedTeeth.join(', '));
    if (!open) {
      setDraftTeeth(selectedTeeth);
    }
  }, [selectedTeeth, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setDraftTeeth([...selectedTeeth]);
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, selectedTeeth]);

  const openSelector = () => {
    setDraftTeeth([...selectedTeeth]);
    setOpen(true);
  };

  const handleCancel = () => {
    setDraftTeeth([...selectedTeeth]);
    setOpen(false);
  };

  const handleConfirm = () => {
    const deduped = Array.from(new Set(draftTeeth));
    onChange(deduped);
    setManualText(deduped.join(', '));
    setOpen(false);
  };

  const toggleTooth = (fdi: string) => {
    setDraftTeeth((prev) =>
      prev.includes(fdi) ? prev.filter((t) => t !== fdi) : [...prev, fdi]
    );
  };

  const handleManualBlurOrApply = (raw: string) => {
    const parsed = normalizeToothTokens(raw);
    onChange(parsed);
    setManualText(parsed.join(', '));
  };

  const renderArchRow = (
    leftTeeth: ToothMeta[],
    rightTeeth: ToothMeta[],
    leftLabel: string,
    rightLabel: string
  ) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
      <div className="rounded-lg border border-white/[0.08] bg-[#171C22] p-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8E96A4] mb-1.5 text-right">
          {leftLabel}
        </p>
        <div className="flex flex-wrap justify-end gap-1">
          {leftTeeth.map((tooth) => {
            const active = draftTeeth.includes(tooth.fdi);
            return (
              <button
                key={tooth.fdi}
                type="button"
                title={`${tooth.fdi} · ${tooth.name}`}
                onClick={() => toggleTooth(tooth.fdi)}
                className={`min-w-[32px] h-8 rounded-md border px-1.5 text-xs font-mono font-bold transition-colors ${
                  active
                    ? 'border-[#D6B46A]/65 bg-[#D6B46A] text-[#0B0D10] shadow-xs'
                    : 'border-white/[0.08] bg-[#12161B] text-[#C7CDD6] hover:border-[#D6B46A]/45 hover:bg-[#D6B46A]/10'
                }`}
              >
                {tooth.fdi}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-white/[0.08] bg-[#171C22] p-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8E96A4] mb-1.5">
          {rightLabel}
        </p>
        <div className="flex flex-wrap gap-1">
          {rightTeeth.map((tooth) => {
            const active = draftTeeth.includes(tooth.fdi);
            return (
              <button
                key={tooth.fdi}
                type="button"
                title={`${tooth.fdi} · ${tooth.name}`}
                onClick={() => toggleTooth(tooth.fdi)}
                className={`min-w-[32px] h-8 rounded-md border px-1.5 text-xs font-mono font-bold transition-colors ${
                  active
                    ? 'border-[#D6B46A]/65 bg-[#D6B46A] text-[#0B0D10] shadow-xs'
                    : 'border-white/[0.08] bg-[#12161B] text-[#C7CDD6] hover:border-[#D6B46A]/45 hover:bg-[#D6B46A]/10'
                }`}
              >
                {tooth.fdi}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const chartPanel = (
    <div className="rounded-xl border border-[#D6B46A]/30 bg-[#12161B] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap rounded-lg border border-white/[0.08] bg-[#171C22] p-0.5 max-w-full">
          {(['Permanent', 'Primary', 'Both'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setDentitionTab(tab)}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                dentitionTab === tab
                  ? 'bg-[#D6B46A] text-[#0B0D10]'
                  : 'text-[#A6ADB7] hover:bg-[#1D242C]'
              }`}
            >
              {tab === 'Permanent'
                ? 'Permanent (11–48)'
                : tab === 'Primary'
                  ? 'Primary (51–85)'
                  : 'Both'}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[#8E96A4]">
          Tap one or multiple teeth to assign FDI numbers.
        </p>
      </div>

      {(dentitionTab === 'Permanent' || dentitionTab === 'Both') && (
        <div className="space-y-2">
          {renderArchRow(
            UPPER_PERMANENT_RIGHT,
            UPPER_PERMANENT_LEFT,
            'Upper Right (Q1)',
            'Upper Left (Q2)'
          )}
          {renderArchRow(
            LOWER_PERMANENT_RIGHT,
            LOWER_PERMANENT_LEFT,
            'Lower Right (Q4)',
            'Lower Left (Q3)'
          )}
        </div>
      )}

      {(dentitionTab === 'Primary' || dentitionTab === 'Both') && (
        <div className="space-y-2 pt-1 border-t border-white/[0.08]">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#8E96A4]">
            Primary Dentition (51–85)
          </p>
          {renderArchRow(
            UPPER_PRIMARY_RIGHT,
            UPPER_PRIMARY_LEFT,
            'Upper Right Primary (Q5)',
            'Upper Left Primary (Q6)'
          )}
          {renderArchRow(
            LOWER_PRIMARY_RIGHT,
            LOWER_PRIMARY_LEFT,
            'Lower Right Primary (Q8)',
            'Lower Left Primary (Q7)'
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-medium text-[#8E96A4]">Selected:</span>
          {draftTeeth.length > 0 ? (
            <>
              <span className="font-mono text-xs font-bold text-[#E8CC8D]">
                {draftTeeth.join(', ')}
              </span>
              <button
                type="button"
                onClick={() => setDraftTeeth([])}
                className="text-[11px] font-medium text-[#8E96A4] hover:text-[#E36B6B] underline ml-1"
              >
                Clear
              </button>
            </>
          ) : (
            <span className="text-[11px] text-[#778190]">None</span>
          )}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center justify-center min-h-[34px] rounded-lg border border-white/14 bg-[#171C22] px-3 py-1 text-xs font-semibold text-[#C7CDD6] hover:bg-[#1D242C]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center justify-center gap-1.5 min-h-[34px] rounded-lg bg-[#D6B46A] px-4 py-1 text-xs font-semibold text-[#0B0D10] hover:bg-[#D6B46A]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>OK</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (inlineTrigger) {
    return (
      <>
        <button
          type="button"
          onClick={openSelector}
          title={
            selectedTeeth.length > 0
              ? `Selected FDI teeth: ${selectedTeeth.join(', ')} — click to edit`
              : 'Click to open visual FDI tooth selector'
          }
          className={`w-full ${
            compact ? 'min-h-[38px]' : 'min-h-[40px]'
          } flex items-center justify-between gap-2 rounded-lg border bg-[#171C22] px-3 py-1.5 text-left transition-colors ${
            open
              ? 'border-[#D6B46A]/65 ring-2 ring-[#D6B46A]/35'
              : 'border-white/14 hover:border-[#D6B46A]/45'
          }`}
        >
          <span
            className={`min-w-0 truncate text-sm font-mono ${
              selectedTeeth.length > 0
                ? 'font-semibold text-[#E8CC8D]'
                : 'font-sans text-[#778190]'
            }`}
          >
            {selectedTeeth.length > 0 ? selectedTeeth.join(', ') : placeholder}
          </span>
          <Grid className="h-4 w-4 shrink-0 text-[#D6B46A]" />
        </button>

        {open &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-label="FDI Tooth Selector"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) handleCancel();
              }}
            >
              <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#D6B46A]/30 bg-[#171C22] shadow-2xl p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Grid className="h-4 w-4 text-[#D6B46A]" />
                    <span className="text-sm font-bold text-[#F5F5F2]">
                      FDI Visual Tooth Selector
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancel}
                    aria-label="Close FDI selector"
                    className="rounded-lg p-1.5 text-[#8E96A4] hover:bg-[#1D242C] hover:text-[#E4E7EC]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {chartPanel}
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={manualText}
          onClick={() => {
            if (!open) openSelector();
          }}
          onChange={(e) => {
            const next = e.target.value;
            setManualText(next);
            const parsed = normalizeToothTokens(next);
            if (!next.trim().endsWith(',') && !next.trim().endsWith(' ')) {
              onChange(parsed);
            }
          }}
          onBlur={(e) => handleManualBlurOrApply(e.target.value)}
          placeholder="Tooth # (e.g. 36 or 16, 26)"
          className={`min-w-0 w-full sm:w-auto sm:flex-1 sm:min-w-[140px] ${
            compact ? 'min-h-[38px]' : 'min-h-[40px]'
          } rounded-lg border border-white/14 bg-[#171C22] px-3 py-1.5 text-sm font-mono`}
        />
        <button
          type="button"
          onClick={() => (open ? handleCancel() : openSelector())}
          className={`inline-flex items-center gap-1.5 ${
            compact ? 'min-h-[38px]' : 'min-h-[40px]'
          } rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-3 py-1.5 text-xs font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/16 whitespace-nowrap`}
        >
          <Grid className="h-3.5 w-3.5" />
          <span>{open ? 'Hide FDI Chart' : 'Visual FDI Selector'}</span>
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Selected Tooth Badges */}
      {selectedTeeth.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#8E96A4]">Selected:</span>
          {selectedTeeth.map((fdi) => {
            const meta = ALL_TEETH_MAP[fdi];
            return (
              <span
                key={fdi}
                title={meta ? meta.name : `Tooth ${fdi}`}
                className="inline-flex items-center gap-1 rounded-md border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-2 py-0.5 text-xs font-mono font-semibold text-[#E8CC8D]"
              >
                #{fdi}
                <button
                  type="button"
                  onClick={() => onChange(selectedTeeth.filter((t) => t !== fdi))}
                  className="text-[#D6B46A] hover:text-[#E36B6B]"
                  aria-label={`Remove tooth ${fdi}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] font-medium text-[#8E96A4] hover:text-[#E36B6B] underline ml-1"
          >
            Clear
          </button>
        </div>
      )}

      {/* Visual FDI Chart Picker */}
      {open && chartPanel}
    </div>
  );
}
