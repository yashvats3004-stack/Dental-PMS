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
      <div className="flex items-center justify-between px-1 text-[11px] font-medium text-[#8E96A4]">
        <span>Right · {rowLabel}</span>
        <span>Left · {rowLabel}</span>
      </div>
      <div className="flex items-center justify-center overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-0.5">
          <div className="flex items-center gap-0.5 pr-2 border-r-2 border-dashed border-[#D6B46A]/30/80">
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
      <div className="rounded-xl border border-white/[0.08] bg-[#171C22] p-10 text-center">
        <User className="mx-auto h-9 w-9 text-slate-300" />
        <h2 className="mt-3 text-base font-bold text-[#F5F5F2]">No patients registered yet</h2>
        <p className="mt-1 text-sm text-[#8E96A4] max-w-md mx-auto">
          Add a patient or book an appointment first to maintain their interactive FDI permanent,
          primary, and mixed dentition chart.
        </p>
        <button
          type="button"
          onClick={onNavigatePatients}
          className="mt-5 rounded-lg bg-[#D6B46A] px-4 py-2 text-sm font-semibold text-[#0B0D10] hover:bg-[#D6B46A]"
        >
          Go to Patients
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Bar: Patient Selector + Dentition Mode Switch */}
      <div className="rounded-xl border border-white/[0.08] bg-[#171C22] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0 w-full max-w-lg">
          <label className="block text-xs font-semibold text-[#A6ADB7] mb-1.5">
            Active Patient Chart
          </label>
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="w-full min-h-[42px] rounded-lg border border-white/14 bg-[#171C22] px-3.5 py-2 text-sm font-medium text-[#F5F5F2]"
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
          <p className="text-xs font-semibold text-[#A6ADB7] mb-1.5">Dentition View (FDI)</p>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#1D242C] p-1">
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
                    ? 'bg-[#171C22] text-[#E8CC8D] shadow-xs'
                    : 'text-[#A6ADB7] hover:text-[#F5F5F2]'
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
        <section className="xl:col-span-8 rounded-xl border border-white/[0.08] bg-[#171C22] p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#F5F5F2]">
                Interactive Anatomical Odontogram
              </h2>
              <p className="text-xs text-[#8E96A4]">
                Click any tooth to inspect its complete clinical history or append a new diagnosis.
              </p>
            </div>
            <p className="text-xs font-mono text-[#8E96A4] tabular-nums">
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
              <span className="text-[11px] font-mono text-[#778190]">R</span>
              <div className="flex-1 border-t border-white/[0.08]" />
              <span className="text-[11px] font-medium text-[#778190]">Occlusal Plane</span>
              <div className="flex-1 border-t border-white/[0.08]" />
              <span className="text-[11px] font-mono text-[#778190]">L</span>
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
          <div className="border-t border-white/[0.06] pt-4">
            <p className="text-xs font-semibold text-[#A6ADB7] mb-2">Clinical Legend</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#C7CDD6]">
              {(Object.keys(TOOTH_CONDITIONS) as ToothCondition[]).map((key) => {
                const c = TOOTH_CONDITIONS[key];
                return (
                  <span key={key} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: c.dotColor }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[11px] text-[#8E96A4]">{c.shortCode}</span>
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
            className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5 space-y-4"
          >
            <div className="border-b border-white/[0.06] pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-lg font-bold text-[#E8CC8D]">
                  FDI #{selectedToothMeta.fdi}
                </span>
                <span className="text-xs font-medium text-[#8E96A4]">
                  {selectedToothMeta.dentition} · Quadrant {selectedToothMeta.quadrant}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <p className="text-sm font-semibold text-[#F5F5F2]">
                  {selectedToothMeta.name}
                </p>
                <VoiceLanguageToggle />
              </div>
            </div>

            {formError && (
              <div className="rounded-lg border border-[#E36B6B]/30 bg-[#E36B6B]/12 px-3 py-2 text-xs text-[#F3A5A5]">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#C7CDD6] mb-1.5">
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
                          ? 'border-[#D6B46A]/65 bg-[#D6B46A]/10 text-[#E8CC8D] font-semibold'
                          : 'border-white/[0.08] bg-[#171C22] text-[#C7CDD6] hover:bg-[#12161B]'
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
              <label className="block text-xs font-semibold text-[#C7CDD6] mb-1.5">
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
                          ? 'border-[#D6B46A]/65 bg-[#D6B46A] text-[#0B0D10]'
                          : 'border-white/[0.08] bg-[#171C22] text-[#C7CDD6] hover:bg-[#12161B]'
                      }`}
                    >
                      {s.code}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C7CDD6] mb-1">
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
                    className="w-full rounded-lg border border-white/14 pl-3 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C7CDD6] mb-1">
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
                    className="w-full rounded-lg border border-white/14 pl-3 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2.5 text-sm font-semibold text-[#0B0D10] hover:bg-[#D6B46A] transition-colors disabled:opacity-60"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>
                {saving
                  ? 'Appending to DentalChart...'
                  : `Add Entry for Tooth #${selectedToothMeta.fdi}`}
              </span>
            </button>
            <p className="text-[11px] text-[#8E96A4]">
              Entries are append-only: previous clinical findings for tooth #{selectedToothMeta.fdi}{' '}
              are always preserved.
            </p>
          </form>

          {/* Selected Tooth Append-Only History */}
          <div className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#F5F5F2]">
                <History className="h-4 w-4 text-[#D6B46A]" />
                <span>Tooth #{selectedToothMeta.fdi} History</span>
              </div>
              <span className="font-mono text-xs text-[#8E96A4] tabular-nums">
                {selectedToothHistory.length} records
              </span>
            </div>

            {selectedToothHistory.length === 0 ? (
              <p className="text-xs text-[#8E96A4] py-2">
                No clinical history recorded yet for tooth #{selectedToothMeta.fdi}.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {selectedToothHistory.map((entry) => {
                  const meta = TOOTH_CONDITIONS[entry.condition] || TOOTH_CONDITIONS.Other;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-white/[0.06] bg-[#12161B] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-semibold ${meta.textColor}`}>
                          {meta.label}
                          {entry.surface ? ` (${entry.surface})` : ''}
                        </span>
                        <span className="font-mono text-[11px] text-[#8E96A4]">
                          {formatDisplayDate(entry.recordedAt)}
                        </span>
                      </div>
                      {entry.diagnosis && (
                        <p className="font-medium text-[#E4E7EC]">{entry.diagnosis}</p>
                      )}
                      {entry.notes && <p className="text-[#A6ADB7]">{entry.notes}</p>}
                      <p className="text-[11px] text-[#778190]">By {entry.recordedBy}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Patient-Wide Complete Dental Chart Log */}
      <section className="rounded-xl border border-white/[0.08] bg-[#171C22] overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#D6B46A]" />
            <h3 className="text-sm font-bold text-[#F5F5F2]">
              Complete Dental Chart History — {selectedPatient?.name || selectedPatient?.id}
            </h3>
          </div>
          <span className="text-xs text-[#8E96A4] font-mono tabular-nums">
            {patientEntries.length} total entries
          </span>
        </div>

        {patientEntries.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-[#8E96A4]">
            Select any tooth above to log the first clinical finding for this patient.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-[#12161B] font-semibold text-[#A6ADB7]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">FDI Tooth</th>
                  <th className="px-4 py-2.5">Condition</th>
                  <th className="px-4 py-2.5">Surface</th>
                  <th className="px-4 py-2.5">Diagnosis & Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {visibleEntries.map((entry) => {
                  const meta = ALL_TEETH_MAP[entry.toothNumber];
                  const condStyle = TOOTH_CONDITIONS[entry.condition] || TOOTH_CONDITIONS.Other;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => setSelectedFdi(entry.toothNumber)}
                      className="cursor-pointer hover:bg-[#12161B]"
                    >
                      <td className="px-4 py-2.5 font-mono text-[#A6ADB7] whitespace-nowrap">
                        {formatDisplayDate(entry.recordedAt)}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="font-mono font-bold text-[#F5F5F2]">
                          #{entry.toothNumber}
                        </span>{' '}
                        <span className="text-[#8E96A4]">{meta?.name || entry.dentition}</span>
                      </td>
                      <td className={`px-4 py-2.5 font-semibold whitespace-nowrap ${condStyle.textColor}`}>
                        {condStyle.label}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#C7CDD6]">
                        {entry.surface || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-[#C7CDD6]">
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
        <div className="p-3 border-t border-white/[0.06]">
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
