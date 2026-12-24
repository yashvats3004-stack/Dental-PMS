import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, FilePlus2, History, User } from 'lucide-react';
import { LoadMoreBar } from './LoadMoreBar';
import { ToothSvg } from './ToothSvg';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import {
  ALL_TEETH_MAP,
  LOWER_PERMANENT_LEFT,
  LOWER_PERMANENT_RIGHT,
  LOWER_PRIMARY_LEFT,
  LOWER_PRIMARY_RIGHT,
  TOOTH_CONDITIONS,
  TOOTH_SURFACES,
  UPPER_PERMANENT_LEFT,
  UPPER_PERMANENT_RIGHT,
  UPPER_PRIMARY_LEFT,
  UPPER_PRIMARY_RIGHT,
  type ToothMeta,
} from '../lib/fdiData';
import { formatDisplayDate, generateId, generateRequestId } from '../lib/utils';
import type { ClinicDataset, DentalChartRecord, ToothCondition } from '../types/pms';

type DentitionMode = 'adult' | 'primary' | 'mixed';

interface DentalChartViewProps {
  dataset: ClinicDataset;
  initialPatientId?: string | null;
  onAddChartEntry: (entry: DentalChartRecord, requestId: string) => Promise<void>;
  onNavigatePatients: () => void;
}

export function DentalChartView({
  dataset,
  initialPatientId,
  onAddChartEntry,
  onNavigatePatients,
}: DentalChartViewProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    initialPatientId || dataset.patients[0]?.id || ''
  );
  const [dentitionMode, setDentitionMode] = useState<DentitionMode>('adult');
  const [selectedFdi, setSelectedFdi] = useState<string>('11');

  // Clinical entry form state
  const [condition, setCondition] = useState<ToothCondition>('Caries');
  const [selectedSurfaces, setSelectedSurfaces] = useState<string[]>([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(30);
  const submittingRef = useRef(false);
  const reqIdRef = useRef<string>(generateRequestId());

  const handleSelectTooth = useCallback((fdi: string) => {
    setSelectedFdi(fdi);
  }, []);

  useEffect(() => {
    setVisibleHistoryCount(30);
  }, [selectedPatientId]);

  useEffect(() => {
    if (initialPatientId) {
      setSelectedPatientId(initialPatientId);
    } else if (!selectedPatientId && dataset.patients.length > 0) {
      setSelectedPatientId(dataset.patients[0].id);
    }
  }, [initialPatientId, dataset.patients, selectedPatientId]);

  const selectedPatient = useMemo(
    () => dataset.patients.find((p) => p.id === selectedPatientId) || null,
    [dataset.patients, selectedPatientId]
  );

  // All append-only dental chart entries for the active patient (sorted newest first)
  const patientEntries = useMemo(() => {
    if (!selectedPatientId) return [];
    return dataset.dentalChart
      .filter((entry) => entry.patientId === selectedPatientId)
      .sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));
  }, [dataset.dentalChart, selectedPatientId]);

  const visibleEntries = useMemo(
    () => patientEntries.slice(0, visibleHistoryCount),
    [patientEntries, visibleHistoryCount]
  );

  // Latest condition & total entry count per FDI tooth
  const toothStatusMap = useMemo(() => {
    const latest = new Map<string, DentalChartRecord>();
    const counts = new Map<string, number>();
    for (const entry of patientEntries) {
      counts.set(entry.toothNumber, (counts.get(entry.toothNumber) || 0) + 1);
      if (!latest.has(entry.toothNumber)) {
        latest.set(entry.toothNumber, entry);
      }
    }
    return { latest, counts };
  }, [patientEntries]);

  const selectedToothMeta: ToothMeta = ALL_TEETH_MAP[selectedFdi] || ALL_TEETH_MAP['11'];

  const selectedToothHistory = useMemo(
    () => patientEntries.filter((e) => e.toothNumber === selectedToothMeta.fdi),
    [patientEntries, selectedToothMeta.fdi]
  );

  const toggleSurface = (code: string) => {
    setSelectedSurfaces((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleModeSwitch = (nextMode: DentitionMode) => {
    setDentitionMode(nextMode);
    if (nextMode === 'primary' && Number(selectedFdi) < 51) {
      setSelectedFdi('51');
    } else if (nextMode === 'adult' && Number(selectedFdi) >= 51) {
      setSelectedFdi('11');
    }
  };

  const handleRecordEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || submittingRef.current) return;
    setFormError(null);
    if (!selectedPatient) {
      setFormError('Please select a patient before charting.');
      return;
    }

    const record: DentalChartRecord = {
      id: generateId('CHT'),
      patientId: selectedPatient.id,
      toothNumber: selectedToothMeta.fdi,
      dentition: selectedToothMeta.dentition,
      condition,
      surface: selectedSurfaces.join(''),
      diagnosis: diagnosis.trim(),
      notes: notes.trim(),
      recordedAt: new Date().toISOString(),
      recordedBy: dataset.settings.ownerName || dataset.settings.ownerEmail,
    };

    submittingRef.current = true;
    setSaving(true);
    try {
      await onAddChartEntry(record, reqIdRef.current);
      setDiagnosis('');
      setNotes('');
      setSelectedSurfaces([]);
      reqIdRef.current = generateRequestId();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save dental chart entry to Google Sheets.');
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const renderArchRow = (
    rightTeeth: ToothMeta[],
    leftTeeth: ToothMeta[],
    rowLabel: string,
    compact = false
  ) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[#68747C]">
        <span>Right · {rowLabel}</span>
        <span>Left · {rowLabel}</span>
      </div>
      <div className="flex items-center justify-center overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-0.5">
          <div className="flex items-center gap-0.5 pr-2 border-r-2 border-dashed border-[#C6A46A]/30">
            {rightTeeth.map((tooth) => (
              <ToothSvg
                key={tooth.fdi}
                tooth={tooth}
                compact={compact}
                selected={selectedToothMeta.fdi === tooth.fdi}
                condition={toothStatusMap.latest.get(tooth.fdi)?.condition || 'Healthy'}
                historyCount={toothStatusMap.counts.get(tooth.fdi) || 0}
                onSelect={handleSelectTooth}
              />
            ))}
          </div>
          <div className="flex items-center gap-0.5 pl-2">
            {leftTeeth.map((tooth) => (
              <ToothSvg
                key={tooth.fdi}
                tooth={tooth}
                compact={compact}
                selected={selectedToothMeta.fdi === tooth.fdi}
                condition={toothStatusMap.latest.get(tooth.fdi)?.condition || 'Healthy'}
                historyCount={toothStatusMap.counts.get(tooth.fdi) || 0}
                onSelect={handleSelectTooth}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  if (dataset.patients.length === 0) {
    return (
      <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-10 text-center">
        <User className="mx-auto h-9 w-9 text-slate-300" />
        <h2 className="mt-3 text-base font-bold text-[#172B3A]">No patients registered yet</h2>
        <p className="mt-1 text-sm text-[#68747C] max-w-md mx-auto">
          Add a patient or book an appointment first to maintain their interactive FDI permanent,
          primary, and mixed dentition chart.
        </p>
        <button
          type="button"
          onClick={onNavigatePatients}
          className="mt-5 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
        >
          Go to Patients
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Bar: Patient Selector + Dentition Mode Switch */}
      <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0 w-full max-w-lg">
          <label className="block text-xs font-semibold text-[#68747C] mb-1.5">
            Active Patient Chart
          </label>
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2 text-sm font-medium text-[#172B3A]"
          >
            {dataset.patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name || 'Walk-in Patient'} ({p.id})
                {p.age ? ` · ${p.age}y` : ''}
                {p.phone ? ` · ${p.phone}` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#68747C] mb-1.5">Dentition View (FDI)</p>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F4F0E7] p-1">
            {(
              [
                ['adult', 'Adult Permanent (11–48)'],
                ['primary', 'Primary (51–85)'],
                ['mixed', 'Mixed Dentition'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => handleModeSwitch(val)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  dentitionMode === val
                    ? 'bg-[#FFFEFB] text-[#8F6F36] shadow-xs'
                    : 'text-[#68747C] hover:text-[#172B3A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Interactive Odontogram + Tooth Inspector & Append-Only Clinical Logger */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Odontogram Canvas */}
        <section className="xl:col-span-8 rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#172B3A]">
                Interactive Anatomical Odontogram
              </h2>
              <p className="text-xs text-[#68747C]">
                Click any tooth to inspect its complete clinical history or append a new diagnosis.
              </p>
            </div>
            <p className="text-xs font-mono text-[#68747C] tabular-nums">
              {toothStatusMap.latest.size} teeth charted · {patientEntries.length} total entries
            </p>
          </div>

          <div className="space-y-4">
            {/* Upper Permanent Arch */}
            {(dentitionMode === 'adult' || dentitionMode === 'mixed') &&
              renderArchRow(
                UPPER_PERMANENT_RIGHT,
                UPPER_PERMANENT_LEFT,
                'Maxillary Permanent (Q1 / Q2)',
                dentitionMode === 'mixed'
              )}

            {/* Upper Primary Arch */}
            {(dentitionMode === 'primary' || dentitionMode === 'mixed') &&
              renderArchRow(
                UPPER_PRIMARY_RIGHT,
                UPPER_PRIMARY_LEFT,
                'Maxillary Primary (Q5 / Q6)',
                dentitionMode === 'mixed'
              )}

            {/* Occlusal Midline Divider */}
            <div className="flex items-center gap-3 py-1">
              <span className="text-[11px] font-mono text-[#68747C]">R</span>
              <div className="flex-1 border-t border-[#E5DFD3]" />
              <span className="text-[11px] font-medium text-[#68747C]">Occlusal Plane</span>
              <div className="flex-1 border-t border-[#E5DFD3]" />
              <span className="text-[11px] font-mono text-[#68747C]">L</span>
            </div>

            {/* Lower Primary Arch */}
            {(dentitionMode === 'primary' || dentitionMode === 'mixed') &&
              renderArchRow(
                LOWER_PRIMARY_RIGHT,
                LOWER_PRIMARY_LEFT,
                'Mandibular Primary (Q8 / Q7)',
                dentitionMode === 'mixed'
              )}

            {/* Lower Permanent Arch */}
            {(dentitionMode === 'adult' || dentitionMode === 'mixed') &&
              renderArchRow(
                LOWER_PERMANENT_RIGHT,
                LOWER_PERMANENT_LEFT,
                'Mandibular Permanent (Q4 / Q3)',
                dentitionMode === 'mixed'
              )}
          </div>

          {/* Clinical Legend */}
          <div className="border-t border-[#EFECE4] pt-4">
            <p className="text-xs font-semibold text-[#68747C] mb-2">Clinical Legend</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#3C4D58]">
              {(Object.keys(TOOTH_CONDITIONS) as ToothCondition[]).map((key) => {
                const c = TOOTH_CONDITIONS[key];
                return (
                  <span key={key} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: c.dotColor }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[11px] text-[#68747C]">{c.shortCode}</span>
                    <span>{c.label}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Panel: Selected Tooth Diagnosis Logger & History */}
        <aside className="xl:col-span-4 space-y-5">
          <form
            onSubmit={handleRecordEntry}
            className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 space-y-4"
          >
            <div className="border-b border-[#EFECE4] pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-lg font-bold text-[#8F6F36]">
                  FDI #{selectedToothMeta.fdi}
                </span>
                <span className="text-xs font-medium text-[#68747C]">
                  {selectedToothMeta.dentition} · Quadrant {selectedToothMeta.quadrant}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <p className="text-sm font-semibold text-[#172B3A]">
                  {selectedToothMeta.name}
                </p>
                <VoiceLanguageToggle />
              </div>
            </div>

            {formError && (
              <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3 py-2 text-xs text-[#9B3A3A]">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                Clinical Condition
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(TOOTH_CONDITIONS) as ToothCondition[]).map((cond) => {
                  const active = condition === cond;
                  const meta = TOOTH_CONDITIONS[cond];
                  return (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => setCondition(cond)}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#C6A46A]/65 bg-[#E8D6B3]/40 text-[#8F6F36] font-semibold'
                          : 'border-[#E5DFD3] bg-[#FFFEFB] text-[#3C4D58] hover:bg-[#EFECE4]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: meta.dotColor }}
                      />
                      <span className="truncate">{cond}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                Tooth Surfaces (Optional)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TOOTH_SURFACES.map((s) => {
                  const active = selectedSurfaces.includes(s.code);
                  return (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => toggleSurface(s.code)}
                      title={s.label}
                      className={`rounded-md border px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#C6A46A]/65 bg-[#142B3C] text-[#FFFEFB]'
                          : 'border-[#E5DFD3] bg-[#FFFEFB] text-[#3C4D58] hover:bg-[#EFECE4]'
                      }`}
                    >
                      {s.code}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Tooth-Specific Diagnosis
              </label>
              <VoiceInputField
                value={diagnosis}
                onChangeValue={setDiagnosis}
                label="Tooth-Specific Diagnosis"
              >
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g., Deep mesio-occlusal caries approaching pulp"
                    className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Clinical Notes
              </label>
              <VoiceInputField
                value={notes}
                onChangeValue={setNotes}
                multiline
                label="Clinical Notes"
              >
                {(ref) => (
                  <textarea
                    ref={ref}
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Cold test response, periapical radiograph findings, plan..."
                    className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2.5 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] transition-colors disabled:opacity-60"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>
                {saving
                  ? 'Appending to DentalChart...'
                  : `Add Entry for Tooth #${selectedToothMeta.fdi}`}
              </span>
            </button>
            <p className="text-[11px] text-[#68747C]">
              Entries are append-only: previous clinical findings for tooth #{selectedToothMeta.fdi}{' '}
              are always preserved.
            </p>
          </form>

          {/* Selected Tooth Append-Only History */}
          <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#172B3A]">
                <History className="h-4 w-4 text-[#9B7B42]" />
                <span>Tooth #{selectedToothMeta.fdi} History</span>
              </div>
              <span className="font-mono text-xs text-[#68747C] tabular-nums">
                {selectedToothHistory.length} records
              </span>
            </div>

            {selectedToothHistory.length === 0 ? (
              <p className="text-xs text-[#68747C] py-2">
                No clinical history recorded yet for tooth #{selectedToothMeta.fdi}.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {selectedToothHistory.map((entry) => {
                  const meta = TOOTH_CONDITIONS[entry.condition] || TOOTH_CONDITIONS.Other;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-[#EFECE4] bg-[#EFECE4] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-semibold ${meta.textColor}`}>
                          {meta.label}
                          {entry.surface ? ` (${entry.surface})` : ''}
                        </span>
                        <span className="font-mono text-[11px] text-[#68747C]">
                          {formatDisplayDate(entry.recordedAt)}
                        </span>
                      </div>
                      {entry.diagnosis && (
                        <p className="font-medium text-[#253A4A]">{entry.diagnosis}</p>
                      )}
                      {entry.notes && <p className="text-[#68747C]">{entry.notes}</p>}
                      <p className="text-[11px] text-[#68747C]">By {entry.recordedBy}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Patient-Wide Complete Dental Chart Log */}
      <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5DFD3] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#9B7B42]" />
            <h3 className="text-sm font-bold text-[#172B3A]">
              Complete Dental Chart History — {selectedPatient?.name || selectedPatient?.id}
            </h3>
          </div>
          <span className="text-xs text-[#68747C] font-mono tabular-nums">
            {patientEntries.length} total entries
          </span>
        </div>

        {patientEntries.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-[#68747C]">
            Select any tooth above to log the first clinical finding for this patient.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5DFD3] bg-[#EFECE4] font-semibold text-[#68747C]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">FDI Tooth</th>
                  <th className="px-4 py-2.5">Condition</th>
                  <th className="px-4 py-2.5">Surface</th>
                  <th className="px-4 py-2.5">Diagnosis & Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {visibleEntries.map((entry) => {
                  const meta = ALL_TEETH_MAP[entry.toothNumber];
                  const condStyle = TOOTH_CONDITIONS[entry.condition] || TOOTH_CONDITIONS.Other;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => setSelectedFdi(entry.toothNumber)}
                      className="cursor-pointer hover:bg-[#EFECE4]"
                    >
                      <td className="px-4 py-2.5 font-mono text-[#68747C] whitespace-nowrap">
                        {formatDisplayDate(entry.recordedAt)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="font-mono font-bold text-[#172B3A]">
                          #{entry.toothNumber}
                        </span>{' '}
                        <span className="text-[#68747C]">{meta?.name || entry.dentition}</span>
                      </td>
                      <td className={`px-4 py-2.5 font-semibold whitespace-nowrap ${condStyle.textColor}`}>
                        {condStyle.label}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#3C4D58]">
                        {entry.surface || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-[#3C4D58]">
                        {entry.diagnosis}
                        {entry.diagnosis && entry.notes ? ' — ' : ''}
                        {entry.notes}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="p-3 border-t border-[#EFECE4]">
          <LoadMoreBar
            shownCount={visibleEntries.length}
            totalCount={patientEntries.length}
            pageSize={30}
            itemLabel="chart entries"
            onShowMore={() => setVisibleHistoryCount((c) => c + 30)}
            onShowAll={() => setVisibleHistoryCount(patientEntries.length)}
          />
        </div>
      </section>
    </div>
  );
}
