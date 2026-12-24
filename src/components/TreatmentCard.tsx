import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileText,
  Pill,
  Receipt,
  Stethoscope,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { PaymentReceiptModal, type PaymentReceiptData } from './PaymentReceiptModal';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import {
  SIMPLE_PAYMENT_MODES,
  TREATMENT_STATUS_LIST,
  buildTreatmentPaymentReminderMessage,
  isOverpayment,
  normalizeCoreTreatmentStatus,
  normalizePaymentMode,
  roundMoney,
  type TreatmentLedgerEntry,
} from '../lib/treatmentLedger';
import { PatientCommGroup } from './WhatsAppAction';
import { buildPaymentSmsMessage } from '../lib/communication';
import {
  formatCurrency,
  formatDisplayDate,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type {
  ClinicSettings,
  PaymentMode,
  PaymentRecord,
  TreatmentRecord,
  TreatmentStatus,
  TreatmentVisit,
} from '../types/pms';

export function getTreatmentStatusStyle(status: TreatmentStatus): string {
  switch (status) {
    case 'Done':
      return 'border-[#42B883]/30 bg-[#42B883]/12 text-[#7ED9B0]';
    case 'In Progress':
      return 'border-[#38A8A0]/30 bg-[#38A8A0]/12 text-[#7CE0D8]';
    case 'Started':
      return 'border-[#D6B46A]/30 bg-[#D6B46A]/10 text-[#E8CC8D]';
    default:
      return 'border-[#E6AE52]/30 bg-[#E6AE52]/12 text-[#F5D391]';
  }
}

interface TreatmentCardProps {
  entry: TreatmentLedgerEntry;
  settings: ClinicSettings;
  defaultExpanded?: boolean;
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
  onGeneratePrescription?: (patientId: string, appointmentId?: string) => void;
  onGenerateInvoice?: (patientId: string, appointmentId?: string, treatmentId?: string) => void;
}

export function TreatmentCard({
  entry,
  settings,
  defaultExpanded = false,
  onUpdateTreatment,
  onRecordTreatmentPayment,
  onGeneratePrescription,
  onGenerateInvoice,
}: TreatmentCardProps) {
  const { treatment, status, totalCharges, totalPaid, remainingBalance, payments, isBillable } =
    entry;
  const currency = settings.currencySymbol || '₹';

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [activeForm, setActiveForm] = useState<'none' | 'visit' | 'payment'>('none');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<PaymentReceiptData | null>(null);

  // Add Visit form state
  const [visitDate, setVisitDate] = useState(getTodayISO());
  const [visitProcedure, setVisitProcedure] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [visitPayAmount, setVisitPayAmount] = useState('');
  const [visitPayMode, setVisitPayMode] = useState<string>('');
  const visitReqRef = useRef<string>(generateRequestId());

  // Add Payment form state
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payMode, setPayMode] = useState<string>('');
  const [payNotes, setPayNotes] = useState('');
  const payReqRef = useRef<string>(generateRequestId());

  // Explicit overpayment confirmation state
  const [confirmOverpay, setConfirmOverpay] = useState<{
    source: 'visit' | 'payment';
    amount: number;
  } | null>(null);

  const visits = useMemo(
    () =>
      [...(treatment.visits || [])].sort((a, b) =>
        `${b.date || ''} ${b.createdAt || ''}`.localeCompare(`${a.date || ''} ${a.createdAt || ''}`)
      ),
    [treatment.visits]
  );

  const treatmentLabel = treatment.toothNumber
    ? `${treatment.treatmentName} (Tooth #${treatment.toothNumber})`
    : treatment.treatmentName;

  const waReminderMessage = useMemo(() => {
    if (!isBillable || remainingBalance <= 0) return null;
    return buildTreatmentPaymentReminderMessage({
      clinic: settings,
      patientName: entry.patientName,
      treatmentName: treatment.treatmentName,
      toothNumber: treatment.toothNumber,
      remainingBalance,
    });
  }, [isBillable, remainingBalance, entry.patientName, settings, treatment]);

  const smsReminderMessage = useMemo(() => {
    if (!isBillable || remainingBalance <= 0) return null;
    return buildPaymentSmsMessage({
      clinic: settings,
      patientName: entry.patientName,
      treatmentName: treatment.treatmentName,
      toothNumber: treatment.toothNumber,
      pendingAmount: remainingBalance,
    });
  }, [isBillable, remainingBalance, entry.patientName, settings, treatment]);

  const handleStatusChange = async (nextRaw: string) => {
    const nextStatus = normalizeCoreTreatmentStatus(nextRaw);
    if (nextStatus === status || busy) return;
    setBusy(true);
    setFormError(null);
    try {
      const updated: TreatmentRecord = {
        ...treatment,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      await onUpdateTreatment(
        updated,
        treatment,
        `Updated status of ${treatmentLabel} to ${nextStatus}`
      );
    } catch (err: any) {
      setFormError(err?.message || 'Could not update treatment status.');
    } finally {
      setBusy(false);
    }
  };

  const openReceiptFor = (p: PaymentRecord, newTotalPaid?: number) => {
    const paidSum = newTotalPaid !== undefined ? newTotalPaid : totalPaid;
    const rem = status === 'Advised' ? 0 : Math.max(0, roundMoney(totalCharges - paidSum));
    setReceiptData({
      receiptId: p.id,
      patientName: entry.patientName,
      patientId: treatment.patientId,
      patientPhone: entry.patientPhone,
      treatmentLabel,
      amountReceived: p.amount,
      paymentDate: p.paymentDate,
      paymentMode: p.paymentMode || 'Not Specified',
      totalCharges,
      totalPaid: paidSum,
      remainingBalance: rem,
      notes: p.notes,
    });
  };

  const executeSaveVisit = async (overrideConfirmed = false) => {
    if (busy) return;
    setFormError(null);
    if (!visitProcedure.trim()) {
      setFormError('Please enter the procedure performed during this visit.');
      return;
    }

    const amt = visitPayAmount.trim() ? roundMoney(Number(visitPayAmount)) : 0;
    if (amt < 0 || !Number.isFinite(amt)) {
      setFormError('Payment amount must be a valid positive number.');
      return;
    }

    if (amt > 0 && isBillable && !overrideConfirmed && isOverpayment(amt, remainingBalance)) {
      setConfirmOverpay({ source: 'visit', amount: amt });
      return;
    }

    const now = new Date().toISOString();
    const visitId = generateId('VIS');
    const resolvedMode: PaymentMode = normalizePaymentMode(visitPayMode);

    let payment: PaymentRecord | undefined;
    if (amt > 0) {
      payment = {
        id: generateId('PAY'),
        invoiceId: '',
        patientId: treatment.patientId,
        patientName: entry.patientName,
        amount: amt,
        paymentDate: visitDate || getTodayISO(),
        paymentMode: resolvedMode,
        notes: visitProcedure.trim(),
        treatmentId: treatment.id,
        treatmentName: treatmentLabel,
        visitId,
        createdAt: now,
      };
    }

    const newVisit: TreatmentVisit = {
      id: visitId,
      date: visitDate || getTodayISO(),
      procedurePerformed: visitProcedure.trim(),
      clinicalNotes: visitNotes.trim(),
      ...(payment
        ? {
            paymentId: payment.id,
            paymentAmount: payment.amount,
            paymentMode: payment.paymentMode,
          }
        : {}),
      createdAt: now,
    };

    const updatedTreatment: TreatmentRecord = {
      ...treatment,
      visits: [...(treatment.visits || []), newVisit],
      // Automatically mark an Advised treatment as Started ONLY when a visit is actually performed
      status: status === 'Advised' ? 'Started' : status,
      updatedAt: now,
    };

    setBusy(true);
    try {
      if (payment) {
        await onRecordTreatmentPayment({
          payment,
          updatedTreatment,
          previousTreatment: treatment,
          requestId: visitReqRef.current,
          auditSummary: `Added visit ${visitId} and payment ${payment.id} (${formatCurrency(payment.amount, currency)}, ${payment.paymentMode}) for ${treatmentLabel}`,
        });
      } else {
        await onUpdateTreatment(
          updatedTreatment,
          treatment,
          `Added visit ${visitId} (${newVisit.procedurePerformed}) for ${treatmentLabel}`
        );
      }

      setVisitProcedure('');
      setVisitNotes('');
      setVisitPayAmount('');
      setVisitPayMode('');
      setVisitDate(getTodayISO());
      visitReqRef.current = generateRequestId();
      setActiveForm('none');
      setExpanded(true);

      if (payment) {
        openReceiptFor(payment, roundMoney(totalPaid + payment.amount));
      }
    } catch (err: any) {
      setFormError(err?.message || 'Could not save visit.');
    } finally {
      setBusy(false);
    }
  };

  const executeSavePayment = async (overrideConfirmed = false) => {
    if (busy) return;
    setFormError(null);
    const amt = roundMoney(Number(payAmount));
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Please enter a valid Amount Received greater than 0.');
      return;
    }

    if (isBillable && !overrideConfirmed && isOverpayment(amt, remainingBalance)) {
      setConfirmOverpay({ source: 'payment', amount: amt });
      return;
    }

    const now = new Date().toISOString();
    const resolvedMode: PaymentMode = normalizePaymentMode(payMode);
    const payment: PaymentRecord = {
      id: generateId('PAY'),
      invoiceId: '',
      patientId: treatment.patientId,
      patientName: entry.patientName,
      amount: amt,
      paymentDate: payDate || getTodayISO(),
      paymentMode: resolvedMode,
      notes: payNotes.trim(),
      treatmentId: treatment.id,
      treatmentName: treatmentLabel,
      createdAt: now,
    };

    setBusy(true);
    try {
      await onRecordTreatmentPayment({
        payment,
        requestId: payReqRef.current,
        auditSummary: `Recorded payment ${payment.id} (${formatCurrency(amt, currency)}, ${resolvedMode}) for ${treatmentLabel}`,
      });
      setPayAmount('');
      setPayNotes('');
      setPayMode('');
      setPayDate(getTodayISO());
      payReqRef.current = generateRequestId();
      setActiveForm('none');
      setExpanded(true);
      openReceiptFor(payment, roundMoney(totalPaid + amt));
    } catch (err: any) {
      setFormError(err?.message || 'Could not save payment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="rounded-xl border border-white/[0.08] bg-[#171C22] overflow-hidden transition-shadow hover:shadow-xs">
        {/* Card Header */}
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[#F5F5F2]">
                  {treatment.treatmentName}
                </h3>
                {treatment.toothNumber && (
                  <span className="rounded-md bg-[#D6B46A]/10 border border-[#D6B46A]/30 px-2 py-0.5 font-mono text-xs font-bold text-[#E8CC8D]">
                    #{treatment.toothNumber}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A6ADB7] mt-0.5">
                {entry.patientName}{' '}
                {entry.patientPhone && (
                  <span className="font-mono text-[#8E96A4]">· {entry.patientPhone}</span>
                )}{' '}
                · <span className="font-mono text-[#8E96A4]">{formatDisplayDate(treatment.treatmentDate)}</span>
              </p>
              {(treatment.details || treatment.notes) && (
                <p className="text-xs text-[#8E96A4] mt-1 line-clamp-2">
                  {treatment.details}
                  {treatment.details && treatment.notes ? ' · ' : ''}
                  {treatment.notes}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={status}
                disabled={busy}
                onChange={(e) => handleStatusChange(e.target.value)}
                aria-label="Treatment status"
                className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${getTreatmentStatusStyle(
                  status
                )}`}
              >
                {TREATMENT_STATUS_LIST.map((st) => (
                  <option key={st} value={st} className="bg-[#171C22] text-[#F5F5F2] font-medium">
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Simple Financial Summary Row */}
          {status === 'Advised' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E6AE52]/30 bg-[#E6AE52]/12 px-3 py-2 text-xs">
              <div className="text-[#F5D391]">
                <span className="font-semibold">Estimated Charges: </span>
                <span className="font-mono font-bold">
                  {formatCurrency(totalCharges, currency)}
                </span>
                <span className="ml-2 text-[#F5D391]">
                  · Advised (no payment due yet)
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleStatusChange('Started')}
                className="rounded-md bg-[#E6AE52] px-2.5 py-1 text-[11px] font-semibold text-[#0B0D10] hover:bg-[#E6AE52] disabled:opacity-60"
              >
                Start Treatment
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/[0.06] bg-[#12161B] px-3 py-2 text-xs">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8E96A4]">
                  Total Charges
                </p>
                <p className="font-mono text-sm font-bold text-[#F5F5F2] tabular-nums">
                  {formatCurrency(totalCharges, currency)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8E96A4]">
                  Total Paid
                </p>
                <p className="font-mono text-sm font-bold text-[#42B883] tabular-nums">
                  {formatCurrency(totalPaid, currency)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8E96A4]">
                  Remaining
                </p>
                <p
                  className={`font-mono text-sm font-bold tabular-nums ${
                    remainingBalance > 0 ? 'text-[#E6AE52]' : 'text-[#42B883]'
                  }`}
                >
                  {formatCurrency(remainingBalance, currency)}
                </p>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setActiveForm((f) => (f === 'visit' ? 'none' : 'visit'));
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeForm === 'visit'
                    ? 'border-[#D6B46A]/65 bg-[#D6B46A] text-[#0B0D10]'
                    : 'border-[#D6B46A]/30 bg-[#D6B46A]/10 text-[#E8CC8D] hover:bg-[#D6B46A]/16'
                }`}
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Add Visit
              </button>

              {status !== 'Advised' && (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setActiveForm((f) => (f === 'payment' ? 'none' : 'payment'));
                  }}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeForm === 'payment'
                      ? 'border-amber-600 bg-[#E6AE52] text-[#0B0D10]'
                      : 'border-[#E6AE52]/30 bg-[#E6AE52]/12 text-[#F5D391] hover:bg-[#E6AE52]/18'
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Add Payment
                </button>
              )}

              {isBillable && remainingBalance > 0 && waReminderMessage && smsReminderMessage && (
                <PatientCommGroup
                  phone={entry.patientPhone}
                  whatsappMessage={waReminderMessage}
                  smsMessage={smsReminderMessage}
                  whatsappTooltip="Send treatment balance reminder on WhatsApp"
                  callTooltip="Call patient"
                  smsTooltip="Send treatment balance reminder SMS"
                />
              )}

              {onGeneratePrescription && (
                <button
                  type="button"
                  onClick={() => onGeneratePrescription(treatment.patientId, treatment.appointmentId)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171C22] px-2.5 py-1.5 text-xs font-medium text-[#C7CDD6] hover:bg-[#12161B]"
                >
                  <Pill className="h-3.5 w-3.5 text-[#D6B46A]" />
                  Rx
                </button>
              )}

              {onGenerateInvoice && (
                <button
                  type="button"
                  onClick={() =>
                    onGenerateInvoice(treatment.patientId, treatment.appointmentId, treatment.id)
                  }
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171C22] px-2.5 py-1.5 text-xs font-medium text-[#C7CDD6] hover:bg-[#12161B]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#38A8A0]" />
                  Invoice
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/[0.08] px-2.5 py-1 text-xs font-medium text-[#A6ADB7] hover:bg-[#12161B]"
            >
              <span>
                {visits.length} {visits.length === 1 ? 'visit' : 'visits'} · {payments.length}{' '}
                {payments.length === 1 ? 'payment' : 'payments'}
              </span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {formError && (
            <div className="rounded-lg border border-[#E36B6B]/30 bg-[#E36B6B]/12 px-3 py-2 text-xs text-[#F3A5A5]">
              {formError}
            </div>
          )}
        </div>

        {/* Inline Add Visit Form */}
        {activeForm === 'visit' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeSaveVisit(false);
            }}
            className="border-t border-[#D6B46A]/30 bg-[#D6B46A]/10 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-[#D6B46A]" />
                <p className="text-xs font-bold text-[#E8CC8D]">
                  Add Visit for {treatmentLabel}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <VoiceLanguageToggle />
                <button
                  type="button"
                  onClick={() => setActiveForm('none')}
                  className="rounded p-1 text-[#8E96A4] hover:bg-[#171C22]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Visit Date <span className="text-[#E36B6B]">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] px-2.5 py-1.5 text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Procedure Performed <span className="text-[#E36B6B]">*</span>
                </label>
                <VoiceInputField
                  value={visitProcedure}
                  onChangeValue={setVisitProcedure}
                  size="xs"
                  label="Procedure performed"
                >
                  {(ref) => (
                    <input
                      ref={ref}
                      type="text"
                      required
                      value={visitProcedure}
                      onChange={(e) => setVisitProcedure(e.target.value)}
                      placeholder="e.g., Access opening & BMP, Obturation, Dressing change..."
                      className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] pl-3 pr-8 py-1.5 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Clinical Notes
                </label>
                <VoiceInputField
                  value={visitNotes}
                  onChangeValue={setVisitNotes}
                  size="xs"
                  label="Visit clinical notes"
                >
                  {(ref) => (
                    <input
                      ref={ref}
                      type="text"
                      value={visitNotes}
                      onChange={(e) => setVisitNotes(e.target.value)}
                      placeholder="Working length, dressing placed, next step..."
                      className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] pl-3 pr-8 py-1.5 text-sm"
                    />
                  )}
                </VoiceInputField>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Payment Received (Opt, {currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={visitPayAmount}
                  onChange={(e) => setVisitPayAmount(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] px-2.5 py-1.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Payment Mode (Opt)
                </label>
                <select
                  value={visitPayMode}
                  onChange={(e) => setVisitPayMode(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] px-2.5 py-1.5 text-sm"
                >
                  <option value="">Not Specified</option>
                  {SIMPLE_PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {status === 'Advised' && (
              <p className="text-[11px] text-[#F5D391]">
                Saving a visit will automatically change this treatment status from Advised to Started.
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveForm('none')}
                className="min-h-[36px] rounded-lg border border-white/[0.08] bg-[#171C22] px-3 py-1.5 text-xs font-medium text-[#C7CDD6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[36px] rounded-lg bg-[#D6B46A] px-4 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] disabled:opacity-60"
              >
                {busy ? 'Saving...' : 'Save Visit'}
              </button>
            </div>
          </form>
        )}

        {/* Inline Add Payment Form */}
        {activeForm === 'payment' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeSavePayment(false);
            }}
            className="border-t border-[#E6AE52]/30 bg-[#E6AE52]/12 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#F5D391]">
                Add Payment · Remaining Balance:{' '}
                <span className="font-mono">{formatCurrency(remainingBalance, currency)}</span>
              </p>
              <button
                type="button"
                onClick={() => setActiveForm('none')}
                className="rounded p-1 text-[#8E96A4] hover:bg-[#171C22]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Amount Received ({currency}) <span className="text-[#E36B6B]">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder={remainingBalance > 0 ? String(remainingBalance) : '0'}
                  className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] px-2.5 py-1.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] px-2.5 py-1.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Payment Mode (Optional)
                </label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] px-2.5 py-1.5 text-sm"
                >
                  <option value="">Not Specified</option>
                  {SIMPLE_PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#C7CDD6] mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="UPI ref / remark"
                  className="w-full min-h-[38px] rounded-lg border border-white/14 bg-[#171C22] px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveForm('none')}
                className="min-h-[36px] rounded-lg border border-white/[0.08] bg-[#171C22] px-3 py-1.5 text-xs font-medium text-[#C7CDD6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[36px] rounded-lg bg-[#E6AE52] px-4 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-[#E6AE52] disabled:opacity-60"
              >
                {busy ? 'Saving...' : 'Save Payment'}
              </button>
            </div>
          </form>
        )}

        {/* Expanded Visits & Payment History */}
        {expanded && (
          <div className="border-t border-white/[0.08] bg-[#12161B] p-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Visits */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#A6ADB7]">
                Visits ({visits.length})
              </p>
              {visits.length === 0 ? (
                <p className="text-xs text-[#8E96A4]">
                  No visits recorded yet. Click "Add Visit" for multi-visit procedures like RCT.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {visits.map((v, idx) => (
                    <div
                      key={v.id}
                      className="rounded-lg border border-white/[0.08] bg-[#171C22] px-3 py-2 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F5F5F2]">
                          Visit {visits.length - idx}: {v.procedurePerformed}
                        </span>
                        <span className="font-mono text-[11px] text-[#8E96A4] shrink-0">
                          {formatDisplayDate(v.date)}
                        </span>
                      </div>
                      {v.clinicalNotes && (
                        <p className="text-[#A6ADB7]">{v.clinicalNotes}</p>
                      )}
                      {v.paymentAmount && v.paymentAmount > 0 && (
                        <p className="text-[11px] font-mono text-[#42B883] font-semibold">
                          Paid {formatCurrency(v.paymentAmount, currency)} ({v.paymentMode || 'Not Specified'})
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payments */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#A6ADB7]">
                Payments ({payments.length})
              </p>
              {payments.length === 0 ? (
                <p className="text-xs text-[#8E96A4]">No payments recorded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#171C22] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-[#F5F5F2]">
                          {formatCurrency(p.amount, currency)}{' '}
                          <span className="font-sans font-medium text-[#E8CC8D]">
                            · {p.paymentMode || 'Not Specified'}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#8E96A4] font-mono">
                          {formatDisplayDate(p.paymentDate)} · {p.id}
                          {p.notes ? ` · ${p.notes}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openReceiptFor(p)}
                        className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#12161B] px-2.5 py-1 text-[11px] font-semibold text-[#C7CDD6] hover:bg-[#1D242C] shrink-0"
                      >
                        <Receipt className="h-3 w-3 text-[#D6B46A]" />
                        Receipt
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmOverpay)}
        title="Payment exceeds remaining balance"
        description={`The amount entered (${formatCurrency(
          confirmOverpay?.amount || 0,
          currency
        )}) is greater than the current remaining balance (${formatCurrency(
          remainingBalance,
          currency
        )}) for ${treatmentLabel}. Do you still want to record this payment?`}
        confirmLabel="Yes, Record Payment"
        tone="danger"
        busy={busy}
        onConfirm={() => {
          const src = confirmOverpay?.source;
          setConfirmOverpay(null);
          if (src === 'visit') executeSaveVisit(true);
          else if (src === 'payment') executeSavePayment(true);
        }}
        onCancel={() => setConfirmOverpay(null)}
      />

      <PaymentReceiptModal
        receipt={receiptData}
        settings={settings}
        onClose={() => setReceiptData(null)}
      />
    </>
  );
}
