import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
} from 'lucide-react';
import { pmsApi } from '../lib/apiClient';
import {
  isDuplicateMedicineName,
  runLocalMedicationSafetyChecks,
} from '../lib/medicationSafety';
import type {
  AiDentalSuggestionsResponse,
  AiMedicineSuggestion,
  AiOrganizedMedicationDraft,
  AiOrganizedNotesResponse,
  AiSafetyWarning,
  ClinicSettings,
  PrescriptionMedicine,
} from '../types/pms';

interface AiAssistantPanelProps {
  settings: ClinicSettings;
  patientAge: string;
  patientGender: string;
  medicalHistory: string;
  knownAllergies: string;
  chiefComplaint: string;
  clinicalFindings: string;
  diagnosis: string;
  treatmentPlan: string;
  currentMedicines: PrescriptionMedicine[];
  onAddMedicine: (med: PrescriptionMedicine) => void;
  onApplyClinicalField: (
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
    mode?: 'replace' | 'append'
  ) => void;
  onConfirmPrivacyConsent?: () => Promise<void>;
  onOpenAiSettings?: () => void;
}

const ROUTE_OPTIONS = ['Oral', 'Topical / Gel', 'Mouthwash / Rinse', 'IM / IV', 'Sublingual', 'Other'];

export function AiAssistantPanel({
  settings,
  patientAge,
  patientGender,
  medicalHistory,
  knownAllergies,
  chiefComplaint,
  clinicalFindings,
  diagnosis,
  treatmentPlan,
  currentMedicines,
  onAddMedicine,
  onApplyClinicalField,
  onConfirmPrivacyConsent,
  onOpenAiSettings,
}: AiAssistantPanelProps) {
  const [subMode, setSubMode] = useState<'suggestions' | 'notes'>('suggestions');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentSaving, setConsentSaving] = useState(false);
  const [localConsentChecked, setLocalConsentChecked] = useState(false);

  // Suggestions state
  const [suggestions, setSuggestions] = useState<AiDentalSuggestionsResponse | null>(null);
  const [rejectedMedIds, setRejectedMedIds] = useState<Record<string, boolean>>({});
  const [addedMedIds, setAddedMedIds] = useState<Record<string, boolean>>({});
  const [editingMedId, setEditingMedId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<PrescriptionMedicine>({
    name: '',
    strength: '',
    dosage: '',
    route: 'Oral',
    frequency: '',
    duration: '',
    quantity: '',
    instructions: '',
  });

  // Smart natural-language notes organizer state
  const [naturalNotes, setNaturalNotes] = useState('');
  const [organizedNotes, setOrganizedNotes] = useState<AiOrganizedNotesResponse | null>(null);
  const [rejectedOrgMedIds, setRejectedOrgMedIds] = useState<Record<string, boolean>>({});
  const [addedOrgMedIds, setAddedOrgMedIds] = useState<Record<string, boolean>>({});

  const aiEnabled = settings.aiEnabled !== false && settings.aiProvider !== 'disabled';
  const privacyConsentConfirmed = Boolean(settings.aiPrivacyConsentConfirmed);

  // Always-available deterministic local safety checks (works even when AI is offline/disabled)
  const localSafetyWarnings = useMemo(() => {
    const candidateNames = [
      ...(suggestions?.medicineSuggestions
        .filter((m) => !rejectedMedIds[m.id])
        .map((m) => `${m.medicineName} ${m.genericName}`) || []),
      ...(organizedNotes?.suggestedMedications
        .filter((m) => !rejectedOrgMedIds[m.id])
        .map((m) => m.name) || []),
    ];

    return runLocalMedicationSafetyChecks({
      patientAge,
      medicalHistory,
      knownAllergies,
      currentMedicines,
      candidateMedicines: candidateNames,
    });
  }, [
    patientAge,
    medicalHistory,
    knownAllergies,
    currentMedicines,
    suggestions,
    rejectedMedIds,
    organizedNotes,
    rejectedOrgMedIds,
  ]);

  const combinedWarnings: AiSafetyWarning[] = useMemo(() => {
    return [...localSafetyWarnings, ...(suggestions?.safetyWarnings || [])];
  }, [localSafetyWarnings, suggestions]);

  const handleConfirmConsent = async () => {
    if (!localConsentChecked || !onConfirmPrivacyConsent) return;
    setConsentSaving(true);
    setError(null);
    try {
      await onConfirmPrivacyConsent();
    } catch (err: any) {
      setError(err?.message || 'Could not save AI privacy consent to Google Sheets.');
    } finally {
      setConsentSaving(false);
    }
  };

  const handleGetSuggestions = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await pmsApi.getAiClinicalSuggestions({
        privacyConsentConfirmed,
        aiEnabled,
        aiProvider: settings.aiProvider || 'gemini',
        preferredModel: settings.aiModel || 'gemini-4-hydrogen',
        age: patientAge,
        gender: patientGender,
        medicalHistory,
        knownAllergies,
        chiefComplaint,
        clinicalFindings,
        diagnosis,
        plannedTreatment: treatmentPlan,
        currentMedicines: currentMedicines.map((m) => m.name).filter(Boolean),
      });
      setSuggestions(res);
      setRejectedMedIds({});
      setAddedMedIds({});
      setEditingMedId(null);
    } catch (err: any) {
      setError(
        err?.message ||
          'AI suggestions are temporarily unavailable. You can continue prescribing manually.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleOrganizeNotes = async () => {
    setError(null);
    if (!naturalNotes.trim()) {
      setError('Enter natural-language clinical notes before organizing.');
      return;
    }
    setLoading(true);
    try {
      const res = await pmsApi.organizeClinicalNotes({
        privacyConsentConfirmed,
        aiEnabled,
        aiProvider: settings.aiProvider || 'gemini',
        preferredModel: settings.aiModel || 'gemini-4-hydrogen',
        naturalLanguageNotes: naturalNotes,
        age: patientAge,
        gender: patientGender,
        medicalHistory,
        knownAllergies,
      });
      setOrganizedNotes(res);
      setRejectedOrgMedIds({});
      setAddedOrgMedIds({});
    } catch (err: any) {
      setError(
        err?.message ||
          'Could not organize clinical notes right now. You can edit the prescription fields directly.'
      );
    } finally {
      setLoading(false);
    }
  };

  const startEditSuggestion = (s: AiMedicineSuggestion) => {
    setEditingMedId(s.id);
    setEditDraft({
      name: s.medicineName,
      strength: '',
      dosage: '',
      route: 'Oral',
      frequency: '',
      duration: '',
      quantity: '',
      instructions: s.suggestedDosageGuidance || '',
    });
  };

  const handleAddDirectSuggestion = (s: AiMedicineSuggestion) => {
    onAddMedicine({
      name: s.medicineName,
      strength: '',
      dosage: '',
      route: 'Oral',
      frequency: '',
      duration: '',
      quantity: '',
      instructions: s.suggestedDosageGuidance || 'Dentist to verify dose & duration',
    });
    setAddedMedIds((prev) => ({ ...prev, [s.id]: true }));
  };

  const handleAddEditedSuggestion = (id: string) => {
    if (!editDraft.name.trim()) return;
    onAddMedicine({ ...editDraft, name: editDraft.name.trim() });
    setAddedMedIds((prev) => ({ ...prev, [id]: true }));
    setEditingMedId(null);
  };

  const handleAddOrganizedMed = (m: AiOrganizedMedicationDraft) => {
    onAddMedicine({
      name: m.name,
      strength: m.strength,
      dosage: m.dosage,
      route: m.route || 'Oral',
      frequency: m.frequency,
      duration: m.duration,
      quantity: m.quantity,
      instructions: m.instructions,
    });
    setAddedOrgMedIds((prev) => ({ ...prev, [m.id]: true }));
  };

  const renderWarningCard = (w: AiSafetyWarning, idx: number) => {
    const styles =
      w.severity === 'critical'
        ? {
            box: 'border-rose-300 bg-rose-50 text-rose-950',
            badge: 'text-rose-800',
            label: 'CRITICAL WARNING',
            Icon: ShieldAlert,
          }
        : w.severity === 'warning'
          ? {
              box: 'border-amber-300 bg-amber-50 text-amber-950',
              badge: 'text-amber-800',
              label: 'WARNING',
              Icon: AlertTriangle,
            }
          : {
              box: 'border-sky-200 bg-sky-50 text-sky-950',
              badge: 'text-sky-800',
              label: 'INFORMATIONAL',
              Icon: Info,
            };
    const Icon = styles.Icon;
    return (
      <div key={`${w.title}-${idx}`} className={`rounded-lg border p-3 text-xs space-y-1 ${styles.box}`}>
        <div className="flex items-center gap-1.5 font-bold">
          <Icon className={`h-4 w-4 shrink-0 ${styles.badge}`} />
          <span className={`text-[10px] tracking-wide uppercase ${styles.badge}`}>
            {styles.label}:
          </span>
          <span>{w.title}</span>
        </div>
        <p className="leading-relaxed opacity-90">{w.detail}</p>
        {w.missingInfoNotice && (
          <p className="text-[11px] font-medium opacity-80">Missing info: {w.missingInfoNotice}</p>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 sm:p-5 space-y-4">
      {/* Assistant Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-200/70 pb-3">
        <div className="flex items-start gap-2.5">
          <div className="rounded-lg bg-indigo-600 p-2 text-white shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                AI Dental Clinical Decision Support
              </h3>
              <span className="rounded border border-indigo-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                Suggestions Only · Dentist Approval Required
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              De-identified clinical mode: Patient name, ID, phone, and email are never sent to AI.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenAiSettings && (
            <button
              type="button"
              onClick={onOpenAiSettings}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
            >
              AI Settings
            </button>
          )}
          <div className="flex items-center rounded-lg bg-white border border-slate-200 p-0.5">
            <button
              type="button"
              onClick={() => setSubMode('suggestions')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                subMode === 'suggestions'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Clinical & Rx Suggestions
            </button>
            <button
              type="button"
              onClick={() => setSubMode('notes')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                subMode === 'notes'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Smart Note Organizer
            </button>
          </div>
        </div>
      </div>

      {/* Mandatory Clinical Verification Notice */}
      <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] text-slate-600 leading-relaxed">
        <strong className="text-slate-800">Dentist Responsibility Notice:</strong> AI outputs are
        draft decision-support considerations only and are <strong>not</strong> a complete or
        clinically validated drug safety check. Never treat AI items as confirmed diagnoses or
        prescriptions. The treating dentist must verify every medicine, strength, dosage, frequency,
        duration, allergy, and interaction before approving or printing.
      </div>

      {/* Always-on Local Patient Safety Warnings */}
      {combinedWarnings.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Medication & Patient Safety Checks ({combinedWarnings.length})
          </p>
          <div className="grid grid-cols-1 gap-2">
            {combinedWarnings.map((w, i) => renderWarningCard(w, i))}
          </div>
        </div>
      )}

      {/* Disabled or Consent Gate States */}
      {!aiEnabled ? (
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-900">AI Dental Assistant is currently disabled</p>
            <p className="text-slate-500 mt-0.5">
              Manual prescription entry, manual medicine search, and safety pre-checks remain fully
              active.
            </p>
          </div>
          {onOpenAiSettings && (
            <button
              type="button"
              onClick={onOpenAiSettings}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 shrink-0"
            >
              Enable in Settings
            </button>
          )}
        </div>
      ) : !privacyConsentConfirmed ? (
        <div className="rounded-xl border border-amber-200 bg-white p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold text-slate-900">
                Clinic-Level AI Privacy & Consent Required
              </p>
              <p className="text-slate-600 leading-relaxed">
                Before using external AI assistance, confirm your clinic authorizes sending strictly{' '}
                <strong>de-identified</strong> clinical fields (Age, Gender, Medical History,
                Allergies, Chief Complaint, Findings, Working Diagnosis, Treatment Notes — never
                patient name, phone, email, or ID) to your configured server-side AI provider. Free
                tier provider quotas apply.
              </p>
            </div>
          </div>

          {onConfirmPrivacyConsent ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={localConsentChecked}
                  onChange={(e) => setLocalConsentChecked(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600 rounded"
                />
                <span>
                  I authorize de-identified AI clinical assistance for this clinic and accept dentist
                  verification responsibility.
                </span>
              </label>
              <button
                type="button"
                disabled={!localConsentChecked || consentSaving}
                onClick={handleConfirmConsent}
                className="min-h-[38px] rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shrink-0"
              >
                {consentSaving ? 'Saving Consent...' : 'Confirm & Activate AI'}
              </button>
            </div>
          ) : (
            onOpenAiSettings && (
              <button
                type="button"
                onClick={onOpenAiSettings}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Configure Consent in Settings &gt; AI Assistant
              </button>
            )
          )}
        </div>
      ) : (
        <>
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              {error}
            </div>
          )}

          {/* Mode A: Get Clinical & Medication Suggestions */}
          {subMode === 'suggestions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  Reads Age ({patientAge || '—'}), Gender ({patientGender || '—'}), History,
                  Allergies, Complaint, Findings, Diagnosis &amp; Treatment Plan.
                </p>
                <div className="flex items-center gap-2">
                  {suggestions && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleGetSuggestions}
                      className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                      Regenerate Suggestions
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGetSuggestions}
                    className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Analyzing Clinical Case...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Get AI Suggestions
                      </>
                    )}
                  </button>
                </div>
              </div>

              {suggestions && (
                <div className="space-y-4">
                  {/* Medicine Suggestions */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                        AI Medicine Suggestions (Review Before Adding)
                      </h4>
                      <span className="font-mono text-[11px] text-slate-500">
                        Model: {suggestions.model}
                      </span>
                    </div>

                    {suggestions.medicineSuggestions.length === 0 ? (
                      <p className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
                        No medication candidates suggested for the provided details. Use the manual
                        medicine search or add a custom medicine below.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {suggestions.medicineSuggestions.map((med) => {
                          if (rejectedMedIds[med.id]) return null;
                          const isAdded = Boolean(addedMedIds[med.id]);
                          const isDup = isDuplicateMedicineName(med.medicineName, currentMedicines);
                          const isEditing = editingMedId === med.id;

                          return (
                            <div
                              key={med.id}
                              className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-bold text-slate-900">
                                      {med.medicineName}
                                    </span>
                                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                      {med.drugCategory}
                                    </span>
                                    {isDup && (
                                      <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                                        Already in Prescription
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-600 mt-0.5">
                                    Generic: <strong>{med.genericName}</strong>
                                    {med.commonBrandNames?.length > 0
                                      ? ` · Common Brands: ${med.commonBrandNames.join(', ')}`
                                      : ''}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={isAdded}
                                    onClick={() => handleAddDirectSuggestion(med)}
                                    className={`inline-flex items-center gap-1 min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                      isAdded
                                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : 'bg-teal-600 text-white hover:bg-teal-700'
                                    }`}
                                  >
                                    {isAdded ? (
                                      <>
                                        <Check className="h-3.5 w-3.5" />
                                        Added to Rx
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="h-3.5 w-3.5" />
                                        Add to Prescription
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isEditing ? setEditingMedId(null) : startEditSuggestion(med)
                                    }
                                    className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    {isEditing ? 'Cancel Edit' : 'Edit & Add'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRejectedMedIds((prev) => ({ ...prev, [med.id]: true }))
                                    }
                                    className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                                  >
                                    <ThumbsDown className="h-3.5 w-3.5" />
                                    Reject
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <p className="font-semibold text-slate-800">Clinical Reason</p>
                                  <p className="text-slate-600 mt-0.5">{med.clinicalReason}</p>
                                  <p className="text-[11px] text-indigo-800 mt-1">
                                    Guidance: {med.suggestedDosageGuidance}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-amber-50/70 border border-amber-200/70 p-2.5 space-y-1">
                                  <p>
                                    <strong className="text-amber-950">Contraindications:</strong>{' '}
                                    <span className="text-amber-900">{med.contraindications}</span>
                                  </p>
                                  <p>
                                    <strong className="text-amber-950">Allergy Check:</strong>{' '}
                                    <span className="text-amber-900">{med.allergyWarnings}</span>
                                  </p>
                                  <p>
                                    <strong className="text-amber-950">Interactions:</strong>{' '}
                                    <span className="text-amber-900">{med.interactionWarnings}</span>
                                  </p>
                                  <p>
                                    <strong className="text-rose-900">Dentist Review Gap:</strong>{' '}
                                    <span className="text-rose-800">{med.informationGaps}</span>
                                  </p>
                                </div>
                              </div>

                              {/* Inline Edit-Before-Adding Box */}
                              {isEditing && (
                                <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-3 space-y-2.5">
                                  <p className="text-xs font-bold text-teal-900">
                                    Verify &amp; Customize Details Before Adding to Prescription
                                  </p>
                                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                                    <input
                                      type="text"
                                      value={editDraft.name}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, name: e.target.value }))
                                      }
                                      placeholder="Medicine Name"
                                      className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                    />
                                    <input
                                      type="text"
                                      value={editDraft.strength}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, strength: e.target.value }))
                                      }
                                      placeholder="Strength (e.g. 500 mg)"
                                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                    />
                                    <input
                                      type="text"
                                      value={editDraft.dosage}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, dosage: e.target.value }))
                                      }
                                      placeholder="Dosage (e.g. 1 tab)"
                                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                    />
                                    <select
                                      value={editDraft.route}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, route: e.target.value }))
                                      }
                                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                    >
                                      {ROUTE_OPTIONS.map((r) => (
                                        <option key={r} value={r}>
                                          {r}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="text"
                                      value={editDraft.frequency}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, frequency: e.target.value }))
                                      }
                                      placeholder="Frequency (e.g. 1-0-1)"
                                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                    />
                                    <input
                                      type="text"
                                      value={editDraft.duration}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, duration: e.target.value }))
                                      }
                                      placeholder="Duration (e.g. 5 days)"
                                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                    />
                                    <input
                                      type="text"
                                      value={editDraft.quantity}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, quantity: e.target.value }))
                                      }
                                      placeholder="Qty (e.g. 10)"
                                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                    />
                                    <input
                                      type="text"
                                      value={editDraft.instructions}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, instructions: e.target.value }))
                                      }
                                      placeholder="Instructions"
                                      className="sm:col-span-3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleAddEditedSuggestion(med.id)}
                                      className="rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white hover:bg-teal-700"
                                    >
                                      Confirm &amp; Add to Rx
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Clinical Considerations */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                        Clinical Considerations (Suggestions Only — Not Confirmed Diagnoses)
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      {[
                        {
                          title: 'Possible Clinical Considerations',
                          items: suggestions.clinicalConsiderations.possibleConsiderations,
                          targetField: 'clinicalFindings' as const,
                          btnLabel: 'Append to Findings',
                        },
                        {
                          title: 'Relevant Investigations & X-ray Considerations',
                          items: [
                            ...suggestions.clinicalConsiderations.relevantInvestigations,
                            ...suggestions.clinicalConsiderations.xrayConsiderations,
                          ],
                          targetField: 'investigationAdvice' as const,
                          btnLabel: 'Use in Investigation Advice',
                        },
                        {
                          title: 'Treatment Options',
                          items: suggestions.clinicalConsiderations.treatmentOptions,
                          targetField: 'treatmentPlan' as const,
                          btnLabel: 'Append to Treatment Plan',
                        },
                        {
                          title: 'Patient Education & Follow-up Advice',
                          items: [
                            ...suggestions.clinicalConsiderations.patientEducationAdvice,
                            ...suggestions.clinicalConsiderations.followUpRecommendations,
                          ],
                          targetField: 'postTreatmentAdvice' as const,
                          btnLabel: 'Use in Post-Treatment Advice',
                        },
                      ].map((group) => (
                        <div
                          key={group.title}
                          className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-slate-900">{group.title}</p>
                            {group.items.length === 0 ? (
                              <p className="text-slate-500 mt-1">None suggested.</p>
                            ) : (
                              <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-700">
                                {group.items.map((line, i) => (
                                  <li key={i}>{line}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                          {group.items.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onApplyClinicalField(
                                  group.targetField,
                                  group.items.join('; '),
                                  'append'
                                )
                              }
                              className="self-start rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-50"
                            >
                              {group.btnLabel}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mode B: Smart Clinical Note Organizer */}
          {subMode === 'notes' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-800">
                  Enter Natural-Language Chairside Notes (De-identified)
                </label>
                <textarea
                  rows={3}
                  value={naturalNotes}
                  onChange={(e) => setNaturalNotes(e.target.value)}
                  placeholder="e.g., Throbbing pain lower right molar #46 since 3 days, tender on percussion, deep occlusal caries noted. Plan: IOPA X-ray and root canal opening. Consider ibuprofen 400mg bd for 3 days after meals if no GI contraindication. Review in 3 days."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    Preserves your original clinical meaning; you review and approve every section.
                  </span>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleOrganizeNotes}
                    className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Organizing Draft...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Organize into Draft Sections
                      </>
                    )}
                  </button>
                </div>
              </div>

              {organizedNotes && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <p className="text-xs font-bold text-slate-900">
                      Organized Draft (Review &amp; Apply Sections Explicitly)
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (organizedNotes.chiefComplaint)
                          onApplyClinicalField('chiefComplaint', organizedNotes.chiefComplaint, 'replace');
                        if (organizedNotes.clinicalFindings)
                          onApplyClinicalField('clinicalFindings', organizedNotes.clinicalFindings, 'replace');
                        if (organizedNotes.diagnosis)
                          onApplyClinicalField('diagnosis', organizedNotes.diagnosis, 'replace');
                        if (organizedNotes.treatmentPlan)
                          onApplyClinicalField('treatmentPlan', organizedNotes.treatmentPlan, 'replace');
                        if (organizedNotes.patientAdvice)
                          onApplyClinicalField('postTreatmentAdvice', organizedNotes.patientAdvice, 'replace');
                        if (organizedNotes.followUpInstructions)
                          onApplyClinicalField('additionalAdvice', organizedNotes.followUpInstructions, 'replace');
                      }}
                      className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                    >
                      Apply Text Sections to Rx Draft
                    </button>
                  </div>

                  {organizedNotes.ambiguitiesOrMissingDetails.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                      <p className="font-bold">Missing / Unclear Details Requiring Dentist Review:</p>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {organizedNotes.ambiguitiesOrMissingDetails.map((gap, i) => (
                          <li key={i}>{gap}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {[
                      ['Chief Complaint', organizedNotes.chiefComplaint, 'chiefComplaint'],
                      ['Clinical Findings', organizedNotes.clinicalFindings, 'clinicalFindings'],
                      ['Working Diagnosis', organizedNotes.diagnosis, 'diagnosis'],
                      ['Treatment Plan', organizedNotes.treatmentPlan, 'treatmentPlan'],
                      ['Patient Advice', organizedNotes.patientAdvice, 'postTreatmentAdvice'],
                      ['Follow-up Instructions', organizedNotes.followUpInstructions, 'additionalAdvice'],
                    ]
                      .filter(([, val]) => Boolean(val))
                      .map(([label, val, field]) => (
                        <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-800">{label}</span>
                            <button
                              type="button"
                              onClick={() => onApplyClinicalField(field as any, val, 'replace')}
                              className="text-[11px] font-semibold text-indigo-700 hover:underline"
                            >
                              Apply
                            </button>
                          </div>
                          <p className="mt-1 text-slate-700">{val}</p>
                        </div>
                      ))}
                  </div>

                  {organizedNotes.suggestedMedications.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <p className="text-xs font-bold text-slate-900">
                        Medications Extracted from Notes (Approve Individually to Add)
                      </p>
                      {organizedNotes.suggestedMedications.map((m) => {
                        if (rejectedOrgMedIds[m.id]) return null;
                        const added = Boolean(addedOrgMedIds[m.id]);
                        return (
                          <div
                            key={m.id}
                            className="rounded-lg border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-bold text-slate-900">
                                {m.name} {m.strength ? `(${m.strength})` : ''} · {m.dosage} ·{' '}
                                {m.frequency} · {m.duration}
                              </p>
                              <p className="text-amber-800 text-[11px] mt-0.5">
                                {m.needsDentistReviewReason}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={added}
                                onClick={() => handleAddOrganizedMed(m)}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                                  added
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-teal-600 text-white hover:bg-teal-700'
                                }`}
                              >
                                {added ? 'Added' : 'Add to Prescription'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRejectedOrgMedIds((prev) => ({ ...prev, [m.id]: true }))
                                }
                                className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
