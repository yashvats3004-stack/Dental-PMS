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
import { normalizeToothTokens } from '../lib/dentalPostOpTemplates';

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
      <div className="rounded-lg border border-slate-200 bg-white p-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5 text-right">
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
                    ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50'
                }`}
              >
                {tooth.fdi}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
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
                    ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50'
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
    <div className="rounded-xl border border-teal-200 bg-slate-50 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 max-w-full">
          {(['Permanent', 'Primary', 'Both'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setDentitionTab(tab)}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                dentitionTab === tab
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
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
        <p className="text-[11px] text-slate-500">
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
        <div className="space-y-2 pt-1 border-t border-slate-200/80">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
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

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/90">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-medium text-slate-500">Selected:</span>
          {draftTeeth.length > 0 ? (
            <>
              <span className="font-mono text-xs font-bold text-teal-900">
                {draftTeeth.join(', ')}
              </span>
              <button
                type="button"
                onClick={() => setDraftTeeth([])}
                className="text-[11px] font-medium text-slate-500 hover:text-rose-700 underline ml-1"
              >
                Clear
              </button>
            </>
          ) : (
            <span className="text-[11px] text-slate-400">None</span>
          )}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center justify-center min-h-[34px] rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="inline-flex items-center justify-center gap-1.5 min-h-[34px] rounded-lg bg-teal-600 px-4 py-1 text-xs font-semibold text-white hover:bg-teal-700"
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
          } flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-1.5 text-left transition-colors ${
            open
              ? 'border-teal-500 ring-2 ring-teal-500/20'
              : 'border-slate-300 hover:border-teal-400'
          }`}
        >
          <span
            className={`min-w-0 truncate text-sm font-mono ${
              selectedTeeth.length > 0
                ? 'font-semibold text-teal-900'
                : 'font-sans text-slate-400'
            }`}
          >
            {selectedTeeth.length > 0 ? selectedTeeth.join(', ') : placeholder}
          </span>
          <Grid className="h-4 w-4 shrink-0 text-teal-700" />
        </button>

        {open &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3 sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-label="FDI Tooth Selector"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) handleCancel();
              }}
            >
              <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-teal-200 bg-white shadow-2xl p-3.5 sm:p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Grid className="h-4 w-4 text-teal-700" />
                    <span className="text-sm font-bold text-slate-900">
                      FDI Visual Tooth Selector
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancel}
                    aria-label="Close FDI selector"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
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
          } rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono`}
        />
        <button
          type="button"
          onClick={() => (open ? handleCancel() : openSelector())}
          className={`inline-flex items-center gap-1.5 ${
            compact ? 'min-h-[38px]' : 'min-h-[40px]'
          } rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 whitespace-nowrap`}
        >
          <Grid className="h-3.5 w-3.5" />
          <span>{open ? 'Hide FDI Chart' : 'Visual FDI Selector'}</span>
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Selected Tooth Badges */}
      {selectedTeeth.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500">Selected:</span>
          {selectedTeeth.map((fdi) => {
            const meta = ALL_TEETH_MAP[fdi];
            return (
              <span
                key={fdi}
                title={meta ? meta.name : `Tooth ${fdi}`}
                className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-mono font-semibold text-teal-900"
              >
                #{fdi}
                <button
                  type="button"
                  onClick={() => onChange(selectedTeeth.filter((t) => t !== fdi))}
                  className="text-teal-700 hover:text-rose-700"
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
            className="text-[11px] font-medium text-slate-500 hover:text-rose-700 underline ml-1"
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
