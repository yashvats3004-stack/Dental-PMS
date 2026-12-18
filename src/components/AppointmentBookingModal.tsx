import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Plus, Trash2, X } from 'lucide-react';
import { DEFAULT_TIME_SLOTS } from '../lib/sheetSchema';
import {
  formatCurrency,
  formatDisplayTime,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type {
  AppointmentRecord,
  AppointmentStatus,
  AppointmentTreatmentItem,
  ClinicDataset,
  Gender,
  PatientRecord,
} from '../types/pms';

const APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'Scheduled',
  'Confirmed',
  'Waiting',
  'In Progress',
  'Completed',
  'Cancelled',
  'No Show',
];

interface AppointmentBookingModalProps {
  open: boolean;
  dataset: ClinicDataset;
  initialPatientId?: string | null;
  onClose: () => void;
  onBooked: (appointment: AppointmentRecord) => void;
  onCreateAppointment: (params: {
    appointment: AppointmentRecord;
    newPatient?: PatientRecord;
    requestId: string;
  }) => Promise<void>;
}

export function AppointmentBookingModal({
  open,
  dataset,
  initialPatientId = null,
  onClose,
  onBooked,
  onCreateAppointment,
}: AppointmentBookingModalProps) {
  const [mode, setMode] = useState<'existing' | 'new'>(
    initialPatientId || dataset.patients.length > 0 ? 'existing' : 'new'
  );
  const [selectedExistingId, setSelectedExistingId] = useState(initialPatientId || '');

  // Patient Details (auto-populated for existing, editable for new)
  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [phone, setPhone] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');

  // Appointment Details (NO Doctor Name field per requirement)
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(dataset.settings.timeSlots?.[0] || '10:00');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [selectedTreatments, setSelectedTreatments] = useState<AppointmentTreatmentItem[]>([]);
  const [customTreatmentName, setCustomTreatmentName] = useState('');
  const [customTreatmentCharge, setCustomTreatmentCharge] = useState('');
  const [status, setStatus] = useState<AppointmentStatus>('Scheduled');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef<string>(generateRequestId());

  const currency = dataset.settings.currencySymbol || '₹';
  const activeCatalog = useMemo(
    () => dataset.treatmentCatalog.filter((t) => t.active !== false),
    [dataset.treatmentCatalog]
  );

  // Reset / hydrate when modal opens
  useEffect(() => {
    if (!open) return;
    setError(null);
    reqIdRef.current = generateRequestId();
    setDate(getTodayISO());
    setTime(dataset.settings.timeSlots?.[0] || '10:00');
    setChiefComplaint('');
    setSelectedTreatments([]);
    setCustomTreatmentName('');
    setCustomTreatmentCharge('');
    setStatus('Scheduled');
    setNotes('');

    if (initialPatientId) {
      setMode('existing');
      setSelectedExistingId(initialPatientId);
    } else if (dataset.patients.length === 0) {
      setMode('new');
      setSelectedExistingId('');
      setPatientName('');
      setAge('');
      setGender('Male');
      setPhone('');
      setMedicalHistory('');
    } else {
      setMode('existing');
      setSelectedExistingId('');
      setPatientName('');
      setAge('');
      setGender('Male');
      setPhone('');
      setMedicalHistory('');
    }
  }, [open, initialPatientId, dataset.patients.length, dataset.settings.timeSlots]);

  useEffect(() => {
    if (!open || saving) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  // Auto-populate patient details whenever an existing patient is selected
  useEffect(() => {
    if (mode !== 'existing' || !selectedExistingId) return;
    const found = dataset.patients.find((p) => p.id === selectedExistingId);
    if (found) {
      setPatientName(found.name || '');
      setAge(found.age || '');
      setGender(found.gender || 'Male');
      setPhone(found.phone || '');
      setMedicalHistory(found.medicalHistory || '');
    }
  }, [mode, selectedExistingId, dataset.patients]);

  const totalCharges = useMemo(
    () => selectedTreatments.reduce((sum, t) => sum + (Number(t.charge) || 0), 0),
    [selectedTreatments]
  );

  const handleToggleCatalogTreatment = (itemId: string) => {
    const item = activeCatalog.find((c) => c.id === itemId);
    if (!item) return;
    setSelectedTreatments((prev) => {
      const exists = prev.some((t) => t.treatmentId === item.id);
      if (exists) {
        return prev.filter((t) => t.treatmentId !== item.id);
      }
      return [
        ...prev,
        {
          treatmentId: item.id,
          treatmentName: item.name,
          charge: item.defaultCharge,
        },
      ];
    });
  };

  const handleAddCustomTreatment = () => {
    if (!customTreatmentName.trim()) return;
    const charge = Math.max(0, Number(customTreatmentCharge) || 0);
    setSelectedTreatments((prev) => [
      ...prev,
      {
        treatmentId: `CUSTOM-${Date.now().toString(36)}`,
        treatmentName: customTreatmentName.trim(),
        charge,
      },
    ]);
    setCustomTreatmentName('');
    setCustomTreatmentCharge('');
  };

  const handleUpdateTreatmentCharge = (idx: number, rawVal: string) => {
    const num = Math.max(0, Number(rawVal) || 0);
    setSelectedTreatments((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, charge: num } : item))
    );
  };

  const handleRemoveTreatment = (idx: number) => {
    setSelectedTreatments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'existing' && !selectedExistingId) {
      setError('Please select an existing patient or switch to Add New Patient.');
      return;
    }

    if (mode === 'new') {
      if (!patientName.trim()) {
        setError('Patient Name is required.');
        return;
      }
      const numAge = Number(age);
      if (!age.trim() || !Number.isFinite(numAge) || numAge <= 0 || numAge > 120) {
        setError('Please enter a valid numeric Age between 1 and 120.');
        return;
      }
      if (!gender) {
        setError('Please select Gender.');
        return;
      }
    }

    if (!chiefComplaint.trim()) {
      setError('Chief Complaint is required to book an appointment.');
      return;
    }

    if (!date || !time) {
      setError('Appointment Date and Time are required.');
      return;
    }

    const now = new Date().toISOString();
    let targetPatientId = '';
    let targetName = patientName.trim();
    let targetPhone = phone.trim();
    let targetAge = age.trim();
    let targetGender = gender;
    let newPatient: PatientRecord | undefined;

    if (mode === 'existing') {
      const existing = dataset.patients.find((p) => p.id === selectedExistingId);
      if (!existing) {
        setError('Selected patient could not be found.');
        return;
      }
      targetPatientId = existing.id;
      targetName = existing.name;
      targetPhone = existing.phone;
      targetAge = existing.age;
      targetGender = existing.gender;
    } else {
      targetPatientId = generateId('PAT');
      newPatient = {
        id: targetPatientId,
        name: targetName,
        age: String(Math.round(Number(targetAge))),
        gender: targetGender,
        phone: targetPhone,
        chiefComplaint: chiefComplaint.trim(),
        medicalHistory: medicalHistory.trim(),
        referralSource: 'Appointment Booking',
        patientType: 'New',
        address: '',
        email: '',
        notes: '',
        createdAt: now,
        updatedAt: now,
      };
    }

    const purposeSummary = selectedTreatments.map((t) => t.treatmentName).join(', ');

    const appointment: AppointmentRecord = {
      id: generateId('APT'),
      patientId: targetPatientId,
      patientName: targetName,
      patientPhone: targetPhone,
      patientAge: targetAge,
      patientGender: targetGender,
      date,
      time,
      chiefComplaint: chiefComplaint.trim(),
      purpose: purposeSummary,
      treatments: selectedTreatments,
      totalCharges,
      status,
      patientType: mode === 'existing' ? 'Existing' : 'New',
      notes: notes.trim(),
      createdAt: now,
      updatedAt: now,
    };

    setSaving(true);
    try {
      await onCreateAppointment({
        appointment,
        newPatient,
        requestId: reqIdRef.current,
      });
      onBooked(appointment);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not save appointment to Google Sheets.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const quickSlots =
    dataset.settings.timeSlots && dataset.settings.timeSlots.length > 0
      ? dataset.settings.timeSlots
      : DEFAULT_TIME_SLOTS;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden safe-pb">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-5 py-3.5 sm:py-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Calendar className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="booking-modal-title" className="text-base font-bold text-slate-900 truncate">
                Book Dental Appointment
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Complete patient & procedure charges in one workflow
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 shrink-0"
            aria-label="Close booking form"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* Section A: Patient Details */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">A. Patient Details</h3>
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
                <button
                  type="button"
                  onClick={() => setMode('existing')}
                  disabled={dataset.patients.length === 0}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    mode === 'existing'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 disabled:opacity-50'
                  }`}
                >
                  Select Existing ({dataset.patients.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('new');
                    setSelectedExistingId('');
                    setPatientName('');
                    setAge('');
                    setGender('Male');
                    setPhone('');
                    setMedicalHistory('');
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    mode === 'new' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Add New Patient
                </button>
              </div>
            </div>

            {mode === 'existing' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Registered Patient <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={selectedExistingId}
                    onChange={(e) => setSelectedExistingId(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="">Choose a patient...</option>
                    {dataset.patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || 'Unnamed'} ({p.id})
                        {p.age ? ` · ${p.age}y` : ''}
                        {p.phone ? ` · ${p.phone}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedExistingId && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                    <div>
                      <p className="text-slate-500">Patient Name</p>
                      <p className="font-semibold text-slate-900 mt-0.5">{patientName || '—'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Age / Gender</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {age || '—'}y · {gender || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Phone</p>
                      <p className="font-mono text-slate-800 mt-0.5">{phone || 'Not provided'}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Medical History</p>
                      <p className="text-slate-800 mt-0.5 truncate">
                        {medicalHistory || 'None'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Patient Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="Full name"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Age <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Years"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gender <span className="text-rose-600">*</span>
                  </label>
                  <select
                    required
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="For WhatsApp booking & Call Now"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Medical History (Optional)
                  </label>
                  <input
                    type="text"
                    value={medicalHistory}
                    onChange={(e) => setMedicalHistory(e.target.value)}
                    placeholder="Allergies, diabetes, hypertension, etc."
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section B: Appointment Details & Multi-Treatment Charges */}
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">B. Appointment Details & Charges</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Appointment Date <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Appointment Time <span className="text-rose-600">*</span>
                </label>
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Appointment Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {APPOINTMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick Time Slots from Clinic Settings */}
            <div>
              <p className="text-[11px] font-medium text-slate-500 mb-1.5">Quick Time Slots</p>
              <div className="flex flex-wrap gap-1.5">
                {quickSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTime(slot)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-mono transition-colors ${
                      time === slot
                        ? 'border-teal-600 bg-teal-600 text-white font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {formatDisplayTime(slot)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chief Complaint <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="e.g., Pain in lower right molar, broken filling, routine checkup"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            {/* Multi-Treatment Selector from Treatment / Service Master */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Treatment / Procedure & Charges
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Tap treatments to add (charges auto-populate and can be adjusted per patient).
                  </p>
                </div>
                <span className="font-mono text-sm font-bold text-teal-800 tabular-nums">
                  Total: {formatCurrency(totalCharges, currency)}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeCatalog.map((item) => {
                  const selected = selectedTreatments.some((t) => t.treatmentId === item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleCatalogTreatment(item.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-teal-600 bg-teal-600 text-white font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {item.name} · {formatCurrency(item.defaultCharge, currency)}
                    </button>
                  );
                })}
              </div>

              {/* Custom treatment inline adder */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customTreatmentName}
                  onChange={(e) => setCustomTreatmentName(e.target.value)}
                  placeholder="Custom procedure name"
                  className="flex-1 min-w-[140px] min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  value={customTreatmentCharge}
                  onChange={(e) => setCustomTreatmentCharge(e.target.value)}
                  placeholder={`Charge (${currency})`}
                  className="w-24 sm:w-28 min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTreatment}
                  className="inline-flex items-center gap-1 min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              {/* Editable Selected Treatment Charges */}
              {selectedTreatments.length > 0 && (
                <div className="space-y-2 border-t border-slate-200 pt-3">
                  {selectedTreatments.map((item, idx) => (
                    <div
                      key={`${item.treatmentId}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-slate-800 flex-1 truncate">
                        {item.treatmentName}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-slate-400">{currency}</span>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={item.charge}
                          onChange={(e) => handleUpdateTreatmentCharge(idx, e.target.value)}
                          aria-label={`Edit charge for ${item.treatmentName}`}
                          className="w-24 rounded-md border border-slate-300 px-2 py-1 text-right font-mono font-semibold text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveTreatment(idx)}
                          className="rounded p-1 text-slate-400 hover:text-rose-600"
                          aria-label={`Remove ${item.treatmentName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <p className="text-[11px] text-slate-500">
                    Note: Appointment charges are estimated fees only and do not mark an invoice as
                    paid.
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="X-ray required, chair preparation, patient preference..."
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {saving ? 'Saving to Google Sheets...' : 'Confirm & Save Appointment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
