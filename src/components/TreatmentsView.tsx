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
import { useDebouncedValue } from '../hooks/useDebouncedValue';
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
  TreatmentCatalogItem,
  TreatmentRecord,
} from '../types/pms';

interface TreatmentsViewProps {
  dataset: ClinicDataset;
  onCreateTreatment: (params: {
    treatment: TreatmentRecord;
    billing?: BillingRecord;
    followUp?: FollowUpRecord;
    requestId: string;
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
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [visibleCount, setVisibleCount] = useState(35);

  const [patientId, setPatientId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [treatmentName, setTreatmentName] = useState('');
  const [toothNumber, setToothNumber] = useState('');
  const [treatmentDate, setTreatmentDate] = useState(getTodayISO());
  const [details, setDetails] = useState('');
  const [totalCost, setTotalCost] = useState('');
  const [notes, setNotes] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [alsoCreateInvoice, setAlsoCreateInvoice] = useState(true);
  const [alsoCreateFollowUp, setAlsoCreateFollowUp] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  useEffect(() => {
    setVisibleCount(35);
  }, [debouncedSearch, patientFilter]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return [...dataset.treatments]
      .sort((a, b) => (b.treatmentDate || '').localeCompare(a.treatmentDate || ''))
      .filter((t) => {
        if (patientFilter && t.patientId !== patientFilter) return false;
        if (!q) return true;
        return (
          t.treatmentName.toLowerCase().includes(q) ||
          t.patientName.toLowerCase().includes(q) ||
          t.toothNumber.toLowerCase().includes(q) ||
          t.details.toLowerCase().includes(q)
        );
      });
  }, [dataset.treatments, patientFilter, debouncedSearch]);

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
      createdAt: now,
      updatedAt: now,
    };

    const billing: BillingRecord | undefined =
      alsoCreateInvoice && numericCost > 0
        ? {
            id: generateId(dataset.settings.invoicePrefix || 'INV'),
            invoiceNumber: generateId(dataset.settings.invoicePrefix || 'INV'),
            patientId: patient.id,
            patientName: patient.name,
            patientPhone: patient.phone,
            patientAge: patient.age,
            patientGender: patient.gender,
            appointmentId: appointmentId || '',
            treatmentId,
            treatmentName: treatment.toothNumber
              ? `${treatment.treatmentName} (Tooth #${treatment.toothNumber})`
              : treatment.treatmentName,
            items: [
              {
                name: treatment.toothNumber
                  ? `${treatment.treatmentName} (Tooth #${treatment.toothNumber})`
                  : treatment.treatmentName,
                quantity: 1,
                unitPrice: numericCost,
                discount: 0,
                taxRate: 0,
                total: numericCost,
              },
            ],
            subtotal: numericCost,
            discountAmount: 0,
            taxRate: 0,
            taxAmount: 0,
            totalAmount: numericCost,
            billingDate: treatment.treatmentDate,
            notes: treatment.notes,
            createdAt: now,
            updatedAt: now,
          }
        : undefined;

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

    setSaving(true);
    try {
      await onCreateTreatment({
        treatment,
        billing,
        followUp,
        requestId: reqIdRef.current,
      });
      setSelectedCatalogId('');
      setAppointmentId('');
      setTreatmentName('');
      setToothNumber('');
      setDetails('');
      setTotalCost('');
      setNotes('');
      setNextFollowUpDate('');
      reqIdRef.current = generateRequestId();
      setShowAdd(false);
    } catch (err: any) {
      setError(err?.message || 'Could not save treatment record.');
    } finally {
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
    setCatError(null);
    if (!catName.trim()) {
      setCatError('Treatment Name is required.');
      return;
    }
    const charge = Math.max(0, Number(catCharge) || 0);
    const now = new Date().toISOString();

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
      setSaving(false);
    }
  };

  const handleConfirmDeleteCatalog = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await onDeleteCatalogItem(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation: Patient Treatment Records vs Treatment & Charge Master */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 self-start max-w-full">
          <button
            type="button"
            onClick={() => setSubTab('records')}
            className={`min-h-[38px] rounded-lg px-3 sm:px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'records'
                ? 'bg-white text-teal-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Patient Treatment Records ({dataset.treatments.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('catalog')}
            className={`min-h-[38px] rounded-lg px-3 sm:px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'catalog'
                ? 'bg-white text-teal-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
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
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{showAdd ? 'Close Form' : 'Record Treatment'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={openAddCatalog}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 whitespace-nowrap shrink-0"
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
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search treatments, tooth #, or patient..."
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <select
              value={patientFilter}
              onChange={(e) => setPatientFilter(e.target.value)}
              className="w-full sm:w-auto min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All patients</option>
              {dataset.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || 'Unnamed'} ({p.id})
                </option>
              ))}
            </select>
          </div>

          {showAdd && (
            <form
              onSubmit={handleSubmitRecord}
              className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-teal-600" />
                  <h2 className="text-sm font-bold text-slate-900">Record Clinical Treatment</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Patient <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Linked Appointment (Optional)
                  </label>
                  <select
                    value={appointmentId}
                    onChange={(e) => setAppointmentId(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select from Treatment Master (Optional)
                  </label>
                  <select
                    value={selectedCatalogId}
                    onChange={(e) => handleSelectCatalogForRecord(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Treatment Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={treatmentName}
                    onChange={(e) => setTreatmentName(e.target.value)}
                    placeholder="e.g., Root Canal Treatment"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tooth Number (FDI)
                  </label>
                  <input
                    type="text"
                    value={toothNumber}
                    onChange={(e) => setToothNumber(e.target.value)}
                    placeholder="e.g., 46"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Treatment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={treatmentDate}
                    onChange={(e) => setTreatmentDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Treatment Charges ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={totalCost}
                    onChange={(e) => setTotalCost(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Next Follow-up Date
                  </label>
                  <input
                    type="date"
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinical Notes
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Anesthesia, post-op advice..."
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Treatment Details
                  </label>
                  <textarea
                    rows={2}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Procedure steps, materials used, working length, shade selected..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoCreateInvoice}
                    onChange={(e) => setAlsoCreateInvoice(e.target.checked)}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>Create unpaid Billing invoice automatically (when cost &gt; 0)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoCreateFollowUp}
                    onChange={(e) => setAlsoCreateFollowUp(e.target.checked)}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>Add to Follow-ups list automatically (when next date is set)</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {saving ? 'Saving to Google Sheets...' : 'Save Treatment'}
                </button>
              </div>
            </form>
          )}

          {/* Treatment History List */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {filtered.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Stethoscope className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  No treatments recorded yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Record procedures with tooth numbers, charges, and follow-up dates.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Treatment Record Cards (< md) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {visibleTreatments.map((t) => (
                    <div key={t.id} className="cv-auto p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {t.treatmentName}
                          </p>
                          <p className="text-xs text-slate-600 truncate">
                            {t.patientName || t.patientId} ·{' '}
                            <span className="font-mono text-slate-500">
                              {formatDisplayDate(t.treatmentDate)}
                            </span>
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                          {formatCurrency(t.totalCost, currency)}
                        </span>
                      </div>
                      {t.toothNumber && (
                        <p className="text-xs font-mono font-semibold text-teal-700">
                          Tooth #{t.toothNumber}
                        </p>
                      )}
                      {(t.details || t.notes) && (
                        <p className="text-xs text-slate-600">
                          {t.details}
                          {t.details && t.notes ? ' · ' : ''}
                          {t.notes}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onGeneratePrescription(t.patientId, t.appointmentId)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pill className="h-3.5 w-3.5 text-teal-600" />
                          Rx
                        </button>
                        <button
                          type="button"
                          onClick={() => onGenerateInvoice(t.patientId, t.appointmentId, t.id)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <FileText className="h-3.5 w-3.5 text-sky-600" />
                          Invoice
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Patient</th>
                        <th className="px-4 py-3">Treatment & Tooth</th>
                        <th className="px-4 py-3">Details & Notes</th>
                        <th className="px-4 py-3 text-right">Charges</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleTreatments.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {formatDisplayDate(t.treatmentDate)}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {t.patientName || t.patientId}
                            </p>
                            <p className="text-xs font-mono text-slate-500">{t.patientId}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{t.treatmentName}</p>
                            {t.toothNumber && (
                              <p className="text-xs font-mono text-teal-700">
                                Tooth #{t.toothNumber}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                            <p>{t.details || '—'}</p>
                            {t.notes && <p className="text-slate-400 mt-0.5">{t.notes}</p>}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatCurrency(t.totalCost, currency)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onGeneratePrescription(t.patientId, t.appointmentId)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Pill className="h-3 w-3 text-teal-600" />
                                Rx
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onGenerateInvoice(t.patientId, t.appointmentId, t.id)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <FileText className="h-3 w-3 text-sky-600" />
                                Invoice
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="p-3 border-t border-slate-100">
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
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {editingCatalog ? `Edit Treatment: ${editingCatalog.name}` : 'Add Treatment Service'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCatalogForm(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {catError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {catError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Treatment Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="e.g., Zirconia Crown"
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={catCategory}
                    onChange={(e) => setCatCategory(e.target.value)}
                    placeholder="Endodontics, Cosmetic..."
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Default Charges ({currency}) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="1"
                    value={catCharge}
                    onChange={(e) => setCatCharge(e.target.value)}
                    placeholder="1500"
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="Brief clinical description"
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={catActive ? 'active' : 'inactive'}
                    onChange={(e) => setCatActive(e.target.value === 'active')}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingCatalog ? 'Update Service' : 'Add Service'}
                </button>
              </div>
            </form>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {/* Mobile Catalog Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {dataset.treatmentCatalog.map((item) => (
                <div key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.category} ·{' '}
                        <span
                          className={
                            item.active ? 'font-semibold text-emerald-700' : 'text-slate-400'
                          }
                        >
                          {item.active ? 'Active' : 'Inactive'}
                        </span>
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                      {formatCurrency(item.defaultCharge, currency)}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-xs text-slate-600">{item.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditCatalog(item)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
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
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Treatment Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Default Charges</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataset.treatmentCatalog.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{item.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{item.category}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                        {item.description || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(item.defaultCharge, currency)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            item.active ? 'font-semibold text-emerald-700' : 'text-slate-400'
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
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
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
