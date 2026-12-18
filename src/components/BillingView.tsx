import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  Eye,
  Plus,
  Printer,
  Receipt,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { LoadMoreBar } from './LoadMoreBar';
import { CallNowAction, WhatsAppAction } from './WhatsAppAction';
import { WhatsAppIcon, WhatsAppPdfShareModal } from './WhatsAppPdfShareModal';
import {
  buildInvoiceWhatsAppMessage,
  validatePatientWhatsAppPhone,
} from '../lib/whatsappShare';

const loadPdfGenerator = () => import('../lib/pdfGenerator');
import {
  buildPaymentReminderMessage,
  formatCurrency,
  formatDisplayDate,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type {
  BillingRecord,
  ClinicDataset,
  Gender,
  InvoiceLineItem,
  PaymentMode,
  PaymentRecord,
} from '../types/pms';

interface BillingViewProps {
  dataset: ClinicDataset;
  initialContext?: {
    patientId?: string;
    appointmentId?: string;
    treatmentId?: string;
  } | null;
  onClearInitialContext?: () => void;
  onCreateInvoice: (params: {
    invoice: BillingRecord;
    initialPayment?: PaymentRecord;
    requestId: string;
  }) => Promise<void>;
  onAddPayment: (payment: PaymentRecord, requestId: string) => Promise<void>;
}

export function BillingView({
  dataset,
  initialContext,
  onClearInitialContext,
  onCreateInvoice,
  onAddPayment,
}: BillingViewProps) {
  const [showNewInvoice, setShowNewInvoice] = useState(false);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [activePayInvoiceId, setActivePayInvoiceId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'partial' | 'paid'>('all');
  const [visibleCount, setVisibleCount] = useState(35);

  // Preview & Share modals
  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null);
  const [pendingPrintInvoiceId, setPendingPrintInvoiceId] = useState<string | null>(null);
  const [shareInvoice, setShareInvoice] = useState<{
    invoice: BillingRecord;
    txns: PaymentRecord[];
    totalReceived: number;
    pendingBalance: number;
  } | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<{
    payment: PaymentRecord;
    invoice: BillingRecord;
    totalPaidOnInvoice: number;
  } | null>(null);

  const settings = dataset.settings;
  const currency = settings.currencySymbol || '₹';
  const enabledModes: PaymentMode[] =
    settings.enabledPaymentMethods?.length > 0
      ? settings.enabledPaymentMethods
      : ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Other'];

  // New Invoice form
  const [patientId, setPatientId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [treatmentId, setTreatmentId] = useState('');
  const [billingDate, setBillingDate] = useState(getTodayISO());
  const [items, setItems] = useState<InvoiceLineItem[]>([
    {
      name: '',
      quantity: 1,
      unitPrice: 0,
      discount: 0,
      taxRate: settings.gstEnabled ? settings.defaultTaxRate || 0 : 0,
      total: 0,
    },
  ]);
  const [invoiceDiscount, setInvoiceDiscount] = useState('0');
  const [taxRateInput, setTaxRateInput] = useState(
    settings.gstEnabled ? String(settings.defaultTaxRate || 0) : '0'
  );
  const [initialPaid, setInitialPaid] = useState('');
  const [initialMode, setInitialMode] = useState<PaymentMode>(enabledModes[0] || 'UPI');
  const [invoiceNotes, setInvoiceNotes] = useState('');
  const invReqIdRef = useRef<string>(generateRequestId());

  // Add installment payment form
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payMode, setPayMode] = useState<PaymentMode>(enabledModes[0] || 'UPI');
  const [payNotes, setPayNotes] = useState('');
  const payReqIdRef = useRef<string>(generateRequestId());

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayISO = getTodayISO();
  const monthPrefix = todayISO.slice(0, 7);

  const activeCatalog = useMemo(
    () => dataset.treatmentCatalog.filter((t) => t.active !== false),
    [dataset.treatmentCatalog]
  );

  const selectedPatient = useMemo(
    () => dataset.patients.find((p) => p.id === patientId) || null,
    [dataset.patients, patientId]
  );

  const selectedPatientPhoneValidation = useMemo(
    () => validatePatientWhatsAppPhone(selectedPatient?.phone),
    [selectedPatient?.phone]
  );

  const computeLineTotal = (line: InvoiceLineItem): number => {
    const base = Math.max(0, (Number(line.quantity) || 1) * (Number(line.unitPrice) || 0) - (Number(line.discount) || 0));
    const tax = settings.gstEnabled ? base * ((Number(line.taxRate) || 0) / 100) : 0;
    return Math.round((base + tax) * 100) / 100;
  };

  const totalsPreview = useMemo(() => {
    const rawSubtotal = items.reduce((s, line) => {
      const lineBase = Math.max(
        0,
        (Number(line.quantity) || 1) * (Number(line.unitPrice) || 0) - (Number(line.discount) || 0)
      );
      return s + lineBase;
    }, 0);
    const invDisc = Math.max(0, Number(invoiceDiscount) || 0);
    const taxableBase = Math.max(0, rawSubtotal - invDisc);
    const effectiveTaxRate = settings.gstEnabled ? Math.max(0, Number(taxRateInput) || 0) : 0;
    const taxAmount = settings.gstEnabled
      ? Math.round(taxableBase * (effectiveTaxRate / 100) * 100) / 100
      : 0;
    const grandTotal = Math.round((taxableBase + taxAmount) * 100) / 100;
    return { rawSubtotal, invDisc, effectiveTaxRate, taxAmount, grandTotal };
  }, [items, invoiceDiscount, taxRateInput, settings.gstEnabled]);

  const openPrefilledForm = (ctx?: {
    patientId?: string;
    appointmentId?: string;
    treatmentId?: string;
  }) => {
    setError(null);
    setBillingDate(getTodayISO());
    setInvoiceDiscount('0');
    setTaxRateInput(settings.gstEnabled ? String(settings.defaultTaxRate || 0) : '0');
    setInitialPaid('');
    setInvoiceNotes('');
    invReqIdRef.current = generateRequestId();

    const pid = ctx?.patientId || '';
    const aid = ctx?.appointmentId || '';
    const tid = ctx?.treatmentId || '';
    setPatientId(pid);
    setAppointmentId(aid);
    setTreatmentId(tid);

    const defaultTax = settings.gstEnabled ? settings.defaultTaxRate || 0 : 0;

    if (aid) {
      const appt = dataset.appointments.find((a) => a.id === aid);
      if (appt && appt.treatments?.length > 0) {
        setItems(
          appt.treatments.map((t) => {
            const line: InvoiceLineItem = {
              name: t.treatmentName,
              quantity: 1,
              unitPrice: Number(t.charge) || 0,
              discount: 0,
              taxRate: defaultTax,
              total: Number(t.charge) || 0,
            };
            return { ...line, total: computeLineTotal(line) };
          })
        );
        setShowNewInvoice(true);
        return;
      }
      if (appt) {
        const amt = Number(appt.totalCharges) || 0;
        const line: InvoiceLineItem = {
          name: appt.purpose || appt.chiefComplaint || 'Dental Consultation',
          quantity: 1,
          unitPrice: amt,
          discount: 0,
          taxRate: defaultTax,
          total: amt,
        };
        setItems([{ ...line, total: computeLineTotal(line) }]);
        setShowNewInvoice(true);
        return;
      }
    }

    if (tid) {
      const tr = dataset.treatments.find((t) => t.id === tid);
      if (tr) {
        const line: InvoiceLineItem = {
          name: tr.treatmentName + (tr.toothNumber ? ` (#${tr.toothNumber})` : ''),
          quantity: 1,
          unitPrice: tr.totalCost || 0,
          discount: 0,
          taxRate: defaultTax,
          total: tr.totalCost || 0,
        };
        setItems([{ ...line, total: computeLineTotal(line) }]);
        setShowNewInvoice(true);
        return;
      }
    }

    setItems([
      {
        name: '',
        quantity: 1,
        unitPrice: 0,
        discount: 0,
        taxRate: defaultTax,
        total: 0,
      },
    ]);
    setShowNewInvoice(true);
  };

  useEffect(() => {
    if (!initialContext) return;
    openPrefilledForm(initialContext);
    onClearInitialContext?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialContext]);

  useEffect(() => {
    if ((!previewInvoiceId && !previewReceipt) || shareInvoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewReceipt) setPreviewReceipt(null);
        else if (previewInvoiceId) setPreviewInvoiceId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewInvoiceId, previewReceipt, shareInvoice]);

  const patientAppointments = useMemo(() => {
    if (!patientId) return [];
    return [...dataset.appointments]
      .filter((a) => a.patientId === patientId)
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [dataset.appointments, patientId]);

  const ledger = useMemo(() => {
    const paymentsByInvoice = new Map<string, PaymentRecord[]>();
    for (const p of dataset.payments) {
      const list = paymentsByInvoice.get(p.invoiceId) || [];
      list.push(p);
      paymentsByInvoice.set(p.invoiceId, list);
    }

    const enriched = [...dataset.billing]
      .sort((a, b) => `${b.billingDate} ${b.createdAt}`.localeCompare(`${a.billingDate} ${a.createdAt}`))
      .map((inv) => {
        const txns = (paymentsByInvoice.get(inv.id) || []).sort((a, b) =>
          (b.paymentDate || '').localeCompare(a.paymentDate || '')
        );
        const totalReceived = txns.reduce((s, p) => s + p.amount, 0);
        const pendingBalance = Math.max(0, inv.totalAmount - totalReceived);
        const patient = dataset.patients.find((pt) => pt.id === inv.patientId);
        const status: 'Paid' | 'Partial' | 'Pending' =
          pendingBalance <= 0 ? 'Paid' : totalReceived > 0 ? 'Partial' : 'Pending';
        return {
          ...inv,
          patientPhone: patient?.phone || inv.patientPhone || '',
          patientAge: inv.patientAge || patient?.age || '',
          patientGender: (inv.patientGender || patient?.gender || '') as Gender,
          txns,
          totalReceived,
          pendingBalance,
          status,
        };
      });

    const totalBilled = enriched.reduce((s, i) => s + i.totalAmount, 0);
    const totalCollected = dataset.payments.reduce((s, p) => s + p.amount, 0);
    const totalPending = enriched.reduce((s, i) => s + i.pendingBalance, 0);
    const todaysCollection = dataset.payments
      .filter((p) => p.paymentDate === todayISO)
      .reduce((s, p) => s + p.amount, 0);
    const monthlyCollection = dataset.payments
      .filter((p) => p.paymentDate.startsWith(monthPrefix))
      .reduce((s, p) => s + p.amount, 0);

    return {
      enriched,
      totalBilled,
      totalCollected,
      totalPending,
      todaysCollection,
      monthlyCollection,
    };
  }, [dataset.billing, dataset.payments, dataset.patients, todayISO, monthPrefix]);

  useEffect(() => {
    setVisibleCount(35);
  }, [filterStatus]);

  const visibleInvoices = useMemo(() => {
    return ledger.enriched.filter((i) => {
      if (filterStatus === 'pending') return i.status === 'Pending';
      if (filterStatus === 'partial') return i.status === 'Partial';
      if (filterStatus === 'paid') return i.status === 'Paid';
      return true;
    });
  }, [ledger.enriched, filterStatus]);

  const paginatedInvoices = useMemo(
    () => visibleInvoices.slice(0, visibleCount),
    [visibleInvoices, visibleCount]
  );

  const previewInvoice = useMemo(
    () => ledger.enriched.find((inv) => inv.id === previewInvoiceId) || null,
    [ledger.enriched, previewInvoiceId]
  );

  useEffect(() => {
    if (!pendingPrintInvoiceId || previewInvoice?.id !== pendingPrintInvoiceId) return;
    const timer = window.setTimeout(() => {
      window.print();
      setPendingPrintInvoiceId(null);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [pendingPrintInvoiceId, previewInvoice]);

  const updateLineItem = (idx: number, patch: Partial<InvoiceLineItem>) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const merged = { ...row, ...patch };
        return { ...merged, total: computeLineTotal(merged) };
      })
    );
  };

  const applyCatalogItemToRow = (idx: number, catalogId: string) => {
    const found = activeCatalog.find((c) => c.id === catalogId);
    if (!found) return;
    updateLineItem(idx, {
      name: found.name,
      unitPrice: found.defaultCharge,
    });
  };

  const saveInvoiceAndRun = async (
    postAction: 'preview' | 'whatsapp' | 'pdf' | 'print'
  ): Promise<void> => {
    setError(null);
    const patient = dataset.patients.find((p) => p.id === patientId);
    if (!patient) {
      setError('Please select a patient.');
      return;
    }

    const cleanedItems = items
      .map((line) => {
        const clean: InvoiceLineItem = {
          name: line.name.trim(),
          quantity: Math.max(1, Number(line.quantity) || 1),
          unitPrice: Math.max(0, Number(line.unitPrice) || 0),
          discount: Math.max(0, Number(line.discount) || 0),
          taxRate: settings.gstEnabled ? Math.max(0, Number(line.taxRate) || 0) : 0,
          total: 0,
        };
        clean.total = computeLineTotal(clean);
        return clean;
      })
      .filter((line) => line.name.length > 0);

    if (cleanedItems.length === 0) {
      setError('Please add at least one treatment or invoice line item.');
      return;
    }

    const grandTotal = totalsPreview.grandTotal;
    if (!Number.isFinite(grandTotal) || grandTotal <= 0) {
      setError('Invoice grand total must be greater than 0.');
      return;
    }

    const paidNow = Number(initialPaid) || 0;
    if (paidNow < 0) {
      setError('Initial payment cannot be negative.');
      return;
    }

    const now = new Date().toISOString();
    const prefix = (settings.invoicePrefix || 'INV').trim() || 'INV';
    const invoiceId = generateId(prefix);

    const invoice: BillingRecord = {
      id: invoiceId,
      invoiceNumber: invoiceId,
      patientId: patient.id,
      patientName: patient.name,
      patientPhone: patient.phone,
      patientAge: patient.age,
      patientGender: patient.gender,
      appointmentId,
      treatmentId,
      treatmentName: cleanedItems.map((i) => i.name).join(', '),
      items: cleanedItems,
      subtotal: totalsPreview.rawSubtotal,
      discountAmount: totalsPreview.invDisc,
      taxRate: totalsPreview.effectiveTaxRate,
      taxAmount: totalsPreview.taxAmount,
      totalAmount: grandTotal,
      billingDate: billingDate || todayISO,
      notes: invoiceNotes.trim(),
      createdAt: now,
      updatedAt: now,
    };

    const initialPayment: PaymentRecord | undefined =
      paidNow > 0
        ? {
            id: generateId('PAY'),
            invoiceId,
            patientId: patient.id,
            patientName: patient.name,
            amount: paidNow,
            paymentDate: billingDate || todayISO,
            paymentMode: initialMode,
            notes: paidNow >= grandTotal ? 'Full payment' : 'Advance / Partial payment',
            createdAt: now,
          }
        : undefined;

    setSaving(true);
    try {
      await onCreateInvoice({
        invoice,
        initialPayment,
        requestId: invReqIdRef.current,
      });
      setPatientId('');
      setAppointmentId('');
      setTreatmentId('');
      setInitialPaid('');
      setInvoiceNotes('');
      invReqIdRef.current = generateRequestId();
      setShowNewInvoice(false);

      const txns = initialPayment ? [initialPayment] : [];
      setPreviewInvoiceId(invoice.id);
      if (postAction === 'pdf') {
        const pdfMod = await loadPdfGenerator();
        await pdfMod.downloadInvoicePdf(invoice, txns, settings);
      } else if (postAction === 'print') {
        setPendingPrintInvoiceId(invoice.id);
      } else if (postAction === 'whatsapp') {
        setShareInvoice({
          invoice,
          txns,
          totalReceived: paidNow,
          pendingBalance: Math.max(0, grandTotal - paidNow),
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save invoice to Google Sheets.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveInvoiceAndRun('preview');
  };

  const handleAddInstallment = async (
    e: React.FormEvent,
    invoice: (typeof ledger.enriched)[number]
  ) => {
    e.preventDefault();
    setError(null);
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Please enter a valid payment amount greater than 0.');
      return;
    }

    const payment: PaymentRecord = {
      id: generateId('PAY'),
      invoiceId: invoice.id,
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      amount: amt,
      paymentDate: payDate || todayISO,
      paymentMode: payMode,
      notes: payNotes.trim(),
      createdAt: new Date().toISOString(),
    };

    setSaving(true);
    try {
      await onAddPayment(payment, payReqIdRef.current);
      setPayAmount('');
      setPayNotes('');
      payReqIdRef.current = generateRequestId();
      setActivePayInvoiceId(null);
      setExpandedInvoiceId(invoice.id);
    } catch (err: any) {
      setError(err?.message || 'Could not record payment transaction in Google Sheets.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Financial Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Billed</p>
          <p className="mt-1 text-lg font-bold font-mono text-slate-900 tabular-nums">
            {formatCurrency(ledger.totalBilled, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Collected</p>
          <p className="mt-1 text-lg font-bold font-mono text-emerald-700 tabular-nums">
            {formatCurrency(ledger.totalCollected, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Outstanding Balance</p>
          <p className="mt-1 text-lg font-bold font-mono text-amber-700 tabular-nums">
            {formatCurrency(ledger.totalPending, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Today’s Collection</p>
          <p className="mt-1 text-lg font-bold font-mono text-teal-700 tabular-nums">
            {formatCurrency(ledger.todaysCollection, currency)}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Monthly Collection</p>
          <p className="mt-1 text-lg font-bold font-mono text-slate-900 tabular-nums">
            {formatCurrency(ledger.monthlyCollection, currency)}
          </p>
        </div>
      </section>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
          {(
            [
              ['all', `All (${ledger.enriched.length})`],
              ['pending', 'Pending'],
              ['partial', 'Partial'],
              ['paid', 'Paid'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilterStatus(val)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filterStatus === val
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (showNewInvoice) setShowNewInvoice(false);
            else openPrefilledForm();
          }}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{showNewInvoice ? 'Close Invoice Builder' : 'Generate Invoice'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Itemized Invoice Builder */}
      {showNewInvoice && (
        <form
          onSubmit={handleCreateInvoice}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-teal-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Create Itemized Patient Invoice
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowNewInvoice(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Patient <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={patientId}
                onChange={(e) => {
                  setPatientId(e.target.value);
                  setAppointmentId('');
                }}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select patient...</option>
                {dataset.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.id}) {p.phone ? `— ${p.phone}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Linked Appointment (optional)
              </label>
              <select
                value={appointmentId}
                onChange={(e) => {
                  const aid = e.target.value;
                  setAppointmentId(aid);
                  const appt = dataset.appointments.find((a) => a.id === aid);
                  if (appt && appt.treatments?.length > 0) {
                    const tax = settings.gstEnabled ? settings.defaultTaxRate || 0 : 0;
                    setItems(
                      appt.treatments.map((t) => {
                        const line: InvoiceLineItem = {
                          name: t.treatmentName,
                          quantity: 1,
                          unitPrice: Number(t.charge) || 0,
                          discount: 0,
                          taxRate: tax,
                          total: Number(t.charge) || 0,
                        };
                        return { ...line, total: computeLineTotal(line) };
                      })
                    );
                  }
                }}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">No linked appointment</option>
                {patientAppointments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatDisplayDate(a.date)} · {a.purpose || a.chiefComplaint} ({a.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Date
              </label>
              <input
                type="date"
                required
                value={billingDate}
                onChange={(e) => setBillingDate(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Treatment Line Items
              </h3>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    {
                      name: '',
                      quantity: 1,
                      unitPrice: 0,
                      discount: 0,
                      taxRate: settings.gstEnabled ? settings.defaultTaxRate || 0 : 0,
                      total: 0,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Line Item
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((line, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="sm:col-span-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Treatment / Item
                      </label>
                      {activeCatalog.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) applyCatalogItemToRow(idx, e.target.value);
                          }}
                          className="text-[11px] text-teal-700 bg-transparent font-medium cursor-pointer"
                          aria-label="Pick from Treatment Master"
                        >
                          <option value="">+ From Master</option>
                          {activeCatalog.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({formatCurrency(c.defaultCharge, currency)})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      value={line.name}
                      onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                      placeholder="e.g., Zirconia Crown #46"
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Qty
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={line.quantity}
                      onChange={(e) =>
                        updateLineItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Unit Price ({currency})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={line.unitPrice || ''}
                      onChange={(e) =>
                        updateLineItem(idx, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
                      }
                      placeholder="0"
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Line Discount ({currency})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={line.discount || ''}
                      onChange={(e) =>
                        updateLineItem(idx, { discount: Math.max(0, Number(e.target.value) || 0) })
                      }
                      placeholder="0"
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2 flex items-center justify-between gap-2">
                    <div className="text-right flex-1">
                      <p className="text-[11px] text-slate-500">Line Total</p>
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(line.total, currency)}
                      </p>
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                        aria-label="Remove line item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Discount, Optional GST & Initial Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Discount ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={invoiceDiscount}
                onChange={(e) => setInvoiceDiscount(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            {settings.gstEnabled ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GST / Tax Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex flex-col justify-center">
                <span className="text-[11px] font-semibold text-slate-600">Tax / GST</span>
                <span className="text-xs text-slate-500">
                  Disabled in Clinic Settings (0% tax)
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Received Now ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={initialPaid}
                onChange={(e) => setInitialPaid(e.target.value)}
                placeholder="0 (leave 0 for Pending)"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Mode
              </label>
              <select
                value={initialMode}
                onChange={(e) => setInitialMode(e.target.value as PaymentMode)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {enabledModes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-7">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={invoiceNotes}
                onChange={(e) => setInvoiceNotes(e.target.value)}
                placeholder="Installment plan notes or billing remarks..."
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="lg:col-span-5 rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-1 text-xs font-mono">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span>{formatCurrency(totalsPreview.rawSubtotal, currency)}</span>
              </div>
              {totalsPreview.invDisc > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Discount:</span>
                  <span>- {formatCurrency(totalsPreview.invDisc, currency)}</span>
                </div>
              )}
              {settings.gstEnabled && (
                <div className="flex justify-between text-slate-600">
                  <span>GST ({totalsPreview.effectiveTaxRate}%):</span>
                  <span>{formatCurrency(totalsPreview.taxAmount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-teal-200 pt-1">
                <span>Grand Total:</span>
                <span>{formatCurrency(totalsPreview.grandTotal, currency)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div>
              {selectedPatient && !selectedPatientPhoneValidation.valid && (
                <p className="text-[11px] font-medium text-amber-700">
                  WhatsApp sharing disabled: {selectedPatientPhoneValidation.error}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewInvoice(false)}
                className="min-h-[42px] rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                <Eye className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save & Preview'}
              </button>
              <button
                type="button"
                disabled={saving || !selectedPatient || !selectedPatientPhoneValidation.valid}
                title={
                  !selectedPatient
                    ? 'Select a patient first'
                    : selectedPatientPhoneValidation.error || 'Save and send PDF via WhatsApp'
                }
                onClick={() => saveInvoiceAndRun('whatsapp')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                <span>Send via WhatsApp</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveInvoiceAndRun('pdf')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveInvoiceAndRun('print')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Invoices List */}
      <div className="space-y-3">
        {visibleInvoices.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <Wallet className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-800">No invoices found</p>
            <p className="mt-1 text-xs text-slate-500">
              Create an itemized invoice from here or directly from any Patient, Appointment, or
              Treatment record.
            </p>
          </div>
        ) : (
          paginatedInvoices.map((inv) => {
            const expanded = expandedInvoiceId === inv.id;
            const paying = activePayInvoiceId === inv.id;
            const statusTone =
              inv.status === 'Paid'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : inv.status === 'Partial'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200';

            return (
              <div
                key={inv.id}
                className="cv-auto rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-teal-800">
                        {inv.invoiceNumber || inv.id}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${statusTone}`}
                      >
                        {inv.status}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {inv.patientName || inv.patientId}
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {formatDisplayDate(inv.billingDate)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-700">{inv.treatmentName}</p>

                    <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
                      <span className="text-slate-600">
                        Total:{' '}
                        <strong className="text-slate-900">
                          {formatCurrency(inv.totalAmount, currency)}
                        </strong>
                      </span>
                      <span className="text-emerald-700">
                        Paid: <strong>{formatCurrency(inv.totalReceived, currency)}</strong>
                      </span>
                      <span
                        className={
                          inv.pendingBalance > 0
                            ? 'text-amber-700 font-semibold'
                            : 'text-emerald-700 font-semibold'
                        }
                      >
                        {inv.pendingBalance > 0
                          ? `Balance: ${formatCurrency(inv.pendingBalance, currency)}`
                          : 'Settled'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewInvoiceId(inv.id)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5 text-teal-700" />
                      Preview
                    </button>
                    {(() => {
                      const valid = validatePatientWhatsAppPhone(inv.patientPhone);
                      return (
                        <button
                          type="button"
                          disabled={!valid.valid}
                          title={
                            valid.valid
                              ? `Send invoice PDF via WhatsApp to ${valid.e164}`
                              : valid.error || 'Patient phone number required'
                          }
                          onClick={() =>
                            setShareInvoice({
                              invoice: inv,
                              txns: inv.txns,
                              totalReceived: inv.totalReceived,
                              pendingBalance: inv.pendingBalance,
                            })
                          }
                          className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:bg-slate-100 disabled:text-slate-400 disabled:border disabled:border-slate-200 disabled:cursor-not-allowed"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span>{valid.valid ? 'Send via WhatsApp' : 'No Patient Phone'}</span>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => {
                        void loadPdfGenerator().then((m) =>
                          m.downloadInvoicePdf(inv, inv.txns, settings)
                        );
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewInvoiceId(inv.id);
                        setPendingPrintInvoiceId(inv.id);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print
                    </button>
                    {inv.pendingBalance > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePayInvoiceId(paying ? null : inv.id);
                            setPayAmount(String(inv.pendingBalance));
                            setPayDate(todayISO);
                            setError(null);
                          }}
                          className="min-h-[40px] sm:min-h-[36px] rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 whitespace-nowrap"
                        >
                          + Add Payment
                        </button>
                        <WhatsAppAction
                          phone={inv.patientPhone}
                          label="Remind"
                          message={buildPaymentReminderMessage({
                            clinic: settings,
                            patientName: inv.patientName,
                            treatmentName: inv.treatmentName,
                            pendingAmount: inv.pendingBalance,
                            invoiceId: inv.invoiceNumber || inv.id,
                          })}
                        />
                        <CallNowAction phone={inv.patientPhone} label="Call" />
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedInvoiceId(expanded ? null : inv.id)}
                      className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[36px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <span>Payments ({inv.txns.length})</span>
                      {expanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Inline Add Payment */}
                {paying && (
                  <form
                    onSubmit={(e) => handleAddInstallment(e, inv)}
                    className="border-t border-slate-200 bg-teal-50/40 px-4 sm:px-5 py-4 space-y-3"
                  >
                    <p className="text-xs font-semibold text-teal-900">
                      Record Payment for {inv.invoiceNumber || inv.id}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Amount Received ({currency})
                        </label>
                        <input
                          type="number"
                          required
                          min="1"
                          step="0.01"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Payment Mode
                        </label>
                        <select
                          value={payMode}
                          onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                          className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        >
                          {enabledModes.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Payment Date
                        </label>
                        <input
                          type="date"
                          required
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Notes
                        </label>
                        <input
                          type="text"
                          value={payNotes}
                          onChange={(e) => setPayNotes(e.target.value)}
                          placeholder="UPI ref / receipt note"
                          className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActivePayInvoiceId(null)}
                        className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="min-h-[38px] rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                      >
                        {saving ? 'Recording...' : 'Save Payment Transaction'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Expanded Payments + Receipt Export */}
                {expanded && (
                  <div className="border-t border-slate-100 bg-slate-50/60 px-4 sm:px-5 py-3">
                    {inv.txns.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No payments recorded yet for this invoice.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {inv.txns.map((txn) => (
                          <div
                            key={txn.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-semibold text-slate-800">
                                {txn.id}
                              </span>
                              <span className="font-mono text-slate-500">
                                {formatDisplayDate(txn.paymentDate)}
                              </span>
                              <span className="font-medium text-slate-700">{txn.paymentMode}</span>
                              {txn.notes && (
                                <span className="text-slate-500">· {txn.notes}</span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                                {formatCurrency(txn.amount, currency)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewReceipt({
                                    payment: txn,
                                    invoice: inv,
                                    totalPaidOnInvoice: inv.totalReceived,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Receipt className="h-3 w-3" />
                                Receipt
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void loadPdfGenerator().then((m) =>
                                    m.downloadPaymentReceiptPdf(
                                      txn,
                                      inv,
                                      inv.totalReceived,
                                      settings
                                    )
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                              >
                                <Download className="h-3 w-3" />
                                PDF
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        <LoadMoreBar
          shownCount={paginatedInvoices.length}
          totalCount={visibleInvoices.length}
          pageSize={35}
          itemLabel="invoices"
          onShowMore={() => setVisibleCount((c) => c + 35)}
          onShowAll={() => setVisibleCount(visibleInvoices.length)}
        />
      </div>

      {/* A4 Invoice Print & PDF Preview Modal */}
      {previewInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Invoice A4 Preview"
        >
          <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 sm:px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  A4 Invoice Preview · {previewInvoice.invoiceNumber || previewInvoice.id}
                </h3>
                <p className="text-xs text-slate-500">
                  Status: {previewInvoice.status} · Balance:{' '}
                  {formatCurrency(previewInvoice.pendingBalance, currency)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const valid = validatePatientWhatsAppPhone(previewInvoice.patientPhone);
                  return (
                    <button
                      type="button"
                      disabled={!valid.valid}
                      title={
                        valid.valid
                          ? `Send invoice PDF via WhatsApp to ${valid.e164}`
                          : valid.error || 'Patient phone number required'
                      }
                      onClick={() =>
                        setShareInvoice({
                          invoice: previewInvoice,
                          txns: previewInvoice.txns,
                          totalReceived: previewInvoice.totalReceived,
                          pendingBalance: previewInvoice.pendingBalance,
                        })
                      }
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                      <span>{valid.valid ? 'Send via WhatsApp' : 'Patient Phone Required'}</span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => {
                    void loadPdfGenerator().then((m) =>
                      m.downloadInvoicePdf(previewInvoice, previewInvoice.txns, settings)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewInvoiceId(null)}
                  aria-label="Close invoice preview"
                  className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-8 max-h-[85dvh] overflow-y-auto safe-pb bg-white print:max-h-none print:overflow-visible">
              <div className="print-only-sheet mx-auto max-w-[780px] space-y-5 text-slate-900">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-slate-200 pb-4">
                  <div className="flex items-start gap-3.5">
                    <ClinicLogo
                      logoDataUrl={settings.logoDataUrl}
                      clinicName={settings.clinicName}
                      size="md"
                    />
                    <div className="space-y-0.5">
                      <h2 className="text-lg font-bold text-slate-900">{settings.clinicName}</h2>
                      <p className="text-xs text-slate-600 max-w-md">{settings.address}</p>
                      <p className="text-xs text-slate-600">
                        {settings.clinicPhone || settings.whatsappNumber
                          ? `Ph: ${settings.clinicPhone || settings.whatsappNumber}`
                          : ''}
                        {settings.clinicEmail ? ` · ${settings.clinicEmail}` : ''}
                      </p>
                      {settings.gstEnabled && settings.gstNumber && (
                        <p className="font-mono text-[11px] font-semibold text-slate-700">
                          GSTIN: {settings.gstNumber}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="sm:text-right space-y-1 shrink-0">
                    <span className="inline-block rounded bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white">
                      INVOICE
                    </span>
                    <p className="font-mono text-xs font-semibold text-slate-800">
                      #{previewInvoice.invoiceNumber || previewInvoice.id}
                    </p>
                    <p className="font-mono text-xs text-slate-600">
                      Date: {formatDisplayDate(previewInvoice.billingDate)}
                    </p>
                    <p className="text-xs font-bold text-teal-800">
                      Status: {previewInvoice.status.toUpperCase()}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500">Billed To: </span>
                    <strong className="text-slate-900">{previewInvoice.patientName}</strong>
                    <span className="ml-2 font-mono text-slate-500">
                      ({previewInvoice.patientId})
                    </span>
                  </div>
                  <div className="sm:text-right">
                    {previewInvoice.patientPhone && (
                      <span className="font-mono text-slate-600">
                        Ph: {previewInvoice.patientPhone}
                      </span>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Treatment / Procedure</th>
                        <th className="py-2 px-3 text-right">Qty</th>
                        <th className="py-2 px-3 text-right">Unit Price</th>
                        <th className="py-2 px-3 text-right">Discount</th>
                        {settings.gstEnabled && <th className="py-2 px-3 text-right">Tax %</th>}
                        <th className="py-2 px-3 text-right">Line Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {previewInvoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-slate-900">{item.name}</td>
                          <td className="py-2 px-3 text-right font-mono">{item.quantity}</td>
                          <td className="py-2 px-3 text-right font-mono">
                            {formatCurrency(item.unitPrice, currency)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">
                            {formatCurrency(item.discount || 0, currency)}
                          </td>
                          {settings.gstEnabled && (
                            <td className="py-2 px-3 text-right font-mono">
                              {item.taxRate || 0}%
                            </td>
                          )}
                          <td className="py-2 px-3 text-right font-mono font-bold">
                            {formatCurrency(item.total, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col sm:flex-row justify-between gap-6">
                  <div className="text-xs text-slate-600 space-y-1">
                    {previewInvoice.txns.length > 0 && (
                      <>
                        <p className="font-bold text-slate-800">Payments Recorded</p>
                        {previewInvoice.txns.map((p) => (
                          <p key={p.id} className="font-mono">
                            {formatDisplayDate(p.paymentDate)} · {p.paymentMode} ·{' '}
                            {formatCurrency(p.amount, currency)} ({p.id})
                          </p>
                        ))}
                      </>
                    )}
                    {previewInvoice.notes && (
                      <p className="pt-1 text-slate-500">Notes: {previewInvoice.notes}</p>
                    )}
                  </div>

                  <div className="sm:w-64 space-y-1.5 text-xs font-mono">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>{formatCurrency(previewInvoice.subtotal, currency)}</span>
                    </div>
                    {previewInvoice.discountAmount > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Discount</span>
                        <span>- {formatCurrency(previewInvoice.discountAmount, currency)}</span>
                      </div>
                    )}
                    {(previewInvoice.taxAmount > 0 || settings.gstEnabled) && (
                      <div className="flex justify-between text-slate-600">
                        <span>GST ({previewInvoice.taxRate || 0}%)</span>
                        <span>{formatCurrency(previewInvoice.taxAmount || 0, currency)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                      <span>Grand Total</span>
                      <span>{formatCurrency(previewInvoice.totalAmount, currency)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700">
                      <span>Amount Paid</span>
                      <span>{formatCurrency(previewInvoice.totalReceived, currency)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-amber-700">
                      <span>Balance Due</span>
                      <span>{formatCurrency(previewInvoice.pendingBalance, currency)}</span>
                    </div>
                  </div>
                </div>

                <div className="print-avoid-break border-t border-slate-200 pt-4 flex items-end justify-between gap-4">
                  <p className="text-[11px] text-slate-500 max-w-sm">
                    {settings.invoiceFooterText}
                  </p>
                  <div className="text-right space-y-1">
                    {settings.doctorSignatureDataUrl && (
                      <img
                        src={settings.doctorSignatureDataUrl}
                        alt="Doctor signature"
                        className="h-10 ml-auto object-contain"
                      />
                    )}
                    <p className="text-xs font-bold text-slate-900">{settings.ownerName}</p>
                    {settings.mrn && (
                      <p className="text-[11px] font-mono text-slate-500">
                        Reg No: {settings.mrn}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A4 Payment Receipt Print & PDF Preview Modal */}
      {previewReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Payment Receipt Preview"
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 sm:px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                Payment Receipt · {previewReceipt.payment.id}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void loadPdfGenerator().then((m) =>
                      m.downloadPaymentReceiptPdf(
                        previewReceipt.payment,
                        previewReceipt.invoice,
                        previewReceipt.totalPaidOnInvoice,
                        settings
                      )
                    );
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewReceipt(null)}
                  aria-label="Close payment receipt preview"
                  className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 max-h-[85dvh] overflow-y-auto safe-pb bg-white print:max-h-none print:overflow-visible">
              <div className="print-only-sheet space-y-5 text-slate-900">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div className="flex items-start gap-3">
                    <ClinicLogo
                      logoDataUrl={settings.logoDataUrl}
                      clinicName={settings.clinicName}
                      size="sm"
                    />
                    <div>
                      <h2 className="text-base font-bold">{settings.clinicName}</h2>
                      <p className="text-xs text-slate-600">{settings.address}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      PAYMENT RECEIPT
                    </span>
                    <p className="mt-1 font-mono text-xs font-bold">
                      {previewReceipt.payment.id}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {formatDisplayDate(previewReceipt.payment.paymentDate)}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-teal-800">
                      Amount Received
                    </p>
                    <p className="text-2xl font-bold font-mono text-slate-900">
                      {formatCurrency(previewReceipt.payment.amount, currency)}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-semibold text-slate-800">
                      Mode: {previewReceipt.payment.paymentMode}
                    </p>
                    <p className="font-mono text-slate-500">
                      Invoice: {previewReceipt.invoice.invoiceNumber || previewReceipt.invoice.id}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-200 text-xs">
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Received From</span>
                    <strong className="text-slate-900">
                      {previewReceipt.invoice.patientName} ({previewReceipt.invoice.patientId})
                    </strong>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Treatment</span>
                    <span className="text-slate-800">{previewReceipt.invoice.treatmentName}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Invoice Total</span>
                    <span className="font-mono font-semibold">
                      {formatCurrency(previewReceipt.invoice.totalAmount, currency)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Cumulative Paid</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {formatCurrency(previewReceipt.totalPaidOnInvoice, currency)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-500">Remaining Balance</span>
                    <span className="font-mono font-bold text-amber-700">
                      {formatCurrency(
                        Math.max(
                          0,
                          previewReceipt.invoice.totalAmount - previewReceipt.totalPaidOnInvoice
                        ),
                        currency
                      )}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3 flex items-end justify-between">
                  <p className="text-[11px] text-slate-500">{settings.invoiceFooterText}</p>
                  <div className="text-right">
                    {settings.doctorSignatureDataUrl && (
                      <img
                        src={settings.doctorSignatureDataUrl}
                        alt="Doctor signature"
                        className="h-9 ml-auto object-contain"
                      />
                    )}
                    <p className="text-xs font-bold text-slate-900">{settings.ownerName}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* WhatsApp Invoice PDF Sharing Modal */}
      {shareInvoice && (
        <WhatsAppPdfShareModal
          open={Boolean(shareInvoice)}
          onClose={() => setShareInvoice(null)}
          documentKind="invoice"
          documentId={shareInvoice.invoice.invoiceNumber || shareInvoice.invoice.id}
          documentLabel={`Invoice #${shareInvoice.invoice.invoiceNumber || shareInvoice.invoice.id}`}
          patientId={shareInvoice.invoice.patientId}
          patientName={shareInvoice.invoice.patientName}
          patientPhone={
            dataset.patients.find((p) => p.id === shareInvoice.invoice.patientId)?.phone ||
            shareInvoice.invoice.patientPhone ||
            ''
          }
          defaultMessage={buildInvoiceWhatsAppMessage({
            clinicName: settings.clinicName,
            patientName: shareInvoice.invoice.patientName,
            invoiceNumber: shareInvoice.invoice.invoiceNumber || shareInvoice.invoice.id,
            invoiceDate: shareInvoice.invoice.billingDate,
            totalAmount: shareInvoice.invoice.totalAmount,
            amountPaid: shareInvoice.totalReceived,
            balanceDue: shareInvoice.pendingBalance,
            currencySymbol: currency,
          })}
          spreadsheetId={settings.spreadsheetId}
          generatePdfFile={() =>
            loadPdfGenerator().then((m) =>
              m.buildInvoicePdfFile(shareInvoice.invoice, shareInvoice.txns, settings)
            )
          }
        />
      )}
    </div>
  );
}
