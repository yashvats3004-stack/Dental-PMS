import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  CopyPlus,
  Download,
  Edit3,
  Eye,
  Info,
  Pill,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { FdiToothSelector } from './FdiToothSelector';
import { LoadMoreBar } from './LoadMoreBar';
import { WhatsAppIcon, WhatsAppPdfShareModal } from './WhatsAppPdfShareModal';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { pmsApi } from '../lib/apiClient';
import {
  CLINICALLY_REVIEWED_POST_OP_TEMPLATES,
  buildMergedPostOpGroups,
  buildMergedTreatmentOptions,
  generateTreatmentDescription,
  mapTreatmentToPostOpCategory,
} from '../lib/dentalPostOpTemplates';
import {
  DENTAL_MANUAL_FORMULARY,
  runLocalMedicationSafetyChecks,
} from '../lib/medicationSafety';
import {
  buildPrescriptionWhatsAppMessage,
  validatePatientWhatsAppPhone,
} from '../lib/whatsappShare';

const AiAssistantPanel = React.lazy(() =>
  import('./AiAssistantPanel').then((m) => ({ default: m.AiAssistantPanel }))
);
const loadPdfGenerator = () => import('../lib/pdfGenerator');
import {
  formatCurrency,
  formatDisplayDate,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type {
  ClinicDataset,
  PrescriptionDraftContext,
  PrescriptionMedicine,
  PrescriptionPostOpGroup,
  PrescriptionRecord,
  PrescriptionTreatmentItem,
  PrescriptionTreatmentStatus,
} from '../types/pms';

interface PrescriptionsViewProps {
  dataset: ClinicDataset;
  initialContext?: PrescriptionDraftContext | null;
  onClearInitialContext?: () => void;
  onConfirmPrivacyConsent?: () => Promise<void>;
  onOpenAiSettings?: () => void;
  onCreatePrescription: (rx: PrescriptionRecord, requestId: string) => Promise<void>;
  onUpdatePrescription: (
    updated: PrescriptionRecord,
    previous: PrescriptionRecord,
    summary: string
  ) => Promise<void>;
}

const EMPTY_MED: PrescriptionMedicine = {
  name: '',
  strength: '',
  dosage: '1 tablet',
  route: 'Oral',
  frequency: '1-0-1 (Twice daily)',
  duration: '5 days',
  quantity: '10',
  instructions: 'After meals',
};

const ROUTE_OPTIONS = ['Oral', 'Topical / Gel', 'Mouthwash / Rinse', 'IM / IV', 'Sublingual', 'Other'];
const FREQUENCY_SUGGESTIONS = [
  '1-0-1 (Twice daily)',
  '1-1-1 (Thrice daily)',
  '1-0-0 (Once morning)',
  '0-0-1 (Once night)',
  'SOS (When needed)',
  'Every 6 hours',
  'Every 8 hours',
];

export function PrescriptionsView({
  dataset,
  initialContext,
  onClearInitialContext,
  onConfirmPrivacyConsent,
  onOpenAiSettings,
  onCreatePrescription,
  onUpdatePrescription,
}: PrescriptionsViewProps) {
  const [showEditor, setShowEditor] = useState(false);
  const [editingSource, setEditingSource] = useState<PrescriptionRecord | null>(null);
  const [saveMode, setSaveMode] = useState<'new' | 'edit' | 'version'>('new');
  const [previewRx, setPreviewRx] = useState<PrescriptionRecord | null>(null);
  const [shareRx, setShareRx] = useState<PrescriptionRecord | null>(null);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [visibleCount, setVisibleCount] = useState(35);

  // Form fields
  const [patientId, setPatientId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [prescriptionDate, setPrescriptionDate] = useState(getTodayISO());
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [knownAllergies, setKnownAllergies] = useState('');
  const [clinicalFindings, setClinicalFindings] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [investigationAdvice, setInvestigationAdvice] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [treatmentItems, setTreatmentItems] = useState<PrescriptionTreatmentItem[]>([]);
  const [customDescIds, setCustomDescIds] = useState<Record<string, boolean>>({});
  const [medicines, setMedicines] = useState<PrescriptionMedicine[]>([{ ...EMPTY_MED }]);
  const [postOpInstructions, setPostOpInstructions] = useState<PrescriptionPostOpGroup[]>([]);
  const [postTreatmentAdvice, setPostTreatmentAdvice] = useState('');
  const [oralHygieneAdvice, setOralHygieneAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [additionalAdvice, setAdditionalAdvice] = useState('');

  // AI Assistant, Post-Op AI & Manual Formulary UI state
  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [showFormularyPicker, setShowFormularyPicker] = useState(false);
  const [formularySearch, setFormularySearch] = useState('');
  const [aiPostOpLoading, setAiPostOpLoading] = useState(false);
  const [aiPostOpNotice, setAiPostOpNotice] = useState<string | null>(null);
  const [aiPostOpConflicts, setAiPostOpConflicts] = useState<string[]>([]);
  const [aiPostOpError, setAiPostOpError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef<string>(generateRequestId());

  const currency = dataset.settings.currencySymbol || '₹';

  const treatmentOptions = useMemo(
    () => buildMergedTreatmentOptions(dataset.treatmentCatalog),
    [dataset.treatmentCatalog]
  );

  const totalTreatmentCharges = useMemo(
    () =>
      treatmentItems.reduce(
        (sum, item) => sum + (Number.isFinite(Number(item.charges)) ? Number(item.charges) : 0),
        0
      ),
    [treatmentItems]
  );

  const combinedTreatmentPlanSummary = useMemo(() => {
    const itemLines = treatmentItems
      .filter((t) => t.treatmentName.trim())
      .map((t) => {
        const desc = t.description.trim() || generateTreatmentDescription(t.treatmentName, t.toothNumbers);
        return `${desc} [${t.status || 'Advised'}]`;
      });
    if (itemLines.length > 0) return itemLines.join(' | ');
    return treatmentPlan.trim();
  }, [treatmentItems, treatmentPlan]);

  const selectedPatient = useMemo(
    () => dataset.patients.find((p) => p.id === patientId) || null,
    [dataset.patients, patientId]
  );

  const selectedPatientPhoneValidation = useMemo(
    () => validatePatientWhatsAppPhone(selectedPatient?.phone),
    [selectedPatient?.phone]
  );

  const resolvePatientPhone = (rx: { patientId: string; patientPhone?: string }) =>
    dataset.patients.find((p) => p.id === rx.patientId)?.phone || rx.patientPhone || '';

  const patientAppointments = useMemo(() => {
    if (!patientId) return [];
    return [...dataset.appointments]
      .filter((a) => a.patientId === patientId)
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [dataset.appointments, patientId]);

  const filteredFormulary = useMemo(() => {
    const q = formularySearch.trim().toLowerCase();
    if (!q) return DENTAL_MANUAL_FORMULARY;
    return DENTAL_MANUAL_FORMULARY.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.genericName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [formularySearch]);

  const liveSafetyWarnings = useMemo(
    () =>
      runLocalMedicationSafetyChecks({
        patientAge: selectedPatient?.age || '',
        medicalHistory: medicalHistory || selectedPatient?.medicalHistory || '',
        knownAllergies,
        currentMedicines: medicines,
      }),
    [selectedPatient, medicalHistory, knownAllergies, medicines]
  );

  const createEmptyTreatmentItem = (name = '', charge = 0, treatmentId = ''): PrescriptionTreatmentItem => ({
    id: generateId('TRXI'),
    treatmentId,
    treatmentName: name,
    toothNumbers: [],
    description: name ? generateTreatmentDescription(name, []) : '',
    charges: charge,
    status: 'Advised',
    notes: '',
  });

  const syncPostOpFromTreatments = (items: PrescriptionTreatmentItem[]) => {
    setPostOpInstructions((prev) => buildMergedPostOpGroups(items, prev));
  };

  const startFreshEditor = (
    prefillPatientId = '',
    prefillApptId = '',
    draftCtx?: PrescriptionDraftContext
  ) => {
    setEditingSource(null);
    setSaveMode('new');
    setError(null);
    setAiPostOpError(null);
    setAiPostOpNotice(null);
    setAiPostOpConflicts([]);
    setPatientId(prefillPatientId);
    setAppointmentId(prefillApptId);
    setPrescriptionDate(getTodayISO());

    const patient = dataset.patients.find((p) => p.id === prefillPatientId);
    const appt = dataset.appointments.find((a) => a.id === prefillApptId);
    setChiefComplaint(
      draftCtx?.chiefComplaint ?? (appt?.chiefComplaint || patient?.chiefComplaint || '')
    );
    setMedicalHistory(draftCtx?.medicalHistory ?? (patient?.medicalHistory || ''));
    setKnownAllergies('');
    setClinicalFindings(draftCtx?.clinicalFindings ?? '');
    setDiagnosis(draftCtx?.diagnosis ?? '');
    setInvestigationAdvice(draftCtx?.investigationAdvice ?? '');

    let initialTreatments: PrescriptionTreatmentItem[] = [];
    if (draftCtx?.treatmentItems && draftCtx.treatmentItems.length > 0) {
      initialTreatments = draftCtx.treatmentItems.map((t) => ({ ...t }));
    } else if (appt?.treatments && appt.treatments.length > 0) {
      initialTreatments = appt.treatments.map((t) => ({
        id: generateId('TRXI'),
        treatmentId: t.treatmentId,
        treatmentName: t.treatmentName,
        toothNumbers: [],
        description: generateTreatmentDescription(t.treatmentName, []),
        charges: Number(t.charge) || 0,
        status: 'Advised',
        notes: '',
      }));
    } else {
      initialTreatments = [createEmptyTreatmentItem()];
    }

    setTreatmentItems(initialTreatments);
    setCustomDescIds({});
    setTreatmentPlan(
      draftCtx?.treatmentPlan ??
        (appt?.treatments?.length
          ? appt.treatments.map((t) => t.treatmentName).join(', ')
          : appt?.purpose || '')
    );
    setMedicines(
      draftCtx?.medicines && draftCtx.medicines.length > 0
        ? draftCtx.medicines.map((m) => ({ ...m }))
        : [{ ...EMPTY_MED }]
    );
    setPostOpInstructions(
      draftCtx?.postOpInstructions && draftCtx.postOpInstructions.length > 0
        ? draftCtx.postOpInstructions.map((g) => ({ ...g, instructions: [...g.instructions] }))
        : buildMergedPostOpGroups(initialTreatments, [])
    );
    setPostTreatmentAdvice(draftCtx?.postTreatmentAdvice ?? '');
    setOralHygieneAdvice(draftCtx?.oralHygieneAdvice ?? '');
    setFollowUpDate('');
    setAdditionalAdvice(draftCtx?.additionalAdvice ?? '');
    setShowFormularyPicker(false);
    setFormularySearch('');
    reqIdRef.current = generateRequestId();
    setShowEditor(true);
  };

  useEffect(() => {
    if (!initialContext) return;
    if (initialContext.openPrescriptionId) {
      const targetRx = dataset.prescriptions.find((r) => r.id === initialContext.openPrescriptionId);
      if (targetRx) {
        setShowEditor(false);
        setPreviewRx(targetRx);
      }
      onClearInitialContext?.();
      return;
    }
    startFreshEditor(
      initialContext.patientId || '',
      initialContext.appointmentId || '',
      initialContext
    );
    onClearInitialContext?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialContext]);

  useEffect(() => {
    if (!previewRx || shareRx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewRx(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewRx, shareRx]);

  const handleSelectPatient = (pid: string) => {
    setPatientId(pid);
    setAppointmentId('');
    const patient = dataset.patients.find((p) => p.id === pid);
    if (patient && saveMode === 'new') {
      if (!chiefComplaint.trim()) setChiefComplaint(patient.chiefComplaint || '');
      if (!medicalHistory.trim()) setMedicalHistory(patient.medicalHistory || '');
    }
  };

  const handleSelectAppointment = (aid: string) => {
    setAppointmentId(aid);
    const appt = dataset.appointments.find((a) => a.id === aid);
    if (appt && saveMode === 'new') {
      if (appt.chiefComplaint) setChiefComplaint(appt.chiefComplaint);
      if (appt.treatments?.length > 0) {
        const mapped: PrescriptionTreatmentItem[] = appt.treatments.map((t) => ({
          id: generateId('TRXI'),
          treatmentId: t.treatmentId,
          treatmentName: t.treatmentName,
          toothNumbers: [],
          description: generateTreatmentDescription(t.treatmentName, []),
          charges: Number(t.charge) || 0,
          status: 'Advised',
          notes: '',
        }));
        setTreatmentItems(mapped);
        setPostOpInstructions((prev) => buildMergedPostOpGroups(mapped, prev));
        setTreatmentPlan(appt.treatments.map((t) => t.treatmentName).join(', '));
      } else if (appt.purpose) {
        setTreatmentPlan(appt.purpose);
      }
    }
  };

  const openExistingInEditor = (rx: PrescriptionRecord, mode: 'edit' | 'version') => {
    setEditingSource(rx);
    setSaveMode(mode);
    setError(null);
    setAiPostOpError(null);
    setAiPostOpNotice(null);
    setAiPostOpConflicts([]);
    setPatientId(rx.patientId);
    setAppointmentId(rx.appointmentId);
    setPrescriptionDate(mode === 'version' ? getTodayISO() : rx.prescriptionDate);
    setChiefComplaint(rx.chiefComplaint);
    setMedicalHistory(rx.medicalHistory);
    setKnownAllergies('');
    setClinicalFindings(rx.clinicalFindings);
    setDiagnosis(rx.diagnosis);
    setInvestigationAdvice(rx.investigationAdvice);
    setTreatmentPlan(rx.treatmentPlan);

    const existingTreatments =
      Array.isArray(rx.treatmentItems) && rx.treatmentItems.length > 0
        ? rx.treatmentItems.map((t) => ({
            ...t,
            toothNumbers: Array.isArray(t.toothNumbers) ? [...t.toothNumbers] : [],
            status: (t.status === 'Done' ? 'Done' : 'Advised') as PrescriptionTreatmentStatus,
          }))
        : [createEmptyTreatmentItem()];

    setTreatmentItems(existingTreatments);
    const customFlags: Record<string, boolean> = {};
    existingTreatments.forEach((t) => {
      if (
        t.description &&
        t.description !== generateTreatmentDescription(t.treatmentName, t.toothNumbers)
      ) {
        customFlags[t.id] = true;
      }
    });
    setCustomDescIds(customFlags);

    setMedicines(rx.medicines.length > 0 ? rx.medicines.map((m) => ({ ...m })) : [{ ...EMPTY_MED }]);
    setPostOpInstructions(
      Array.isArray(rx.postOpInstructions) && rx.postOpInstructions.length > 0
        ? rx.postOpInstructions.map((g) => ({ ...g, instructions: [...g.instructions] }))
        : buildMergedPostOpGroups(existingTreatments, [])
    );
    setPostTreatmentAdvice(rx.postTreatmentAdvice);
    setOralHygieneAdvice(rx.oralHygieneAdvice);
    setFollowUpDate(rx.followUpDate);
    setAdditionalAdvice(rx.additionalAdvice);
    setShowFormularyPicker(false);
    reqIdRef.current = generateRequestId();
    setShowEditor(true);
  };

  const updateMedicineRow = (idx: number, patch: Partial<PrescriptionMedicine>) => {
    setMedicines((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleAddApprovedMedicine = (med: PrescriptionMedicine) => {
    setMedicines((prev) => {
      if (prev.length === 1 && !prev[0].name.trim() && !prev[0].strength.trim()) {
        return [{ ...med }];
      }
      return [...prev, { ...med }];
    });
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
    const merge = (prev: string) =>
      mode === 'replace' || !prev.trim() ? value : `${prev.trim()}; ${value}`;
    switch (field) {
      case 'chiefComplaint':
        setChiefComplaint(merge);
        break;
      case 'clinicalFindings':
        setClinicalFindings(merge);
        break;
      case 'diagnosis':
        setDiagnosis(merge);
        break;
      case 'investigationAdvice':
        setInvestigationAdvice(merge);
        break;
      case 'treatmentPlan':
        setTreatmentPlan(merge);
        break;
      case 'postTreatmentAdvice':
        setPostTreatmentAdvice(merge);
        break;
      case 'oralHygieneAdvice':
        setOralHygieneAdvice(merge);
        break;
      case 'additionalAdvice':
        setAdditionalAdvice(merge);
        break;
    }
  };

  const updateTreatmentRow = (
    rowId: string,
    patch: Partial<PrescriptionTreatmentItem>,
    options?: { isManualDescription?: boolean }
  ) => {
    setTreatmentItems((prev) => {
      const next = prev.map((row) => {
        if (row.id !== rowId) return row;
        const merged: PrescriptionTreatmentItem = { ...row, ...patch };
        if (options?.isManualDescription) {
          setCustomDescIds((flags) => ({ ...flags, [rowId]: true }));
        } else if (
          (patch.treatmentName !== undefined || patch.toothNumbers !== undefined) &&
          !customDescIds[rowId]
        ) {
          merged.description = generateTreatmentDescription(
            merged.treatmentName,
            merged.toothNumbers
          );
        }
        return merged;
      });
      if (patch.treatmentName !== undefined || patch.toothNumbers !== undefined) {
        syncPostOpFromTreatments(next);
      }
      return next;
    });
  };

  const handleSelectTreatmentOption = (rowId: string, chosenName: string) => {
    const matched = treatmentOptions.find(
      (opt) => opt.name.toLowerCase() === chosenName.trim().toLowerCase()
    );
    updateTreatmentRow(rowId, {
      treatmentName: chosenName,
      ...(matched ? { treatmentId: matched.id, charges: matched.defaultCharge } : {}),
    });
  };

  const handleRemoveTreatmentRow = (rowId: string) => {
    setTreatmentItems((prev) => {
      const next = prev.filter((r) => r.id !== rowId);
      syncPostOpFromTreatments(next);
      return next;
    });
  };

  const handlePersonalizePostOpWithAi = async () => {
    setAiPostOpError(null);
    setAiPostOpConflicts([]);
    const validTreatments = treatmentItems.filter((t) => t.treatmentName.trim().length > 0);
    if (validTreatments.length === 0) {
      setAiPostOpError('Add at least one procedure in Treatment Plan / Procedures first.');
      return;
    }

    if (!dataset.settings.aiPrivacyConsentConfirmed && onConfirmPrivacyConsent) {
      await onConfirmPrivacyConsent();
    }

    setAiPostOpLoading(true);
    try {
      const resp = await pmsApi.personalizePostOpInstructions({
        privacyConsentConfirmed: true,
        aiEnabled: dataset.settings.aiEnabled !== false,
        aiProvider: dataset.settings.aiProvider || 'gemini',
        preferredModel: dataset.settings.aiModel,
        treatments: validTreatments.map((t) => {
          const cat = mapTreatmentToPostOpCategory(t.treatmentName);
          return {
            treatmentName: t.treatmentName,
            toothNumbers: t.toothNumbers,
            status: t.status,
            category: cat,
            baselineInstructions: CLINICALLY_REVIEWED_POST_OP_TEMPLATES[cat] || [],
          };
        }),
        age: selectedPatient?.age || '',
        gender: selectedPatient?.gender || '',
        medicalHistory: medicalHistory || selectedPatient?.medicalHistory || '',
        knownAllergies,
        diagnosis,
      });

      if (resp.groups && resp.groups.length > 0) {
        setPostOpInstructions((prev) => {
          const customGroups = prev.filter((g) => g.source === 'custom');
          const aiGroups: PrescriptionPostOpGroup[] = resp.groups.map((g, idx) => ({
            id: `POSTOP-AI-${Date.now()}-${idx}`,
            category: g.category,
            treatmentLabel: g.treatmentLabel,
            instructions: g.instructions,
            approved: false, // Dentist MUST explicitly review & approve AI-generated wording
            source: 'ai',
          }));
          return [...aiGroups, ...customGroups];
        });
        setAiPostOpNotice(resp.verificationNotice);
        setAiPostOpConflicts(resp.conflictResolutionNotes || []);
      }
    } catch (err: any) {
      setAiPostOpError(
        err?.message ||
          'AI personalization unavailable right now. Clinically reviewed post-op templates remain ready below.'
      );
    } finally {
      setAiPostOpLoading(false);
    }
  };

  const cleanedTreatmentItemsForSave = (): PrescriptionTreatmentItem[] =>
    treatmentItems
      .filter((t) => t.treatmentName.trim().length > 0)
      .map((t) => ({
        id: t.id || generateId('TRXI'),
        treatmentId: t.treatmentId || '',
        treatmentName: t.treatmentName.trim(),
        toothNumbers: Array.isArray(t.toothNumbers) ? t.toothNumbers : [],
        description:
          t.description.trim() || generateTreatmentDescription(t.treatmentName, t.toothNumbers),
        charges: Number.isFinite(Number(t.charges)) ? Math.max(0, Number(t.charges)) : 0,
        status: t.status === 'Done' ? 'Done' : 'Advised',
        notes: t.notes.trim(),
      }));

  const cleanedPostOpForSave = (): PrescriptionPostOpGroup[] =>
    postOpInstructions
      .map((g) => ({
        ...g,
        treatmentLabel: g.treatmentLabel.trim() || g.category,
        instructions: g.instructions.map((s) => s.trim()).filter(Boolean),
      }))
      .filter((g) => g.instructions.length > 0);

  const resolvedMedicalHistoryForSave = () => {
    const base = medicalHistory.trim();
    const allergy = knownAllergies.trim();
    if (!allergy) return base;
    if (base.toLowerCase().includes(allergy.toLowerCase())) return base;
    return base ? `${base}; Known Allergies: ${allergy}` : `Known Allergies: ${allergy}`;
  };

  const buildDraftPreview = (): PrescriptionRecord | null => {
    const patient = dataset.patients.find((p) => p.id === patientId);
    if (!patient) return null;
    const cleanedMeds = medicines.filter((m) => m.name.trim().length > 0);
    const cleanedTreatments = cleanedTreatmentItemsForSave();
    const cleanedPostOp = cleanedPostOpForSave();
    const now = new Date().toISOString();
    return {
      id: saveMode === 'edit' && editingSource ? editingSource.id : 'DRAFT-PREVIEW',
      patientId: patient.id,
      patientName: patient.name,
      patientAge: patient.age,
      patientGender: patient.gender,
      patientPhone: patient.phone,
      appointmentId,
      prescriptionDate: prescriptionDate || getTodayISO(),
      chiefComplaint: chiefComplaint.trim(),
      medicalHistory: resolvedMedicalHistoryForSave(),
      clinicalFindings: clinicalFindings.trim(),
      diagnosis: diagnosis.trim(),
      investigationAdvice: investigationAdvice.trim(),
      treatmentPlan: combinedTreatmentPlanSummary,
      treatmentItems: cleanedTreatments,
      totalTreatmentCharges: cleanedTreatments.reduce((s, t) => s + t.charges, 0),
      medicines: cleanedMeds,
      postTreatmentAdvice: postTreatmentAdvice.trim(),
      oralHygieneAdvice: oralHygieneAdvice.trim(),
      postOpInstructions: cleanedPostOp,
      followUpDate,
      additionalAdvice: additionalAdvice.trim(),
      version:
        saveMode === 'version' && editingSource
          ? (editingSource.version || 1) + 1
          : editingSource?.version || 1,
      parentPrescriptionId:
        saveMode === 'version' && editingSource
          ? editingSource.parentPrescriptionId || editingSource.id
          : editingSource?.parentPrescriptionId || '',
      doctorName: dataset.settings.ownerName,
      doctorQualifications: dataset.settings.qualifications,
      doctorMrn: dataset.settings.mrn,
      doctorAuthority: dataset.settings.registrationAuthority,
      createdAt: editingSource?.createdAt || now,
      updatedAt: now,
    };
  };

  const savePrescriptionAndRun = async (
    postAction: 'preview' | 'whatsapp' | 'pdf'
  ): Promise<void> => {
    setError(null);
    const patient = dataset.patients.find((p) => p.id === patientId);
    if (!patient) {
      setError('Please select a patient before saving a prescription.');
      return;
    }

    const cleanedMeds = medicines
      .map((m) => ({
        name: m.name.trim(),
        strength: m.strength.trim(),
        dosage: m.dosage.trim(),
        route: m.route.trim() || 'Oral',
        frequency: m.frequency.trim(),
        duration: m.duration.trim(),
        quantity: m.quantity.trim(),
        instructions: m.instructions.trim(),
      }))
      .filter((m) => m.name.length > 0);

    const cleanedTreatments = cleanedTreatmentItemsForSave();
    const cleanedPostOp = cleanedPostOpForSave();
    const summaryPlan =
      cleanedTreatments.length > 0
        ? cleanedTreatments
            .map((t) => `${t.description || t.treatmentName} [${t.status}]`)
            .join(' | ')
        : treatmentPlan.trim();

    if (
      cleanedMeds.length === 0 &&
      cleanedTreatments.length === 0 &&
      !clinicalFindings.trim() &&
      !diagnosis.trim() &&
      !summaryPlan &&
      !postTreatmentAdvice.trim() &&
      cleanedPostOp.length === 0
    ) {
      setError('Please add at least one treatment procedure, medication, or clinical note.');
      return;
    }

    const now = new Date().toISOString();
    setSaving(true);
    try {
      let savedRecord: PrescriptionRecord;
      if (saveMode === 'edit' && editingSource) {
        const updated: PrescriptionRecord = {
          ...editingSource,
          patientId: patient.id,
          patientName: patient.name,
          patientAge: patient.age,
          patientGender: patient.gender,
          patientPhone: patient.phone,
          appointmentId,
          prescriptionDate: prescriptionDate || getTodayISO(),
          chiefComplaint: chiefComplaint.trim(),
          medicalHistory: resolvedMedicalHistoryForSave(),
          clinicalFindings: clinicalFindings.trim(),
          diagnosis: diagnosis.trim(),
          investigationAdvice: investigationAdvice.trim(),
          treatmentPlan: summaryPlan,
          treatmentItems: cleanedTreatments,
          totalTreatmentCharges: cleanedTreatments.reduce((s, t) => s + t.charges, 0),
          medicines: cleanedMeds,
          postTreatmentAdvice: postTreatmentAdvice.trim(),
          oralHygieneAdvice: oralHygieneAdvice.trim(),
          postOpInstructions: cleanedPostOp,
          followUpDate,
          additionalAdvice: additionalAdvice.trim(),
          doctorName: dataset.settings.ownerName,
          doctorQualifications: dataset.settings.qualifications,
          doctorMrn: dataset.settings.mrn,
          doctorAuthority: dataset.settings.registrationAuthority,
          updatedAt: now,
        };
        await onUpdatePrescription(
          updated,
          editingSource,
          `Updated prescription ${updated.id} for ${patient.name}`
        );
        savedRecord = updated;
      } else {
        const isVersion = saveMode === 'version' && editingSource;
        const nextVersion = isVersion ? (editingSource.version || 1) + 1 : 1;
        const record: PrescriptionRecord = {
          id: generateId('RX'),
          patientId: patient.id,
          patientName: patient.name,
          patientAge: patient.age,
          patientGender: patient.gender,
          patientPhone: patient.phone,
          appointmentId,
          prescriptionDate: prescriptionDate || getTodayISO(),
          chiefComplaint: chiefComplaint.trim(),
          medicalHistory: resolvedMedicalHistoryForSave(),
          clinicalFindings: clinicalFindings.trim(),
          diagnosis: diagnosis.trim(),
          investigationAdvice: investigationAdvice.trim(),
          treatmentPlan: summaryPlan,
          treatmentItems: cleanedTreatments,
          totalTreatmentCharges: cleanedTreatments.reduce((s, t) => s + t.charges, 0),
          medicines: cleanedMeds,
          postTreatmentAdvice: postTreatmentAdvice.trim(),
          oralHygieneAdvice: oralHygieneAdvice.trim(),
          postOpInstructions: cleanedPostOp,
          followUpDate,
          additionalAdvice: additionalAdvice.trim(),
          version: nextVersion,
          parentPrescriptionId: isVersion
            ? editingSource.parentPrescriptionId || editingSource.id
            : '',
          doctorName: dataset.settings.ownerName,
          doctorQualifications: dataset.settings.qualifications,
          doctorMrn: dataset.settings.mrn,
          doctorAuthority: dataset.settings.registrationAuthority,
          createdAt: now,
          updatedAt: now,
        };
        await onCreatePrescription(record, reqIdRef.current);
        reqIdRef.current = generateRequestId();
        savedRecord = record;
      }

      setShowEditor(false);
      setPreviewRx(savedRecord);
      if (postAction === 'pdf') {
        const pdfMod = await loadPdfGenerator();
        await pdfMod.downloadPrescriptionPdf(savedRecord, dataset.settings);
      } else if (postAction === 'whatsapp') {
        setShareRx(savedRecord);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save prescription to Google Sheets.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePrescriptionAndRun('preview');
  };

  useEffect(() => {
    setVisibleCount(35);
  }, [debouncedSearch]);

  const filteredPrescriptions = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return [...dataset.prescriptions]
      .filter((rx) => {
        if (!q) return true;
        return (
          rx.id.toLowerCase().includes(q) ||
          rx.patientName.toLowerCase().includes(q) ||
          rx.patientId.toLowerCase().includes(q) ||
          rx.diagnosis.toLowerCase().includes(q) ||
          rx.medicines.some((m) => m.name.toLowerCase().includes(q))
        );
      })
      .sort((a, b) =>
        `${b.prescriptionDate} ${b.createdAt}`.localeCompare(`${a.prescriptionDate} ${a.createdAt}`)
      );
  }, [dataset.prescriptions, debouncedSearch]);

  const visiblePrescriptions = useMemo(
    () => filteredPrescriptions.slice(0, visibleCount),
    [filteredPrescriptions, visibleCount]
  );

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prescriptions by patient, Rx ID, diagnosis, or medicine..."
            className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => (showEditor ? setShowEditor(false) : startFreshEditor())}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{showEditor ? 'Close Editor' : 'New Prescription'}</span>
        </button>
      </div>

      {/* Prescription Editor */}
      {showEditor && (
        <form
          onSubmit={handleSaveSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {saveMode === 'edit' && editingSource
                  ? `Edit Prescription ${editingSource.id}`
                  : saveMode === 'version' && editingSource
                    ? `Create Version v${(editingSource.version || 1) + 1} (from ${editingSource.id})`
                    : 'Generate Clinical Prescription'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All clinical fields are editable and saved directly to your Google Sheet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* Patient & Appointment Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Patient <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={patientId}
                onChange={(e) => handleSelectPatient(e.target.value)}
                disabled={saveMode === 'edit'}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
              >
                <option value="">Select patient...</option>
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
                    {formatDisplayDate(a.date)} · {a.chiefComplaint || a.purpose} ({a.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Prescription Date
              </label>
              <input
                type="date"
                required
                value={prescriptionDate}
                onChange={(e) => setPrescriptionDate(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {/* 1. Clinical Details (Separated Sections at Top) */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Clinical Details</h3>
                <p className="text-xs text-slate-500">
                  Separated, editable clinical assessment fields shown at the top of the prescription.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Chief Complaint
                </label>
                <textarea
                  rows={2}
                  value={chiefComplaint}
                  onChange={(e) => setChiefComplaint(e.target.value)}
                  placeholder="Patient's presenting complaint (e.g., severe pain in lower left back tooth for 3 days)..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                  placeholder="Intraoral examination findings, percussion/vitality tests, radiograph observations..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Diagnosis
                </label>
                <textarea
                  rows={2}
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Working / final clinical diagnosis..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Relevant Medical History
                </label>
                <textarea
                  rows={2}
                  value={medicalHistory}
                  onChange={(e) => setMedicalHistory(e.target.value)}
                  placeholder="e.g., Diabetes, Hypertension, Anticoagulants, Pregnancy..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Known Drug Allergies
                </label>
                <input
                  type="text"
                  value={knownAllergies}
                  onChange={(e) => setKnownAllergies(e.target.value)}
                  placeholder="e.g., Penicillin, Sulfa, NSAIDs (or None reported)"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Investigation / X-ray Advice
                </label>
                <input
                  type="text"
                  value={investigationAdvice}
                  onChange={(e) => setInvestigationAdvice(e.target.value)}
                  placeholder="e.g., IOPA #36, OPG, CBCT..."
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 2. Detailed Dental Treatment Plan / Procedures (Tooth-Wise Billing & Status) */}
          <div className="space-y-3.5 rounded-xl border border-teal-200 bg-teal-50/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <Stethoscope className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Treatment Plan / Procedures
                  </h3>
                  <p className="text-xs text-slate-600">
                    Select procedures from Treatment Master, assign FDI teeth, adjust per-patient
                    charges without altering master rates, and mark status (Advised / Done).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setTreatmentItems((prev) => [...prev, createEmptyTreatmentItem()])
                }
                className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Treatment</span>
              </button>
            </div>

            <datalist id="rx-treatment-master-options">
              {treatmentOptions.map((opt) => (
                <option key={opt.id} value={opt.name}>
                  {opt.category} · {formatCurrency(opt.defaultCharge, currency)}
                </option>
              ))}
            </datalist>

            <div className="space-y-3">
              {treatmentItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-teal-800">
                        Procedure #{idx + 1}
                      </span>
                      {item.toothNumbers.length > 0 && (
                        <span className="rounded bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-mono font-semibold text-teal-900">
                          Tooth: {item.toothNumbers.join(', ')}
                        </span>
                      )}
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                          item.status === 'Done'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    {treatmentItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTreatmentRow(item.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    {/* Treatment / Procedure Name */}
                    <div className="md:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        1. Treatment / Procedure Name
                      </label>
                      <input
                        type="text"
                        list="rx-treatment-master-options"
                        value={item.treatmentName}
                        onChange={(e) => handleSelectTreatmentOption(item.id, e.target.value)}
                        placeholder="Search Treatment Master or type procedure..."
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium"
                      />
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {[
                          'Root Canal Treatment',
                          'Tooth Extraction',
                          'Dental Implant',
                          'Scaling and Polishing',
                          'Composite Filling',
                          'Zirconia Crown',
                        ].map((quick) => (
                          <button
                            key={quick}
                            type="button"
                            onClick={() => handleSelectTreatmentOption(item.id, quick)}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50"
                          >
                            {quick}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Charges (₹) */}
                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        4. Treatment Charges ({currency})
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={Number.isFinite(item.charges) ? item.charges : 0}
                        onChange={(e) =>
                          updateTreatmentRow(item.id, {
                            charges: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono font-semibold"
                      />
                      <p className="mt-1 text-[10px] text-slate-500">
                        Editable per patient · master prices unchanged
                      </p>
                    </div>

                    {/* Status Toggle */}
                    <div className="md:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        5. Treatment Status
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['Advised', 'Done'] as const).map((statusOpt) => (
                          <button
                            key={statusOpt}
                            type="button"
                            onClick={() => updateTreatmentRow(item.id, { status: statusOpt })}
                            className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                              item.status === statusOpt
                                ? statusOpt === 'Done'
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-amber-500 bg-amber-500 text-white'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {statusOpt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 2. FDI Tooth Number Selector */}
                    <div className="md:col-span-12">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        2. Tooth Number(s) — FDI Two-Digit System (Permanent 11–48 · Primary 51–85)
                      </label>
                      <FdiToothSelector
                        compact
                        selectedTeeth={item.toothNumbers}
                        onChange={(teeth) => updateTreatmentRow(item.id, { toothNumbers: teeth })}
                      />
                    </div>

                    {/* 3. Auto-generated / Editable Treatment Description */}
                    <div className="md:col-span-7">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-600">
                          3. Treatment Description (Auto-generated & Editable)
                        </label>
                        {customDescIds[item.id] && (
                          <button
                            type="button"
                            onClick={() => {
                              setCustomDescIds((flags) => ({ ...flags, [item.id]: false }));
                              updateTreatmentRow(item.id, {
                                description: generateTreatmentDescription(
                                  item.treatmentName,
                                  item.toothNumbers
                                ),
                              });
                            }}
                            className="text-[10px] font-semibold text-teal-700 hover:underline"
                          >
                            Reset Auto-Sentence
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          updateTreatmentRow(
                            item.id,
                            { description: e.target.value },
                            { isManualDescription: true }
                          )
                        }
                        placeholder="e.g., Root Canal Treatment with respect to tooth 36."
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>

                    {/* 6. Additional Advice / Notes */}
                    <div className="md:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        6. Additional Advice / Notes
                      </label>
                      <input
                        type="text"
                        value={item.notes}
                        onChange={(e) => updateTreatmentRow(item.id, { notes: e.target.value })}
                        placeholder="e.g., Crown advised after obturation, 2 visits..."
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Live Total Treatment Charges Summary & Optional Plan Notes */}
            <div className="rounded-lg border border-teal-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-slate-700">
                  Procedures:{' '}
                  <strong className="text-slate-900">
                    {treatmentItems.filter((t) => t.treatmentName.trim()).length}
                  </strong>
                </span>
                <span className="text-amber-700 font-medium">
                  Advised:{' '}
                  {treatmentItems.filter((t) => t.treatmentName.trim() && t.status === 'Advised').length}
                </span>
                <span className="text-emerald-700 font-medium">
                  Done:{' '}
                  {treatmentItems.filter((t) => t.treatmentName.trim() && t.status === 'Done').length}
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900 font-mono">
                Total Treatment Charges: {formatCurrency(totalTreatmentCharges, currency)}
              </div>
            </div>
          </div>

          {/* 3. Medicine Prescribed — AI Dental Assistant & Formulary */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-teal-700 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    AI Dental Assistant (Medicine Suggestions & Smart Note Organizer)
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Optional decision support — no medicine or note is added until you approve it.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAiAssistant((v) => !v)}
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {showAiAssistant ? 'Hide AI Assistant' : 'Open AI Dental Assistant'}
              </button>
            </div>

            {showAiAssistant && (
              <React.Suspense
                fallback={
                  <div className="rounded-xl border border-teal-200 bg-white p-4 text-xs text-slate-600">
                    Loading AI Dental Assistant...
                  </div>
                }
              >
                <AiAssistantPanel
                  settings={dataset.settings}
                  patientAge={selectedPatient?.age || ''}
                  patientGender={selectedPatient?.gender || ''}
                  medicalHistory={medicalHistory || selectedPatient?.medicalHistory || ''}
                  knownAllergies={knownAllergies}
                  chiefComplaint={chiefComplaint}
                  clinicalFindings={clinicalFindings}
                  diagnosis={diagnosis}
                  treatmentPlan={combinedTreatmentPlanSummary}
                  currentMedicines={medicines}
                  onAddMedicine={handleAddApprovedMedicine}
                  onApplyClinicalField={handleApplyClinicalField}
                  onConfirmPrivacyConsent={onConfirmPrivacyConsent}
                  onOpenAiSettings={onOpenAiSettings}
                />
              </React.Suspense>
            )}
          </div>

          {/* Dynamic Medication Rows */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Medicine Prescribed</h3>
                <p className="text-xs text-slate-500">
                  Add medicines manually, from the dental formulary, or review AI suggestions above.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormularyPicker((v) => !v)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Search className="h-3.5 w-3.5" />
                  {showFormularyPicker ? 'Hide Dental Formulary' : 'Search Dental Formulary'}
                </button>
                <button
                  type="button"
                  onClick={() => setMedicines((prev) => [...prev, { ...EMPTY_MED }])}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Custom Medicine
                </button>
              </div>
            </div>

            {showFormularyPicker && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={formularySearch}
                      onChange={(e) => setFormularySearch(e.target.value)}
                      placeholder="Search standard dental medicines (e.g., Amoxicillin, Ketorolac, Chlorhexidine)..."
                      className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFormularyPicker(false)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 px-2 py-1"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {filteredFormulary.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {item.name} · {item.defaultStrength}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.category} · {item.defaultFrequency} · {item.defaultDuration}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleAddApprovedMedicine({
                            name: item.name,
                            strength: item.defaultStrength,
                            dosage: item.defaultDosage,
                            route: item.defaultRoute,
                            frequency: item.defaultFrequency,
                            duration: item.defaultDuration,
                            quantity: item.defaultQuantity,
                            instructions: item.defaultInstructions,
                          })
                        }
                        className="shrink-0 inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <Plus className="h-3 w-3" />
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <datalist id="rx-frequency-options">
              {FREQUENCY_SUGGESTIONS.map((freq) => (
                <option key={freq} value={freq} />
              ))}
            </datalist>

            <div className="space-y-3">
              {medicines.map((med, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-teal-800">
                      Medicine #{idx + 1}
                    </span>
                    {medicines.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setMedicines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="sm:col-span-2 lg:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Medication Name
                      </label>
                      <input
                        type="text"
                        value={med.name}
                        onChange={(e) => updateMedicineRow(idx, { name: e.target.value })}
                        placeholder="e.g., Tab. Amoxicillin + Clavulanic Acid"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Strength
                      </label>
                      <input
                        type="text"
                        value={med.strength}
                        onChange={(e) => updateMedicineRow(idx, { strength: e.target.value })}
                        placeholder="e.g., 625 mg"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Dosage
                      </label>
                      <input
                        type="text"
                        value={med.dosage}
                        onChange={(e) => updateMedicineRow(idx, { dosage: e.target.value })}
                        placeholder="e.g., 1 tablet"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Route
                      </label>
                      <select
                        value={med.route}
                        onChange={(e) => updateMedicineRow(idx, { route: e.target.value })}
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      >
                        {ROUTE_OPTIONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Frequency
                      </label>
                      <input
                        type="text"
                        list="rx-frequency-options"
                        value={med.frequency}
                        onChange={(e) => updateMedicineRow(idx, { frequency: e.target.value })}
                        placeholder="1-0-1"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Duration & Qty
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={med.duration}
                          onChange={(e) => updateMedicineRow(idx, { duration: e.target.value })}
                          placeholder="5 days"
                          className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                        <input
                          type="text"
                          value={med.quantity}
                          onChange={(e) => updateMedicineRow(idx, { quantity: e.target.value })}
                          placeholder="10 tabs"
                          className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Instructions
                      </label>
                      <input
                        type="text"
                        value={med.instructions}
                        onChange={(e) => updateMedicineRow(idx, { instructions: e.target.value })}
                        placeholder="After food / Warm saline rinse"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. AI-Assisted Post-Operative Instructions / Patient Advice */}
          <div className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <ClipboardCheck className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Post-Operative Instructions / Patient Advice
                  </h3>
                  <p className="text-xs text-slate-600">
                    Clinically reviewed procedure templates grouped under each treatment, with conflict
                    checks for multiple procedures. Only <strong>Approved</strong> groups are printed in
                    the final Prescription & PDF.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPostOpInstructions((prev) => buildMergedPostOpGroups(treatmentItems, prev))
                  }
                  className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync Templates
                </button>
                <button
                  type="button"
                  disabled={aiPostOpLoading}
                  onClick={handlePersonalizePostOpWithAi}
                  className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiPostOpLoading ? 'Personalizing...' : 'Personalize Wording with AI'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPostOpInstructions((prev) => [
                      ...prev,
                      {
                        id: generateId('POSTOP-CUSTOM'),
                        category: 'Custom Advice',
                        treatmentLabel: 'Custom Patient Advice',
                        instructions: [''],
                        approved: true,
                        source: 'custom',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Custom Group
                </button>
              </div>
            </div>

            {aiPostOpError && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                {aiPostOpError}
              </div>
            )}

            {aiPostOpNotice && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-950 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                  <span>{aiPostOpNotice}</span>
                </p>
                {aiPostOpConflicts.length > 0 && (
                  <ul className="list-disc pl-5 text-[11px] text-sky-900 space-y-0.5">
                    {aiPostOpConflicts.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {postOpInstructions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-center text-xs text-slate-500">
                Select a procedure in Treatment Plan / Procedures above to auto-load clinically
                reviewed post-operative instructions, or click <strong>Custom Group</strong>.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {postOpInstructions.filter((g) => g.approved).length} of{' '}
                    {postOpInstructions.length} instruction group(s) approved for final Rx & PDF
                  </span>
                  {postOpInstructions.some((g) => !g.approved) && (
                    <button
                      type="button"
                      onClick={() =>
                        setPostOpInstructions((prev) =>
                          prev.map((g) => ({ ...g, approved: true }))
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve All Reviewed Instructions
                    </button>
                  )}
                </div>

                {postOpInstructions.map((group) => (
                  <div
                    key={group.id}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      group.approved
                        ? 'border-emerald-200 bg-white'
                        : 'border-amber-200 bg-amber-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
                        <input
                          type="text"
                          value={group.treatmentLabel}
                          onChange={(e) =>
                            setPostOpInstructions((prev) =>
                              prev.map((g) =>
                                g.id === group.id ? { ...g, treatmentLabel: e.target.value } : g
                              )
                            )
                          }
                          className="flex-1 min-w-[180px] rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-teal-900"
                        />
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                          {group.source === 'ai'
                            ? 'AI Draft (Review Required)'
                            : group.source === 'custom'
                              ? 'Custom'
                              : 'Clinical Template'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold">
                          <input
                            type="checkbox"
                            checked={group.approved}
                            onChange={(e) =>
                              setPostOpInstructions((prev) =>
                                prev.map((g) =>
                                  g.id === group.id ? { ...g, approved: e.target.checked } : g
                                )
                              )
                            }
                            className="h-3.5 w-3.5 accent-emerald-600"
                          />
                          <span className={group.approved ? 'text-emerald-800' : 'text-amber-800'}>
                            {group.approved ? 'Approved for Rx & PDF' : 'Pending Approval'}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setPostOpInstructions((prev) =>
                              prev.filter((g) => g.id !== group.id)
                            )
                          }
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                          title="Remove group"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {group.instructions.map((line, lIdx) => (
                        <div key={lIdx} className="flex items-start gap-2">
                          <span className="mt-2 text-xs font-bold text-teal-700">•</span>
                          <textarea
                            rows={1}
                            value={line}
                            onChange={(e) =>
                              setPostOpInstructions((prev) =>
                                prev.map((g) =>
                                  g.id === group.id
                                    ? {
                                        ...g,
                                        instructions: g.instructions.map((item, i) =>
                                          i === lIdx ? e.target.value : item
                                        ),
                                      }
                                    : g
                                )
                              )
                            }
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPostOpInstructions((prev) =>
                                prev.map((g) =>
                                  g.id === group.id
                                    ? {
                                        ...g,
                                        instructions: g.instructions.filter((_, i) => i !== lIdx),
                                      }
                                    : g
                                )
                              )
                            }
                            className="mt-1 rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                            title="Delete instruction"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          setPostOpInstructions((prev) =>
                            prev.map((g) =>
                              g.id === group.id
                                ? { ...g, instructions: [...g.instructions, ''] }
                                : g
                            )
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline pt-1"
                      >
                        <Plus className="h-3 w-3" />
                        Add Instruction Line
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Additional Advice & Follow-up */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200/80">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Additional Post-Treatment Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={postTreatmentAdvice}
                  onChange={(e) => setPostTreatmentAdvice(e.target.value)}
                  placeholder="Optional summary notes..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Oral Hygiene Advice (Optional)
                </label>
                <textarea
                  rows={2}
                  value={oralHygieneAdvice}
                  onChange={(e) => setOralHygieneAdvice(e.target.value)}
                  placeholder="e.g., Brush twice daily with soft bristles..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Follow-up Date
                </label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Follow-up & Additional Advice
                </label>
                <input
                  type="text"
                  value={additionalAdvice}
                  onChange={(e) => setAdditionalAdvice(e.target.value)}
                  placeholder="e.g., Review in 7 days for suture removal / crown scan..."
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Live Medication Safety & Verification Checklist */}
          {liveSafetyWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5">
              <div className="flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-950">
                    Prescribing Safety & Completeness Review
                  </p>
                  <p className="text-[11px] text-amber-900">
                    Automated preliminary checks are not clinically validated. Verify allergies,
                    medical history, doses, and interactions before finalizing or signing.
                  </p>
                </div>
              </div>
              <div className="space-y-1.5">
                {liveSafetyWarnings.map((w, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                      w.severity === 'critical'
                        ? 'border-rose-300 bg-rose-50 text-rose-950'
                        : w.severity === 'warning'
                          ? 'border-amber-300 bg-amber-50 text-amber-950'
                          : 'border-sky-200 bg-sky-50 text-sky-950'
                    }`}
                  >
                    {w.severity === 'critical' ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-rose-700 shrink-0 mt-0.5" />
                    ) : w.severity === 'warning' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-700 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="h-3.5 w-3.5 text-sky-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-bold uppercase tracking-wide text-[10px] mr-1.5">
                        [{w.severity}]
                      </span>
                      <span className="font-semibold">{w.title}:</span> {w.detail}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-500">
                Final prescription is issued solely under the treating dentist’s clinical judgment
                and signature.
              </p>
              {selectedPatient && !selectedPatientPhoneValidation.valid && (
                <p className="text-[11px] font-medium text-amber-700">
                  WhatsApp sharing disabled: {selectedPatientPhoneValidation.error}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="min-h-[42px] rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const draft = buildDraftPreview();
                  if (!draft) {
                    setError('Please select a patient first to preview the A4 layout.');
                    return;
                  }
                  setPreviewRx(draft);
                }}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Eye className="h-3.5 w-3.5" />
                Draft Preview
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                <Eye className="h-3.5 w-3.5" />
                {saving
                  ? 'Saving...'
                  : saveMode === 'edit'
                    ? 'Save & Preview Changes'
                    : saveMode === 'version'
                      ? 'Save Version & Preview'
                      : 'Save & Preview'}
              </button>
              <button
                type="button"
                disabled={saving || !selectedPatient || !selectedPatientPhoneValidation.valid}
                title={
                  !selectedPatient
                    ? 'Select a patient first'
                    : selectedPatientPhoneValidation.error || 'Save and send PDF via WhatsApp'
                }
                onClick={() => savePrescriptionAndRun('whatsapp')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                <span>Send via WhatsApp</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => savePrescriptionAndRun('pdf')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Prescriptions History List */}
      <div className="space-y-3">
        {filteredPrescriptions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <Pill className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              No prescriptions generated yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create a prescription from here or directly from any Patient Profile, Appointment, or
              Treatment record.
            </p>
          </div>
        ) : (
          visiblePrescriptions.map((rx) => (
            <div
              key={rx.id}
              className="cv-auto rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-teal-800">{rx.id}</span>
                  <span className="font-mono text-[11px] font-semibold text-slate-600 bg-slate-100 rounded px-1.5 py-0.5">
                    v{rx.version || 1}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-sm font-bold text-slate-900">
                    {rx.patientName || rx.patientId}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {formatDisplayDate(rx.prescriptionDate)}
                  </span>
                  {rx.appointmentId && (
                    <span className="font-mono text-[11px] text-slate-500">
                      · Appt {rx.appointmentId}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-700">
                  {rx.diagnosis ? (
                    <>
                      <strong className="text-slate-900">Dx:</strong> {rx.diagnosis}
                    </>
                  ) : rx.chiefComplaint ? (
                    <>
                      <strong className="text-slate-900">Complaint:</strong> {rx.chiefComplaint}
                    </>
                  ) : (
                    'Clinical prescription'
                  )}
                </p>

                {Array.isArray(rx.treatmentItems) && rx.treatmentItems.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {rx.treatmentItems.map((t) => (
                      <span
                        key={t.id}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          t.status === 'Done'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                            : 'border-amber-200 bg-amber-50 text-amber-900'
                        }`}
                      >
                        <span>{t.treatmentName}</span>
                        {t.toothNumbers?.length > 0 && (
                          <span className="font-mono font-bold">#{t.toothNumbers.join(',')}</span>
                        )}
                        <span className="text-[10px] uppercase">({t.status})</span>
                      </span>
                    ))}
                    {typeof rx.totalTreatmentCharges === 'number' && rx.totalTreatmentCharges > 0 && (
                      <span className="font-mono text-[11px] font-bold text-slate-700">
                        · {formatCurrency(rx.totalTreatmentCharges, currency)}
                      </span>
                    )}
                  </div>
                )}

                <p className="text-xs text-slate-500">
                  {rx.medicines.length} medicine(s)
                  {rx.medicines.length > 0
                    ? `: ${rx.medicines.map((m) => m.name).join(', ')}`
                    : ''}
                  {rx.followUpDate ? ` · Recall: ${formatDisplayDate(rx.followUpDate)}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewRx(rx)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Eye className="h-3.5 w-3.5 text-teal-700" />
                  Preview / Print
                </button>
                {(() => {
                  const pPhone = resolvePatientPhone(rx);
                  const valid = validatePatientWhatsAppPhone(pPhone);
                  return (
                    <button
                      type="button"
                      disabled={!valid.valid}
                      title={
                        valid.valid
                          ? `Send prescription PDF via WhatsApp to ${valid.e164}`
                          : valid.error || 'Patient phone number required'
                      }
                      onClick={() => setShareRx({ ...rx, patientPhone: pPhone })}
                      className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:bg-slate-100 disabled:text-slate-400 disabled:border disabled:border-slate-200 disabled:cursor-not-allowed"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                      <span>{valid.valid ? 'Send via WhatsApp' : 'No Patient Phone'}</span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => {
                    void loadPdfGenerator().then((m) =>
                      m.downloadPrescriptionPdf(rx, dataset.settings)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => openExistingInEditor(rx, 'edit')}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => openExistingInEditor(rx, 'version')}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Create a revised version preserving history"
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                  New Version
                </button>
              </div>
            </div>
          ))
        )}
        <LoadMoreBar
          shownCount={visiblePrescriptions.length}
          totalCount={filteredPrescriptions.length}
          pageSize={35}
          itemLabel="prescriptions"
          onShowMore={() => setVisibleCount((c) => c + 35)}
          onShowAll={() => setVisibleCount(filteredPrescriptions.length)}
        />
      </div>

      {/* A4 Prescription Print & PDF Preview Modal */}
      {previewRx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Prescription A4 Preview"
        >
          <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto">
            {/* Modal Toolbar (hidden in print) */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 sm:px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  A4 Prescription Preview · {previewRx.id} (v{previewRx.version || 1})
                </h3>
                <p className="text-xs text-slate-500">
                  {previewRx.id === 'DRAFT-PREVIEW'
                    ? 'Unsaved draft preview — save prescription before sharing via WhatsApp'
                    : 'Saved in Google Sheets · Ready to print, download, or share via WhatsApp'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {previewRx.id !== 'DRAFT-PREVIEW' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewRx;
                      setPreviewRx(null);
                      openExistingInEditor(target, 'edit');
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Rx
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print A4
                </button>
                {(() => {
                  const isUnsavedDraft = previewRx.id === 'DRAFT-PREVIEW';
                  const pPhone = resolvePatientPhone(previewRx);
                  const valid = validatePatientWhatsAppPhone(pPhone);
                  return (
                    <button
                      type="button"
                      disabled={isUnsavedDraft || !valid.valid}
                      title={
                        isUnsavedDraft
                          ? 'Save the prescription first before sending via WhatsApp'
                          : valid.valid
                            ? `Send PDF to ${valid.e164}`
                            : valid.error || 'Patient phone number required'
                      }
                      onClick={() => setShareRx({ ...previewRx, patientPhone: pPhone })}
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                      <span>
                        {isUnsavedDraft
                          ? 'Save to Share'
                          : valid.valid
                            ? 'Send via WhatsApp'
                            : 'Patient Phone Required'}
                      </span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => {
                    void loadPdfGenerator().then((m) =>
                      m.downloadPrescriptionPdf(previewRx, dataset.settings)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewRx(null)}
                  className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* A4 Sheet Content */}
            <div className="p-4 sm:p-8 max-h-[85dvh] overflow-y-auto safe-pb bg-white print:max-h-none print:overflow-visible">
              <div className="print-only-sheet mx-auto max-w-[780px] space-y-5 text-slate-900">
                {/* Clinic Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-200 pb-4">
                  <div className="flex items-start gap-3.5">
                    <ClinicLogo
                      logoDataUrl={dataset.settings.logoDataUrl}
                      clinicName={dataset.settings.clinicName}
                      size="md"
                    />
                    <div className="space-y-0.5">
                      <h2 className="text-lg font-bold text-slate-900">
                        {dataset.settings.clinicName}
                      </h2>
                      <p className="text-xs text-slate-600 max-w-md">{dataset.settings.address}</p>
                      <p className="text-xs text-slate-600">
                        {dataset.settings.clinicPhone || dataset.settings.whatsappNumber
                          ? `Ph: ${dataset.settings.clinicPhone || dataset.settings.whatsappNumber}`
                          : ''}
                        {dataset.settings.clinicEmail
                          ? ` · ${dataset.settings.clinicEmail}`
                          : ''}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {dataset.settings.workingDays} · {dataset.settings.openingTime} –{' '}
                        {dataset.settings.closingTime}
                      </p>
                    </div>
                  </div>

                  <div className="sm:text-right space-y-1 shrink-0">
                    <span className="inline-block rounded bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white">
                      PRESCRIPTION
                    </span>
                    <p className="font-mono text-xs font-semibold text-slate-800">
                      {previewRx.id} (v{previewRx.version || 1})
                    </p>
                    <p className="font-mono text-xs text-slate-600">
                      Date: {formatDisplayDate(previewRx.prescriptionDate)}
                    </p>
                    {previewRx.appointmentId && (
                      <p className="font-mono text-[11px] text-slate-500">
                        Appt: {previewRx.appointmentId}
                      </p>
                    )}
                  </div>
                </div>

                {/* 1. Treating Doctor Sub-banner under Clinic Header */}
                {(previewRx.doctorName || dataset.settings.ownerName) && (
                  <div className="rounded-lg border border-teal-100 bg-teal-50/50 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Treating Doctor: </span>
                      <strong className="text-teal-900">
                        {previewRx.doctorName || dataset.settings.ownerName}
                      </strong>
                      {(previewRx.doctorQualifications || dataset.settings.qualifications) && (
                        <span className="ml-1.5 text-slate-600">
                          ({previewRx.doctorQualifications || dataset.settings.qualifications})
                        </span>
                      )}
                    </div>
                    {(previewRx.doctorMrn || dataset.settings.mrn) && (
                      <span className="font-mono text-[11px] text-slate-600">
                        Reg No: {previewRx.doctorMrn || dataset.settings.mrn}
                        {previewRx.doctorAuthority || dataset.settings.registrationAuthority
                          ? ` · ${previewRx.doctorAuthority || dataset.settings.registrationAuthority}`
                          : ''}
                      </span>
                    )}
                  </div>
                )}

                {/* 2. Patient Details */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500">Patient Name: </span>
                    <strong className="text-slate-900">{previewRx.patientName}</strong>
                    <span className="ml-2 font-mono text-slate-500">({previewRx.patientId})</span>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-slate-500">Age / Gender: </span>
                    <strong className="text-slate-900">
                      {previewRx.patientAge || '—'} yrs / {previewRx.patientGender || '—'}
                    </strong>
                    {previewRx.patientPhone && (
                      <span className="ml-3 font-mono text-slate-600">
                        Ph: {previewRx.patientPhone}
                      </span>
                    )}
                  </div>
                </div>

                {/* 3. Chief Complaint, 4. Clinical Findings, 5. Diagnosis (+ Medical History & Investigations) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[
                    ['Chief Complaint', previewRx.chiefComplaint],
                    ['Clinical Findings', previewRx.clinicalFindings],
                    ['Diagnosis', previewRx.diagnosis],
                    ['Relevant Medical History', previewRx.medicalHistory],
                    ['Investigation / X-ray Advice', previewRx.investigationAdvice],
                  ]
                    .filter(([, val]) => Boolean(val && val.trim()))
                    .map(([label, val]) => (
                      <div key={label} className="rounded-lg border border-slate-100 p-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-teal-800">
                          {label}
                        </p>
                        <p className="mt-1 text-slate-800 whitespace-pre-wrap">{val}</p>
                      </div>
                    ))}
                </div>

                {/* 6, 7, 8. Treatment Plan / Procedures, Tooth Numbers, Charges & Status */}
                {((Array.isArray(previewRx.treatmentItems) && previewRx.treatmentItems.length > 0) ||
                  Boolean(previewRx.treatmentPlan?.trim())) && (
                  <div className="space-y-2 print-avoid-break">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900">
                        Treatment Plan / Procedures
                      </p>
                      {Array.isArray(previewRx.treatmentItems) &&
                        previewRx.treatmentItems.length > 0 && (
                          <span className="font-mono text-xs font-bold text-teal-900">
                            Total:{' '}
                            {formatCurrency(
                              previewRx.treatmentItems.reduce((s, t) => s + (Number(t.charges) || 0), 0),
                              currency
                            )}
                          </span>
                        )}
                    </div>

                    {Array.isArray(previewRx.treatmentItems) && previewRx.treatmentItems.length > 0 ? (
                      <div className="overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-teal-50/70 text-teal-900 border-b border-teal-200">
                            <tr>
                              <th className="py-2 px-2.5">#</th>
                              <th className="py-2 px-2.5">Procedure & Description</th>
                              <th className="py-2 px-2.5">Tooth No.</th>
                              <th className="py-2 px-2.5">Charges</th>
                              <th className="py-2 px-2.5">Status</th>
                              <th className="py-2 px-2.5">Notes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {previewRx.treatmentItems.map((item, idx) => (
                              <tr key={item.id || idx}>
                                <td className="py-2 px-2.5 font-mono text-slate-500">{idx + 1}</td>
                                <td className="py-2 px-2.5">
                                  <p className="font-semibold text-slate-900">{item.treatmentName}</p>
                                  {item.description && (
                                    <p className="text-slate-600 mt-0.5">{item.description}</p>
                                  )}
                                </td>
                                <td className="py-2 px-2.5 font-mono font-semibold text-teal-900">
                                  {item.toothNumbers?.length > 0 ? item.toothNumbers.join(', ') : '—'}
                                </td>
                                <td className="py-2 px-2.5 font-mono font-semibold text-slate-900 tabular-nums">
                                  {formatCurrency(Number(item.charges) || 0, currency)}
                                </td>
                                <td className="py-2 px-2.5">
                                  <span
                                    className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold ${
                                      item.status === 'Done'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {item.status || 'Advised'}
                                  </span>
                                </td>
                                <td className="py-2 px-2.5 text-slate-600">{item.notes || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-slate-200 p-3 text-xs text-slate-800">
                        {previewRx.treatmentPlan}
                      </div>
                    )}
                  </div>
                )}

                {/* 9. Medicine Prescribed */}
                <div className="space-y-2 print-avoid-break">
                  <p className="text-sm font-bold text-slate-900">Rx — Medicine Prescribed</p>
                  {previewRx.medicines.length === 0 ? (
                    <p className="text-xs italic text-slate-500">No medications prescribed.</p>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                          <tr>
                            <th className="py-2 px-2.5">#</th>
                            <th className="py-2 px-2.5">Medicine & Strength</th>
                            <th className="py-2 px-2.5">Dosage</th>
                            <th className="py-2 px-2.5">Route</th>
                            <th className="py-2 px-2.5">Frequency</th>
                            <th className="py-2 px-2.5">Duration</th>
                            <th className="py-2 px-2.5">Qty</th>
                            <th className="py-2 px-2.5">Instructions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {previewRx.medicines.map((m, i) => (
                            <tr key={i}>
                              <td className="py-2 px-2.5 font-mono text-slate-500">{i + 1}</td>
                              <td className="py-2 px-2.5 font-semibold text-slate-900">
                                {m.name} {m.strength ? `(${m.strength})` : ''}
                              </td>
                              <td className="py-2 px-2.5">{m.dosage || '—'}</td>
                              <td className="py-2 px-2.5">{m.route || 'Oral'}</td>
                              <td className="py-2 px-2.5 font-mono">{m.frequency || '—'}</td>
                              <td className="py-2 px-2.5">{m.duration || '—'}</td>
                              <td className="py-2 px-2.5 font-mono">{m.quantity || '—'}</td>
                              <td className="py-2 px-2.5 text-slate-600">{m.instructions || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 10. Post-Operative Instructions / Patient Advice (Grouped Approved Instructions) */}
                {((Array.isArray(previewRx.postOpInstructions) &&
                  previewRx.postOpInstructions.some(
                    (g) => g.approved && g.instructions?.length > 0
                  )) ||
                  Boolean(previewRx.postTreatmentAdvice?.trim()) ||
                  Boolean(previewRx.oralHygieneAdvice?.trim())) && (
                  <div className="space-y-2.5 text-xs border-t border-slate-100 pt-3">
                    <p className="text-sm font-bold text-slate-900">
                      Post-Operative Instructions / Patient Advice
                    </p>
                    {Array.isArray(previewRx.postOpInstructions) &&
                      previewRx.postOpInstructions
                        .filter((g) => g.approved && g.instructions?.length > 0)
                        .map((group) => (
                          <div
                            key={group.id}
                            className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1"
                          >
                            <p className="font-bold text-teal-800">
                              {group.treatmentLabel || group.category}
                            </p>
                            <ul className="list-disc pl-5 space-y-0.5 text-slate-700">
                              {group.instructions.map((instr, idx) => (
                                <li key={idx}>{instr}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                    {previewRx.postTreatmentAdvice && (
                      <p>
                        <strong className="text-slate-900">Additional Post-Treatment Advice: </strong>
                        <span className="text-slate-700">{previewRx.postTreatmentAdvice}</span>
                      </p>
                    )}
                    {previewRx.oralHygieneAdvice && (
                      <p>
                        <strong className="text-slate-900">Oral Hygiene Advice: </strong>
                        <span className="text-slate-700">{previewRx.oralHygieneAdvice}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* 11. Follow-up Advice */}
                {(previewRx.followUpDate || previewRx.additionalAdvice) && (
                  <div className="space-y-1.5 text-xs">
                    {previewRx.followUpDate && (
                      <p>
                        <strong className="text-slate-900">Follow-up Advice / Recall Date: </strong>
                        <span className="font-mono text-teal-800 font-semibold">
                          {formatDisplayDate(previewRx.followUpDate)}
                        </span>
                      </p>
                    )}
                    {previewRx.additionalAdvice && (
                      <p>
                        <strong className="text-slate-900">Additional Instructions: </strong>
                        <span className="text-slate-700">{previewRx.additionalAdvice}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* Doctor Credentials & Signature */}
                <div className="print-avoid-break border-t border-slate-200 pt-4 flex items-end justify-between gap-4">
                  <p className="text-[11px] text-slate-500">
                    {dataset.settings.mapsLink ? `Location: ${dataset.settings.mapsLink}` : ''}
                  </p>
                  <div className="text-right space-y-1">
                    {dataset.settings.doctorSignatureDataUrl && (
                      <img
                        src={dataset.settings.doctorSignatureDataUrl}
                        alt="Doctor signature"
                        className="h-12 ml-auto object-contain"
                      />
                    )}
                    <p className="text-xs font-bold text-slate-900">
                      {previewRx.doctorName || dataset.settings.ownerName}
                    </p>
                    {(previewRx.doctorQualifications || dataset.settings.qualifications) && (
                      <p className="text-[11px] text-slate-600">
                        {previewRx.doctorQualifications || dataset.settings.qualifications}
                      </p>
                    )}
                    {(previewRx.doctorMrn || dataset.settings.mrn) && (
                      <p className="text-[11px] font-mono text-slate-500">
                        Reg No: {previewRx.doctorMrn || dataset.settings.mrn}
                        {previewRx.doctorAuthority || dataset.settings.registrationAuthority
                          ? ` · ${previewRx.doctorAuthority || dataset.settings.registrationAuthority}`
                          : ''}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* WhatsApp Prescription PDF Sharing Modal */}
      {shareRx && (
        <WhatsAppPdfShareModal
          open={Boolean(shareRx)}
          onClose={() => setShareRx(null)}
          documentKind="prescription"
          documentId={shareRx.id}
          documentLabel={`Prescription ${shareRx.id} (v${shareRx.version || 1})`}
          patientId={shareRx.patientId}
          patientName={shareRx.patientName}
          patientPhone={resolvePatientPhone(shareRx)}
          defaultMessage={buildPrescriptionWhatsAppMessage({
            clinicName: dataset.settings.clinicName,
            patientName: shareRx.patientName,
            prescriptionDate: shareRx.prescriptionDate,
            doctorName: shareRx.doctorName || dataset.settings.ownerName,
          })}
          spreadsheetId={dataset.settings.spreadsheetId}
          generatePdfFile={() =>
            loadPdfGenerator().then((m) => m.buildPrescriptionPdfFile(shareRx, dataset.settings))
          }
        />
      )}
    </div>
  );
}
