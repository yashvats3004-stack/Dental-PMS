import React, { useMemo, useState } from 'react';
import { ArrowRight, Pill, Plus, Search, Trash2 } from 'lucide-react';
import { AiAssistantPanel } from './AiAssistantPanel';
import { DENTAL_MANUAL_FORMULARY } from '../lib/medicationSafety';
import type {
  ClinicDataset,
  PrescriptionDraftContext,
  PrescriptionMedicine,
} from '../types/pms';

interface AiAssistantViewProps {
  dataset: ClinicDataset;
  onConfirmPrivacyConsent: () => Promise<void>;
  onOpenAiSettings: () => void;
  onTransferToPrescription: (draft: PrescriptionDraftContext) => void;
}

export function AiAssistantView({
  dataset,
  onConfirmPrivacyConsent,
  onOpenAiSettings,
  onTransferToPrescription,
}: AiAssistantViewProps) {
  const [patientId, setPatientId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [knownAllergies, setKnownAllergies] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [clinicalFindings, setClinicalFindings] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [investigationAdvice, setInvestigationAdvice] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [postTreatmentAdvice, setPostTreatmentAdvice] = useState('');
  const [oralHygieneAdvice, setOralHygieneAdvice] = useState('');
  const [additionalAdvice, setAdditionalAdvice] = useState('');
  const [stagedMedicines, setStagedMedicines] = useState<PrescriptionMedicine[]>([]);

  // Manual formulary search / custom medicine
  const [manualSearch, setManualSearch] = useState('');

  const selectedPatient = useMemo(
    () => dataset.patients.find((p) => p.id === patientId) || null,
    [dataset.patients, patientId]
  );

  const patientAppointments = useMemo(() => {
    if (!patientId) return [];
    return [...dataset.appointments]
      .filter((a) => a.patientId === patientId)
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [dataset.appointments, patientId]);

  const filteredFormulary = useMemo(() => {
    const q = manualSearch.trim().toLowerCase();
    if (!q) return DENTAL_MANUAL_FORMULARY.slice(0, 5);
    return DENTAL_MANUAL_FORMULARY.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.genericName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [manualSearch]);

  const handleSelectPatient = (pid: string) => {
    setPatientId(pid);
    setAppointmentId('');
    const p = dataset.patients.find((pt) => pt.id === pid);
    if (p) {
      setChiefComplaint(p.chiefComplaint || '');
    }
  };

  const handleSelectAppointment = (aid: string) => {
    setAppointmentId(aid);
    const a = dataset.appointments.find((apt) => apt.id === aid);
    if (a) {
      if (a.chiefComplaint) setChiefComplaint(a.chiefComplaint);
      const plan =
        a.treatments?.length > 0
          ? a.treatments.map((t) => t.treatmentName).join(', ')
          : a.purpose;
      if (plan) setTreatmentPlan(plan);
    }
  };

  const handleApplyClinicalField = (
    field:
      | 'chiefComplaint'
      | 'clinicalFindings'
      | 'diagnosis'
      | 'investigationAdvice'
      | 'treatmentPlan'
      | 'postTreatmentAdvice'
      | 'oralHygieneAdvice'
      | 'additionalAdvice',
    value: string,
    mode: 'replace' | 'append' = 'append'
  ) => {
    const apply = (prev: string) =>
      mode === 'replace' || !prev.trim() ? value : `${prev.trim()}; ${value}`;
    switch (field) {
      case 'chiefComplaint':
        setChiefComplaint(apply);
        break;
      case 'clinicalFindings':
        setClinicalFindings(apply);
        break;
      case 'diagnosis':
        setDiagnosis(apply);
        break;
      case 'investigationAdvice':
        setInvestigationAdvice(apply);
        break;
      case 'treatmentPlan':
        setTreatmentPlan(apply);
        break;
      case 'postTreatmentAdvice':
        setPostTreatmentAdvice(apply);
        break;
      case 'oralHygieneAdvice':
        setOralHygieneAdvice(apply);
        break;
      case 'additionalAdvice':
        setAdditionalAdvice(apply);
        break;
    }
  };

  const handleOpenPrescriptionEditor = () => {
    onTransferToPrescription({
      patientId,
      appointmentId,
      chiefComplaint,
      medicalHistory: [
        selectedPatient?.medicalHistory || '',
        knownAllergies.trim() ? `Allergies: ${knownAllergies.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' | '),
      clinicalFindings,
      diagnosis,
      investigationAdvice,
      treatmentPlan,
      medicines: stagedMedicines,
      postTreatmentAdvice,
      oralHygieneAdvice,
      additionalAdvice,
    });
  };

  return (
    <div className="space-y-6">
      {/* Step 1-4: Patient Context & Dentist Clinical Input */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              AI Dental Assistant — Clinical &amp; Prescription Workspace
            </h2>
            <p className="text-xs text-slate-500">
              Select a patient, enter clinical findings &amp; working diagnosis, review AI
              suggestions, and transfer approved items to the Prescription Editor.
            </p>
          </div>
          {selectedPatient && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
              <span className="font-semibold text-slate-900">{selectedPatient.name}</span>
              <span className="text-slate-500 ml-2">
                {selectedPatient.age ? `${selectedPatient.age} yrs` : 'Age missing'} ·{' '}
                {selectedPatient.gender || 'Gender not set'}
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              1. Select Patient
            </label>
            <select
              value={patientId}
              onChange={(e) => handleSelectPatient(e.target.value)}
              className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select patient (optional for general review)...</option>
              {dataset.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.age || '?'}y {p.gender || ''}) · {p.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Linked Appointment (optional)
            </label>
            <select
              value={appointmentId}
              onChange={(e) => handleSelectAppointment(e.target.value)}
              className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">No linked appointment</option>
              {patientAppointments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.date} · {a.chiefComplaint || a.purpose}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Known Drug Allergies
            </label>
            <input
              type="text"
              value={knownAllergies}
              onChange={(e) => setKnownAllergies(e.target.value)}
              placeholder="e.g., No known drug allergies, Penicillin, Sulfa..."
              className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Chief Complaint
            </label>
            <input
              type="text"
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g., Severe spontaneous pain in lower left back tooth"
              className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Recorded Medical History
            </label>
            <input
              type="text"
              readOnly
              value={selectedPatient?.medicalHistory || 'None recorded in patient profile'}
              className="w-full min-h-[42px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Clinical Findings
            </label>
            <textarea
              rows={2}
              value={clinicalFindings}
              onChange={(e) => setClinicalFindings(e.target.value)}
              placeholder="e.g., Deep carious lesion #36, tender to vertical percussion, mild buccal swelling..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Working Diagnosis &amp; Planned Treatment
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <textarea
                rows={2}
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Working diagnosis..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                value={treatmentPlan}
                onChange={(e) => setTreatmentPlan(e.target.value)}
                placeholder="Planned treatment..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Step 5-7: Embedded AI Assistant Panel */}
      <AiAssistantPanel
        settings={dataset.settings}
        patientAge={selectedPatient?.age || ''}
        patientGender={selectedPatient?.gender || ''}
        medicalHistory={selectedPatient?.medicalHistory || ''}
        knownAllergies={knownAllergies}
        chiefComplaint={chiefComplaint}
        clinicalFindings={clinicalFindings}
        diagnosis={diagnosis}
        treatmentPlan={treatmentPlan}
        currentMedicines={stagedMedicines}
        onAddMedicine={(med) => setStagedMedicines((prev) => [...prev, med])}
        onApplyClinicalField={handleApplyClinicalField}
        onConfirmPrivacyConsent={onConfirmPrivacyConsent}
        onOpenAiSettings={onOpenAiSettings}
      />

      {/* Manual Formulary Search + Dentist-Staged Prescription Review Tray */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Manual Dental Formulary Search (Offline Ready)
            </h3>
            <p className="text-xs text-slate-500">
              Search standard dental medicines manually or add custom items anytime.
            </p>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={manualSearch}
              onChange={(e) => setManualSearch(e.target.value)}
              placeholder="Search generic name or category..."
              className="w-full min-h-[40px] rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm"
            />
          </div>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {filteredFormulary.map((ref) => (
              <div key={ref.name} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    {ref.name} ({ref.defaultStrength})
                  </p>
                  <p className="text-slate-500 truncate">
                    {ref.category} · {ref.defaultFrequency}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setStagedMedicines((prev) => [
                      ...prev,
                      {
                        name: ref.name,
                        strength: ref.defaultStrength,
                        dosage: ref.defaultDosage,
                        route: ref.defaultRoute,
                        frequency: ref.defaultFrequency,
                        duration: ref.defaultDuration,
                        quantity: ref.defaultQuantity,
                        instructions: ref.defaultInstructions,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 font-semibold text-teal-800 hover:bg-teal-100 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Staged Draft Ready for Final Dentist Verification */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Pill className="h-4 w-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Reviewed Draft Ready for Prescription Editor ({stagedMedicines.length} medicines)
              </h3>
            </div>
            <button
              type="button"
              onClick={handleOpenPrescriptionEditor}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <span>Review &amp; Approve in Prescription Editor</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {stagedMedicines.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              No medicines added yet. Select suggestions above or search the manual formulary, then
              click <strong>Review &amp; Approve in Prescription Editor</strong> to finalize and
              export your signed A4 PDF.
            </p>
          ) : (
            <div className="space-y-2">
              {stagedMedicines.map((m, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">
                      {idx + 1}. {m.name} {m.strength ? `(${m.strength})` : ''}
                    </p>
                    <p className="text-slate-600">
                      {m.dosage || 'Dose TBD'} · {m.route} · {m.frequency || 'Freq TBD'} ·{' '}
                      {m.duration || 'Duration TBD'}
                      {m.instructions ? ` · ${m.instructions}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setStagedMedicines((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 shrink-0"
                    aria-label="Remove staged medicine"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {(investigationAdvice || postTreatmentAdvice || additionalAdvice) && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
              {investigationAdvice && (
                <p>
                  <strong>Investigations:</strong> {investigationAdvice}
                </p>
              )}
              {postTreatmentAdvice && (
                <p>
                  <strong>Advice:</strong> {postTreatmentAdvice}
                </p>
              )}
              {additionalAdvice && (
                <p>
                  <strong>Follow-up:</strong> {additionalAdvice}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
