import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileText,
  Pill,
  Stethoscope,
  User,
  X,
} from 'lucide-react';
import { PatientCommGroup } from './WhatsAppAction';
import { VoiceInputField } from './VoiceInputButton';
import { buildAppointmentSmsMessage, validatePatientPhone } from '../lib/communication';
import {
  SIMPLE_PAYMENT_MODES,
  computeTreatmentLedger,
  isOverpayment,
  roundMoney,
} from '../lib/treatmentLedger';
import {
  buildAppointmentConfirmationMessage,
  formatCurrency,
  formatDisplayDate,
  formatDisplayTime,
  generateId,
  generateRequestId,
  getAppointmentDisplayStatusLabel,
  getTodayISO,
  inferLocaleFromCurrency,
  normalizeAppointmentType,
} from '../lib/utils';
import type {
  AppointmentRecord,
  ClinicDataset,
  PaymentMode,
  PaymentRecord,
  TreatmentRecord,
  TreatmentVisit,
} from '../types/pms';

interface OneVisitWorkspaceModalProps {
  open: boolean;
  appointment: AppointmentRecord | null;
  dataset: ClinicDataset;
  onClose: () => void;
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
  onUpdateAppointment: (
    updated: AppointmentRecord,
    previous: AppointmentRecord,
    summary: string
  ) => Promise<void>;
  onOpenPrescription: (patientId: string, appointmentId?: string) => void;
  onOpenPatient: (patientId: string) => void;
  onScheduleNextVisit: (patientId: string) => void;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

export function OneVisitWorkspaceModal({
  open,
  appointment,
  dataset,
  onClose,
  onUpdateTreatment,
  onRecordTreatmentPayment,
  onUpdateAppointment,
  onOpenPrescription,
  onOpenPatient,
  onScheduleNextVisit,
  onNotify,
}: OneVisitWorkspaceModalProps) {
  const todayISO = getTodayISO();
  const currency = dataset.settings.currencySymbol || '₹';
  const locale = inferLocaleFromCurrency(currency);

  const patient = useMemo(
    () => (appointment ? dataset.patients.find((p) => p.id === appointment.patientId) || null : null),
    [dataset.patients, appointment]
  );

  const patientTreatments = useMemo(() => {
    if (!appointment) return [];
    return dataset.treatments
      .filter((t) => t.patientId === appointment.patientId)
      .sort((a, b) =>
        `${b.treatmentDate || ''} ${b.updatedAt || b.createdAt || ''}`.localeCompare(
          `${a.treatmentDate || ''} ${a.updatedAt || a.createdAt || ''}`
        )
      );
  }, [dataset.treatments, appointment]);

  const patientLedgerMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeTreatmentLedger>>();
    const patientMap = new Map(
      dataset.patients.map((p) => [p.id, { name: p.name || p.id, phone: p.phone || '' }])
    );
    for (const tr of patientTreatments) {
      map.set(tr.id, computeTreatmentLedger(tr, dataset.payments, dataset.billing, patientMap));
    }
    return map;
  }, [patientTreatments, dataset.payments, dataset.billing, dataset.patients]);

  const latestPrescription = useMemo(() => {
    if (!appointment) return null;
    const list = dataset.prescriptions
      .filter((rx) => rx.patientId === appointment.patientId)
      .sort((a, b) =>
        `${b.prescriptionDate || ''} ${b.updatedAt || b.createdAt || ''}`.localeCompare(
          `${a.prescriptionDate || ''} ${a.updatedAt || a.createdAt || ''}`
        )
      );
    return list[0] || null;
  }, [dataset.prescriptions, appointment]);

  const [selectedTreatmentId, setSelectedTreatmentId] = useState('');
  const [visitNote, setVisitNote] = useState('');
  const [receivedToday, setReceivedToday] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [savingVisit, setSavingVisit] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const visitGuardRef = useRef(false);
  const paymentGuardRef = useRef(false);

  const enabledModes = useMemo<PaymentMode[]>(() => {
    const raw = dataset.settings.enabledPaymentMethods;
    return Array.isArray(raw) && raw.length > 0 ? raw : SIMPLE_PAYMENT_MODES;
  }, [dataset.settings.enabledPaymentMethods]);

  useEffect(() => {
    if (!open || !appointment) return;
    const preferred =
      patientTreatments.find((t) => t.status !== 'Done') || patientTreatments[0] || null;
    setSelectedTreatmentId(preferred?.id || '');
    setVisitNote('');
    setReceivedToday('');
    setPaymentMode(enabledModes[0] || 'Cash');
    setValidationError(null);
    visitGuardRef.current = false;
    paymentGuardRef.current = false;
  }, [open, appointment?.id]);

  // Keep selected treatment valid if dataset refreshes
  useEffect(() => {
    if (!open || !selectedTreatmentId) return;
    if (!patientTreatments.some((t) => t.id === selectedTreatmentId)) {
      const preferred =
        patientTreatments.find((t) => t.status !== 'Done') || patientTreatments[0] || null;
      setSelectedTreatmentId(preferred?.id || '');
    }
  }, [open, patientTreatments, selectedTreatmentId]);

  if (!open || !appointment) return null;

  const selectedTreatment =
    patientTreatments.find((t) => t.id === selectedTreatmentId) || null;
  const selectedLedger = selectedTreatment
    ? patientLedgerMap.get(selectedTreatment.id) || null
    : null;

  const totalAmount = selectedLedger ? selectedLedger.totalCharges : roundMoney(appointment.totalCharges || 0);
  const previouslyPaid = selectedLedger ? selectedLedger.totalPaid : 0;
  const currentDue = selectedLedger
    ? selectedLedger.remainingBalance
    : roundMoney(Math.max(0, totalAmount - previouslyPaid));

  const parsedReceived = Number(receivedToday);
  const validReceivedAmount =
    receivedToday.trim() !== '' && Number.isFinite(parsedReceived) && parsedReceived > 0
      ? roundMoney(parsedReceived)
      : 0;
  const remainingAfterPayment = roundMoney(
    Math.max(0, totalAmount - previouslyPaid - validReceivedAmount)
  );

  const displayPhone = patient?.phone || appointment.patientPhone || '';
  const hasValidPhone = validatePatientPhone(displayPhone).valid;
  const isMissedOrCancelled =
    appointment.status === 'No Show' || appointment.status === 'Cancelled';
  const isTeleConsult = normalizeAppointmentType(appointment.appointmentType) === 'Tele Consultation';

  const handleSaveVisitOnly = async () => {
    if (!selectedTreatment) {
      setValidationError('Select an existing treatment to attach today’s visit note.');
      return;
    }
    if (visitGuardRef.current || savingVisit || savingPayment) return;
    visitGuardRef.current = true;
    setValidationError(null);
    setSavingVisit(true);
    try {
      const nowIso = new Date().toISOString();
      const visit: TreatmentVisit = {
        id: generateId('VIS'),
        date: todayISO,
        procedurePerformed: selectedTreatment.treatmentName,
        clinicalNotes: visitNote.trim(),
        createdAt: nowIso,
      };
      const updatedTreatment: TreatmentRecord = {
        ...selectedTreatment,
        status: selectedTreatment.status === 'Advised' ? 'Started' : selectedTreatment.status || 'In Progress',
        visits: [...(selectedTreatment.visits || []), visit],
        updatedAt: nowIso,
      };
      await onUpdateTreatment(
        updatedTreatment,
        selectedTreatment,
        `Logged visit for "${selectedTreatment.treatmentName}" (${appointment.patientName})`
      );
      setVisitNote('');
    } catch (err: any) {
      onNotify('error', err?.message || 'Could not save visit entry.');
    } finally {
      visitGuardRef.current = false;
      setSavingVisit(false);
    }
  };

  const handleSavePayment = async () => {
    if (paymentGuardRef.current || savingPayment || savingVisit) return;
    if (receivedToday.trim() === '' || !Number.isFinite(parsedReceived) || parsedReceived <= 0) {
      setValidationError('Enter a valid amount received today greater than zero.');
      return;
    }
    if (selectedLedger && selectedLedger.isBillable && isOverpayment(validReceivedAmount, currentDue)) {
      setValidationError(
        `Amount exceeds remaining balance (${formatCurrency(currentDue, currency, locale)}).`
      );
      return;
    }

    paymentGuardRef.current = true;
    setValidationError(null);
    setSavingPayment(true);
    try {
      const nowIso = new Date().toISOString();
      const paymentId = generateId('PAY');
      const visitId = selectedTreatment ? generateId('VIS') : undefined;

      const payment: PaymentRecord = {
        id: paymentId,
        invoiceId: '',
        patientId: appointment.patientId,
        patientName: patient?.name || appointment.patientName,
        amount: validReceivedAmount,
        paymentDate: todayISO,
        paymentMode,
        notes: visitNote.trim()
          ? visitNote.trim()
          : `Visit payment (${appointment.id})`,
        treatmentId: selectedTreatment?.id || '',
        treatmentName: selectedTreatment?.treatmentName || appointment.chiefComplaint || 'Clinic Visit',
        visitId,
        createdAt: nowIso,
      };

      let updatedTreatment: TreatmentRecord | undefined;
      let previousTreatment: TreatmentRecord | undefined;

      if (selectedTreatment) {
        previousTreatment = selectedTreatment;
        const visit: TreatmentVisit = {
          id: visitId!,
          date: todayISO,
          procedurePerformed: selectedTreatment.treatmentName,
          clinicalNotes: visitNote.trim(),
          paymentId,
          paymentAmount: validReceivedAmount,
          paymentMode,
          createdAt: nowIso,
        };
        updatedTreatment = {
          ...selectedTreatment,
          status:
            selectedTreatment.status === 'Advised'
              ? 'Started'
              : selectedTreatment.status || 'In Progress',
          visits: [...(selectedTreatment.visits || []), visit],
          updatedAt: nowIso,
        };
      }

      await onRecordTreatmentPayment({
        payment,
        updatedTreatment,
        previousTreatment,
        requestId: generateRequestId(),
        auditSummary: `Visit payment of ${formatCurrency(
          validReceivedAmount,
          currency,
          locale
        )} for ${patient?.name || appointment.patientName}`,
      });

      setReceivedToday('');
      setVisitNote('');
    } catch (err: any) {
      onNotify('error', err?.message || 'Could not save payment.');
    } finally {
      paymentGuardRef.current = false;
      setSavingPayment(false);
    }
  };

  const handleQuickStatus = async (nextStatus: 'Checked In' | 'Completed') => {
    if (updatingStatus) return;
    setUpdatingStatus(true);
    try {
      await onUpdateAppointment(
        {
          ...appointment,
          status: nextStatus,
          checkedInAt:
            nextStatus === 'Checked In'
              ? appointment.checkedInAt || new Date().toISOString()
              : appointment.checkedInAt || '',
        },
        appointment,
        `Updated appointment ${appointment.id} status from ${appointment.status} to ${nextStatus}`
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#142B3C]/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="one-visit-workspace-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_24px_60px_rgba(20,43,60,0.22)]">
        {/* Header: Patient Details */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#E5DFD3] bg-[#FAF8F3] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="one-visit-workspace-title"
                className="font-display text-base sm:text-lg font-bold text-[#142B3C] truncate"
              >
                {patient?.name || appointment.patientName || 'Patient Visit'}
              </h2>
              <span className="rounded-md border border-[#C6A46A]/45 bg-[#E8D6B3]/40 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#8F6F36]">
                {appointment.patientId}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#68747C]">
              {formatDisplayDate(appointment.date)} · {formatDisplayTime(appointment.time)} ·{' '}
              {normalizeAppointmentType(appointment.appointmentType)} ·{' '}
              <span className="font-semibold text-[#142B3C]">
                {getAppointmentDisplayStatusLabel(appointment)}
              </span>
            </p>
            {(patient?.age || patient?.gender || patient?.medicalHistory) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                {(patient?.age || patient?.gender) && (
                  <span className="rounded border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-0.5 text-[#4B5861]">
                    {[patient?.age ? `${patient.age} yrs` : '', patient?.gender]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
                {patient?.medicalHistory && (
                  <span className="rounded border border-[#B98742]/35 bg-[#B98742]/10 px-2 py-0.5 font-medium text-[#8C6328]">
                    Medical: {patient.medicalHistory}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasValidPhone && (
              <PatientCommGroup
                phone={displayPhone}
                whatsappMessage={buildAppointmentConfirmationMessage({
                  clinic: dataset.settings,
                  patientName: patient?.name || appointment.patientName,
                  date: appointment.date,
                  time: appointment.time,
                  doctorName: dataset.settings.ownerName,
                  chiefComplaint: appointment.chiefComplaint,
                  appointmentId: appointment.id,
                  purpose: appointment.purpose,
                })}
                smsMessage={buildAppointmentSmsMessage({
                  clinic: dataset.settings,
                  patientName: patient?.name || appointment.patientName,
                  date: appointment.date,
                  time: appointment.time,
                  doctorName: dataset.settings.ownerName,
                })}
                whatsappTooltip="Message patient on WhatsApp"
                callTooltip="Call patient"
                smsTooltip="Send SMS"
              />
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close visit workspace"
              className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#EFECE4] hover:text-[#142B3C]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Missed / Cancelled Appointment Preservation Banner */}
          {isMissedOrCancelled && (
            <div className="rounded-xl border border-[#B94D4D]/30 bg-[#B94D4D]/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-[#9B3A3A]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <p>
                  This visit is recorded as <strong>{appointment.status}</strong>. Its history is
                  preserved and will not be overwritten. Schedule a new visit if the patient has
                  returned.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onScheduleNextVisit(appointment.patientId);
                }}
                className="df-btn-primary min-h-[38px] px-3.5 py-1.5 text-xs shrink-0"
              >
                <CalendarClock className="h-3.5 w-3.5 text-[#E8D6B3]" />
                Schedule New Visit
              </button>
            </div>
          )}

          {/* Quick Appointment Status Controls */}
          {!isMissedOrCancelled && appointment.status !== 'Completed' && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E5DFD3] bg-[#F7F5F0] px-3.5 py-2.5">
              <span className="text-xs font-medium text-[#68747C] mr-auto">
                Visit status:
              </span>
              {(appointment.status === 'Scheduled' || appointment.status === 'Confirmed') && (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => handleQuickStatus('Checked In')}
                  className="df-btn-secondary min-h-[36px] px-3 py-1 text-xs disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#247A63]" />
                  {isTeleConsult ? 'Mark Ready' : 'Check In'}
                </button>
              )}
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => handleQuickStatus('Completed')}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-[12px] border border-[#247A63]/35 bg-[#247A63]/12 px-3 py-1 text-xs font-semibold text-[#1D6350] hover:bg-[#247A63]/20 disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Visit Done
              </button>
            </div>
          )}

          {/* Section 1: Existing Treatments */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-[#9B7B42]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#142B3C]">
                Existing Treatments ({patientTreatments.length})
              </h3>
            </div>
            {patientTreatments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#DDD5C7] bg-[#FAF8F3] px-3.5 py-3 text-xs text-[#68747C]">
                No treatments logged yet for this patient. You can still record a standalone visit
                payment below or create a prescription.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {patientTreatments.slice(0, 6).map((tr) => {
                  const ledger = patientLedgerMap.get(tr.id);
                  const active = tr.id === selectedTreatmentId;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setSelectedTreatmentId(tr.id)}
                      className={`text-left rounded-xl border p-3 transition-all ${
                        active
                          ? 'border-[#C6A46A] bg-[#FAF5E9] shadow-[0_2px_8px_rgba(198,164,106,0.16)]'
                          : 'border-[#E5DFD3] bg-[#FFFEFB] hover:bg-[#FAF8F3]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#142B3C] truncate">
                          {tr.treatmentName}
                          {tr.toothNumber ? ` (Tooth #${tr.toothNumber})` : ''}
                        </span>
                        <span className="rounded border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-0.5 text-[10px] font-semibold text-[#4B5861] shrink-0">
                          {ledger?.status || tr.status || 'Done'}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums text-[#68747C]">
                        <span>Total: {formatCurrency(ledger?.totalCharges || 0, currency, locale)}</span>
                        <span className="text-[#247A63]">
                          Paid: {formatCurrency(ledger?.totalPaid || 0, currency, locale)}
                        </span>
                        <span
                          className={
                            (ledger?.remainingBalance || 0) > 0
                              ? 'text-[#9A6E31] font-semibold'
                              : 'text-[#68747C]'
                          }
                        >
                          Due: {formatCurrency(ledger?.remainingBalance || 0, currency, locale)}
                        </span>
                        <span>· {(tr.visits || []).length} visit(s)</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 2: Previous Clinical History & Existing Prescription */}
          <section className="rounded-xl border border-[#E5DFD3] bg-[#FAF8F3] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#9B7B42]" />
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#142B3C]">
                  History & Latest Prescription
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPrescription(appointment.patientId, appointment.id);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#C6A46A]/45 bg-[#FFFEFB] px-2.5 py-1 text-[11px] font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/40"
              >
                <Pill className="h-3 w-3" />
                {latestPrescription ? 'Open / New Rx' : 'Create Rx (Optional)'}
              </button>
            </div>
            {appointment.chiefComplaint && (
              <p className="text-xs text-[#253A4A]">
                <span className="font-semibold">Chief complaint:</span> {appointment.chiefComplaint}
              </p>
            )}
            {latestPrescription ? (
              <div className="text-xs text-[#4B5861] space-y-1">
                <p>
                  <span className="font-semibold text-[#142B3C]">Last Rx:</span>{' '}
                  {formatDisplayDate(latestPrescription.prescriptionDate)}
                  {latestPrescription.diagnosis ? ` · ${latestPrescription.diagnosis}` : ''}
                </p>
                {latestPrescription.medicines?.length > 0 && (
                  <p className="text-[11px] text-[#68747C] truncate">
                    Medicines:{' '}
                    {latestPrescription.medicines
                      .map((m) => m.name)
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[#68747C]">
                No previous prescription. Writing a new prescription is optional on follow-up visits.
              </p>
            )}
          </section>

          {/* Section 3: Today's Visit Note + Unified Payment */}
          <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#247A63]" />
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#142B3C]">
                  Today’s Visit & Payment
                </h3>
              </div>
              <span className="text-[10px] text-[#68747C]">
                No auto-invoice on partial payment
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Clinical Note <span className="font-normal text-[#68747C]">(optional)</span>
              </label>
              <VoiceInputField
                value={visitNote}
                onChangeValue={setVisitNote}
                multiline
                label="Clinical notes"
              >
                {(ref) => (
                  <textarea
                    ref={ref}
                    rows={2}
                    value={visitNote}
                    onChange={(e) => setVisitNote(e.target.value)}
                    placeholder="e.g., Access opening done, BMP complete, temporary dressing placed..."
                    className="w-full rounded-xl border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-10 py-2 text-sm text-[#172B3A]"
                  />
                )}
              </VoiceInputField>
            </div>

            {/* Balance Summary Grid */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-[#E5DFD3] bg-[#F7F5F0] px-2 py-2.5">
                <p className="text-[10px] font-medium text-[#68747C]">Total</p>
                <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#142B3C] tabular-nums">
                  {formatCurrency(totalAmount, currency, locale)}
                </p>
              </div>
              <div className="rounded-xl border border-[#247A63]/25 bg-[#247A63]/8 px-2 py-2.5">
                <p className="text-[10px] font-medium text-[#1D6350]">Prev. Paid</p>
                <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#247A63] tabular-nums">
                  {formatCurrency(previouslyPaid, currency, locale)}
                </p>
              </div>
              <div className="rounded-xl border border-[#C6A46A]/45 bg-[#FAF5E9] px-2 py-2.5">
                <p className="text-[10px] font-medium text-[#8F6F36]">Remaining</p>
                <p className="mt-0.5 font-mono text-xs sm:text-sm font-bold text-[#9A6E31] tabular-nums">
                  {formatCurrency(remainingAfterPayment, currency, locale)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Received Today ({currency})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={receivedToday}
                  onChange={(e) => {
                    setReceivedToday(e.target.value);
                    setValidationError(null);
                  }}
                  placeholder={currentDue > 0 ? String(currentDue) : '0'}
                  className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm font-mono text-[#142B3C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                  className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm text-[#142B3C]"
                >
                  {enabledModes.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {validationError && (
              <p className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/10 px-3 py-2 text-xs text-[#9B3A3A]">
                {validationError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={savingPayment || savingVisit}
                onClick={handleSavePayment}
                className="df-btn-primary min-h-[42px] px-4 py-2 text-xs disabled:opacity-60"
              >
                <CreditCard className="h-3.5 w-3.5 text-[#E8D6B3]" />
                {savingPayment ? 'Saving Payment...' : 'Save Payment'}
              </button>
              {selectedTreatment && (
                <button
                  type="button"
                  disabled={savingVisit || savingPayment}
                  onClick={handleSaveVisitOnly}
                  className="df-btn-secondary min-h-[42px] px-4 py-2 text-xs disabled:opacity-60"
                >
                  <Stethoscope className="h-3.5 w-3.5 text-[#247A63]" />
                  {savingVisit ? 'Saving Visit...' : 'Save Visit Note Only'}
                </button>
              )}
            </div>
          </section>

          {/* Footer Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE4] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPatient(appointment.patientId);
                }}
                className="df-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs"
              >
                <User className="h-3.5 w-3.5 text-[#142B3C]" />
                Open Patient
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onScheduleNextVisit(appointment.patientId);
                }}
                className="df-btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs"
              >
                <CalendarClock className="h-3.5 w-3.5 text-[#9B7B42]" />
                Schedule Next Visit
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl px-4 py-1.5 text-xs font-semibold text-[#68747C] hover:bg-[#EFECE4] hover:text-[#142B3C]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
