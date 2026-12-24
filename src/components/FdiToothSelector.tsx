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
      <div className="rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] p-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#68747C] mb-1.5 text-right">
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
                    ? 'border-[#C6A46A]/65 bg-[#142B3C] text-[#FFFEFB] shadow-xs'
                    : 'border-[#E5DFD3] bg-[#EFECE4] text-[#3C4D58] hover:border-[#C6A46A]/45 hover:bg-[#E8D6B3]/65'
                }`}
              >
                {tooth.fdi}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] p-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#68747C] mb-1.5">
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
                    ? 'border-[#C6A46A]/65 bg-[#142B3C] text-[#FFFEFB] shadow-xs'
                    : 'border-[#E5DFD3] bg-[#EFECE4] text-[#3C4D58] hover:border-[#C6A46A]/45 hover:bg-[#E8D6B3]/65'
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
    <div className="rounded-xl border border-[#C6A46A]/30 bg-[#EFECE4] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] p-0.5 max-w-full">
          {(['Permanent', 'Primary', 'Both'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setDentitionTab(tab)}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                dentitionTab === tab
                  ? 'bg-[#142B3C] text-[#FFFEFB]'
                  : 'text-[#68747C] hover:bg-[#F4F0E7]'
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
        <p className="text-[11px] text-[#68747C]">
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
        <div className="space-y-2 pt-1 border-t border-[#E5DFD3]">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#68747C]">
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

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3]">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-medium text-[#68747C]">Selected:</span>
          {draftTeeth.length > 0 ? (
            <>
              <span className="font-mono text-xs font-bold text-[#8F6F36]">
                {draftTeeth.join(', ')}
              </span>
              <button
                type="button"
                onClick={() => setDraftTeeth([])}
                className="text-[11px] font-medium text-[#68747C] hover:text-[#B94D4D] underline ml-1"
              >
                Clear
              </button>
            </>
          ) : (
            <span className="text-[11px] text-[#68747C]">None</span>
          )}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center justify-center min-h-[34px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1 text-xs font-semibold text-[#3C4D58] hover:bg-[#F4F0E7]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center justify-center gap-1.5 min-h-[34px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-1 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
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
          } flex items-center justify-between gap-2 rounded-lg border bg-[#FFFEFB] px-3 py-1.5 text-left transition-colors ${
            open
              ? 'border-[#C6A46A]/65 ring-2 ring-[#C6A46A]/35'
              : 'border-[#DDD5C7] hover:border-[#C6A46A]/45'
          }`}
        >
          <span
            className={`min-w-0 truncate text-sm font-mono ${
              selectedTeeth.length > 0
                ? 'font-semibold text-[#8F6F36]'
                : 'font-sans text-[#68747C]'
            }`}
          >
            {selectedTeeth.length > 0 ? selectedTeeth.join(', ') : placeholder}
          </span>
          <Grid className="h-4 w-4 shrink-0 text-[#9B7B42]" />
        </button>

        {open &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3C]/45 p-3 sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-label="FDI Tooth Selector"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) handleCancel();
              }}
            >
              <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#C6A46A]/30 bg-[#FFFEFB] shadow-2xl p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Grid className="h-4 w-4 text-[#9B7B42]" />
                    <span className="text-sm font-bold text-[#172B3A]">
                      FDI Visual Tooth Selector
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancel}
                    aria-label="Close FDI selector"
                    className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#F4F0E7] hover:text-[#253A4A]"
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
          } rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm font-mono`}
        />
        <button
          type="button"
          onClick={() => (open ? handleCancel() : openSelector())}
          className={`inline-flex items-center gap-1.5 ${
            compact ? 'min-h-[38px]' : 'min-h-[40px]'
          } rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-1.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 whitespace-nowrap`}
        >
          <Grid className="h-3.5 w-3.5" />
          <span>{open ? 'Hide FDI Chart' : 'Visual FDI Selector'}</span>
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Selected Tooth Badges */}
      {selectedTeeth.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#68747C]">Selected:</span>
          {selectedTeeth.map((fdi) => {
            const meta = ALL_TEETH_MAP[fdi];
            return (
              <span
                key={fdi}
                title={meta ? meta.name : `Tooth ${fdi}`}
                className="inline-flex items-center gap-1 rounded-md border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-2 py-0.5 text-xs font-mono font-semibold text-[#8F6F36]"
              >
                #{fdi}
                <button
                  type="button"
                  onClick={() => onChange(selectedTeeth.filter((t) => t !== fdi))}
                  className="text-[#9B7B42] hover:text-[#B94D4D]"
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
            className="text-[11px] font-medium text-[#68747C] hover:text-[#B94D4D] underline ml-1"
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
