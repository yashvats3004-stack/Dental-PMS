import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, CreditCard, Receipt, Search, X } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { PaymentReceiptModal, type PaymentReceiptData } from './PaymentReceiptModal';
import {
  SIMPLE_PAYMENT_MODES,
  isOverpayment,
  normalizePaymentMode,
  roundMoney,
  type OutstandingLedgerItem,
} from '../lib/treatmentLedger';
import {
  formatCurrency,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type { ClinicSettings, PatientRecord, PaymentMode, PaymentRecord } from '../types/pms';

interface QuickPaymentPanelProps {
  patients: PatientRecord[];
  outstandingItems: OutstandingLedgerItem[];
  allItems: OutstandingLedgerItem[];
  settings: ClinicSettings;
  preselectItem?: { patientId: string; itemId: string } | null;
  onClearPreselect?: () => void;
  onRecordPayment: (params: {
    payment: PaymentRecord;
    requestId: string;
    auditSummary: string;
  }) => Promise<void>;
}

export function QuickPaymentPanel({
  patients,
  outstandingItems,
  allItems,
  settings,
  preselectItem,
  onClearPreselect,
  onRecordPayment,
}: QuickPaymentPanelProps) {
  const currency = settings.currencySymbol || '₹';

  const [query, setQuery] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentMode, setPaymentMode] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOverpay, setConfirmOverpay] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<PaymentReceiptData | null>(null);
  const reqIdRef = useRef<string>(generateRequestId());

  // Sync external "Collect" clicks from Outstanding Patient List
  useEffect(() => {
    if (!preselectItem) return;
    setSelectedPatientId(preselectItem.patientId);
    setSelectedItemId(preselectItem.itemId);
    setAmount('');
    setPaymentDate(getTodayISO());
    setPaymentMode('');
    setNotes('');
    setError(null);
    const p = patients.find((pt) => pt.id === preselectItem.patientId);
    if (p) setQuery(p.name || p.phone || '');
    onClearPreselect?.();
  }, [preselectItem, patients, onClearPreselect]);

  const patientMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = query.replace(/\D/g, '');
    if (!q && !digits) return [];
    return patients
      .filter((p) => {
        if (q && (p.name || '').toLowerCase().includes(q)) return true;
        if (q && (p.id || '').toLowerCase().includes(q)) return true;
        if (digits && (p.phone || '').replace(/\D/g, '').includes(digits)) return true;
        return false;
      })
      .slice(0, 8);
  }, [patients, query]);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) || null,
    [patients, selectedPatientId]
  );

  const patientOutstanding = useMemo(() => {
    if (!selectedPatientId) return [];
    return outstandingItems.filter((item) => item.patientId === selectedPatientId);
  }, [outstandingItems, selectedPatientId]);

  const patientTotalPaid = useMemo(() => {
    if (!selectedPatientId) return 0;
    return roundMoney(
      allItems
        .filter((i) => i.patientId === selectedPatientId)
        .reduce((s, i) => s + i.totalPaid, 0)
    );
  }, [allItems, selectedPatientId]);

  const selectedItem = useMemo(() => {
    if (!selectedItemId) return null;
    return patientOutstanding.find((i) => i.id === selectedItemId) || null;
  }, [patientOutstanding, selectedItemId]);

  const handleSelectPatient = (p: PatientRecord) => {
    setSelectedPatientId(p.id);
    setQuery(p.name || p.phone || '');
    setError(null);
    const matches = outstandingItems.filter((i) => i.patientId === p.id);
    setSelectedItemId(matches.length === 1 ? matches[0].id : '');
    setAmount('');
  };

  const resetSelection = () => {
    setSelectedPatientId('');
    setSelectedItemId('');
    setQuery('');
    setAmount('');
    setPaymentMode('');
    setNotes('');
    setError(null);
  };

  const executeSave = async (overrideConfirmed = false) => {
    if (saving) return;
    setError(null);
    if (!selectedPatient) {
      setError('Please search and select a patient.');
      return;
    }
    if (!selectedItem) {
      setError('Please select a treatment before recording payment.');
      return;
    }

    const numericAmt = roundMoney(Number(amount));
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      setError('Please enter a valid Amount Received greater than 0.');
      return;
    }

    if (!overrideConfirmed && isOverpayment(numericAmt, selectedItem.remainingBalance)) {
      setConfirmOverpay(true);
      return;
    }

    const now = new Date().toISOString();
    const resolvedMode: PaymentMode = normalizePaymentMode(paymentMode);
    const treatmentLabel = selectedItem.toothNumber
      ? `${selectedItem.treatmentName} (Tooth #${selectedItem.toothNumber})`
      : selectedItem.treatmentName;

    const payment: PaymentRecord = {
      id: generateId('PAY'),
      invoiceId: selectedItem.kind === 'legacy-invoice' ? selectedItem.invoiceId || '' : '',
      patientId: selectedPatient.id,
      patientName: selectedPatient.name || selectedItem.patientName,
      amount: numericAmt,
      paymentDate: paymentDate || getTodayISO(),
      paymentMode: resolvedMode,
      notes: notes.trim(),
      treatmentId: selectedItem.kind === 'treatment' ? selectedItem.treatmentId : undefined,
      treatmentName: treatmentLabel,
      createdAt: now,
    };

    const newTotalPaid = roundMoney(selectedItem.totalPaid + numericAmt);
    const newRemaining = roundMoney(Math.max(0, selectedItem.totalCharges - newTotalPaid));

    setSaving(true);
    try {
      await onRecordPayment({
        payment,
        requestId: reqIdRef.current,
        auditSummary: `Quick payment ${payment.id} (${formatCurrency(numericAmt, currency)}, ${resolvedMode}) for ${treatmentLabel}`,
      });
      reqIdRef.current = generateRequestId();
      setAmount('');
      setPaymentMode('');
      setNotes('');
      setPaymentDate(getTodayISO());
      setLastReceipt({
        receiptId: payment.id,
        referenceLabel: selectedItem.kind === 'legacy-invoice' ? 'Invoice #' : undefined,
        referenceValue: selectedItem.kind === 'legacy-invoice' ? selectedItem.invoiceId : undefined,
        patientName: selectedPatient.name,
        patientId: selectedPatient.id,
        patientPhone: selectedPatient.phone,
        treatmentLabel,
        amountReceived: numericAmt,
        paymentDate: payment.paymentDate,
        paymentMode: resolvedMode,
        totalCharges: selectedItem.totalCharges,
        totalPaid: newTotalPaid,
        remainingBalance: newRemaining,
        notes: payment.notes,
      });
    } catch (err: any) {
      setError(err?.message || 'Could not save payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <section className="rounded-2xl border border-[#C6A46A]/30 bg-gradient-to-br from-teal-50/60 via-white to-amber-50/30 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 text-[#FFFEFB] shrink-0">
              <CreditCard className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#172B3A]">
                Quick Payment Collection
              </h2>
              <p className="text-xs text-[#68747C]">
                Collect directly by patient name or mobile number without opening a prescription.
              </p>
            </div>
          </div>
          {selectedPatient && (
            <button
              type="button"
              onClick={resetSelection}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1 text-xs font-medium text-[#68747C] hover:bg-[#EFECE4]"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {/* Step 1: Search Patient */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68747C]" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (selectedPatientId) {
                setSelectedPatientId('');
                setSelectedItemId('');
              }
            }}
            placeholder="Step 1: Search patient by name or mobile number..."
            className="w-full min-h-[42px] rounded-xl border border-[#DDD5C7] bg-[#FFFEFB] pl-9 pr-3 py-2 text-sm focus:border-[#C6A46A]/65 focus:outline-none"
          />

          {!selectedPatient && patientMatches.length > 0 && (
            <div className="mt-1.5 rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] shadow-md divide-y divide-[#EFECE4] max-h-60 overflow-y-auto">
              {patientMatches.map((p) => {
                const dueCount = outstandingItems.filter((i) => i.patientId === p.id).length;
                const dueTotal = roundMoney(
                  outstandingItems
                    .filter((i) => i.patientId === p.id)
                    .reduce((s, i) => s + i.remainingBalance, 0)
                );
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPatient(p)}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#E8D6B3]/65 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#172B3A] truncate">{p.name}</p>
                      <p className="text-xs font-mono text-[#68747C]">
                        {p.phone || 'No phone'} · {p.id}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {dueTotal > 0 ? (
                        <p className="text-xs font-mono font-bold text-[#B98742]">
                          Due {formatCurrency(dueTotal, currency)}
                          <span className="block font-sans text-[10px] font-medium text-[#68747C]">
                            {dueCount} {dueCount === 1 ? 'treatment' : 'treatments'}
                          </span>
                        </p>
                      ) : (
                        <span className="text-[11px] font-medium text-[#247A63]">No dues</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Step 2 & 3: Select Outstanding Treatment */}
        {selectedPatient && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#253A4A]">
                {selectedPatient.name}{' '}
                <span className="font-mono font-normal text-[#68747C]">
                  ({selectedPatient.phone || selectedPatient.id})
                </span>
              </span>
              <span className="font-mono text-[#247A63] font-semibold">
                Total Paid: {formatCurrency(patientTotalPaid, currency)}
              </span>
            </div>

            {patientOutstanding.length === 0 ? (
              <div className="rounded-xl border border-[#247A63]/30 bg-[#247A63]/12 px-4 py-3 text-xs text-[#1D6350] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#247A63] shrink-0" />
                <span>No outstanding treatments or dues for {selectedPatient.name}.</span>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#68747C]">
                    Step 2: Select Outstanding Treatment ({patientOutstanding.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {patientOutstanding.map((item) => {
                      const active = selectedItemId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedItemId(item.id);
                            setError(null);
                          }}
                          className={`rounded-xl border p-3 text-left transition-all ${
                            active
                              ? 'border-[#C6A46A]/65 bg-[#E8D6B3]/40 ring-1 ring-teal-700'
                              : 'border-[#E5DFD3] bg-[#FFFEFB] hover:border-[#C6A46A]/45'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold text-[#172B3A]">
                              {item.treatmentName}
                              {item.toothNumber ? ` (#${item.toothNumber})` : ''}
                            </p>
                            <span className="font-mono text-xs font-bold text-[#B98742] shrink-0">
                              {formatCurrency(item.remainingBalance, currency)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] font-mono text-[#68747C]">
                            Charges {formatCurrency(item.totalCharges, currency)} · Paid{' '}
                            {formatCurrency(item.totalPaid, currency)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 4 & 5: Enter Amount & Save */}
                {selectedItem && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      executeSave(false);
                    }}
                    className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] pb-2">
                      <p className="text-xs font-bold text-[#172B3A]">
                        Step 3: Collect for{' '}
                        <span className="text-[#8F6F36]">
                          {selectedItem.treatmentName}
                          {selectedItem.toothNumber ? ` (#${selectedItem.toothNumber})` : ''}
                        </span>
                      </p>
                      <span className="rounded-md bg-[#B98742]/12 border border-[#B98742]/30 px-2.5 py-0.5 text-xs font-mono font-bold text-[#8C6328]">
                        Remaining Balance: {formatCurrency(selectedItem.remainingBalance, currency)}
                      </span>
                    </div>

                    {error && (
                      <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3 py-2 text-xs text-[#9B3A3A]">
                        {error}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#3C4D58] mb-1">
                          Amount Received ({currency}) <span className="text-[#B94D4D]">*</span>
                        </label>
                        <input
                          type="number"
                          required
                          min="0.01"
                          step="0.01"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder={String(selectedItem.remainingBalance)}
                          className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm font-mono font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#3C4D58] mb-1">
                          Payment Mode (Optional)
                        </label>
                        <select
                          value={paymentMode}
                          onChange={(e) => setPaymentMode(e.target.value)}
                          className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm"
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
                        <label className="block text-[11px] font-semibold text-[#3C4D58] mb-1">
                          Payment Date
                        </label>
                        <input
                          type="date"
                          required
                          value={paymentDate}
                          onChange={(e) => setPaymentDate(e.target.value)}
                          className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm font-mono"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={saving}
                        className="w-full min-h-[40px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
                      >
                        {saving ? 'Saving...' : 'Save Payment'}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        )}

        {/* Instant confirmation receipt prompt after recording */}
        {lastReceipt && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#247A63]/30 bg-[#247A63]/12 px-3.5 py-2 text-xs text-[#1D6350]">
            <span>
              Saved <strong>{formatCurrency(lastReceipt.amountReceived, currency)}</strong> (
              {lastReceipt.paymentMode}) for {lastReceipt.patientName}. New balance:{' '}
              <strong className="font-mono">
                {formatCurrency(lastReceipt.remainingBalance, currency)}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setLastReceipt({ ...lastReceipt })}
              className="inline-flex items-center gap-1 rounded-md bg-[#247A63] px-2.5 py-1 text-[11px] font-semibold text-[#FFFEFB] hover:bg-[#247A63]"
            >
              <Receipt className="h-3 w-3" />
              Receipt
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmOverpay}
        title="Payment exceeds remaining balance"
        description={`The amount entered (${formatCurrency(
          Number(amount) || 0,
          currency
        )}) is greater than the remaining balance (${formatCurrency(
          selectedItem?.remainingBalance || 0,
          currency
        )}) for ${selectedItem?.treatmentName || 'this treatment'}. Do you still want to save this payment?`}
        confirmLabel="Yes, Save Payment"
        tone="danger"
        busy={saving}
        onConfirm={() => {
          setConfirmOverpay(false);
          executeSave(true);
        }}
        onCancel={() => setConfirmOverpay(false)}
      />

      <PaymentReceiptModal
        receipt={lastReceipt}
        settings={settings}
        onClose={() => setLastReceipt(null)}
      />
    </>
  );
}
