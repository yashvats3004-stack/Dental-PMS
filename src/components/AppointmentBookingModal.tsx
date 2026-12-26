import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Search, X } from 'lucide-react';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import { DEFAULT_TIME_SLOTS } from '../lib/sheetSchema';
import {
  CLINIC_DEFAULT_TIMEZONE,
  determineSmartAppointmentStatus,
  formatDisplayTime,
  generateId,
  generateNextPatientId,
  generateRequestId,
  getCurrentDateTimeInTimeZone,
  getTodayISO,
  normalizeAppointmentType,
} from '../lib/utils';
import type {
  AppointmentRecord,
  AppointmentStatus,
  AppointmentType,
  ClinicDataset,
  Gender,
  PatientRecord,
} from '../types/pms';

const APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'Scheduled',
  'Confirmed',
  'Checked In',
  'Completed',
  'Cancelled',
  'No Show',
];

const COMMON_COMPLAINTS: string[] = [
  'Toothache',
  'Swelling',
  'Sensitivity',
  'Bleeding gums',
  'Broken tooth',
  'Missing tooth',
  'Other complaints',
];

interface AppointmentBookingModalProps {
  open: boolean;
  dataset: ClinicDataset;
  initialPatientId?: string | null;
  editingAppointment?: AppointmentRecord | null;
  onClose: () => void;
  onBooked: (appointment: AppointmentRecord) => void;
  onCreateAppointment: (params: {
    appointment: AppointmentRecord;
    newPatient?: PatientRecord;
    requestId: string;
  }) => Promise<void>;
  onUpdateAppointment?: (
    updated: AppointmentRecord,
    previous: AppointmentRecord,
    summary: string
  ) => Promise<void>;
}

export function AppointmentBookingModal({
  open,
  dataset,
  initialPatientId = null,
  editingAppointment = null,
  onClose,
  onBooked,
  onCreateAppointment,
  onUpdateAppointment,
}: AppointmentBookingModalProps) {
  const isEditing = Boolean(editingAppointment);

  const [mode, setMode] = useState<'existing' | 'new'>(
    initialPatientId || dataset.patients.length > 0 ? 'existing' : 'new'
  );
  const [selectedExistingId, setSelectedExistingId] = useState(initialPatientId || '');
  const [patientSearch, setPatientSearch] = useState('');

  // Patient Details (auto-populated for existing, editable for new)
  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [phone, setPhone] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');

  // Section B: Appointment Details (simplified — no treatments/charges)
  const clinicTimeZone = dataset.settings.timeZone || CLINIC_DEFAULT_TIMEZONE;
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(dataset.settings.timeSlots?.[0] || '10:00');
  const [appointmentType, setAppointmentType] = useState<AppointmentType>('In Clinic');
  const [status, setStatus] = useState<AppointmentStatus>('Scheduled');
  const [statusManuallySet, setStatusManuallySet] = useState(false);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqIdRef = useRef<string>(generateRequestId());
  const isSubmittingRef = useRef(false);
  const debouncedPatientSearch = useDebouncedValue(patientSearch, 150);

  const patientSearchIndex = useMemo(() => {
    return dataset.patients.map((p) => ({
      patient: p,
      key: `${p.name || ''} ${p.id || ''} ${p.phone || ''}`.toLowerCase(),
    }));
  }, [dataset.patients]);

  const filteredPatients = useMemo(() => {
    const q = debouncedPatientSearch.trim().toLowerCase();
    if (!q) return dataset.patients;
    return patientSearchIndex.filter((entry) => entry.key.includes(q)).map((entry) => entry.patient);
  }, [dataset.patients, patientSearchIndex, debouncedPatientSearch]);

  const statusOptions = useMemo(() => {
    if (
      editingAppointment &&
      !APPOINTMENT_STATUSES.includes(editingAppointment.status)
    ) {
      return [editingAppointment.status, ...APPOINTMENT_STATUSES];
    }
    return APPOINTMENT_STATUSES;
  }, [editingAppointment]);

  // Reset / hydrate when modal opens
  useEffect(() => {
    if (!open) return;
    setError(null);
    setPatientSearch('');
    reqIdRef.current = generateRequestId();

    if (editingAppointment) {
      const linked = dataset.patients.find((p) => p.id === editingAppointment.patientId);
      setMode('existing');
      setSelectedExistingId(editingAppointment.patientId);
      setPatientName(linked?.name || editingAppointment.patientName || '');
      setAge(linked?.age || editingAppointment.patientAge || '');
      setGender(linked?.gender ?? editingAppointment.patientGender ?? '');
      setPhone(linked?.phone || editingAppointment.patientPhone || '');
      setMedicalHistory(linked?.medicalHistory || '');
      setDate(editingAppointment.date || getTodayISO());
      setTime(editingAppointment.time || dataset.settings.timeSlots?.[0] || '10:00');
      setAppointmentType(normalizeAppointmentType(editingAppointment.appointmentType));
      setStatus(editingAppointment.status || 'Scheduled');
      // Always preserve existing status on edit unless user explicitly changes it
      setStatusManuallySet(true);
      setChiefComplaint(editingAppointment.chiefComplaint || '');
      setNotes(editingAppointment.notes || '');
      return;
    }

    const nowInTz = getCurrentDateTimeInTimeZone(new Date(), clinicTimeZone);
    const defaultTime = dataset.settings.timeSlots?.[0] || nowInTz.timeHHMM || '10:00';
    const initialSmart = determineSmartAppointmentStatus(
      nowInTz.dateISO,
      defaultTime,
      new Date(),
      clinicTimeZone
    );
    setDate(nowInTz.dateISO);
    setTime(defaultTime);
    setAppointmentType('In Clinic');
    setStatus(initialSmart.status);
    setStatusManuallySet(false);
    setChiefComplaint('');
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
  }, [open, initialPatientId, editingAppointment, dataset.patients, dataset.settings.timeSlots, clinicTimeZone]);

  // Recalculate smart status whenever date or time changes (unless user manually overrode status)
  const smartStatusInfo = useMemo(
    () => determineSmartAppointmentStatus(date, time, new Date(), clinicTimeZone),
    [date, time, clinicTimeZone]
  );

  useEffect(() => {
    if (!open || isEditing || statusManuallySet) return;
    setStatus(smartStatusInfo.status);
  }, [open, isEditing, statusManuallySet, smartStatusInfo.status]);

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
    if (isEditing || mode !== 'existing' || !selectedExistingId) return;
    const found = dataset.patients.find((p) => p.id === selectedExistingId);
    if (found) {
      setPatientName(found.name || '');
      setAge(found.age || '');
      setGender(found.gender || '');
      setPhone(found.phone || '');
      setMedicalHistory(found.medicalHistory || '');
    }
  }, [isEditing, mode, selectedExistingId, dataset.patients]);

  const handleToggleComplaintChip = (label: string) => {
    setChiefComplaint((prev) => {
      const parts = prev
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const existsIdx = parts.findIndex((p) => p.toLowerCase() === label.toLowerCase());
      if (existsIdx >= 0) {
        parts.splice(existsIdx, 1);
      } else {
        parts.push(label);
      }
      return parts.join(', ');
    });
  };

  const isComplaintChipActive = (label: string) => {
    return chiefComplaint
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .includes(label.toLowerCase());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || isSubmittingRef.current) return;
    setError(null);

    if (!date || !time) {
      setError('Appointment Date and Time are required.');
      return;
    }

    const now = new Date().toISOString();

    if (isEditing && editingAppointment) {
      if (!onUpdateAppointment) {
        setError('Appointment update handler is unavailable.');
        return;
      }

      const finalStatus = statusManuallySet
        ? status
        : determineSmartAppointmentStatus(date, time, new Date(), clinicTimeZone).status;

      const updated: AppointmentRecord = {
        ...editingAppointment,
        date,
        time,
        status: finalStatus,
        appointmentType,
        checkedInAt:
          finalStatus === 'Checked In'
            ? editingAppointment.checkedInAt || now
            : editingAppointment.checkedInAt || '',
        chiefComplaint: chiefComplaint.trim(),
        notes: notes.trim(),
        updatedAt: now,
      };

      const changedFields: string[] = [];
      if (editingAppointment.date !== updated.date) changedFields.push('date');
      if (editingAppointment.time !== updated.time) changedFields.push('time');
      if (normalizeAppointmentType(editingAppointment.appointmentType) !== appointmentType) {
        changedFields.push(`type (${appointmentType})`);
      }
      if (editingAppointment.status !== updated.status) {
        changedFields.push(`status (${editingAppointment.status} → ${updated.status})`);
      }
      if ((editingAppointment.chiefComplaint || '') !== updated.chiefComplaint) {
        changedFields.push('chief complaint');
      }
      if ((editingAppointment.notes || '') !== updated.notes) changedFields.push('notes');

      const summary =
        changedFields.length > 0
          ? `Updated appointment ${updated.id}: ${changedFields.join(', ')}`
          : `Updated appointment ${updated.id}`;

      isSubmittingRef.current = true;
      setSaving(true);
      try {
        await onUpdateAppointment(updated, editingAppointment, summary);
        onClose();
      } catch (err: any) {
        setError(err?.message || 'Could not update appointment in Google Sheets.');
      } finally {
        isSubmittingRef.current = false;
        setSaving(false);
      }
      return;
    }

    if (mode === 'existing' && !selectedExistingId) {
      setError('Please select an existing patient or switch to Add New Patient.');
      return;
    }

    if (mode === 'new') {
      if (!patientName.trim()) {
        setError('Patient Name is required.');
        return;
      }
      const trimmedAge = age.trim();
      const numAge = trimmedAge ? Number(trimmedAge) : NaN;
      if (trimmedAge && (!Number.isFinite(numAge) || numAge <= 0 || numAge > 120)) {
        setError('If provided, Age must be a number between 1 and 120.');
        return;
      }
    }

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
      targetPatientId = generateNextPatientId(dataset.patients);
      targetAge = age.trim() ? String(Math.round(Number(age.trim()))) : '';
      newPatient = {
        id: targetPatientId,
        name: targetName,
        age: targetAge,
        gender: targetGender || '',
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

    const computedStatus = statusManuallySet
      ? status
      : determineSmartAppointmentStatus(date, time, new Date(), clinicTimeZone).status;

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
      purpose: '',
      treatments: [],
      totalCharges: 0,
      status: computedStatus,
      appointmentType,
      checkedInAt: computedStatus === 'Checked In' ? now : '',
      patientType: mode === 'existing' ? 'Existing' : 'New',
      notes: notes.trim(),
      createdAt: now,
      updatedAt: now,
    };

    isSubmittingRef.current = true;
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
      isSubmittingRef.current = false;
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#142B3C]/45 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] shadow-2xl overflow-hidden safe-pb">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5DFD3] px-4 sm:px-5 py-3.5 sm:py-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8D6B3]/40 text-[#9B7B42]">
              <Calendar className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="booking-modal-title" className="text-base font-bold text-[#172B3A] truncate">
                {isEditing ? `Edit Appointment (${editingAppointment?.id})` : 'Book Dental Appointment'}
              </h2>
              <p className="text-xs text-[#68747C] truncate">
                {isEditing
                  ? 'Update appointment date, time, status, chief complaint, and notes'
                  : 'Select or add patient details and schedule the visit'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#68747C] hover:bg-[#F4F0E7] hover:text-[#68747C] shrink-0"
            aria-label="Close appointment form"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-4 py-3 text-xs text-[#9B3A3A]">
              {error}
            </div>
          )}

          {/* Section A: Patient Details */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFECE4] pb-2.5">
              <h3 className="text-sm font-bold text-[#172B3A]">A. Patient Details</h3>
              {!isEditing && (
                <div className="inline-flex items-center gap-1 rounded-lg bg-[#F4F0E7] p-1 self-start">
                  <button
                    type="button"
                    onClick={() => setMode('existing')}
                    disabled={dataset.patients.length === 0}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      mode === 'existing'
                        ? 'bg-[#FFFEFB] text-[#8F6F36] shadow-xs'
                        : 'text-[#68747C] disabled:opacity-50'
                    }`}
                  >
                    Select Existing ({dataset.patients.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('new');
                      setSelectedExistingId('');
                      setPatientSearch('');
                      setPatientName('');
                      setAge('');
                      setGender('Male');
                      setPhone('');
                      setMedicalHistory('');
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      mode === 'new' ? 'bg-[#FFFEFB] text-[#8F6F36] shadow-xs' : 'text-[#68747C]'
                    }`}
                  >
                    Add New Patient
                  </button>
                </div>
              )}
            </div>

            {isEditing ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3.5 text-xs">
                <div>
                  <p className="text-[#68747C]">Patient Name</p>
                  <p className="font-semibold text-[#172B3A] mt-0.5">{patientName || '—'}</p>
                  <p className="font-mono text-[11px] text-[#68747C] mt-0.5">
                    {editingAppointment?.patientId}
                  </p>
                </div>
                <div>
                  <p className="text-[#68747C]">Age / Gender</p>
                  <p className="font-semibold text-[#172B3A] mt-0.5">
                    {age || '—'}y · {gender || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#68747C]">Phone</p>
                  <p className="font-mono text-[#253A4A] mt-0.5">{phone || 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-[#68747C]">Medical History</p>
                  <p className="text-[#253A4A] mt-0.5 truncate">{medicalHistory || 'None'}</p>
                </div>
              </div>
            ) : mode === 'existing' ? (
              <div className="space-y-3">
                <VoiceInputField
                  value={patientSearch}
                  onChangeValue={setPatientSearch}
                  label="Search patients"
                >
                  {(ref) => (
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68747C]" />
                      <input
                        ref={ref}
                        type="search"
                        value={patientSearch}
                        onChange={(e) => setPatientSearch(e.target.value)}
                        placeholder="Search patient by name, phone, or ID..."
                        aria-label="Search registered patients"
                        className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-9 pr-9 py-2 text-sm"
                      />
                    </div>
                  )}
                </VoiceInputField>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Select Registered Patient <span className="text-[#B94D4D]">*</span>
                  </label>
                  <select
                    required
                    value={selectedExistingId}
                    onChange={(e) => setSelectedExistingId(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2 text-sm"
                  >
                    <option value="">
                      {filteredPatients.length === 0
                        ? 'No matching patients found'
                        : 'Choose a patient...'}
                    </option>
                    {filteredPatients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || 'Unnamed'} ({p.id})
                        {p.age ? ` · ${p.age}y` : ''}
                        {p.phone ? ` · ${p.phone}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedExistingId && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3.5 text-xs">
                    <div>
                      <p className="text-[#68747C]">Patient Name</p>
                      <p className="font-semibold text-[#172B3A] mt-0.5">{patientName || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[#68747C]">Age / Gender</p>
                      <p className="font-semibold text-[#172B3A] mt-0.5">
                        {age || '—'}y · {gender || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#68747C]">Phone</p>
                      <p className="font-mono text-[#253A4A] mt-0.5">{phone || 'Not provided'}</p>
                    </div>
                    <div>
                      <p className="text-[#68747C]">Medical History</p>
                      <p className="text-[#253A4A] mt-0.5 truncate">{medicalHistory || 'None'}</p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Patient Name <span className="text-[#B94D4D]">*</span>
                  </label>
                  <VoiceInputField value={patientName} onChangeValue={setPatientName} label="Patient name">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="text"
                        required
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        placeholder="Full name"
                        className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Age (Optional)
                  </label>
                  <VoiceInputField value={age} onChangeValue={setAge} mode="age" label="Age">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="number"
                        min={1}
                        max={120}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="Years"
                        className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm font-mono"
                      />
                    )}
                  </VoiceInputField>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Gender (Optional)
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
                  >
                    <option value="">Not specified</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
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
                        placeholder="For WhatsApp booking & Call Now"
                        className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Medical History (Optional)
                  </label>
                  <VoiceInputField value={medicalHistory} onChangeValue={setMedicalHistory} label="Medical history">
                    {(ref) => (
                      <input
                        ref={ref}
                        type="text"
                        value={medicalHistory}
                        onChange={(e) => setMedicalHistory(e.target.value)}
                        placeholder="Allergies, diabetes, hypertension, etc."
                        className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                      />
                    )}
                  </VoiceInputField>
                </div>
              </div>
            )}
          </div>

          {/* Section B: Appointment Details */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#EFECE4] pb-2">
              <h3 className="text-sm font-bold text-[#172B3A]">B. Appointment Details</h3>
              <VoiceLanguageToggle />
            </div>

            {/* Type of Appointment (clearly visible, separate from status) */}
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1.5">
                Type of Appointment <span className="text-[#B94D4D]">*</span>
              </label>
              <div
                className="inline-flex w-full sm:w-auto items-center gap-1 rounded-xl border border-[#E5DFD3] bg-[#F4F0E7] p-1"
                role="radiogroup"
                aria-label="Type of Appointment"
              >
                {(['In Clinic', 'Tele Consultation'] as AppointmentType[]).map((typeOpt) => {
                  const active = appointmentType === typeOpt;
                  return (
                    <button
                      key={typeOpt}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setAppointmentType(typeOpt)}
                      className={`flex-1 sm:flex-initial min-h-[36px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#142B3C] text-[#FFFEFB] shadow-xs'
                          : 'text-[#3C4D58] hover:bg-[#FFFEFB]/70'
                      }`}
                    >
                      {typeOpt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Appointment Date <span className="text-[#B94D4D]">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Appointment Time <span className="text-[#B94D4D]">*</span>
                </label>
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Appointment Status
                </label>
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as AppointmentStatus);
                    setStatusManuallySet(true);
                  }}
                  className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
                >
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>
                      {s === 'Checked In'
                        ? appointmentType === 'Tele Consultation'
                          ? 'Checked In (Ready for Tele Consultation)'
                          : 'Checked In (Waiting in Clinic)'
                        : s}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-[#68747C]">
                  {statusManuallySet && !isEditing ? (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusManuallySet(false);
                        setStatus(smartStatusInfo.status);
                      }}
                      className="text-[#9B7B42] hover:underline"
                    >
                      Manual status · Reset to auto ({smartStatusInfo.status})
                    </button>
                  ) : !isEditing ? (
                    <span>
                      Auto: <strong>{smartStatusInfo.status}</strong> · {smartStatusInfo.reason}
                    </span>
                  ) : (
                    <span>Existing status preserved unless changed manually</span>
                  )}
                </p>
              </div>
            </div>

            {/* Quick Time Slots from Clinic Settings */}
            <div>
              <p className="text-[11px] font-medium text-[#68747C] mb-1.5">Quick Time Slots</p>
              <div className="flex flex-wrap gap-1.5">
                {quickSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTime(slot)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-mono transition-colors ${
                      time === slot
                        ? 'border-[#C6A46A]/65 bg-[#142B3C] text-[#FFFEFB] font-semibold'
                        : 'border-[#E5DFD3] bg-[#FFFEFB] text-[#3C4D58] hover:bg-[#EFECE4]'
                    }`}
                  >
                    {formatDisplayTime(slot)}
                  </button>
                ))}
              </div>
            </div>

            {/* Chief Complaint (Optional + Common Chips + Custom Text) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#3C4D58]">
                Chief Complaint <span className="font-normal text-[#68747C]">(Optional)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_COMPLAINTS.map((label) => {
                  const active = isComplaintChipActive(label);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleToggleComplaintChip(label)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#C6A46A]/65 bg-[#142B3C] text-[#FFFEFB]'
                          : 'border-[#E5DFD3] bg-[#EFECE4] text-[#3C4D58] hover:bg-[#F4F0E7]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <VoiceInputField value={chiefComplaint} onChangeValue={setChiefComplaint} label="Chief complaint">
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={chiefComplaint}
                    onChange={(e) => setChiefComplaint(e.target.value)}
                    placeholder="Select common complaint(s) above or type custom reason for visit..."
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3.5 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            {/* Additional Notes (Optional) */}
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Additional Notes <span className="font-normal text-[#68747C]">(Optional)</span>
              </label>
              <VoiceInputField value={notes} onChangeValue={setNotes} multiline label="Additional notes">
                {(ref) => (
                  <textarea
                    ref={ref}
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any additional appointment-related details, preparation, or patient preferences..."
                    className="w-full rounded-lg border border-[#DDD5C7] pl-3.5 pr-9 py-2.5 text-sm resize-y"
                  />
                )}
              </VoiceInputField>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 border-t border-[#EFECE4] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] px-5 py-2.5 text-sm font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 px-6 py-2.5 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
            >
              {saving
                ? isEditing
                  ? 'Updating...'
                  : 'Saving...'
                : isEditing
                ? 'Update Appointment'
                : 'Save Appointment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
