import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Grid, X } from 'lucide-react';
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
}

export function FdiToothSelector({
  selectedTeeth,
  onChange,
  compact = false,
}: FdiToothSelectorProps) {
  const [open, setOpen] = useState(false);
  const [dentitionTab, setDentitionTab] = useState<'Permanent' | 'Primary' | 'Both'>('Permanent');
  const [manualText, setManualText] = useState(selectedTeeth.join(', '));

  useEffect(() => {
    setManualText(selectedTeeth.join(', '));
  }, [selectedTeeth]);

  const toggleTooth = (fdi: string) => {
    if (selectedTeeth.includes(fdi)) {
      onChange(selectedTeeth.filter((t) => t !== fdi));
    } else {
      onChange([...selectedTeeth, fdi]);
    }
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
            const active = selectedTeeth.includes(tooth.fdi);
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
            const active = selectedTeeth.includes(tooth.fdi);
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

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={manualText}
          onChange={(e) => {
            const next = e.target.value;
            setManualText(next);
            const parsed = normalizeToothTokens(next);
            // Live sync when input ends cleanly or matches valid tokens without stripping trailing comma mid-type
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
          onClick={() => setOpen((v) => !v)}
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
      {open && (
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
        </div>
      )}
    </div>
  );
}
