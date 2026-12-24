import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Edit3,
  FileText,
  Pill,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { LoadMoreBar } from './LoadMoreBar';
import { TreatmentCard } from './TreatmentCard';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  TREATMENT_STATUS_LIST,
  buildPaymentsDashboard,
  normalizeCoreTreatmentStatus,
} from '../lib/treatmentLedger';
import {
  formatCurrency,
  formatDisplayDate,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type {
  BillingRecord,
  ClinicDataset,
  FollowUpRecord,
  PaymentRecord,
  TreatmentCatalogItem,
  TreatmentRecord,
  TreatmentStatus,
} from '../types/pms';

interface TreatmentsViewProps {
  dataset: ClinicDataset;
  onCreateTreatment: (params: {
    treatment: TreatmentRecord;
    billing?: BillingRecord;
    followUp?: FollowUpRecord;
    requestId: string;
  }) => Promise<void>;
  onUpdateTreatment: (
    updated: TreatmentRecord,
    previous: TreatmentRecord,
    summary: string
  ) => Promise<void>;
  onRecordTreatmentPayment: (params: {
    payment: PaymentRecord;
    updatedTreatment?: TreatmentRecord;
    previousTreatment?: TreatmentRecord;
    requestId: string;
    auditSummary: string;
  }) => Promise<void>;
  onCreateCatalogItem: (item: TreatmentCatalogItem, requestId: string) => Promise<void>;
  onUpdateCatalogItem: (
    updated: TreatmentCatalogItem,
    previous: TreatmentCatalogItem,
    summary: string
  ) => Promise<void>;
  onDeleteCatalogItem: (item: TreatmentCatalogItem) => Promise<void>;
  onGeneratePrescription: (patientId: string, appointmentId?: string) => void;
  onGenerateInvoice: (patientId: string, appointmentId?: string, treatmentId?: string) => void;
}

export function TreatmentsView({
  dataset,
  onCreateTreatment,
  onUpdateTreatment,
  onRecordTreatmentPayment,
  onCreateCatalogItem,
  onUpdateCatalogItem,
  onDeleteCatalogItem,
  onGeneratePrescription,
  onGenerateInvoice,
}: TreatmentsViewProps) {
  const [subTab, setSubTab] = useState<'records' | 'catalog'>('records');

  // --- Patient Treatment Records State ---
  const [showAdd, setShowAdd] = useState(false);
  const [patientFilter, setPatientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TreatmentStatus>('All');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [visibleCount, setVisibleCount] = useState(35);

  const [patientId, setPatientId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [treatmentName, setTreatmentName] = useState('');
  const [toothNumber, setToothNumber] = useState('');
  const [treatmentDate, setTreatmentDate] = useState(getTodayISO());
  const [treatmentStatus, setTreatmentStatus] = useState<TreatmentStatus>('Advised');
  const [details, setDetails] = useState('');
  const [totalCost, setTotalCost] = useState('');
  const [notes, setNotes] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [alsoCreateFollowUp, setAlsoCreateFollowUp] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const reqIdRef = useRef<string>(generateRequestId());

  // --- Treatment / Service Master State ---
  const [showCatalogForm, setShowCatalogForm] = useState(false);
  const [editingCatalog, setEditingCatalog] = useState<TreatmentCatalogItem | null>(null);
  const [catName, setCatName] = useState('');
  const [catCategory, setCatCategory] = useState('General');
  const [catCharge, setCatCharge] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catActive, setCatActive] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TreatmentCatalogItem | null>(null);
  const catReqIdRef = useRef<string>(generateRequestId());

  const currency = dataset.settings.currencySymbol || '₹';

  const patientAppointments = useMemo(
    () =>
      dataset.appointments
        .filter((a) => !patientId || a.patientId === patientId)
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [dataset.appointments, patientId]
  );

  const paymentsSummary = useMemo(
    () => buildPaymentsDashboard(dataset, getTodayISO()),
    [dataset]
  );

  useEffect(() => {
    setVisibleCount(35);
  }, [debouncedSearch, patientFilter, statusFilter]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return [...dataset.treatments]
      .sort((a, b) => (b.treatmentDate || '').localeCompare(a.treatmentDate || ''))
      .filter((t) => {
        if (patientFilter && t.patientId !== patientFilter) return false;
        const st = normalizeCoreTreatmentStatus(t.status);
        if (statusFilter !== 'All' && st !== statusFilter) return false;
        if (!q) return true;
        return (
          t.treatmentName.toLowerCase().includes(q) ||
          t.patientName.toLowerCase().includes(q) ||
          t.toothNumber.toLowerCase().includes(q) ||
          t.details.toLowerCase().includes(q)
        );
      });
  }, [dataset.treatments, patientFilter, statusFilter, debouncedSearch]);

  const visibleTreatments = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  const handleSelectCatalogForRecord = (catalogId: string) => {
    setSelectedCatalogId(catalogId);
    const found = dataset.treatmentCatalog.find((c) => c.id === catalogId);
    if (found) {
      setTreatmentName(found.name);
      setTotalCost(String(found.defaultCharge));
      if (!details.trim() && found.description) {
        setDetails(found.description);
      }
    }
  };

  const handleSubmitRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || submittingRef.current) return;
    setError(null);
    const patient = dataset.patients.find((p) => p.id === patientId);
    if (!patient) {
      setError('Please select a patient.');
      return;
    }
    if (!treatmentName.trim()) {
      setError('Treatment name is required.');
      return;
    }

    const numericCost = Math.max(0, Number(totalCost) || 0);
    const now = new Date().toISOString();
    const treatmentId = generateId('TRT');

    const treatment: TreatmentRecord = {
      id: treatmentId,
      patientId: patient.id,
      patientName: patient.name,
      treatmentName: treatmentName.trim(),
      toothNumber: toothNumber.trim(),
      treatmentDate: treatmentDate || getTodayISO(),
      details: details.trim(),
      totalCost: numericCost,
      notes: notes.trim(),
      nextFollowUpDate: nextFollowUpDate || '',
      appointmentId: appointmentId || '',
      status: treatmentStatus,
      visits: [],
      createdAt: now,
      updatedAt: now,
    };

    const followUp: FollowUpRecord | undefined =
      alsoCreateFollowUp && nextFollowUpDate
        ? {
            id: generateId('FUP'),
            patientId: patient.id,
            patientName: patient.name,
            patientPhone: patient.phone,
            treatment: treatment.treatmentName,
            followUpDate: nextFollowUpDate,
            preferredTime: '10:30',
            status: 'Pending',
            notes: treatment.toothNumber ? `Tooth #${treatment.toothNumber}` : treatment.notes,
            lastRemindedAt: '',
            createdAt: now,
            updatedAt: now,
          }
        : undefined;

    submittingRef.current = true;
    setSaving(true);
    try {
      await onCreateTreatment({
        treatment,
        followUp,
        requestId: reqIdRef.current,
      });
      setSelectedCatalogId('');
      setAppointmentId('');
      setTreatmentName('');
      setToothNumber('');
      setTreatmentStatus('Advised');
      setDetails('');
      setTotalCost('');
      setNotes('');
      setNextFollowUpDate('');
      reqIdRef.current = generateRequestId();
      setShowAdd(false);
    } catch (err: any) {
      setError(err?.message || 'Could not save treatment record.');
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const openAddCatalog = () => {
    setEditingCatalog(null);
    setCatName('');
    setCatCategory('General');
    setCatCharge('');
    setCatDesc('');
    setCatActive(true);
    setCatError(null);
    catReqIdRef.current = generateRequestId();
    setShowCatalogForm(true);
  };

  const openEditCatalog = (item: TreatmentCatalogItem) => {
    setEditingCatalog(item);
    setCatName(item.name);
    setCatCategory(item.category);
    setCatCharge(String(item.defaultCharge));
    setCatDesc(item.description);
    setCatActive(item.active);
    setCatError(null);
    setShowCatalogForm(true);
  };

  const handleSaveCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || submittingRef.current) return;
    setCatError(null);
    if (!catName.trim()) {
      setCatError('Treatment Name is required.');
      return;
    }
    const charge = Math.max(0, Number(catCharge) || 0);
    const now = new Date().toISOString();

    submittingRef.current = true;
    setSaving(true);
    try {
      if (editingCatalog) {
        await onUpdateCatalogItem(
          {
            ...editingCatalog,
            name: catName.trim(),
            category: catCategory.trim() || 'General',
            defaultCharge: charge,
            description: catDesc.trim(),
            active: catActive,
            updatedAt: now,
          },
          editingCatalog,
          `Updated treatment master "${catName.trim()}" (${currency}${charge})`
        );
      } else {
        const newItem: TreatmentCatalogItem = {
          id: generateId('TCAT'),
          name: catName.trim(),
          category: catCategory.trim() || 'General',
          defaultCharge: charge,
          description: catDesc.trim(),
          active: catActive,
          createdAt: now,
          updatedAt: now,
        };
        await onCreateCatalogItem(newItem, catReqIdRef.current);
      }
      setShowCatalogForm(false);
      setEditingCatalog(null);
    } catch (err: any) {
      setCatError(err?.message || 'Could not save treatment master entry.');
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const handleConfirmDeleteCatalog = async () => {
    if (!deleteTarget || saving || submittingRef.current) return;
    submittingRef.current = true;
    setSaving(true);
    try {
      await onDeleteCatalogItem(deleteTarget);
      setDeleteTarget(null);
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation: Patient Treatment Records vs Treatment & Charge Master */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F4F0E7] p-1 self-start max-w-full">
          <button
            type="button"
            onClick={() => setSubTab('records')}
            className={`min-h-[38px] rounded-lg px-3 sm:px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'records'
                ? 'bg-[#FFFEFB] text-[#8F6F36] shadow-xs'
                : 'text-[#68747C] hover:text-[#172B3A]'
            }`}
          >
            Patient Treatment Records ({dataset.treatments.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('catalog')}
            className={`min-h-[38px] rounded-lg px-3 sm:px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'catalog'
                ? 'bg-[#FFFEFB] text-[#8F6F36] shadow-xs'
                : 'text-[#68747C] hover:text-[#172B3A]'
            }`}
          >
            Treatment & Charge Master ({dataset.treatmentCatalog.length})
          </button>
        </div>

        {subTab === 'records' ? (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowAdd((v) => !v);
            }}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{showAdd ? 'Close Form' : 'Record Treatment'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={openAddCatalog}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add Treatment Service</span>
          </button>
        )}
      </div>

      {/* TAB 1: PATIENT TREATMENT RECORDS */}
      {subTab === 'records' && (
        <>
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68747C]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search treatments, tooth #, or patient..."
                className="w-full min-h-[42px] rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <select
              value={patientFilter}
              onChange={(e) => setPatientFilter(e.target.value)}
              className="w-full sm:w-auto min-h-[42px] rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-medium text-[#3C4D58]"
            >
              <option value="">All patients</option>
              {dataset.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || 'Unnamed'} ({p.id})
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | TreatmentStatus)}
              aria-label="Filter by treatment status"
              className="w-full sm:w-auto min-h-[42px] rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-medium text-[#3C4D58]"
            >
              <option value="All">All statuses</option>
              {TREATMENT_STATUS_LIST.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {showAdd && (
            <form
              onSubmit={handleSubmitRecord}
              className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE4] pb-3">
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-[#9B7B42]" />
                  <h2 className="text-sm font-bold text-[#172B3A]">Record Clinical Treatment</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-lg p-1 text-[#68747C] hover:bg-[#F4F0E7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {error && (
                <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3 py-2 text-xs text-[#9B3A3A]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Patient <span className="text-[#B94D4D]">*</span>
                  </label>
                  <select
                    required
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
                  >
                    <option value="">Select patient...</option>
                    {dataset.patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || 'Unnamed'} ({p.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Linked Appointment (Optional)
                  </label>
                  <select
                    value={appointmentId}
                    onChange={(e) => setAppointmentId(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
                  >
                    <option value="">None / Standalone treatment</option>
                    {patientAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.id} · {formatDisplayDate(a.date)} · {a.chiefComplaint}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Select from Treatment Master (Optional)
                  </label>
                  <select
                    value={selectedCatalogId}
                    onChange={(e) => handleSelectCatalogForRecord(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
                  >
                    <option value="">Pick standard treatment to auto-fill charges...</option>
                    {dataset.treatmentCatalog
                      .filter((c) => c.active !== false)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.category}) — {formatCurrency(c.defaultCharge, currency)}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Treatment Name <span className="text-[#B94D4D]">*</span>
                  </label>
                  <VoiceInputField value={treatmentName} onChangeValue={setTreatmentName} label="Treatment name">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="text"
                        required
                        value={treatmentName}
                        onChange={(e) => setTreatmentName(e.target.value)}
                        placeholder="e.g., Root Canal Treatment"
                        className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Tooth Number (FDI)
                  </label>
                  <VoiceInputField value={toothNumber} onChangeValue={setToothNumber} label="Tooth number">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="text"
                        value={toothNumber}
                        onChange={(e) => setToothNumber(e.target.value)}
                        placeholder="e.g., 46"
                        className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm font-mono"
                      />
                    )}
                  </VoiceInputField>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Treatment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={treatmentDate}
                    onChange={(e) => setTreatmentDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Treatment Charges ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={totalCost}
                    onChange={(e) => setTotalCost(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Treatment Status
                  </label>
                  <select
                    value={treatmentStatus}
                    onChange={(e) => setTreatmentStatus(e.target.value as TreatmentStatus)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm font-semibold"
                  >
                    {TREATMENT_STATUS_LIST.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Next Follow-up Date
                  </label>
                  <input
                    type="date"
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Clinical Notes
                  </label>
                  <VoiceInputField value={notes} onChangeValue={setNotes} label="Clinical notes">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Anesthesia, post-op advice..."
                        className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-[#3C4D58]">
                      Treatment Details
                    </label>
                    <VoiceLanguageToggle />
                  </div>
                  <VoiceInputField value={details} onChangeValue={setDetails} multiline label="Treatment details">
                    {(ref) => (
                      <textarea
                        ref={ref}
                        rows={2}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        placeholder="Procedure steps, materials used, working length, shade selected..."
                        className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#3C4D58]">
                <p className="text-[#8C6328] font-medium">
                  {treatmentStatus === 'Advised'
                    ? 'Advised treatments do NOT create a payment due until started.'
                    : 'Track visits, payments, and receipts directly on the treatment card below.'}
                </p>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoCreateFollowUp}
                    onChange={(e) => setAlsoCreateFollowUp(e.target.checked)}
                    className="rounded border-[#DDD5C7] text-[#9B7B42] focus:ring-[#C6A46A]/25"
                  />
                  <span>Add to Follow-ups list automatically (when next date is set)</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-lg border border-[#E5DFD3] px-4 py-2 text-xs font-medium text-[#3C4D58]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
                >
                  {saving ? 'Saving to Google Sheets...' : 'Save Treatment'}
                </button>
              </div>
            </form>
          )}

          {/* Treatment History List (with Visits, Payments, Balances, Receipts & WhatsApp Reminder) */}
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] px-6 py-12 text-center">
                <Stethoscope className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-[#253A4A]">
                  No treatments recorded yet
                </p>
                <p className="mt-1 text-xs text-[#68747C]">
                  Record procedures with tooth numbers, status (Advised / Started / In Progress / Done), visits, and payments.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {visibleTreatments.map((t) => {
                    const entry = paymentsSummary.treatmentLedgerMap.get(t.id);
                    if (!entry) return null;
                    return (
                      <TreatmentCard
                        key={t.id}
                        entry={entry}
                        settings={dataset.settings}
                        onUpdateTreatment={onUpdateTreatment}
                        onRecordTreatmentPayment={onRecordTreatmentPayment}
                        onGeneratePrescription={onGeneratePrescription}
                        onGenerateInvoice={onGenerateInvoice}
                      />
                    );
                  })}
                </div>
                <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-3">
                  <LoadMoreBar
                    shownCount={visibleTreatments.length}
                    totalCount={filtered.length}
                    pageSize={35}
                    itemLabel="treatments"
                    onShowMore={() => setVisibleCount((c) => c + 35)}
                    onShowAll={() => setVisibleCount(filtered.length)}
                  />
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* TAB 2: TREATMENT & CHARGE MASTER */}
      {subTab === 'catalog' && (
        <div className="space-y-4">
          {showCatalogForm && (
            <form
              onSubmit={handleSaveCatalog}
              className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE4] pb-3">
                <h2 className="text-sm font-bold text-[#172B3A]">
                  {editingCatalog ? `Edit Treatment: ${editingCatalog.name}` : 'Add Treatment Service'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCatalogForm(false)}
                  className="rounded-lg p-1 text-[#68747C] hover:bg-[#F4F0E7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {catError && (
                <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3 py-2 text-xs text-[#9B3A3A]">
                  {catError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Treatment Name <span className="text-[#B94D4D]">*</span>
                  </label>
                  <VoiceInputField value={catName} onChangeValue={setCatName} label="Treatment catalog name">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="text"
                        required
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        placeholder="e.g., Zirconia Crown"
                        className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Category
                  </label>
                  <VoiceInputField value={catCategory} onChangeValue={setCatCategory} label="Treatment category">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="text"
                        value={catCategory}
                        onChange={(e) => setCatCategory(e.target.value)}
                        placeholder="Endodontics, Cosmetic..."
                        className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Default Charges ({currency}) <span className="text-[#B94D4D]">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="1"
                    value={catCharge}
                    onChange={(e) => setCatCharge(e.target.value)}
                    placeholder="1500"
                    className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div className="sm:col-span-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-[#3C4D58]">
                      Description
                    </label>
                    <VoiceLanguageToggle />
                  </div>
                  <VoiceInputField value={catDesc} onChangeValue={setCatDesc} label="Procedure description">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="text"
                        value={catDesc}
                        onChange={(e) => setCatDesc(e.target.value)}
                        placeholder="Brief clinical description"
                        className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">Status</label>
                  <select
                    value={catActive ? 'active' : 'inactive'}
                    onChange={(e) => setCatActive(e.target.value === 'active')}
                    className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCatalogForm(false)}
                  className="rounded-lg border border-[#E5DFD3] px-4 py-2 text-xs font-medium text-[#3C4D58]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingCatalog ? 'Update Service' : 'Add Service'}
                </button>
              </div>
            </form>
          )}

          <div className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden">
            {/* Mobile Catalog Cards (< md) */}
            <div className="md:hidden divide-y divide-[#EFECE4]">
              {dataset.treatmentCatalog.map((item) => (
                <div key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#172B3A] truncate">{item.name}</p>
                      <p className="text-xs text-[#68747C]">
                        {item.category} ·{' '}
                        <span
                          className={
                            item.active ? 'font-semibold text-[#247A63]' : 'text-[#68747C]'
                          }
                        >
                          {item.active ? 'Active' : 'Inactive'}
                        </span>
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#172B3A] tabular-nums shrink-0">
                      {formatCurrency(item.defaultCharge, currency)}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-xs text-[#68747C]">{item.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditCatalog(item)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3 py-1.5 text-xs font-medium text-[#B94D4D] hover:bg-[#B94D4D]/18"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5DFD3] bg-[#EFECE4] text-xs font-semibold text-[#68747C]">
                  <tr>
                    <th className="px-4 py-3">Treatment Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Default Charges</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {dataset.treatmentCatalog.map((item) => (
                    <tr key={item.id} className="hover:bg-[#EFECE4]">
                      <td className="px-4 py-3 font-semibold text-[#172B3A]">{item.name}</td>
                      <td className="px-4 py-3 text-xs text-[#68747C]">{item.category}</td>
                      <td className="px-4 py-3 text-xs text-[#68747C] max-w-xs truncate">
                        {item.description || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#172B3A] tabular-nums">
                        {formatCurrency(item.defaultCharge, currency)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            item.active ? 'font-semibold text-[#247A63]' : 'text-[#68747C]'
                          }
                        >
                          {item.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCatalog(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-2.5 py-1 text-xs font-medium text-[#B94D4D] hover:bg-[#B94D4D]/18"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete treatment service from Treatment Master?"
        description="This removes this service template from TreatmentCatalog. Past patient appointments, treatments, and invoices that already used it remain untouched."
        details={
          deleteTarget
            ? [
                `Service: ${deleteTarget.name}`,
                `Default Charge: ${formatCurrency(deleteTarget.defaultCharge, currency)}`,
              ]
            : undefined
        }
        confirmLabel="Delete Service"
        tone="danger"
        busy={saving}
        onConfirm={handleConfirmDeleteCatalog}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
