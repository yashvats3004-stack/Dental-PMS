import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CopyPlus,
  CreditCard,
  Download,
  Edit3,
  Eye,
  Info,
  Pill,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { FdiToothSelector } from './FdiToothSelector';
import { LoadMoreBar } from './LoadMoreBar';
import { PostOpInstructionsEditor } from './PostOpInstructionsEditor';
import {
  PrescriptionMedicinesSection,
  createBlankMedicineRows,
} from './PrescriptionMedicinesSection';
import { EmailPdfShareModal, type InitialGmailOpenState } from './EmailPdfShareModal';
import { EmailShareAction, WhatsAppBrandIcon } from './WhatsAppAction';
import { WhatsAppPdfShareModal } from './WhatsAppPdfShareModal';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import {
  buildGmailComposeUrl,
  buildPrescriptionEmailBody,
  buildPrescriptionEmailSubject,
  openGmailComposeTab,
} from '../lib/communication';
import { TreatmentCard } from './TreatmentCard';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { buildPaymentsDashboard } from '../lib/treatmentLedger';
import {
  buildInstructionStringsFromItems,
  buildMergedTreatmentOptions,
  ensureGroupItems,
  generateTreatmentDescription,
  parsePostOpInstructionString,
} from '../lib/dentalPostOpTemplates';
import { runLocalMedicationSafetyChecks } from '../lib/medicationSafety';
import {
  buildPrescriptionWhatsAppMessage,
  validatePatientWhatsAppPhone,
} from '../lib/whatsappShare';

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
  PaymentRecord,
  PrescriptionDraftContext,
  PrescriptionMedicine,
  PrescriptionPostOpGroup,
  PrescriptionRecord,
  PrescriptionTreatmentItem,
  PrescriptionTreatmentStatus,
  TreatmentRecord,
} from '../types/pms';

const TREATMENT_STATUS_OPTIONS: PrescriptionTreatmentStatus[] = [
  'Advised',
  'Started',
  'In Progress',
  'Done',
];

export function normalizeTreatmentStatus(raw?: string): PrescriptionTreatmentStatus {
  if (raw === 'Advised' || raw === 'Started' || raw === 'In Progress' || raw === 'Done') {
    return raw;
  }
  return 'Advised';
}

function getTreatmentStatusBadgeClass(status?: string): string {
  switch (normalizeTreatmentStatus(status)) {
    case 'Done':
      return 'border-[#247A63]/30 bg-[#247A63]/12 text-[#1D6350]';
    case 'In Progress':
      return 'border-[#2A7D75]/30 bg-[#2A7D75]/12 text-[#1D665F]';
    case 'Started':
      return 'border-[#C6A46A]/30 bg-[#E8D6B3]/40 text-[#8F6F36]';
    default:
      return 'border-[#B98742]/30 bg-[#B98742]/12 text-[#8C6328]';
  }
}

function getTreatmentPreviewBadgeClass(status?: string): string {
  switch (normalizeTreatmentStatus(status)) {
    case 'Done':
      return 'bg-[#247A63]/18 text-[#1D6350]';
    case 'In Progress':
      return 'bg-[#2A7D75]/18 text-[#1D665F]';
    case 'Started':
      return 'bg-[#E8D6B3]/40 text-[#8F6F36]';
    default:
      return 'bg-[#B98742]/18 text-[#8C6328]';
  }
}

interface PrescriptionsViewProps {
  dataset: ClinicDataset;
  initialContext?: PrescriptionDraftContext | null;
  onClearInitialContext?: () => void;
  onCreatePrescription: (rx: PrescriptionRecord, requestId: string) => Promise<void>;
  onUpdatePrescription: (
    updated: PrescriptionRecord,
    previous: PrescriptionRecord,
    summary: string
  ) => Promise<void>;
  onUpdateTreatment?: (
    updated: TreatmentRecord,
    previous: TreatmentRecord,
    summary: string
  ) => Promise<void>;
  onRecordTreatmentPayment?: (params: {
    payment: PaymentRecord;
    updatedTreatment?: TreatmentRecord;
    previousTreatment?: TreatmentRecord;
    requestId: string;
    auditSummary: string;
  }) => Promise<void>;
  onGenerateInvoice?: (context: {
    patientId: string;
    appointmentId?: string;
    prescriptionId?: string;
    treatmentItems?: PrescriptionTreatmentItem[];
  }) => void;
}

export function PrescriptionsView({
  dataset,
  initialContext,
  onClearInitialContext,
  onCreatePrescription,
  onUpdatePrescription,
  onUpdateTreatment,
  onRecordTreatmentPayment,
  onGenerateInvoice,
}: PrescriptionsViewProps) {
  const [showEditor, setShowEditor] = useState(false);
  const [editingSource, setEditingSource] = useState<PrescriptionRecord | null>(null);
  const [saveMode, setSaveMode] = useState<'new' | 'edit' | 'version'>('new');
  const [previewRx, setPreviewRx] = useState<PrescriptionRecord | null>(null);
  const [shareRx, setShareRx] = useState<PrescriptionRecord | null>(null);
  const [shareEmailRx, setShareEmailRx] = useState<{
    rx: PrescriptionRecord;
    gmailOpenState: InitialGmailOpenState;
  } | null>(null);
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
  const [medicines, setMedicines] = useState<PrescriptionMedicine[]>(() =>
    createBlankMedicineRows(4)
  );
  const [postOpInstructions, setPostOpInstructions] = useState<PrescriptionPostOpGroup[]>([]);
  const [includePostOpInRx, setIncludePostOpInRx] = useState<boolean>(false);
  const [postTreatmentAdvice, setPostTreatmentAdvice] = useState('');
  const [oralHygieneAdvice, setOralHygieneAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [additionalAdvice, setAdditionalAdvice] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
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

  const resolvePatientEmail = (rx: { patientId: string }) =>
    dataset.patients.find((p) => p.id === rx.patientId)?.email || '';

  const patientAppointments = useMemo(() => {
    if (!patientId) return [];
    return [...dataset.appointments]
      .filter((a) => a.patientId === patientId)
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [dataset.appointments, patientId]);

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

  const startFreshEditor = (
    prefillPatientId = '',
    prefillApptId = '',
    draftCtx?: PrescriptionDraftContext
  ) => {
    setEditingSource(null);
    setSaveMode('new');
    setError(null);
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
        : createBlankMedicineRows(4)
    );
    const initialPostOp =
      draftCtx?.postOpInstructions && draftCtx.postOpInstructions.length > 0
        ? draftCtx.postOpInstructions.map((g) => ({
            ...g,
            instructions: [...g.instructions],
            items: g.items ? g.items.map((it) => ({ ...it })) : ensureGroupItems(g),
          }))
        : [];
    setPostOpInstructions(initialPostOp);
    setIncludePostOpInRx(
      initialPostOp.length > 0 && initialPostOp.some((g) => !g.excludedFromPrescription)
    );
    setPostTreatmentAdvice(draftCtx?.postTreatmentAdvice ?? '');
    setOralHygieneAdvice(draftCtx?.oralHygieneAdvice ?? '');
    setFollowUpDate('');
    setAdditionalAdvice(draftCtx?.additionalAdvice ?? '');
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
            status: normalizeTreatmentStatus(t.status),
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

    setMedicines(
      rx.medicines.length > 0 ? rx.medicines.map((m) => ({ ...m })) : createBlankMedicineRows(4)
    );
    const loadedPostOp =
      Array.isArray(rx.postOpInstructions) && rx.postOpInstructions.length > 0
        ? rx.postOpInstructions.map((g) => ({
            ...g,
            instructions: [...g.instructions],
            items: g.items ? g.items.map((it) => ({ ...it })) : ensureGroupItems(g),
          }))
        : [];
    setPostOpInstructions(loadedPostOp);
    setIncludePostOpInRx(
      loadedPostOp.length > 0 && loadedPostOp.some((g) => !g.excludedFromPrescription)
    );
    setPostTreatmentAdvice(rx.postTreatmentAdvice);
    setOralHygieneAdvice(rx.oralHygieneAdvice);
    setFollowUpDate(rx.followUpDate);
    setAdditionalAdvice(rx.additionalAdvice);
    reqIdRef.current = generateRequestId();
    setShowEditor(true);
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
    setTreatmentItems((prev) => prev.filter((r) => r.id !== rowId));
  };

  const cleanedTreatmentItemsForSave = (): PrescriptionTreatmentItem[] =>
    treatmentItems
      .filter((t) => t.treatmentName.trim().length > 0)
      .map((t) => ({
        id: t.id || generateId('TRXI'),
        treatmentId: t.treatmentId || '',
        treatmentName: t.treatmentName.trim(),
        toothNumbers: Array.isArray(t.toothNumbers)
          ? Array.from(new Set(t.toothNumbers.map((n) => n.trim()).filter(Boolean)))
          : [],
        description:
          t.description.trim() || generateTreatmentDescription(t.treatmentName, t.toothNumbers),
        charges: Number.isFinite(Number(t.charges)) ? Math.max(0, Number(t.charges)) : 0,
        status: normalizeTreatmentStatus(t.status),
        notes: t.notes.trim(),
      }));

  const handleToggleIncludePostOp = (include: boolean) => {
    setIncludePostOpInRx(include);
    setPostOpInstructions((prev) =>
      prev.map((g) => ({
        ...g,
        excludedFromPrescription: include ? undefined : true,
      }))
    );
  };

  const cleanedPostOpForSave = (): PrescriptionPostOpGroup[] => {
    const withItems = postOpInstructions
      .map((g) => {
        const items = ensureGroupItems(g)
          .map((it) => ({
            ...it,
            heading: (it.heading || '').trim(),
            text: (it.text || '').trim(),
          }))
          .filter((it) => it.text.length > 0);
        const finalInstructions = buildInstructionStringsFromItems(items);
        return {
          ...g,
          treatmentLabel: g.treatmentLabel.trim() || g.category,
          items,
          instructions: finalInstructions,
          excludedFromPrescription: includePostOpInRx ? undefined : true,
        };
      })
      .filter((g) => g.items.length > 0);

    // Protect Google Sheets 50,000-character cell limit: drop duplicate checklist metadata only if payload is huge
    const serializedLen = JSON.stringify(withItems).length;
    if (serializedLen > 45000) {
      return withItems.map(({ items: _omit, ...rest }) => rest);
    }
    return withItems;
  };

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
    postAction: 'preview' | 'whatsapp' | 'email' | 'pdf'
  ): Promise<void> => {
    if (saving || submittingRef.current) return;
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
    submittingRef.current = true;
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
      } else if (postAction === 'email') {
        setShareEmailRx({ rx: savedRecord, gmailOpenState: null });
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save prescription to Google Sheets.');
    } finally {
      submittingRef.current = false;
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
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#68747C]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prescriptions by patient, Rx ID, diagnosis, or medicine..."
            className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => (showEditor ? setShowEditor(false) : startFreshEditor())}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{showEditor ? 'Close Editor' : 'New Prescription'}</span>
        </button>
      </div>

      {/* Prescription Editor */}
      {showEditor && (
        <form
          onSubmit={handleSaveSubmit}
          className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE4] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#172B3A]">
                {saveMode === 'edit' && editingSource
                  ? `Edit Prescription ${editingSource.id}`
                  : saveMode === 'version' && editingSource
                    ? `Create Version v${(editingSource.version || 1) + 1} (from ${editingSource.id})`
                    : 'Generate Clinical Prescription'}
              </h2>
              <p className="text-xs text-[#68747C] mt-0.5">
                All clinical fields are editable and saved directly to your Google Sheet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#F4F0E7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-4 py-3 text-xs text-[#9B3A3A]">
              {error}
            </div>
          )}

          {/* Patient & Appointment Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Patient <span className="text-[#B94D4D]">*</span>
              </label>
              <select
                required
                value={patientId}
                onChange={(e) => handleSelectPatient(e.target.value)}
                disabled={saveMode === 'edit'}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm disabled:bg-[#EFECE4]"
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
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Linked Appointment (optional)
              </label>
              <select
                value={appointmentId}
                onChange={(e) => handleSelectAppointment(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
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
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Prescription Date
              </label>
              <input
                type="date"
                required
                value={prescriptionDate}
                onChange={(e) => setPrescriptionDate(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {/* 1. Clinical Details (Separated Sections at Top) */}
          <div className="space-y-3 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#172B3A]">Clinical Details</h3>
                <p className="text-xs text-[#68747C]">
                  Separated, editable clinical assessment fields shown at the top of the prescription.
                </p>
              </div>
              <VoiceLanguageToggle />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Chief Complaint
                </label>
                <VoiceInputField value={chiefComplaint} onChangeValue={setChiefComplaint} multiline label="Chief complaint">
                  {(ref) => (
                    <textarea
                      ref={ref}
                      rows={2}
                      value={chiefComplaint}
                      onChange={(e) => setChiefComplaint(e.target.value)}
                      placeholder="Patient's presenting complaint (e.g., severe pain in lower left back tooth for 3 days)..."
                      className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-2 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Clinical Findings
                </label>
                <VoiceInputField value={clinicalFindings} onChangeValue={setClinicalFindings} multiline label="Clinical findings">
                  {(ref) => (
                    <textarea
                      ref={ref}
                      rows={2}
                      value={clinicalFindings}
                      onChange={(e) => setClinicalFindings(e.target.value)}
                      placeholder="Intraoral examination findings, percussion/vitality tests, radiograph observations..."
                      className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-2 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Diagnosis
                </label>
                <VoiceInputField value={diagnosis} onChangeValue={setDiagnosis} multiline label="Diagnosis">
                  {(ref) => (
                    <textarea
                      ref={ref}
                      rows={2}
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      placeholder="Working / final clinical diagnosis..."
                      className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-2 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Relevant Medical History
                </label>
                <VoiceInputField value={medicalHistory} onChangeValue={setMedicalHistory} multiline label="Medical history">
                  {(ref) => (
                    <textarea
                      ref={ref}
                      rows={2}
                      value={medicalHistory}
                      onChange={(e) => setMedicalHistory(e.target.value)}
                      placeholder="e.g., Diabetes, Hypertension, Anticoagulants, Pregnancy..."
                      className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-2 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Known Drug Allergies
                </label>
                <VoiceInputField value={knownAllergies} onChangeValue={setKnownAllergies} label="Known drug allergies">
                  {(ref) => (
                    <input
                      ref={ref}
                      type="text"
                      value={knownAllergies}
                      onChange={(e) => setKnownAllergies(e.target.value)}
                      placeholder="e.g., Penicillin, Sulfa, NSAIDs (or None reported)"
                      className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-1.5 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Investigation / X-ray Advice
                </label>
                <VoiceInputField value={investigationAdvice} onChangeValue={setInvestigationAdvice} label="Investigation advice">
                  {(ref) => (
                    <input
                      ref={ref}
                      type="text"
                      value={investigationAdvice}
                      onChange={(e) => setInvestigationAdvice(e.target.value)}
                      placeholder="e.g., IOPA #36, OPG, CBCT..."
                      className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-1.5 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>
            </div>
          </div>

          {/* 2. Detailed Dental Treatment Plan / Procedures (Tooth-Wise Billing & Status) */}
          <div className="space-y-3.5 rounded-xl border border-[#C6A46A]/30 bg-[#E8D6B3]/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <Stethoscope className="h-4 w-4 text-[#9B7B42] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-[#172B3A]">
                    Treatment Plan / Procedures
                  </h3>
                  <p className="text-xs text-[#68747C]">
                    Add one or more treatments with FDI teeth, charges, and status (Advised / Started / In Progress / Done).
                    Advised treatments do not create payment dues until started.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setTreatmentItems((prev) => [...prev, createEmptyTreatmentItem()])
                }
                className="inline-flex items-center gap-1.5 min-h-[38px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3.5 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap"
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
                  className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#EFECE4] pb-2">
                    <span className="font-mono text-xs font-bold text-[#8F6F36]">
                      Treatment {idx + 1}
                    </span>
                    {treatmentItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTreatmentRow(item.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#B94D4D] hover:bg-[#B94D4D]/12"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  {/* TOP ROW: Treatment / Procedure | Tooth Number (FDI) | Treatment Charges | Treatment Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-start">
                    <div className="sm:col-span-2 lg:col-span-5 min-w-0">
                      <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
                        Treatment / Procedure
                      </label>
                      <VoiceInputField
                        value={item.treatmentName}
                        onChangeValue={(next) => handleSelectTreatmentOption(item.id, next)}
                        label={`Treatment ${idx + 1} name`}
                      >
                        {(ref) => (
                          <input
                            ref={ref}
                            type="text"
                            list="rx-treatment-master-options"
                            value={item.treatmentName}
                            onChange={(e) => handleSelectTreatmentOption(item.id, e.target.value)}
                            placeholder="Search Treatment Master or type procedure..."
                            className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-1.5 text-sm font-medium"
                          />
                        )}
                      </VoiceInputField>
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
                            className="rounded border border-[#E5DFD3] bg-[#EFECE4] px-1.5 py-0.5 text-[10px] font-medium text-[#3C4D58] hover:border-[#C6A46A]/45 hover:bg-[#E8D6B3]/65"
                          >
                            {quick}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="lg:col-span-3 min-w-0">
                      <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
                        Tooth Number (FDI)
                      </label>
                      <FdiToothSelector
                        inlineTrigger
                        selectedTeeth={item.toothNumbers}
                        onChange={(teeth) => updateTreatmentRow(item.id, { toothNumbers: teeth })}
                        placeholder="Select FDI teeth"
                      />
                    </div>

                    <div className="lg:col-span-2 min-w-0">
                      <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
                        Treatment Charges ({currency})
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
                        className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm font-mono font-semibold"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-2 min-w-0">
                      <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
                        Treatment Status
                      </label>
                      <select
                        value={normalizeTreatmentStatus(item.status)}
                        onChange={(e) =>
                          updateTreatmentRow(item.id, {
                            status: normalizeTreatmentStatus(e.target.value),
                          })
                        }
                        className={`w-full min-h-[40px] rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${getTreatmentStatusBadgeClass(
                          item.status
                        )}`}
                      >
                        {TREATMENT_STATUS_OPTIONS.map((statusOpt) => (
                          <option
                            key={statusOpt}
                            value={statusOpt}
                            className="bg-[#FFFEFB] text-[#172B3A] font-medium"
                          >
                            {statusOpt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* BOTTOM ROW: Equal 50/50 split on desktop */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-semibold text-[#68747C]">
                          Treatment Description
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
                            className="text-[10px] font-semibold text-[#9B7B42] hover:underline whitespace-nowrap"
                          >
                            Reset Auto-Sentence
                          </button>
                        )}
                      </div>
                      <VoiceInputField
                        value={item.description}
                        onChangeValue={(next) =>
                          updateTreatmentRow(
                            item.id,
                            { description: next },
                            { isManualDescription: true }
                          )
                        }
                        multiline
                        label={`Treatment ${idx + 1} description`}
                      >
                        {(ref) => (
                          <textarea
                            ref={ref}
                            rows={2}
                            value={item.description}
                            onChange={(e) =>
                              updateTreatmentRow(
                                item.id,
                                { description: e.target.value },
                                { isManualDescription: true }
                              )
                            }
                            placeholder="e.g., Root Canal Treatment with respect to tooth 36."
                            className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-2 text-sm resize-y"
                          />
                        )}
                      </VoiceInputField>
                    </div>

                    <div className="min-w-0">
                      <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
                        Additional Notes
                      </label>
                      <VoiceInputField
                        value={item.notes}
                        onChangeValue={(next) => updateTreatmentRow(item.id, { notes: next })}
                        multiline
                        label={`Treatment ${idx + 1} notes`}
                      >
                        {(ref) => (
                          <textarea
                            ref={ref}
                            rows={2}
                            value={item.notes}
                            onChange={(e) => updateTreatmentRow(item.id, { notes: e.target.value })}
                            placeholder="Clinical observations, advice, or procedure-related notes..."
                            className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-2 text-sm resize-y"
                          />
                        )}
                      </VoiceInputField>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Live Total Treatment Charges Summary */}
            <div className="rounded-lg border border-[#C6A46A]/30 bg-[#FFFEFB] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-[#3C4D58]">
                  Procedures:{' '}
                  <strong className="text-[#172B3A]">
                    {treatmentItems.filter((t) => t.treatmentName.trim()).length}
                  </strong>
                </span>
                <span className="text-[#B98742] font-medium">
                  Advised:{' '}
                  {
                    treatmentItems.filter(
                      (t) => t.treatmentName.trim() && normalizeTreatmentStatus(t.status) === 'Advised'
                    ).length
                  }
                </span>
                <span className="text-[#9B7B42] font-medium">
                  Started:{' '}
                  {
                    treatmentItems.filter(
                      (t) => t.treatmentName.trim() && normalizeTreatmentStatus(t.status) === 'Started'
                    ).length
                  }
                </span>
                <span className="text-[#2A7D75] font-medium">
                  In Progress:{' '}
                  {
                    treatmentItems.filter(
                      (t) =>
                        t.treatmentName.trim() && normalizeTreatmentStatus(t.status) === 'In Progress'
                    ).length
                  }
                </span>
                <span className="text-[#247A63] font-medium">
                  Done:{' '}
                  {
                    treatmentItems.filter(
                      (t) => t.treatmentName.trim() && normalizeTreatmentStatus(t.status) === 'Done'
                    ).length
                  }
                </span>
              </div>
              <div className="text-sm font-bold text-[#172B3A] font-mono">
                Total Treatment Charges: {formatCurrency(totalTreatmentCharges, currency)}
              </div>
            </div>
          </div>

          {/* 3. Simplified Medicine Entry Section (4 default rows + inline autocomplete) */}
          <PrescriptionMedicinesSection medicines={medicines} onChange={setMedicines} />

          {/* 4. Advanced Post-Operative Instructions Library & Patient Advice */}
          <div className="space-y-4">
            <PostOpInstructionsEditor
              groups={postOpInstructions}
              includePostOp={includePostOpInRx}
              onToggleIncludePostOp={handleToggleIncludePostOp}
              onChangeGroups={setPostOpInstructions}
            />

            <div className="rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3.5 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Follow-up Date
                </label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Follow-up & Additional Advice
                </label>
                <VoiceInputField value={additionalAdvice} onChangeValue={setAdditionalAdvice} label="Follow-up advice">
                  {(ref) => (
                    <input
                      ref={ref}
                      type="text"
                      value={additionalAdvice}
                      onChange={(e) => setAdditionalAdvice(e.target.value)}
                      placeholder="e.g., Review in 7 days for suture removal / crown scan..."
                      className="w-full min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-1.5 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>
              </div>

              <details
                open={Boolean(postTreatmentAdvice.trim() || oralHygieneAdvice.trim())}
                className="group border-t border-[#E5DFD3] pt-2.5"
              >
                <summary className="cursor-pointer list-none inline-flex items-center gap-1.5 text-xs font-semibold text-[#9B7B42] hover:underline">
                  <span>+ Additional Notes & Oral Hygiene Advice (Optional)</span>
                </summary>
                <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                      Additional Post-Treatment Notes (Optional)
                    </label>
                    <VoiceInputField value={postTreatmentAdvice} onChangeValue={setPostTreatmentAdvice} multiline label="Additional post-treatment notes">
                      {(ref) => (
                        <textarea
                          ref={ref}
                          rows={2}
                          value={postTreatmentAdvice}
                          onChange={(e) => setPostTreatmentAdvice(e.target.value)}
                          placeholder="Optional summary notes..."
                          className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-2 text-xs"
                        />
                      )}
                    </VoiceInputField>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                      Oral Hygiene Advice (Optional)
                    </label>
                    <VoiceInputField value={oralHygieneAdvice} onChangeValue={setOralHygieneAdvice} multiline label="Oral hygiene advice">
                      {(ref) => (
                        <textarea
                          ref={ref}
                          rows={2}
                          value={oralHygieneAdvice}
                          onChange={(e) => setOralHygieneAdvice(e.target.value)}
                          placeholder="e.g., Brush twice daily with soft bristles..."
                          className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-9 py-2 text-xs"
                        />
                      )}
                    </VoiceInputField>
                  </div>
                </div>
              </details>
            </div>
          </div>

          {/* Live Medication Safety & Verification Checklist */}
          {liveSafetyWarnings.length > 0 && (
            <div className="rounded-xl border border-[#B98742]/30 bg-[#B98742]/12 p-4 space-y-2.5">
              <div className="flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 text-[#8C6328] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-[#8C6328]">
                    Prescribing Safety & Completeness Review
                  </p>
                  <p className="text-[11px] text-[#8C6328]">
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
                        ? 'border-[#B94D4D]/30 bg-[#B94D4D]/12 text-[#9B3A3A]'
                        : w.severity === 'warning'
                          ? 'border-[#B98742]/30 bg-[#B98742]/12 text-[#8C6328]'
                          : 'border-[#2A7D75]/30 bg-[#2A7D75]/12 text-[#1D665F]'
                    }`}
                  >
                    {w.severity === 'critical' ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-[#B94D4D] shrink-0 mt-0.5" />
                    ) : w.severity === 'warning' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-[#B98742] shrink-0 mt-0.5" />
                    ) : (
                      <Info className="h-3.5 w-3.5 text-[#2A7D75] shrink-0 mt-0.5" />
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

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EFECE4]">
            <div className="space-y-0.5">
              <p className="text-[11px] text-[#68747C]">
                Final prescription is issued solely under the treating dentist’s clinical judgment
                and signature.
              </p>
              {selectedPatient && !selectedPatientPhoneValidation.valid && (
                <p className="text-[11px] font-medium text-[#B98742]">
                  WhatsApp sharing disabled: {selectedPatientPhoneValidation.error}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="min-h-[42px] rounded-lg border border-[#E5DFD3] px-3.5 py-2 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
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
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
              >
                <Eye className="h-3.5 w-3.5" />
                Draft Preview
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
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
                    : selectedPatientPhoneValidation.error || 'Share prescription PDF via WhatsApp'
                }
                aria-label="Share prescription via WhatsApp"
                onClick={() => savePrescriptionAndRun('whatsapp')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg bg-[#25D366] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1EBE5D] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <WhatsAppBrandIcon className="h-4 w-4" />
                <span>WhatsApp</span>
              </button>
              <EmailShareAction
                size="md"
                label="Email"
                disabled={saving || !selectedPatient}
                title={
                  !selectedPatient
                    ? 'Select a patient first'
                    : 'Save and share prescription PDF via Email'
                }
                onClick={() => savePrescriptionAndRun('email')}
              />
              {onGenerateInvoice && (
                <button
                  type="button"
                  disabled={saving || !patientId}
                  title={!patientId ? 'Select a patient first' : 'Generate invoice from this prescription'}
                  onClick={() =>
                    onGenerateInvoice({
                      patientId,
                      appointmentId: appointmentId || undefined,
                      prescriptionId:
                        saveMode === 'edit' && editingSource ? editingSource.id : undefined,
                      treatmentItems: cleanedTreatmentItemsForSave(),
                    })
                  }
                  className="inline-flex items-center gap-1.5 min-h-[42px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>Generate Invoice</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => savePrescriptionAndRun('pdf')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3.5 py-2 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 disabled:opacity-60"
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
          <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] px-6 py-12 text-center">
            <Pill className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-[#253A4A]">
              No prescriptions generated yet
            </p>
            <p className="mt-1 text-xs text-[#68747C]">
              Create a prescription from here or directly from any Patient Profile, Appointment, or
              Treatment record.
            </p>
          </div>
        ) : (
          visiblePrescriptions.map((rx) => (
            <div
              key={rx.id}
              className="cv-auto rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#8F6F36]">{rx.id}</span>
                  <span className="font-mono text-[11px] font-semibold text-[#68747C] bg-[#F4F0E7] rounded px-1.5 py-0.5">
                    v{rx.version || 1}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-sm font-bold text-[#172B3A]">
                    {rx.patientName || rx.patientId}
                  </span>
                  <span className="text-xs font-mono text-[#68747C]">
                    {formatDisplayDate(rx.prescriptionDate)}
                  </span>
                  {rx.appointmentId && (
                    <span className="font-mono text-[11px] text-[#68747C]">
                      · Appt {rx.appointmentId}
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#3C4D58]">
                  {rx.diagnosis ? (
                    <>
                      <strong className="text-[#172B3A]">Dx:</strong> {rx.diagnosis}
                    </>
                  ) : rx.chiefComplaint ? (
                    <>
                      <strong className="text-[#172B3A]">Complaint:</strong> {rx.chiefComplaint}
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
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${getTreatmentStatusBadgeClass(
                          t.status
                        )}`}
                      >
                        <span>{t.treatmentName}</span>
                        {t.toothNumbers?.length > 0 && (
                          <span className="font-mono font-bold">#{t.toothNumbers.join(',')}</span>
                        )}
                        <span className="text-[10px] uppercase">
                          ({normalizeTreatmentStatus(t.status)})
                        </span>
                      </span>
                    ))}
                    {typeof rx.totalTreatmentCharges === 'number' && rx.totalTreatmentCharges > 0 && (
                      <span className="font-mono text-[11px] font-bold text-[#3C4D58]">
                        · {formatCurrency(rx.totalTreatmentCharges, currency)}
                      </span>
                    )}
                  </div>
                )}

                <p className="text-xs text-[#68747C]">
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
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                >
                  <Eye className="h-3.5 w-3.5 text-[#9B7B42]" />
                  Preview / Print
                </button>
                {(() => {
                  const pPhone = resolvePatientPhone(rx);
                  const valid = validatePatientWhatsAppPhone(pPhone);
                  return (
                    <>
                      <button
                        type="button"
                        disabled={!valid.valid}
                        title={
                          valid.valid
                            ? `Share prescription PDF via WhatsApp (${valid.e164})`
                            : valid.error || 'Patient phone number required'
                        }
                        aria-label={
                          valid.valid
                            ? `Share prescription via WhatsApp (${valid.e164})`
                            : 'WhatsApp unavailable: patient phone required'
                        }
                        onClick={() => setShareRx({ ...rx, patientPhone: pPhone })}
                        className="inline-flex items-center justify-center h-9 w-9 min-h-[38px] min-w-[38px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg bg-[#25D366] text-white hover:bg-[#1EBE5D] disabled:bg-[#F4F0E7] disabled:text-[#7A858C] disabled:border disabled:border-[#E5DFD3] disabled:cursor-not-allowed transition-colors"
                      >
                        <WhatsAppBrandIcon className="h-4 w-4" />
                      </button>
                      <EmailShareAction
                        iconOnly
                        title="Send prescription by Email (downloads PDF & opens Gmail)"
                        onClick={() => {
                          const subject = buildPrescriptionEmailSubject(dataset.settings);
                          const body = buildPrescriptionEmailBody({
                            clinic: dataset.settings,
                            patientName: rx.patientName,
                            prescriptionDate: rx.prescriptionDate,
                            doctorName: rx.doctorName || dataset.settings.ownerName,
                          });
                          const gmailUrl = buildGmailComposeUrl({
                            to: resolvePatientEmail(rx),
                            subject,
                            body,
                          });
                          const opened = openGmailComposeTab(gmailUrl);
                          setShareEmailRx({
                            rx,
                            gmailOpenState: opened ? 'opened' : 'blocked',
                          });
                        }}
                      />
                    </>
                  );
                })()}
                {onGenerateInvoice && (
                  <button
                    type="button"
                    onClick={() =>
                      onGenerateInvoice({
                        patientId: rx.patientId,
                        appointmentId: rx.appointmentId || undefined,
                        prescriptionId: rx.id,
                        treatmentItems: rx.treatmentItems || [],
                      })
                    }
                    className="inline-flex items-center gap-1.5 min-h-[38px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>Generate Invoice</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void loadPdfGenerator().then((m) =>
                      m.downloadPrescriptionPdf(rx, dataset.settings)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-1.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => openExistingInEditor(rx, 'edit')}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => openExistingInEditor(rx, 'version')}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3C]/45 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Prescription A4 Preview"
        >
          <div className="w-full max-w-4xl bg-[#FFFEFB] rounded-2xl shadow-2xl border border-[#E5DFD3] overflow-hidden my-auto">
            {/* Modal Toolbar (hidden in print) */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] bg-[#EFECE4] px-4 sm:px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#172B3A]">
                  A4 Prescription Preview · {previewRx.id} (v{previewRx.version || 1})
                </h3>
                <p className="text-xs text-[#68747C]">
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
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-1.5 text-xs font-semibold text-[#253A4A] hover:bg-[#F4F0E7]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Rx
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-1.5 text-xs font-semibold text-[#253A4A] hover:bg-[#F4F0E7]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print A4
                </button>
                {(() => {
                  const isUnsavedDraft = previewRx.id === 'DRAFT-PREVIEW';
                  const pPhone = resolvePatientPhone(previewRx);
                  const valid = validatePatientWhatsAppPhone(pPhone);
                  return (
                    <>
                      <button
                        type="button"
                        disabled={isUnsavedDraft || !valid.valid}
                        title={
                          isUnsavedDraft
                            ? 'Save the prescription first before sharing via WhatsApp'
                            : valid.valid
                              ? `Share prescription PDF via WhatsApp (${valid.e164})`
                              : valid.error || 'Patient phone number required'
                        }
                        aria-label="Share prescription via WhatsApp"
                        onClick={() => setShareRx({ ...previewRx, patientPhone: pPhone })}
                        className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1EBE5D] disabled:bg-[#EAE4D6] disabled:text-[#68747C] disabled:cursor-not-allowed"
                      >
                        <WhatsAppBrandIcon className="h-4 w-4" />
                        <span>
                          {isUnsavedDraft
                            ? 'Save to Share'
                            : valid.valid
                              ? 'WhatsApp'
                              : 'No Phone'}
                        </span>
                      </button>
                      <EmailShareAction
                        label="Email"
                        disabled={isUnsavedDraft}
                        title={
                          isUnsavedDraft
                            ? 'Save the prescription first before sharing via Email'
                            : 'Send prescription by Email (downloads PDF & opens Gmail)'
                        }
                        onClick={() => {
                          const subject = buildPrescriptionEmailSubject(dataset.settings);
                          const body = buildPrescriptionEmailBody({
                            clinic: dataset.settings,
                            patientName: previewRx.patientName,
                            prescriptionDate: previewRx.prescriptionDate,
                            doctorName: previewRx.doctorName || dataset.settings.ownerName,
                          });
                          const gmailUrl = buildGmailComposeUrl({
                            to: resolvePatientEmail(previewRx),
                            subject,
                            body,
                          });
                          const opened = openGmailComposeTab(gmailUrl);
                          setShareEmailRx({
                            rx: previewRx,
                            gmailOpenState: opened ? 'opened' : 'blocked',
                          });
                        }}
                      />
                    </>
                  );
                })()}
                {onGenerateInvoice && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewRx;
                      setPreviewRx(null);
                      onGenerateInvoice({
                        patientId: target.patientId,
                        appointmentId: target.appointmentId || undefined,
                        prescriptionId:
                          target.id !== 'DRAFT-PREVIEW' ? target.id : undefined,
                        treatmentItems: target.treatmentItems || [],
                      });
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3.5 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>Generate Invoice</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void loadPdfGenerator().then((m) =>
                      m.downloadPrescriptionPdf(previewRx, dataset.settings)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3.5 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewRx(null)}
                  className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg p-1.5 text-[#68747C] hover:bg-[#EAE4D6]"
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

                    {Array.isArray(previewRx.treatmentItems) && previewRx.treatmentItems.length > 0 ? (() => {
                      const hasAnyTeeth = previewRx.treatmentItems.some(
                        (t) => Array.isArray(t.toothNumbers) && t.toothNumbers.length > 0
                      );
                      const hasAnyNotes = previewRx.treatmentItems.some(
                        (t) => typeof t.notes === 'string' && t.notes.trim().length > 0
                      );
                      return (
                        <div className="overflow-x-auto border border-slate-200 rounded-lg">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-teal-50/70 text-teal-900 border-b border-teal-200">
                              <tr>
                                <th className="py-2 px-2.5">Treatment / Procedure</th>
                                {hasAnyTeeth && (
                                  <th className="py-2 px-2.5 whitespace-nowrap">Tooth Number (FDI)</th>
                                )}
                                <th className="py-2 px-2.5 whitespace-nowrap">Charges</th>
                                <th className="py-2 px-2.5 whitespace-nowrap">Status</th>
                                {hasAnyNotes && <th className="py-2 px-2.5">Additional Notes</th>}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {previewRx.treatmentItems.map((item, idx) => (
                                <tr key={item.id || idx}>
                                  <td className="py-2 px-2.5">
                                    <p className="font-semibold text-slate-900">{item.treatmentName}</p>
                                    {item.description?.trim() && (
                                      <p className="text-slate-600 mt-0.5">{item.description.trim()}</p>
                                    )}
                                  </td>
                                  {hasAnyTeeth && (
                                    <td className="py-2 px-2.5 font-mono font-semibold text-teal-900 whitespace-nowrap">
                                      {item.toothNumbers?.length > 0
                                        ? item.toothNumbers.join(', ')
                                        : ''}
                                    </td>
                                  )}
                                  <td className="py-2 px-2.5 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                    {formatCurrency(Number(item.charges) || 0, currency)}
                                  </td>
                                  <td className="py-2 px-2.5 whitespace-nowrap">
                                    <span
                                      className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold ${getTreatmentPreviewBadgeClass(
                                        item.status
                                      )}`}
                                    >
                                      {normalizeTreatmentStatus(item.status)}
                                    </span>
                                  </td>
                                  {hasAnyNotes && (
                                    <td className="py-2 px-2.5 text-slate-600">
                                      {item.notes?.trim() || ''}
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    })() : (
                      <div className="rounded-lg border border-slate-200 p-3 text-xs text-slate-800">
                        {previewRx.treatmentPlan}
                      </div>
                    )}

                    {/* Inline Visits & Payments Tracking (screen-only, never clutters printed A4 Rx) */}
                    {previewRx.id !== 'DRAFT-PREVIEW' &&
                      onUpdateTreatment &&
                      onRecordTreatmentPayment &&
                      (() => {
                        const dash = buildPaymentsDashboard(dataset, getTodayISO());
                        const linkedEntries = dash.treatmentLedgers.filter(
                          (l) =>
                            l.treatment.patientId === previewRx.patientId &&
                            (l.treatment.prescriptionId === previewRx.id ||
                              (previewRx.treatmentItems || []).some(
                                (it) => it.treatmentId && it.treatmentId === l.treatment.id
                              ))
                        );
                        if (linkedEntries.length === 0) return null;
                        return (
                          <div className="no-print mt-4 rounded-2xl bg-[#F7F5F0] border border-[#E5DFD3] p-4 space-y-2.5 text-[#172B3A]">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#9B7B42]">
                              Visits &amp; Payment Tracking ({linkedEntries.length})
                            </p>
                            {linkedEntries.map((entry) => (
                              <TreatmentCard
                                key={entry.treatment.id}
                                entry={entry}
                                settings={dataset.settings}
                                onUpdateTreatment={onUpdateTreatment}
                                onRecordTreatmentPayment={onRecordTreatmentPayment}
                                onGenerateInvoice={
                                  onGenerateInvoice
                                    ? (pid, aid) =>
                                        onGenerateInvoice({
                                          patientId: pid,
                                          appointmentId: aid,
                                          prescriptionId: previewRx.id,
                                        })
                                    : undefined
                                }
                              />
                            ))}
                          </div>
                        );
                      })()}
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
                            <th className="py-2 px-2.5">Food / Instructions</th>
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
                              <td className="py-2 px-2.5 font-medium text-slate-800">{m.frequency || '—'}</td>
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

                {/* 10. POST-OPERATIVE INSTRUCTIONS (Grouped Approved & Included Instructions) */}
                {((Array.isArray(previewRx.postOpInstructions) &&
                  previewRx.postOpInstructions.some(
                    (g) =>
                      g.approved &&
                      !g.excludedFromPrescription &&
                      g.instructions?.some((s) => s.trim().length > 0)
                  )) ||
                  Boolean(previewRx.postTreatmentAdvice?.trim()) ||
                  Boolean(previewRx.oralHygieneAdvice?.trim())) && (
                  <div className="space-y-3 text-xs border-t border-slate-200 pt-4">
                    <p className="text-sm font-bold tracking-wide text-slate-900 border-b-2 border-teal-600 inline-block pb-0.5">
                      POST-OPERATIVE INSTRUCTIONS
                    </p>
                    {Array.isArray(previewRx.postOpInstructions) &&
                      previewRx.postOpInstructions
                        .filter(
                          (g) =>
                            g.approved &&
                            !g.excludedFromPrescription &&
                            g.instructions?.some((s) => s.trim().length > 0)
                        )
                        .map((group) => (
                          <div
                            key={group.id}
                            className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-2"
                          >
                            <p className="text-[13px] font-bold text-teal-900">
                              {group.treatmentLabel || group.category}
                            </p>
                            <ol className="list-decimal pl-5 space-y-1.5 text-slate-700 leading-relaxed">
                              {group.instructions
                                .filter((s) => s && s.trim().length > 0)
                                .map((rawInstr, idx) => {
                                  const parsed = parsePostOpInstructionString(rawInstr);
                                  return (
                                    <li key={idx} className="print-avoid-break pl-0.5">
                                      {parsed.heading ? (
                                        <>
                                          <strong className="text-slate-900">
                                            {parsed.heading}:{' '}
                                          </strong>
                                          {parsed.text}
                                        </>
                                      ) : (
                                        parsed.text
                                      )}
                                    </li>
                                  );
                                })}
                            </ol>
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
            postOpInstructions: shareRx.postOpInstructions,
            includePostOp:
              !shareRx.postOpInstructions?.length ||
              shareRx.postOpInstructions.some((g) => !g.excludedFromPrescription),
          })}
          spreadsheetId={dataset.settings.spreadsheetId}
          generatePdfFile={() =>
            loadPdfGenerator().then((m) => m.buildPrescriptionPdfFile(shareRx, dataset.settings))
          }
        />
      )}
      {/* Email Prescription PDF Sharing Modal */}
      {shareEmailRx && (
        <EmailPdfShareModal
          open={Boolean(shareEmailRx)}
          onClose={() => setShareEmailRx(null)}
          documentKind="prescription"
          documentId={shareEmailRx.rx.id}
          documentLabel={`Prescription ${shareEmailRx.rx.id} (v${shareEmailRx.rx.version || 1})`}
          patientId={shareEmailRx.rx.patientId}
          patientName={shareEmailRx.rx.patientName}
          patientEmail={resolvePatientEmail(shareEmailRx.rx)}
          defaultSubject={buildPrescriptionEmailSubject(dataset.settings)}
          defaultMessage={buildPrescriptionEmailBody({
            clinic: dataset.settings,
            patientName: shareEmailRx.rx.patientName,
            prescriptionDate: shareEmailRx.rx.prescriptionDate,
            doctorName: shareEmailRx.rx.doctorName || dataset.settings.ownerName,
          })}
          spreadsheetId={dataset.settings.spreadsheetId}
          autoDownloadOnOpen
          initialGmailOpenState={shareEmailRx.gmailOpenState}
          generatePdfFile={() =>
            loadPdfGenerator().then((m) =>
              m.buildPrescriptionPdfFile(shareEmailRx.rx, dataset.settings)
            )
          }
        />
      )}
    </div>
  );
}
