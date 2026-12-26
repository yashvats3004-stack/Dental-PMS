import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CreditCard,
  Edit3,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  Smile,
  Stethoscope,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
const BulkPatientImportModal = lazy(() =>
  import('./BulkPatientImportModal').then((m) => ({ default: m.BulkPatientImportModal }))
);
import {
  BulkWhatsAppQueueModal,
  WhatsAppQuotaExceededModal,
  WhatsAppSafetyNoticeModal,
} from './BulkWhatsAppModal';
import { LoadMoreBar } from './LoadMoreBar';
import { ChiefComplaintSelector, MedicalHistorySelector } from './MedicalHistorySelector';
import { PatientCommGroup } from './WhatsAppAction';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { buildAppointmentSmsMessage } from '../lib/communication';
import { pmsApi } from '../lib/apiClient';
import {
  buildPaymentsDashboard,
  getPaymentsForInvoice,
  roundMoney,
} from '../lib/treatmentLedger';
import {
  type PendingWhatsAppRecipient,
  acknowledgeSafetyToday,
  computeDailyQuotaSnapshot,
  getClinicDateISO,
  getPendingQueueStorageKey,
  getQuotaStorageKey,
  hasAcknowledgedSafetyToday,
  isPatientWhatsAppOptedOut,
  mergeQuotaLogs,
  readLocalQuotaLog,
  readPendingQueue,
  resolveClinicTimeZone,
  setPatientOptOutInNotes,
  writeLocalQuotaLog,
  writePendingQueue,
} from '../lib/whatsappBulkQuota';
import {
  buildAppointmentConfirmationMessage,
  formatCurrency,
  formatDisplayDate,
  generateId,
  generateNextPatientId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type {
  ClinicDataset,
  Gender,
  PatientRecord,
  PatientType,
  WhatsAppMessageType,
  WhatsAppQuotaLogRecord,
  WhatsAppSendStatus,
} from '../types/pms';

interface PatientsViewProps {
  dataset: ClinicDataset;
  initialSelectedPatientId?: string | null;
  onClearInitialPatientId?: () => void;
  onCreatePatient: (patient: PatientRecord, requestId: string) => Promise<void>;
  onUpdatePatient: (
    updated: PatientRecord,
    previous: PatientRecord,
    summary: string
  ) => Promise<void>;
  onDeletePatient?: (patient: PatientRecord) => Promise<void>;
  onOpenDentalChart: (patientId: string) => void;
  onBookForPatient: (patientId: string) => void;
  onGeneratePrescription: (patientId: string) => void;
  onOpenPrescription?: (prescriptionId: string) => void;
  onGenerateInvoice: (patientId: string) => void;
  onRefreshDataset?: () => Promise<void>;
}

export function PatientsView({
  dataset,
  initialSelectedPatientId = null,
  onClearInitialPatientId,
  onCreatePatient,
  onUpdatePatient,
  onDeletePatient,
  onOpenDentalChart,
  onBookForPatient,
  onGeneratePrescription,
  onOpenPrescription,
  onGenerateInvoice,
  onRefreshDataset,
}: PatientsViewProps) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [typeFilter, setTypeFilter] = useState<'All' | PatientType>('All');
  const [visibleCount, setVisibleCount] = useState(35);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    initialSelectedPatientId || null
  );

  useEffect(() => {
    if (!initialSelectedPatientId) return;
    setSelectedPatientId(initialSelectedPatientId);
    setShowAddForm(false);
    onClearInitialPatientId?.();
  }, [initialSelectedPatientId, onClearInitialPatientId]);

  // Add patient state (only Patient Name is required; all other fields are optional)
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [phone, setPhone] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [referralSource, setReferralSource] = useState('');
  const [patientType, setPatientType] = useState<PatientType>('New');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const addSubmittingRef = useRef(false);
  const addReqIdRef = useRef<string>(generateRequestId());

  // Edit / Delete state
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmEditOpen, setConfirmEditOpen] = useState(false);
  const [deleteTargetPatient, setDeleteTargetPatient] = useState<PatientRecord | null>(null);
  const [deletingPatient, setDeletingPatient] = useState(false);

  const currency = dataset.settings.currencySymbol || '₹';
  const clinicId = dataset.settings.clinicId || dataset.settings.spreadsheetId || 'default';
  const clinicTimeZone = resolveClinicTimeZone(dataset.settings.timeZone);

  // Bulk Patient Import modal
  const [showBulkImport, setShowBulkImport] = useState(false);

  // Bulk WhatsApp Quota & Safety state (persistent local + Google Sheets + cross-tab sync)
  const [localQuotaLog, setLocalQuotaLog] = useState<WhatsAppQuotaLogRecord[]>(() =>
    readLocalQuotaLog(clinicId)
  );
  const [pendingQueue, setPendingQueue] = useState<PendingWhatsAppRecipient[]>(() =>
    readPendingQueue(clinicId)
  );
  const [clockTick, setClockTick] = useState(0);
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);
  const [quotaExceededOpen, setQuotaExceededOpen] = useState(false);
  const [bulkQueueType, setBulkQueueType] = useState<WhatsAppMessageType | null>(null);
  const [pendingQueueTypeAfterSafety, setPendingQueueTypeAfterSafety] =
    useState<WhatsAppMessageType | null>(null);

  // Re-sync local quota log & pending queue across browser tabs and clinic switches
  useEffect(() => {
    setLocalQuotaLog(readLocalQuotaLog(clinicId));
    setPendingQueue(readPendingQueue(clinicId));
  }, [clinicId]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === getQuotaStorageKey(clinicId)) {
        setLocalQuotaLog(readLocalQuotaLog(clinicId));
      } else if (e.key === getPendingQueueStorageKey(clinicId)) {
        setPendingQueue(readPendingQueue(clinicId));
      }
    };
    window.addEventListener('storage', onStorage);
    // Check for 12:00 AM clinic-timezone rollover once per minute
    const timer = window.setInterval(() => setClockTick((t) => t + 1), 60000);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearInterval(timer);
    };
  }, [clinicId]);

  const mergedQuotaLog = useMemo(
    () => mergeQuotaLogs(dataset.whatsappQuotaLog || [], localQuotaLog),
    [dataset.whatsappQuotaLog, localQuotaLog]
  );

  // Persist merged view back to localStorage so server updates also stay cached locally
  useEffect(() => {
    if (mergedQuotaLog.length > 0) {
      writeLocalQuotaLog(clinicId, mergedQuotaLog);
    }
  }, [clinicId, mergedQuotaLog]);

  const clinicDateISO = useMemo(
    () => getClinicDateISO(clinicTimeZone, new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clinicTimeZone, clockTick]
  );

  const quotaSnapshot = useMemo(
    () =>
      computeDailyQuotaSnapshot({
        entries: mergedQuotaLog,
        clinicId,
        date: clinicDateISO,
        timeZone: clinicTimeZone,
      }),
    [mergedQuotaLog, clinicId, clinicDateISO, clinicTimeZone]
  );

  const todayQuotaLogs = useMemo(
    () => mergedQuotaLog.filter((entry) => entry.date === clinicDateISO),
    [mergedQuotaLog, clinicDateISO]
  );

  const handleOpenBulkWhatsApp = (messageType: WhatsAppMessageType) => {
    // Re-read localStorage immediately before opening to defeat stale tabs
    const freshLocal = readLocalQuotaLog(clinicId);
    const freshMerged = mergeQuotaLogs(dataset.whatsappQuotaLog || [], freshLocal);
    setLocalQuotaLog(freshLocal);
    const freshSnapshot = computeDailyQuotaSnapshot({
      entries: freshMerged,
      clinicId,
      date: getClinicDateISO(clinicTimeZone, new Date()),
      timeZone: clinicTimeZone,
    });
    if (freshSnapshot.remaining <= 0) {
      setQuotaExceededOpen(true);
      return;
    }
    if (!hasAcknowledgedSafetyToday(clinicId, freshSnapshot.date)) {
      setPendingQueueTypeAfterSafety(messageType);
      setSafetyModalOpen(true);
      return;
    }
    setBulkQueueType(messageType);
  };

  const handleSafetyNoticeContinue = () => {
    const today = getClinicDateISO(clinicTimeZone, new Date());
    acknowledgeSafetyToday(clinicId, today);
    setSafetyModalOpen(false);
    if (pendingQueueTypeAfterSafety) {
      if (quotaSnapshot.remaining <= 0) {
        setQuotaExceededOpen(true);
      } else {
        setBulkQueueType(pendingQueueTypeAfterSafety);
      }
      setPendingQueueTypeAfterSafety(null);
    }
  };

  const handleRecordWhatsAppAttempt = async (params: {
    patientId: string;
    patientName: string;
    patientPhone: string;
    messageType: WhatsAppMessageType;
    status: WhatsAppSendStatus;
    attemptKey: string;
  }): Promise<{ ok: boolean; quotaExceeded?: boolean; error?: string }> => {
    try {
      const res = await pmsApi.logWhatsAppQuotaAttempt({
        spreadsheetId: dataset.settings.spreadsheetId,
        clinicId,
        patientId: params.patientId,
        patientName: params.patientName,
        patientPhone: params.patientPhone,
        messageType: params.messageType,
        status: params.status,
        attemptKey: params.attemptKey,
        timeZone: clinicTimeZone,
      });

      if (res.entry) {
        const nextMerged = mergeQuotaLogs(localQuotaLog, [res.entry]);
        setLocalQuotaLog(nextMerged);
        writeLocalQuotaLog(clinicId, nextMerged);
      }
      if (onRefreshDataset) {
        onRefreshDataset().catch(() => {});
      }
      return { ok: true };
    } catch (err: any) {
      if (err?.code === 'QUOTA_EXCEEDED' || err?.status === 429) {
        setQuotaExceededOpen(true);
        return { ok: false, quotaExceeded: true, error: err?.message };
      }
      return {
        ok: false,
        error: err?.message || 'Could not record WhatsApp sending status in Google Sheets.',
      };
    }
  };

  const handleSavePendingQueue = (items: PendingWhatsAppRecipient[]) => {
    setPendingQueue(items);
    writePendingQueue(clinicId, items);
  };

  const handleTogglePatientWhatsAppOptOut = async (patient: PatientRecord) => {
    const currentlyOptedOut = isPatientWhatsAppOptedOut(patient);
    const updatedNotes = setPatientOptOutInNotes(patient.notes || '', !currentlyOptedOut);
    await onUpdatePatient(
      { ...patient, notes: updatedNotes },
      patient,
      `${!currentlyOptedOut ? 'Opted out' : 'Re-enabled'} WhatsApp bulk communications for ${patient.name}`
    );
  };

  const duplicateCandidate = useMemo(() => {
    const cleanName = name.trim().toLowerCase();
    const cleanDigits = phone.replace(/[^\d]/g, '');
    const cleanTail = cleanDigits.length >= 10 ? cleanDigits.slice(-10) : cleanDigits;
    if (!cleanName && !cleanTail) return null;
    return (
      dataset.patients.find((p) => {
        const pDigits = (p.phone || '').replace(/[^\d]/g, '');
        const pTail = pDigits.length >= 10 ? pDigits.slice(-10) : pDigits;
        if (cleanTail && pTail && cleanTail === pTail) return true;
        if (
          cleanName &&
          (p.name || '').trim().toLowerCase() === cleanName &&
          cleanTail === pTail
        ) {
          return true;
        }
        return false;
      }) || null
    );
  }, [dataset.patients, name, phone]);

  useEffect(() => {
    setVisibleCount(35);
  }, [debouncedSearch, typeFilter]);

  const sortedPatientIndex = useMemo(() => {
    return [...dataset.patients]
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .map((p) => ({
        patient: p,
        searchKey: `${p.name || ''} ${p.phone || ''} ${p.id || ''} ${p.chiefComplaint || ''} ${p.email || ''}`.toLowerCase(),
      }));
  }, [dataset.patients]);

  const filteredPatients = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return sortedPatientIndex
      .filter((entry) => {
        if (typeFilter !== 'All' && entry.patient.patientType !== typeFilter) return false;
        if (!q) return true;
        return entry.searchKey.includes(q);
      })
      .map((entry) => entry.patient);
  }, [sortedPatientIndex, debouncedSearch, typeFilter]);

  const visiblePatients = useMemo(
    () => filteredPatients.slice(0, visibleCount),
    [filteredPatients, visibleCount]
  );

  const selectedPatient = useMemo(
    () => dataset.patients.find((p) => p.id === selectedPatientId) || null,
    [dataset.patients, selectedPatientId]
  );

  const patientHistory = useMemo(() => {
    if (!selectedPatient) return null;
    const pid = selectedPatient.id;
    const appointments = dataset.appointments.filter((a) => a.patientId === pid);
    const treatments = dataset.treatments.filter((t) => t.patientId === pid);
    const prescriptions = dataset.prescriptions.filter((r) => r.patientId === pid);
    const rxTreatmentHistory = prescriptions
      .flatMap((rx) =>
        (rx.treatmentItems || [])
          .filter((item) => item.treatmentName && item.treatmentName.trim())
          .map((item) => ({
            key: `${rx.id}-${item.id}`,
            prescriptionId: rx.id,
            date: rx.prescriptionDate,
            treatmentName: item.treatmentName,
            toothNumbers: item.toothNumbers || [],
            charges: Number(item.charges) || 0,
            status: item.status || 'Advised',
            description: item.description || '',
          }))
      )
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const chartEntries = dataset.dentalChart.filter((c) => c.patientId === pid);
    const dashboard = buildPaymentsDashboard({
      patients: [selectedPatient],
      treatments,
      billing: dataset.billing.filter((b) => b.patientId === pid),
      payments: dataset.payments.filter((p) => p.patientId === pid),
    });
    const invoices = dataset.billing
      .filter((b) => b.patientId === pid)
      .sort((a, b) => `${b.billingDate} ${b.createdAt}`.localeCompare(`${a.billingDate} ${a.createdAt}`));
    const payments = dashboard.uniquePayments;
    const enrichedInvoices = invoices.map((inv) => {
      const txns = getPaymentsForInvoice(inv, payments);
      const paid = roundMoney(txns.reduce((s, p) => s + (Number(p.amount) || 0), 0));
      const balance = roundMoney(Math.max(0, inv.totalAmount - paid));
      const status: 'Paid' | 'Partial' | 'Pending' =
        balance <= 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Pending';
      return { ...inv, paid, balance, status };
    });
    const totalBilled = roundMoney(
      dashboard.items.reduce((s, item) => s + item.totalCharges, 0)
    );
    const totalPaid = dashboard.totalCollected;
    return {
      appointments,
      treatments,
      treatmentLedgerMap: dashboard.treatmentLedgerMap,
      prescriptions,
      rxTreatmentHistory,
      chartEntries,
      invoices: enrichedInvoices,
      payments,
      totalBilled,
      totalPaid,
      pending: dashboard.totalOutstanding,
    };
  }, [dataset, selectedPatient]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || addSubmittingRef.current) return;
    setFormError(null);

    if (!name.trim()) {
      setFormError('Patient Name is required.');
      return;
    }

    const trimmedAge = age.trim();
    const numericAge = trimmedAge ? Number(trimmedAge) : NaN;
    if (trimmedAge && (!Number.isFinite(numericAge) || numericAge <= 0 || numericAge > 120)) {
      setFormError('If provided, Age must be a number between 1 and 120.');
      return;
    }

    const cleanNotes = notes.trim();
    const notesWithDob =
      dob && !cleanNotes.includes(`DOB: ${dob}`)
        ? cleanNotes
          ? `DOB: ${dob} | ${cleanNotes}`
          : `DOB: ${dob}`
        : cleanNotes;

    const now = new Date().toISOString();
    const record: PatientRecord = {
      id: generateNextPatientId(dataset.patients),
      name: name.trim(),
      age: trimmedAge ? String(Math.round(numericAge)) : '',
      gender: gender || '',
      phone: phone.trim(),
      chiefComplaint: chiefComplaint.trim(),
      medicalHistory: medicalHistory.trim(),
      referralSource: referralSource.trim(),
      patientType,
      address: address.trim(),
      email: email.trim(),
      notes: notesWithDob,
      createdAt: now,
      updatedAt: now,
    };

    addSubmittingRef.current = true;
    setSaving(true);
    try {
      await onCreatePatient(record, addReqIdRef.current);
      setName('');
      setDob('');
      setAge('');
      setGender('Male');
      setPhone('');
      setChiefComplaint('');
      setMedicalHistory('');
      setAddress('');
      setEmail('');
      setNotes('');
      setReferralSource('');
      setPatientType('New');
      addReqIdRef.current = generateRequestId();
      setShowAddForm(false);
      setSelectedPatientId(record.id);
    } catch (err: any) {
      setFormError(err?.message || 'Could not save patient to Google Sheets.');
    } finally {
      addSubmittingRef.current = false;
      setSaving(false);
    }
  };

  const handleStartConfirmUpdate = () => {
    setEditError(null);
    if (!editingPatient) return;
    if (!editingPatient.name.trim()) {
      setEditError('Patient Name is required.');
      return;
    }
    const editAgeTrimmed = (editingPatient.age || '').trim();
    const numericAge = editAgeTrimmed ? Number(editAgeTrimmed) : NaN;
    if (editAgeTrimmed && (!Number.isFinite(numericAge) || numericAge <= 0 || numericAge > 120)) {
      setEditError('If provided, Age must be a number between 1 and 120.');
      return;
    }
    setConfirmEditOpen(true);
  };

  const handleConfirmUpdate = async () => {
    if (!editingPatient || !selectedPatient) return;
    setSaving(true);
    try {
      const editAgeTrimmed = (editingPatient.age || '').trim();
      await onUpdatePatient(
        {
          ...editingPatient,
          name: editingPatient.name.trim(),
          age: editAgeTrimmed ? String(Math.round(Number(editAgeTrimmed))) : '',
        },
        selectedPatient,
        `Updated patient profile for ${editingPatient.name || editingPatient.id}`
      );
      setConfirmEditOpen(false);
      setEditingPatient(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68747C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, email, or Patient ID..."
              className="w-full min-h-[42px] rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] pl-9 pr-3.5 py-2 text-sm text-[#172B3A] placeholder:text-[#68747C] focus:border-[#C6A46A]/65 focus:ring-2 focus:ring-[#C6A46A]/25"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-[#F4F0E7] p-1">
            {(['All', 'New', 'Existing'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTypeFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  typeFilter === tab
                    ? 'bg-[#FFFEFB] text-[#172B3A] shadow-xs'
                    : 'text-[#68747C] hover:text-[#172B3A]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowBulkImport(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3.5 py-2 text-sm font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Bulk Add Patients</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowAddForm((prev) => !prev);
            }}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] transition-colors whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" />
            <span>{showAddForm ? 'Close Form' : 'Add Patient'}</span>
          </button>
        </div>
      </div>

      {/* Bulk WhatsApp Daily Quota Bar */}
      <div className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-[#172B3A]">
            <MessageSquare className="h-4 w-4 text-[#247A63]" />
            <span>Bulk WhatsApp Quota</span>
          </div>
          <span className="rounded-lg bg-[#F4F0E7] px-2.5 py-1 font-mono font-semibold text-[#253A4A]">
            Daily Limit: {quotaSnapshot.dailyLimit}
          </span>
          <span className="rounded-lg bg-[#B98742]/12 border border-[#B98742]/30 px-2.5 py-1 font-mono font-semibold text-[#8C6328]">
            Used Today: {quotaSnapshot.usedToday}
          </span>
          <span
            className={`rounded-lg border px-2.5 py-1 font-mono font-semibold ${
              quotaSnapshot.remaining > 0
                ? 'bg-[#247A63]/12 border-[#247A63]/30 text-[#1D6350]'
                : 'bg-[#B94D4D]/12 border-[#B94D4D]/30 text-[#9B3A3A]'
            }`}
          >
            Remaining: {quotaSnapshot.remaining}
          </span>
          <span className="text-[11px] text-[#68747C]">
            Resets 12:00 AM ({clinicTimeZone})
            {pendingQueue.length > 0 ? ` · ${pendingQueue.length} in Pending Queue` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleOpenBulkWhatsApp('Greetings')}
            className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-[#247A63]/30 bg-[#247A63]/12 px-3 py-1.5 text-xs font-semibold text-[#1D6350] hover:bg-[#247A63]/18 whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Send Greetings</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenBulkWhatsApp('Updates')}
            className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-1.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Send Updates</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPendingQueueTypeAfterSafety(null);
              setSafetyModalOpen(true);
            }}
            className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1.5 text-xs font-medium text-[#68747C] hover:bg-[#EFECE4] whitespace-nowrap"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-[#B98742]" />
            <span>Safety Notice</span>
          </button>
        </div>
      </div>

      {/* Add Patient Form — Patient Name, Age, Gender clearly visible & required */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#EFECE4] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#172B3A]">Register New Patient</h2>
              <p className="text-xs text-[#68747C]">
                Only Patient Name is required. All other fields are optional and can be added later.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#F4F0E7] hover:text-[#68747C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3.5 py-2.5 text-xs text-[#9B3A3A]">
              {formError}
            </div>
          )}

          {duplicateCandidate && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#B98742]/30 bg-[#B98742]/12 px-3.5 py-2.5 text-xs text-[#8C6328]">
              <span>
                Possible existing patient found:{' '}
                <strong>{duplicateCandidate.name}</strong> ({duplicateCandidate.id}
                {duplicateCandidate.phone ? ` · ${duplicateCandidate.phone}` : ''})
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setSelectedPatientId(duplicateCandidate.id);
                }}
                className="font-semibold text-[#8F6F36] underline"
              >
                Open existing profile
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="add-patient-name"
                className="block text-xs font-semibold text-[#3C4D58] mb-1"
              >
                Patient Name <span className="text-[#B94D4D]">*</span>
              </label>
              <VoiceInputField value={name} onChangeValue={setName} label="Patient name">
                {(ref) => (
                  <input
                    ref={ref}
                    id="add-patient-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter patient full name"
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3.5 pr-9 py-2 text-sm text-[#172B3A] focus:border-[#C6A46A]/65 focus:ring-2 focus:ring-[#C6A46A]/25"
                  />
                )}
              </VoiceInputField>
            </div>

            <div>
              <label
                htmlFor="add-patient-age"
                className="block text-xs font-semibold text-[#3C4D58] mb-1"
              >
                Age (Optional)
              </label>
              <VoiceInputField value={age} onChangeValue={setAge} mode="age" label="Patient age">
                {(ref) => (
                  <input
                    ref={ref}
                    id="add-patient-age"
                    type="number"
                    min={1}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g., 32"
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3.5 pr-9 py-2 text-sm font-mono text-[#172B3A] focus:border-[#C6A46A]/65 focus:ring-2 focus:ring-[#C6A46A]/25"
                  />
                )}
              </VoiceInputField>
            </div>

            <div>
              <label
                htmlFor="add-patient-dob"
                className="block text-xs font-semibold text-[#3C4D58] mb-1"
              >
                Date of Birth (Optional)
              </label>
              <input
                id="add-patient-dob"
                type="date"
                max={getTodayISO()}
                value={dob}
                onChange={(e) => {
                  const nextDob = e.target.value;
                  setDob(nextDob);
                  if (nextDob) {
                    const birth = new Date(nextDob);
                    if (!Number.isNaN(birth.getTime())) {
                      const today = new Date();
                      let calc = today.getFullYear() - birth.getFullYear();
                      const mDiff = today.getMonth() - birth.getMonth();
                      if (mDiff < 0 || (mDiff === 0 && today.getDate() < birth.getDate())) {
                        calc -= 1;
                      }
                      if (calc >= 1 && calc <= 120) {
                        setAge(String(calc));
                      }
                    }
                  }
                }}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm font-mono text-[#172B3A] focus:border-[#C6A46A]/65 focus:ring-2 focus:ring-[#C6A46A]/25"
              />
            </div>

            <div>
              <label
                htmlFor="add-patient-gender"
                className="block text-xs font-semibold text-[#3C4D58] mb-1"
              >
                Gender (Optional)
              </label>
              <select
                id="add-patient-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm text-[#172B3A]"
              >
                <option value="">Not specified</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Phone Number (Optional)
              </label>
              <VoiceInputField value={phone} onChangeValue={setPhone} mode="phone" label="Phone number">
                {(ref) => (
                  <input
                    ref={ref}
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g., +91 9876543210"
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3.5 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Email (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@example.com"
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Patient Type
              </label>
              <select
                value={patientType}
                onChange={(e) => setPatientType(e.target.value as PatientType)}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
              >
                <option value="New">New</option>
                <option value="Existing">Existing</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Referral Source (Optional)
              </label>
              <VoiceInputField value={referralSource} onChangeValue={setReferralSource} label="Referral source">
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={referralSource}
                    onChange={(e) => setReferralSource(e.target.value)}
                    placeholder="Walk-in, Google Maps, Friend"
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3.5 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                Chief Complaint (Optional)
              </label>
              <ChiefComplaintSelector value={chiefComplaint} onChange={setChiefComplaint} />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <MedicalHistorySelector
                value={medicalHistory}
                onChange={setMedicalHistory}
                defaultExpanded={false}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Address (Optional)
              </label>
              <VoiceInputField value={address} onChangeValue={setAddress} label="Patient address">
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Residential area / street / city"
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3.5 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-[#3C4D58]">
                  Additional Notes (Optional)
                </label>
                <VoiceLanguageToggle />
              </div>
              <VoiceInputField value={notes} onChangeValue={setNotes} label="Additional notes">
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Preferred timings, dental anxiety note, etc."
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3.5 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[40px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-4 py-2 text-sm font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
            >
              {saving ? 'Saving to Google Sheets...' : 'Save Patient'}
            </button>
          </div>
        </form>
      )}

      {/* Patients List (Mobile Cards + Desktop Table) & Selected Profile Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`${
            selectedPatient ? 'lg:col-span-7' : 'lg:col-span-12'
          } rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden`}
        >
          <div className="flex items-center justify-between border-b border-[#E5DFD3] px-5 py-3.5">
            <p className="text-xs font-semibold text-[#68747C] tabular-nums">
              Showing {filteredPatients.length} of {dataset.patients.length} patients
            </p>
          </div>

          {filteredPatients.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[#253A4A]">No matching patients found</p>
              <p className="mt-1 text-xs text-[#68747C]">
                Register a patient or book an appointment to create a patient record.
              </p>
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First Patient
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Patient Cards (< md) */}
              <div className="md:hidden divide-y divide-[#EFECE4]">
                {visiblePatients.map((p) => {
                  const isSelected = selectedPatientId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPatientId(p.id)}
                      className={`cv-auto p-4 space-y-3 transition-colors ${
                        isSelected ? 'bg-[#E8D6B3]/40' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#172B3A] truncate">
                            {p.name || 'Unnamed Patient'}
                          </p>
                          <p className="text-xs font-mono text-[#68747C]">
                            {p.id}
                            {p.age ? ` · ${p.age}y` : ''}
                            {p.gender ? ` · ${p.gender}` : ''} · {p.patientType}
                          </p>
                        </div>
                        <span className="text-xs font-mono text-[#3C4D58] shrink-0">
                          {p.phone || 'No phone'}
                        </span>
                      </div>

                      {p.chiefComplaint && (
                        <p className="text-xs text-[#68747C]">{p.chiefComplaint}</p>
                      )}

                      <div
                        className="flex flex-wrap items-center gap-2 pt-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onBookForPatient(p.id)}
                          className="min-h-[40px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3 py-1.5 text-xs font-semibold text-[#FFFEFB]"
                        >
                          Book
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDentalChart(p.id)}
                          className="min-h-[40px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58]"
                        >
                          Chart
                        </button>
                        <button
                          type="button"
                          onClick={() => onGeneratePrescription(p.id)}
                          className="min-h-[40px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58]"
                        >
                          Rx
                        </button>
                        <PatientCommGroup
                          phone={p.phone}
                          whatsappMessage={buildAppointmentConfirmationMessage({
                            clinic: dataset.settings,
                            patientName: p.name,
                            date: getTodayISO(),
                            time: dataset.settings.openingTime || '10:00',
                            doctorName: dataset.settings.ownerName,
                            purpose: p.chiefComplaint || 'Dental Consultation',
                          })}
                          smsMessage={buildAppointmentSmsMessage({
                            clinic: dataset.settings,
                            patientName: p.name,
                            date: getTodayISO(),
                            time: dataset.settings.openingTime || '10:00',
                            doctorName: dataset.settings.ownerName,
                          })}
                          whatsappTooltip="Send message on WhatsApp"
                          callTooltip="Call patient"
                          smsTooltip="Send SMS to patient"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E5DFD3] bg-[#EFECE4] text-xs font-semibold text-[#68747C]">
                    <tr>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Chief Complaint</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {visiblePatients.map((p) => {
                      const isSelected = selectedPatientId === p.id;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedPatientId(p.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#E8D6B3]/40' : 'hover:bg-[#EFECE4]'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#172B3A]">
                              {p.name || 'Unnamed Patient'}
                            </p>
                            <p className="text-xs text-[#68747C] font-mono">
                              {p.id}
                              {p.age ? ` · ${p.age}y` : ''}
                              {p.gender ? ` · ${p.gender}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[#3C4D58] tabular-nums whitespace-nowrap">
                            {p.phone || '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#3C4D58] max-w-[200px] truncate">
                            {p.chiefComplaint || '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#68747C] whitespace-nowrap">
                            {p.patientType}
                          </td>
                          <td
                            className="px-4 py-3 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenDentalChart(p.id)}
                                className="rounded-md border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                              >
                                Chart
                              </button>
                              <button
                                type="button"
                                onClick={() => onGeneratePrescription(p.id)}
                                className="rounded-md border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                              >
                                Rx
                              </button>
                              <button
                                type="button"
                                onClick={() => onBookForPatient(p.id)}
                                className="rounded-md border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-2.5 py-1 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                              >
                                Book
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="p-3 border-t border-[#EFECE4]">
                <LoadMoreBar
                  shownCount={visiblePatients.length}
                  totalCount={filteredPatients.length}
                  pageSize={35}
                  itemLabel="patients"
                  onShowMore={() => setVisibleCount((c) => c + 35)}
                  onShowAll={() => setVisibleCount(filteredPatients.length)}
                />
              </div>
            </>
          )}
        </div>

        {/* Selected Patient Profile & History Panel */}
        {selectedPatient && patientHistory && (
          <aside className="lg:col-span-5 rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#EFECE4] pb-4">
              <div>
                <h3 className="text-base font-bold text-[#172B3A]">
                  {selectedPatient.name || 'Unnamed Patient'}
                </h3>
                <p className="text-xs text-[#68747C] font-mono mt-0.5">
                  {selectedPatient.id} · {selectedPatient.patientType} · Registered{' '}
                  {formatDisplayDate(selectedPatient.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditError(null);
                    setEditingPatient({ ...selectedPatient });
                  }}
                  className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#F4F0E7] hover:text-[#172B3A]"
                  title="Edit patient details"
                  aria-label="Edit patient details"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                {onDeletePatient && (
                  <button
                    type="button"
                    onClick={() => setDeleteTargetPatient(selectedPatient)}
                    className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#B94D4D]/12 hover:text-[#B94D4D]"
                    title="Delete patient"
                    aria-label="Delete patient"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatientId(null);
                    setEditingPatient(null);
                  }}
                  className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#F4F0E7] hover:text-[#68747C]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {editingPatient ? (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#8F6F36]">
                  Edit Patient Record (logged to AuditLog)
                </p>
                {editError && (
                  <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3 py-2 text-xs text-[#9B3A3A]">
                    {editError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-medium text-[#68747C] mb-1">
                      Patient Name <span className="text-[#B94D4D]">*</span>
                    </label>
                    <VoiceInputField
                      value={editingPatient.name}
                      onChangeValue={(next) => setEditingPatient({ ...editingPatient, name: next })}
                      label="Patient name"
                    >
                      {(ref) => (
                        <input
                          ref={ref}
                          type="text"
                          value={editingPatient.name}
                          onChange={(e) =>
                            setEditingPatient({ ...editingPatient, name: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-1.5 text-sm"
                        />
                      )}
                    </VoiceInputField>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#68747C] mb-1">
                      Age (Optional)
                    </label>
                    <VoiceInputField
                      value={editingPatient.age}
                      onChangeValue={(next) => setEditingPatient({ ...editingPatient, age: next })}
                      mode="age"
                      label="Patient age"
                    >
                      {(ref) => (
                        <input
                          ref={ref}
                          type="number"
                          min={1}
                          max={120}
                          value={editingPatient.age}
                          onChange={(e) =>
                            setEditingPatient({ ...editingPatient, age: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-1.5 text-sm font-mono"
                        />
                      )}
                    </VoiceInputField>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#68747C] mb-1">
                      Gender (Optional)
                    </label>
                    <select
                      value={editingPatient.gender}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, gender: e.target.value as Gender })
                      }
                      className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm"
                    >
                      <option value="">Not specified</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#68747C] mb-1">Phone</label>
                    <VoiceInputField
                      value={editingPatient.phone}
                      onChangeValue={(next) => setEditingPatient({ ...editingPatient, phone: next })}
                      mode="phone"
                      label="Patient phone"
                    >
                      {(ref) => (
                        <input
                          ref={ref}
                          type="tel"
                          value={editingPatient.phone}
                          onChange={(e) =>
                            setEditingPatient({ ...editingPatient, phone: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-1.5 text-sm"
                        />
                      )}
                    </VoiceInputField>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#68747C] mb-1">Email</label>
                    <input
                      type="email"
                      value={editingPatient.email}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, email: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#DDD5C7] px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-medium text-[#68747C] mb-1.5">
                      Chief Complaint
                    </label>
                    <ChiefComplaintSelector
                      value={editingPatient.chiefComplaint}
                      onChange={(nextVal) =>
                        setEditingPatient({ ...editingPatient, chiefComplaint: nextVal })
                      }
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <MedicalHistorySelector
                      value={editingPatient.medicalHistory}
                      onChange={(nextVal) =>
                        setEditingPatient({ ...editingPatient, medicalHistory: nextVal })
                      }
                      defaultExpanded={Boolean(editingPatient.medicalHistory?.trim())}
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-medium text-[#68747C] mb-1">Address</label>
                    <VoiceInputField
                      value={editingPatient.address}
                      onChangeValue={(next) => setEditingPatient({ ...editingPatient, address: next })}
                      label="Patient address"
                    >
                      {(ref) => (
                        <input
                          ref={ref}
                          type="text"
                          value={editingPatient.address}
                          onChange={(e) =>
                            setEditingPatient({ ...editingPatient, address: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-1.5 text-sm"
                        />
                      )}
                    </VoiceInputField>
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-[#68747C]">
                        Additional Notes
                      </label>
                      <VoiceLanguageToggle />
                    </div>
                    <VoiceInputField
                      value={editingPatient.notes}
                      onChangeValue={(next) => setEditingPatient({ ...editingPatient, notes: next })}
                      label="Additional notes"
                    >
                      {(ref) => (
                        <input
                          ref={ref}
                          type="text"
                          value={editingPatient.notes}
                          onChange={(e) =>
                            setEditingPatient({ ...editingPatient, notes: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-1.5 text-sm"
                        />
                      )}
                    </VoiceInputField>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPatient(null)}
                    className="rounded-lg border border-[#E5DFD3] px-3 py-1.5 text-xs font-medium text-[#68747C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleStartConfirmUpdate}
                    className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3.5 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                  >
                    Review & Save Change
                  </button>
                </div>
              </div>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[#68747C]">Phone</dt>
                    <dd className="mt-0.5 font-mono font-medium text-[#172B3A]">
                      {selectedPatient.phone || 'Not provided'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#68747C]">Age / Gender</dt>
                    <dd className="mt-0.5 font-medium text-[#172B3A]">
                      {selectedPatient.age || '—'} · {selectedPatient.gender || '—'}
                    </dd>
                  </div>
                  {selectedPatient.email && (
                    <div className="col-span-2">
                      <dt className="text-[#68747C]">Email</dt>
                      <dd className="mt-0.5 text-[#253A4A]">{selectedPatient.email}</dd>
                    </div>
                  )}
                  {selectedPatient.address && (
                    <div className="col-span-2">
                      <dt className="text-[#68747C]">Address</dt>
                      <dd className="mt-0.5 text-[#253A4A]">{selectedPatient.address}</dd>
                    </div>
                  )}
                  <div className="col-span-2">
                    <dt className="text-[#68747C]">Chief Complaint</dt>
                    <dd className="mt-0.5 font-medium text-[#172B3A]">
                      {selectedPatient.chiefComplaint || '—'}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[#68747C]">Medical History & Allergies</dt>
                    <dd className="mt-1">
                      {!selectedPatient.medicalHistory?.trim() ? (
                        <span className="text-[#68747C]">None recorded</span>
                      ) : selectedPatient.medicalHistory.trim().toLowerCase() === 'none of the above' ? (
                        <span className="inline-flex items-center rounded-md border border-[#247A63]/30 bg-[#247A63]/12 px-2 py-0.5 text-[11px] font-semibold text-[#1D6350]">
                          None of the Above
                        </span>
                      ) : (
                        <div className="rounded-lg border border-[#B98742]/30 bg-[#B98742]/12 px-2.5 py-2 text-xs text-[#8C6328] flex items-start gap-2">
                          <AlertTriangle className="h-3.5 w-3.5 text-[#B98742] shrink-0 mt-0.5" />
                          <span className="leading-relaxed font-medium">
                            {selectedPatient.medicalHistory}
                          </span>
                        </div>
                      )}
                    </dd>
                  </div>
                  {selectedPatient.notes && (
                    <div className="col-span-2">
                      <dt className="text-[#68747C]">Additional Notes</dt>
                      <dd className="mt-0.5 text-[#3C4D58]">{selectedPatient.notes}</dd>
                    </div>
                  )}
                </dl>

                {/* Quick Patient Actions */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onBookForPatient(selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Book Appointment
                  </button>
                  <button
                    type="button"
                    onClick={() => onGeneratePrescription(selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                  >
                    <Pill className="h-3.5 w-3.5 text-[#9B7B42]" />
                    Generate Prescription
                  </button>
                  <button
                    type="button"
                    onClick={() => onGenerateInvoice(selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#2A7D75]" />
                    Generate Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDentalChart(selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                  >
                    <Smile className="h-3.5 w-3.5 text-[#9B7B42]" />
                    Dental Chart ({patientHistory.chartEntries.length})
                  </button>
                  <PatientCommGroup
                    phone={selectedPatient.phone}
                    whatsappMessage={buildAppointmentConfirmationMessage({
                      clinic: dataset.settings,
                      patientName: selectedPatient.name,
                      date: getTodayISO(),
                      time: dataset.settings.openingTime || '10:00',
                      doctorName: dataset.settings.ownerName,
                      purpose: selectedPatient.chiefComplaint || 'Dental Follow-up',
                    })}
                    smsMessage={buildAppointmentSmsMessage({
                      clinic: dataset.settings,
                      patientName: selectedPatient.name,
                      date: getTodayISO(),
                      time: dataset.settings.openingTime || '10:00',
                      doctorName: dataset.settings.ownerName,
                    })}
                    whatsappTooltip="Message patient on WhatsApp"
                    callTooltip="Call patient"
                    smsTooltip="Send SMS to patient"
                  />
                  <button
                    type="button"
                    onClick={() => handleTogglePatientWhatsAppOptOut(selectedPatient)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      isPatientWhatsAppOptedOut(selectedPatient)
                        ? 'border-[#B94D4D]/30 bg-[#B94D4D]/12 text-[#9B3A3A] hover:bg-[#B94D4D]/18'
                        : 'border-[#E5DFD3] bg-[#FFFEFB] text-[#68747C] hover:bg-[#EFECE4]'
                    }`}
                  >
                    {isPatientWhatsAppOptedOut(selectedPatient)
                      ? 'WhatsApp Opted Out (Re-enable)'
                      : 'Opt Out of Bulk WhatsApp'}
                  </button>
                </div>

                {/* Financial Summary */}
                <div className="grid grid-cols-3 gap-2 border-t border-[#EFECE4] pt-4 text-xs">
                  <div>
                    <p className="text-[#68747C]">Billed</p>
                    <p className="font-mono font-semibold text-[#172B3A] tabular-nums mt-0.5">
                      {formatCurrency(patientHistory.totalBilled, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#68747C]">Paid</p>
                    <p className="font-mono font-semibold text-[#247A63] tabular-nums mt-0.5">
                      {formatCurrency(patientHistory.totalPaid, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#68747C]">Pending</p>
                    <p className="font-mono font-semibold text-[#B98742] tabular-nums mt-0.5">
                      {formatCurrency(patientHistory.pending, currency)}
                    </p>
                  </div>
                </div>

                {/* Invoice History */}
                <div className="border-t border-[#EFECE4] pt-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#253A4A]">
                      <CreditCard className="h-3.5 w-3.5 text-[#9B7B42]" />
                      <span>Invoice History ({patientHistory.invoices.length})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onGenerateInvoice(selectedPatient.id)}
                      className="text-[11px] font-semibold text-[#9B7B42] hover:underline"
                    >
                      + Generate Invoice
                    </button>
                  </div>
                  {patientHistory.invoices.length === 0 ? (
                    <p className="text-xs text-[#68747C]">No invoices generated yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {patientHistory.invoices.map((inv) => {
                        const statusStyle =
                          inv.status === 'Paid'
                            ? 'border-[#247A63]/30 bg-[#247A63]/12 text-[#1D6350]'
                            : inv.status === 'Partial'
                              ? 'border-[#B98742]/30 bg-[#B98742]/12 text-[#8C6328]'
                              : 'border-[#B94D4D]/30 bg-[#B94D4D]/12 text-[#9B3A3A]';
                        return (
                          <div
                            key={inv.id}
                            className="rounded-lg border border-[#E5DFD3] bg-[#EFECE4] px-3 py-2 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-[#8F6F36]">
                                {inv.invoiceNumber || inv.id}
                              </span>
                              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${statusStyle}`}>
                                {inv.status}
                              </span>
                            </div>
                            <p className="text-[#3C4D58] truncate">
                              {inv.treatmentName || 'Dental Invoice'}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#68747C]">
                              <span>{formatDisplayDate(inv.billingDate)}</span>
                              <span>
                                Total: <strong className="text-[#172B3A]">{formatCurrency(inv.totalAmount, currency)}</strong>
                                {inv.balance > 0 ? ` · Due: ${formatCurrency(inv.balance, currency)}` : ''}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Detailed Treatment History (From Prescriptions & Treatment Log) */}
                <div className="border-t border-[#EFECE4] pt-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#253A4A]">
                      <Pill className="h-3.5 w-3.5 text-[#9B7B42]" />
                      <span>
                        Treatment History (
                        {patientHistory.rxTreatmentHistory.length + patientHistory.treatments.length})
                      </span>
                    </div>
                  </div>
                  {patientHistory.rxTreatmentHistory.length === 0 &&
                  patientHistory.treatments.length === 0 ? (
                    <p className="text-xs text-[#68747C]">
                      No recorded treatment plans or procedures yet.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {patientHistory.rxTreatmentHistory.map((item) => (
                        <div
                          key={item.key}
                          className="rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-2 text-xs space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-semibold text-[#172B3A]">
                                {item.treatmentName}
                              </span>
                              {item.toothNumbers.length > 0 && (
                                <span className="ml-1.5 font-mono font-bold text-[#8F6F36]">
                                  #{item.toothNumbers.join(', ')}
                                </span>
                              )}
                            </div>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                item.status === 'Done'
                                  ? 'bg-[#247A63]/18 text-[#1D6350]'
                                  : 'bg-[#B98742]/18 text-[#8C6328]'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#68747C]">
                            <span className="font-mono">
                              {formatDisplayDate(item.date)} · {formatCurrency(item.charges, currency)}
                            </span>
                            {onOpenPrescription ? (
                              <button
                                type="button"
                                onClick={() => onOpenPrescription(item.prescriptionId)}
                                className="font-mono font-semibold text-[#9B7B42] hover:text-[#8F6F36] underline"
                              >
                                Reopen {item.prescriptionId}
                              </button>
                            ) : (
                              <span className="font-mono text-[#68747C]">
                                {item.prescriptionId}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}

                      {patientHistory.treatments.map((t) => {
                        const ledgerEntry = patientHistory.treatmentLedgerMap.get(t.id);
                        return (
                          <div
                            key={t.id}
                            className="rounded-lg border border-[#EFECE4] bg-[#EFECE4] px-3 py-2 text-xs space-y-0.5"
                          >
                            <div className="flex justify-between gap-2">
                              <span className="font-semibold text-[#172B3A]">
                                {t.treatmentName}
                                {t.toothNumber ? ` (Tooth ${t.toothNumber})` : ''}
                              </span>
                              <span className="font-mono text-[#3C4D58] tabular-nums shrink-0">
                                {formatCurrency(t.totalCost, currency)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <p className="text-[#68747C]">
                                {formatDisplayDate(t.treatmentDate)}
                                {ledgerEntry ? ` · ${ledgerEntry.status}` : ''}
                                {t.details ? ` · ${t.details}` : ''}
                              </p>
                              {ledgerEntry && ledgerEntry.isBillable && (
                                <p className="font-mono tabular-nums">
                                  <span className="text-[#247A63]">
                                    Paid {formatCurrency(ledgerEntry.totalPaid, currency)}
                                  </span>
                                  {ledgerEntry.remainingBalance > 0 ? (
                                    <span className="text-[#B98742] font-semibold">
                                      {' '}
                                      · Bal {formatCurrency(ledgerEntry.remainingBalance, currency)}
                                    </span>
                                  ) : (
                                    <span className="text-[#247A63] font-semibold"> · Paid</span>
                                  )}
                                </p>
                              )}
                              {ledgerEntry && !ledgerEntry.isBillable && (
                                <span className="text-[#B98742] font-medium">No payment due</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Visits & Prescriptions Timeline */}
                <div className="border-t border-[#EFECE4] pt-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#253A4A]">
                    <Stethoscope className="h-3.5 w-3.5 text-[#9B7B42]" />
                    <span>
                      Visits & Prescriptions ({patientHistory.appointments.length} visits ·{' '}
                      {patientHistory.prescriptions.length} Rx)
                    </span>
                  </div>
                  {patientHistory.appointments.length === 0 &&
                  patientHistory.prescriptions.length === 0 ? (
                    <p className="text-xs text-[#68747C]">No visits or prescriptions yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {patientHistory.prescriptions.map((rx) => (
                        <div
                          key={rx.id}
                          className="rounded-lg border border-[#EFECE4] px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#172B3A] truncate">
                              {rx.diagnosis || rx.chiefComplaint || 'Clinical Prescription'}
                            </p>
                            <p className="text-[#68747C] font-mono text-[11px]">
                              {formatDisplayDate(rx.prescriptionDate)} · {rx.id} (v{rx.version || 1})
                            </p>
                          </div>
                          {onOpenPrescription && (
                            <button
                              type="button"
                              onClick={() => onOpenPrescription(rx.id)}
                              className="shrink-0 rounded-md border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-2.5 py-1 text-[11px] font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                            >
                              Open Rx
                            </button>
                          )}
                        </div>
                      ))}
                      {patientHistory.appointments.map((a) => {
                        const aptType =
                          (a.appointmentType || '').trim().toLowerCase() === 'tele consultation'
                            ? 'Tele Consultation'
                            : 'In Clinic';
                        const statusLabel =
                          a.status === 'Checked In' || a.status === 'Waiting'
                            ? aptType === 'Tele Consultation'
                              ? 'Ready for Tele Consultation'
                              : 'Waiting in Clinic'
                            : a.status;
                        return (
                          <div
                            key={a.id}
                            className="rounded-lg border border-[#EFECE4] px-3 py-2 text-xs"
                          >
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-[#253A4A]">
                                {a.chiefComplaint || 'Dental Visit'}
                              </span>
                              <span className="text-[#68747C] shrink-0">{statusLabel}</span>
                            </div>
                            <p className="text-[#68747C] mt-0.5 font-mono">
                              {formatDisplayDate(a.date)} · {a.id}
                              {a.totalCharges > 0
                                ? ` · ${formatCurrency(a.totalCharges, currency)}`
                                : ''}
                            </p>
                            <p className="text-[11px] font-medium text-[#142B3C] mt-0.5">
                              Type: {aptType}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      <ConfirmDialog
        open={confirmEditOpen}
        title="Update patient record in Google Sheets?"
        description="Only the modified fields for this patient row will be updated. Existing clinical history will not be overwritten, and this change will be logged in AuditLog."
        details={
          editingPatient
            ? [
                `Patient ID: ${editingPatient.id}`,
                `Name: ${editingPatient.name}`,
                `Age / Gender: ${editingPatient.age}y · ${editingPatient.gender}`,
              ]
            : undefined
        }
        confirmLabel="Confirm Update"
        busy={saving}
        onConfirm={handleConfirmUpdate}
        onCancel={() => setConfirmEditOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTargetPatient)}
        title="Delete patient record from Google Sheets?"
        description="This removes this patient row from the Patients tab and logs the deletion in AuditLog. Linked historical appointments, prescriptions, and invoices remain preserved in their own tabs for clinical audit integrity."
        details={
          deleteTargetPatient
            ? [
                `Patient ID: ${deleteTargetPatient.id}`,
                `Name: ${deleteTargetPatient.name}`,
                `Phone: ${deleteTargetPatient.phone || 'Not provided'}`,
              ]
            : undefined
        }
        confirmLabel="Delete Patient"
        tone="danger"
        busy={deletingPatient}
        onCancel={() => setDeleteTargetPatient(null)}
        onConfirm={async () => {
          if (!deleteTargetPatient || !onDeletePatient) return;
          setDeletingPatient(true);
          try {
            await onDeletePatient(deleteTargetPatient);
            if (selectedPatientId === deleteTargetPatient.id) {
              setSelectedPatientId(null);
              setEditingPatient(null);
            }
            setDeleteTargetPatient(null);
          } finally {
            setDeletingPatient(false);
          }
        }}
      />

      {/* Bulk Add Patients Modal (lazy-loaded on demand) */}
      {showBulkImport && (
        <Suspense fallback={null}>
          <BulkPatientImportModal
            open={showBulkImport}
            spreadsheetId={dataset.settings.spreadsheetId}
            existingPatients={dataset.patients}
            importHistory={dataset.bulkImportHistory || []}
            onClose={() => setShowBulkImport(false)}
            onImportComplete={async () => {
              if (onRefreshDataset) await onRefreshDataset();
            }}
          />
        </Suspense>
      )}

      {/* WhatsApp Safety Notice Popup */}
      <WhatsAppSafetyNoticeModal
        open={safetyModalOpen}
        onContinue={handleSafetyNoticeContinue}
        onCancel={() => {
          setSafetyModalOpen(false);
          setPendingQueueTypeAfterSafety(null);
        }}
      />

      {/* Daily WhatsApp Limit Reached Popup */}
      <WhatsAppQuotaExceededModal
        open={quotaExceededOpen}
        onClose={() => setQuotaExceededOpen(false)}
      />

      {/* Semi-Automatic Bulk WhatsApp Queue Modal */}
      {bulkQueueType && (
        <BulkWhatsAppQueueModal
          open={bulkQueueType !== null}
          messageType={bulkQueueType}
          settings={dataset.settings}
          patients={dataset.patients}
          quotaSnapshot={quotaSnapshot}
          todayLogs={todayQuotaLogs}
          pendingQueue={pendingQueue}
          onClose={() => setBulkQueueType(null)}
          onRecordAttempt={handleRecordWhatsAppAttempt}
          onSavePendingQueue={handleSavePendingQueue}
          onReviewSafetyNotice={() => setSafetyModalOpen(true)}
          onQuotaExceeded={() => {
            setBulkQueueType(null);
            setQuotaExceededOpen(true);
          }}
        />
      )}
    </div>
  );
}
