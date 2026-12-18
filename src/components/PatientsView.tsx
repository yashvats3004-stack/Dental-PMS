import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Edit3,
  FileText,
  Pill,
  Plus,
  Search,
  Smile,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { LoadMoreBar } from './LoadMoreBar';
import { CallNowAction, WhatsAppAction } from './WhatsAppAction';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  buildAppointmentConfirmationMessage,
  formatCurrency,
  formatDisplayDate,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type {
  ClinicDataset,
  Gender,
  PatientRecord,
  PatientType,
} from '../types/pms';

interface PatientsViewProps {
  dataset: ClinicDataset;
  onCreatePatient: (patient: PatientRecord, requestId: string) => Promise<void>;
  onUpdatePatient: (
    updated: PatientRecord,
    previous: PatientRecord,
    summary: string
  ) => Promise<void>;
  onOpenDentalChart: (patientId: string) => void;
  onBookForPatient: (patientId: string) => void;
  onGeneratePrescription: (patientId: string) => void;
  onOpenPrescription?: (prescriptionId: string) => void;
  onGenerateInvoice: (patientId: string) => void;
}

export function PatientsView({
  dataset,
  onCreatePatient,
  onUpdatePatient,
  onOpenDentalChart,
  onBookForPatient,
  onGeneratePrescription,
  onOpenPrescription,
  onGenerateInvoice,
}: PatientsViewProps) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [typeFilter, setTypeFilter] = useState<'All' | PatientType>('All');
  const [visibleCount, setVisibleCount] = useState(35);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  // Add patient state (Patient Name, Age, Gender required; Phone, Medical History, Address, Email, Notes optional)
  const [name, setName] = useState('');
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
  const addReqIdRef = useRef<string>(generateRequestId());

  // Edit state
  const [editingPatient, setEditingPatient] = useState<PatientRecord | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmEditOpen, setConfirmEditOpen] = useState(false);

  const currency = dataset.settings.currencySymbol || '₹';

  const duplicateCandidate = useMemo(() => {
    const cleanName = name.trim().toLowerCase();
    const cleanPhone = phone.replace(/[^\d]/g, '');
    if (!cleanName && !cleanPhone) return null;
    return (
      dataset.patients.find((p) => {
        const pPhone = p.phone.replace(/[^\d]/g, '');
        if (cleanPhone && pPhone && cleanPhone === pPhone) return true;
        if (cleanName && p.name.trim().toLowerCase() === cleanName && cleanPhone === pPhone) {
          return true;
        }
        return false;
      }) || null
    );
  }, [dataset.patients, name, phone]);

  useEffect(() => {
    setVisibleCount(35);
  }, [debouncedSearch, typeFilter]);

  const filteredPatients = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return [...dataset.patients]
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .filter((p) => {
        if (typeFilter !== 'All' && p.patientType !== typeFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.chiefComplaint.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q)
        );
      });
  }, [dataset.patients, debouncedSearch, typeFilter]);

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
    const invoices = dataset.billing.filter((b) => b.patientId === pid);
    const payments = dataset.payments.filter((p) => p.patientId === pid);
    const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalPaid = payments.reduce((s, p) => s + p.amount, 0);
    return {
      appointments,
      treatments,
      prescriptions,
      rxTreatmentHistory,
      chartEntries,
      invoices,
      payments,
      totalBilled,
      totalPaid,
      pending: Math.max(0, totalBilled - totalPaid),
    };
  }, [dataset, selectedPatient]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Patient Name is required.');
      return;
    }

    const numericAge = Number(age);
    if (!age.trim() || !Number.isFinite(numericAge) || numericAge <= 0 || numericAge > 120) {
      setFormError('Please enter a valid numeric Age between 1 and 120.');
      return;
    }

    if (!gender) {
      setFormError('Please select a Gender (Male, Female, or Other).');
      return;
    }

    const now = new Date().toISOString();
    const record: PatientRecord = {
      id: generateId('PAT'),
      name: name.trim(),
      age: String(Math.round(numericAge)),
      gender,
      phone: phone.trim(),
      chiefComplaint: chiefComplaint.trim(),
      medicalHistory: medicalHistory.trim(),
      referralSource: referralSource.trim(),
      patientType,
      address: address.trim(),
      email: email.trim(),
      notes: notes.trim(),
      createdAt: now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onCreatePatient(record, addReqIdRef.current);
      setName('');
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
    const numericAge = Number(editingPatient.age);
    if (
      !editingPatient.age.trim() ||
      !Number.isFinite(numericAge) ||
      numericAge <= 0 ||
      numericAge > 120
    ) {
      setEditError('Please enter a valid numeric Age between 1 and 120.');
      return;
    }
    if (!editingPatient.gender) {
      setEditError('Gender is required.');
      return;
    }
    setConfirmEditOpen(true);
  };

  const handleConfirmUpdate = async () => {
    if (!editingPatient || !selectedPatient) return;
    setSaving(true);
    try {
      await onUpdatePatient(
        {
          ...editingPatient,
          name: editingPatient.name.trim(),
          age: String(Math.round(Number(editingPatient.age))),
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
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, phone, email, or Patient ID..."
              className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            {(['All', 'New', 'Existing'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTypeFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  typeFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowAddForm((prev) => !prev);
          }}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          <span>{showAddForm ? 'Close Form' : 'Add Patient'}</span>
        </button>
      </div>

      {/* Add Patient Form — Patient Name, Age, Gender clearly visible & required */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Register New Patient</h2>
              <p className="text-xs text-slate-500">
                Patient Name, Age, and Gender are required. Phone Number, Medical History, Address,
                Email, and Additional Notes are optional.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {formError}
            </div>
          )}

          {duplicateCandidate && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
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
                className="font-semibold text-teal-800 underline"
              >
                Open existing profile
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="add-patient-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Patient Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="add-patient-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter patient full name"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="add-patient-age"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Age (Years) <span className="text-rose-600">*</span>
              </label>
              <input
                id="add-patient-age"
                type="number"
                required
                min={1}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g., 32"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="add-patient-gender"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Gender <span className="text-rose-600">*</span>
              </label>
              <select
                id="add-patient-gender"
                required
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number (Optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g., +91 9876543210"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@example.com"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Patient Type
              </label>
              <select
                value={patientType}
                onChange={(e) => setPatientType(e.target.value as PatientType)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="New">New</option>
                <option value="Existing">Existing</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Referral Source (Optional)
              </label>
              <input
                type="text"
                value={referralSource}
                onChange={(e) => setReferralSource(e.target.value)}
                placeholder="Walk-in, Google Maps, Friend"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chief Complaint (Optional)
              </label>
              <input
                type="text"
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="e.g., Toothache, sensitivity, routine checkup"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Medical History / Allergies (Optional)
              </label>
              <input
                type="text"
                value={medicalHistory}
                onChange={(e) => setMedicalHistory(e.target.value)}
                placeholder="e.g., Diabetes, Hypertension, Drug allergy, or None"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Address (Optional)
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Residential area / street / city"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Additional Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred timings, dental anxiety note, etc."
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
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
          } rounded-2xl border border-slate-200 bg-white overflow-hidden`}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <p className="text-xs font-semibold text-slate-600 tabular-nums">
              Showing {filteredPatients.length} of {dataset.patients.length} patients
            </p>
          </div>

          {filteredPatients.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-800">No matching patients found</p>
              <p className="mt-1 text-xs text-slate-500">
                Register a patient or book an appointment to create a patient record.
              </p>
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First Patient
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Patient Cards (< md) */}
              <div className="md:hidden divide-y divide-slate-100">
                {visiblePatients.map((p) => {
                  const isSelected = selectedPatientId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPatientId(p.id)}
                      className={`cv-auto p-4 space-y-3 transition-colors ${
                        isSelected ? 'bg-teal-50/50' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {p.name || 'Unnamed Patient'}
                          </p>
                          <p className="text-xs font-mono text-slate-500">
                            {p.id}
                            {p.age ? ` · ${p.age}y` : ''}
                            {p.gender ? ` · ${p.gender}` : ''} · {p.patientType}
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-700 shrink-0">
                          {p.phone || 'No phone'}
                        </span>
                      </div>

                      {p.chiefComplaint && (
                        <p className="text-xs text-slate-600">{p.chiefComplaint}</p>
                      )}

                      <div
                        className="flex flex-wrap items-center gap-2 pt-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onBookForPatient(p.id)}
                          className="min-h-[40px] rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Book
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDentalChart(p.id)}
                          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                        >
                          Chart
                        </button>
                        <button
                          type="button"
                          onClick={() => onGeneratePrescription(p.id)}
                          className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                        >
                          Rx
                        </button>
                        <CallNowAction phone={p.phone} label="Call" />
                        <WhatsAppAction
                          phone={p.phone}
                          label="WhatsApp"
                          message={buildAppointmentConfirmationMessage({
                            clinic: dataset.settings,
                            patientName: p.name,
                            date: getTodayISO(),
                            time: dataset.settings.openingTime || '10:00',
                            purpose: p.chiefComplaint || 'Dental Consultation',
                          })}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Chief Complaint</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visiblePatients.map((p) => {
                      const isSelected = selectedPatientId === p.id;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedPatientId(p.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {p.name || 'Unnamed Patient'}
                            </p>
                            <p className="text-xs text-slate-500 font-mono">
                              {p.id}
                              {p.age ? ` · ${p.age}y` : ''}
                              {p.gender ? ` · ${p.gender}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {p.phone || '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700 max-w-[200px] truncate">
                            {p.chiefComplaint || '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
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
                                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Chart
                              </button>
                              <button
                                type="button"
                                onClick={() => onGeneratePrescription(p.id)}
                                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Rx
                              </button>
                              <button
                                type="button"
                                onClick={() => onBookForPatient(p.id)}
                                className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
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
              <div className="p-3 border-t border-slate-100">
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
          <aside className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedPatient.name || 'Unnamed Patient'}
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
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
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  title="Edit patient details"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatientId(null);
                    setEditingPatient(null);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {editingPatient ? (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-teal-800">
                  Edit Patient Record (logged to AuditLog)
                </p>
                {editError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    {editError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Patient Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={editingPatient.name}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, name: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Age <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={editingPatient.age}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, age: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Gender <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={editingPatient.gender}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, gender: e.target.value as Gender })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={editingPatient.phone}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, phone: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
                    <input
                      type="email"
                      value={editingPatient.email}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, email: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Chief Complaint
                    </label>
                    <input
                      type="text"
                      value={editingPatient.chiefComplaint}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, chiefComplaint: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Medical History
                    </label>
                    <input
                      type="text"
                      value={editingPatient.medicalHistory}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, medicalHistory: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
                    <input
                      type="text"
                      value={editingPatient.address}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, address: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Additional Notes
                    </label>
                    <input
                      type="text"
                      value={editingPatient.notes}
                      onChange={(e) =>
                        setEditingPatient({ ...editingPatient, notes: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPatient(null)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleStartConfirmUpdate}
                    className="rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Review & Save Change
                  </button>
                </div>
              </div>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Phone</dt>
                    <dd className="mt-0.5 font-mono font-medium text-slate-900">
                      {selectedPatient.phone || 'Not provided'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Age / Gender</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {selectedPatient.age || '—'} · {selectedPatient.gender || '—'}
                    </dd>
                  </div>
                  {selectedPatient.email && (
                    <div className="col-span-2">
                      <dt className="text-slate-500">Email</dt>
                      <dd className="mt-0.5 text-slate-800">{selectedPatient.email}</dd>
                    </div>
                  )}
                  {selectedPatient.address && (
                    <div className="col-span-2">
                      <dt className="text-slate-500">Address</dt>
                      <dd className="mt-0.5 text-slate-800">{selectedPatient.address}</dd>
                    </div>
                  )}
                  <div className="col-span-2">
                    <dt className="text-slate-500">Chief Complaint</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {selectedPatient.chiefComplaint || '—'}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">Medical History</dt>
                    <dd className="mt-0.5 text-slate-700">
                      {selectedPatient.medicalHistory || 'None recorded'}
                    </dd>
                  </div>
                  {selectedPatient.notes && (
                    <div className="col-span-2">
                      <dt className="text-slate-500">Additional Notes</dt>
                      <dd className="mt-0.5 text-slate-700">{selectedPatient.notes}</dd>
                    </div>
                  )}
                </dl>

                {/* Quick Patient Actions */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onBookForPatient(selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Book Appointment
                  </button>
                  <button
                    type="button"
                    onClick={() => onGeneratePrescription(selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pill className="h-3.5 w-3.5 text-teal-600" />
                    Generate Prescription
                  </button>
                  <button
                    type="button"
                    onClick={() => onGenerateInvoice(selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5 text-sky-600" />
                    Generate Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDentalChart(selectedPatient.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Smile className="h-3.5 w-3.5 text-teal-600" />
                    Dental Chart ({patientHistory.chartEntries.length})
                  </button>
                  <CallNowAction phone={selectedPatient.phone} label="Call Now" />
                  <WhatsAppAction
                    phone={selectedPatient.phone}
                    label="WhatsApp"
                    message={buildAppointmentConfirmationMessage({
                      clinic: dataset.settings,
                      patientName: selectedPatient.name,
                      date: getTodayISO(),
                      time: dataset.settings.openingTime || '10:00',
                      purpose: selectedPatient.chiefComplaint || 'Dental Follow-up',
                    })}
                  />
                </div>

                {/* Financial Summary */}
                <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-xs">
                  <div>
                    <p className="text-slate-500">Billed</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {formatCurrency(patientHistory.totalBilled, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Paid</p>
                    <p className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                      {formatCurrency(patientHistory.totalPaid, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Pending</p>
                    <p className="font-mono font-semibold text-amber-700 tabular-nums mt-0.5">
                      {formatCurrency(patientHistory.pending, currency)}
                    </p>
                  </div>
                </div>

                {/* Detailed Treatment History (From Prescriptions & Treatment Log) */}
                <div className="border-t border-slate-100 pt-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Pill className="h-3.5 w-3.5 text-teal-600" />
                      <span>
                        Treatment History (
                        {patientHistory.rxTreatmentHistory.length + patientHistory.treatments.length})
                      </span>
                    </div>
                  </div>
                  {patientHistory.rxTreatmentHistory.length === 0 &&
                  patientHistory.treatments.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No recorded treatment plans or procedures yet.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {patientHistory.rxTreatmentHistory.map((item) => (
                        <div
                          key={item.key}
                          className="rounded-lg border border-teal-100 bg-teal-50/40 px-3 py-2 text-xs space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-900">
                                {item.treatmentName}
                              </span>
                              {item.toothNumbers.length > 0 && (
                                <span className="ml-1.5 font-mono font-bold text-teal-800">
                                  #{item.toothNumbers.join(', ')}
                                </span>
                              )}
                            </div>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                item.status === 'Done'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                            <span className="font-mono">
                              {formatDisplayDate(item.date)} · {formatCurrency(item.charges, currency)}
                            </span>
                            {onOpenPrescription ? (
                              <button
                                type="button"
                                onClick={() => onOpenPrescription(item.prescriptionId)}
                                className="font-mono font-semibold text-teal-700 hover:text-teal-900 underline"
                              >
                                Reopen {item.prescriptionId}
                              </button>
                            ) : (
                              <span className="font-mono text-slate-500">
                                {item.prescriptionId}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}

                      {patientHistory.treatments.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                        >
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {t.treatmentName}
                              {t.toothNumber ? ` (Tooth ${t.toothNumber})` : ''}
                            </span>
                            <span className="font-mono text-slate-700 tabular-nums">
                              {formatCurrency(t.totalCost, currency)}
                            </span>
                          </div>
                          <p className="text-slate-500 mt-0.5">
                            {formatDisplayDate(t.treatmentDate)}
                            {t.details ? ` · ${t.details}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Visits & Prescriptions Timeline */}
                <div className="border-t border-slate-100 pt-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
                    <span>
                      Visits & Prescriptions ({patientHistory.appointments.length} visits ·{' '}
                      {patientHistory.prescriptions.length} Rx)
                    </span>
                  </div>
                  {patientHistory.appointments.length === 0 &&
                  patientHistory.prescriptions.length === 0 ? (
                    <p className="text-xs text-slate-500">No visits or prescriptions yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {patientHistory.prescriptions.map((rx) => (
                        <div
                          key={rx.id}
                          className="rounded-lg border border-slate-100 px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">
                              {rx.diagnosis || rx.chiefComplaint || 'Clinical Prescription'}
                            </p>
                            <p className="text-slate-500 font-mono text-[11px]">
                              {formatDisplayDate(rx.prescriptionDate)} · {rx.id} (v{rx.version || 1})
                            </p>
                          </div>
                          {onOpenPrescription && (
                            <button
                              type="button"
                              onClick={() => onOpenPrescription(rx.id)}
                              className="shrink-0 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                            >
                              Open Rx
                            </button>
                          )}
                        </div>
                      ))}
                      {patientHistory.appointments.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-lg border border-slate-100 px-3 py-2 text-xs"
                        >
                          <div className="flex justify-between gap-2">
                            <span className="font-medium text-slate-800">{a.chiefComplaint}</span>
                            <span className="text-slate-500">{a.status}</span>
                          </div>
                          <p className="text-slate-500 mt-0.5 font-mono">
                            {formatDisplayDate(a.date)} · {a.id}
                            {a.totalCharges > 0
                              ? ` · ${formatCurrency(a.totalCharges, currency)}`
                              : ''}
                          </p>
                        </div>
                      ))}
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
    </div>
  );
}
