import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  Edit3,
  Eye,
  Plus,
  Printer,
  Receipt,
  Search,
  Stethoscope,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { ConfirmDialog } from './ConfirmDialog';
import { LoadMoreBar } from './LoadMoreBar';
import { QuickPaymentPanel } from './QuickPaymentPanel';
import { TreatmentCard } from './TreatmentCard';
import { EmailPdfShareModal, type InitialGmailOpenState } from './EmailPdfShareModal';
import {
  EmailShareAction,
  PatientCommGroup,
  WhatsAppBrandIcon,
} from './WhatsAppAction';
import { WhatsAppPdfShareModal } from './WhatsAppPdfShareModal';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import {
  buildGmailComposeUrl,
  buildInvoiceEmailBody,
  buildInvoiceEmailSubject,
  buildPaymentSmsMessage,
  openGmailComposeTab,
} from '../lib/communication';
import {
  SIMPLE_PAYMENT_MODES,
  buildPaymentsDashboard,
  buildTreatmentPaymentReminderMessage,
  getPaymentsForInvoice,
  isOverpayment,
  normalizeCoreTreatmentStatus,
  normalizePaymentMode,
  roundMoney,
} from '../lib/treatmentLedger';
import {
  buildInvoiceWhatsAppMessage,
  validatePatientWhatsAppPhone,
} from '../lib/whatsappShare';

const loadPdfGenerator = () => import('../lib/pdfGenerator');
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  buildPaymentReminderMessage,
  formatCurrency,
  formatDisplayDate,
  generateId,
  generateRequestId,
  generateSequentialInvoiceNumber,
  getTodayISO,
} from '../lib/utils';
import type {
  BillingRecord,
  ClinicDataset,
  Gender,
  InvoiceLineItem,
  PaymentMode,
  PaymentRecord,
  PrescriptionTreatmentItem,
  TreatmentRecord,
} from '../types/pms';

interface BillingViewProps {
  dataset: ClinicDataset;
  initialContext?: {
    patientId?: string;
    appointmentId?: string;
    treatmentId?: string;
    prescriptionId?: string;
    treatmentItems?: PrescriptionTreatmentItem[];
  } | null;
  onClearInitialContext?: () => void;
  onCreateInvoice: (params: {
    invoice: BillingRecord;
    initialPayment?: PaymentRecord;
    requestId: string;
  }) => Promise<void>;
  onUpdateInvoice?: (
    updated: BillingRecord,
    previous: BillingRecord,
    summary: string
  ) => Promise<void>;
  onAddPayment: (payment: PaymentRecord, requestId: string) => Promise<void>;
  onUpdateTreatment?: (
    updated: TreatmentRecord,
    previous: TreatmentRecord,
    summary: string
  ) => Promise<void>;
  onRecordTreatmentPayment?: (params: {
    payment: PaymentRecord;
    updatedTreatment?: TreatmentRecord;
    previousTreatment?: TreatmentRecord;
    requestId: string;
    auditSummary: string;
  }) => Promise<void>;
  onGeneratePrescription?: (patientId: string, appointmentId?: string) => void;
}

export function BillingView({
  dataset,
  initialContext,
  onClearInitialContext,
  onCreateInvoice,
  onUpdateInvoice,
  onAddPayment,
  onUpdateTreatment,
  onRecordTreatmentPayment,
  onGeneratePrescription,
}: BillingViewProps) {
  const [activeTab, setActiveTab] = useState<'payments' | 'invoices'>('payments');
  const [dueSearch, setDueSearch] = useState('');
  const debouncedDueSearch = useDebouncedValue(dueSearch, 180);
  const [dueFilter, setDueFilter] = useState<'outstanding' | 'paid' | 'all'>('outstanding');
  const [quickPreselect, setQuickPreselect] = useState<{
    patientId: string;
    itemId: string;
  } | null>(null);
  const [inspectTreatmentId, setInspectTreatmentId] = useState<string | null>(null);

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
  const [shareEmailInvoice, setShareEmailInvoice] = useState<{
    invoice: BillingRecord;
    txns: PaymentRecord[];
    totalReceived: number;
    pendingBalance: number;
    gmailOpenState: InitialGmailOpenState;
  } | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<{
    payment: PaymentRecord;
    invoice: BillingRecord;
    totalPaidOnInvoice: number;
  } | null>(null);

  const settings = dataset.settings;
  const currency = settings.currencySymbol || '₹';

  // New / Edit Invoice form
  const [editingInvoice, setEditingInvoice] = useState<BillingRecord | null>(null);
  const [patientId, setPatientId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [treatmentId, setTreatmentId] = useState('');
  const [selectedTreatmentIds, setSelectedTreatmentIds] = useState<string[]>([]);
  const [includeAdvisedInInvoice, setIncludeAdvisedInInvoice] = useState(false);
  const [billingDate, setBillingDate] = useState(getTodayISO());
  const [items, setItems] = useState<InvoiceLineItem[]>([
    {
      name: '',
      toothNumber: '',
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
  const [initialMode, setInitialMode] = useState<string>('');
  const [invoiceNotes, setInvoiceNotes] = useState('');
  const invSubmittingRef = useRef(false);
  const paySubmittingRef = useRef(false);
  const invReqIdRef = useRef<string>(generateRequestId());

  // Add installment payment form
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payMode, setPayMode] = useState<string>('');
  const [payNotes, setPayNotes] = useState('');
  const payReqIdRef = useRef<string>(generateRequestId());

  // Explicit overpayment confirmation for invoice builder / installment form
  const [confirmOverpay, setConfirmOverpay] = useState<
    | {
        kind: 'invoice';
        postAction: 'preview' | 'whatsapp' | 'email' | 'pdf' | 'print';
        amount: number;
        remaining: number;
      }
    | {
        kind: 'installment';
        invoiceId: string;
        amount: number;
        remaining: number;
      }
    | null
  >(null);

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

  // Line total is pre-tax so sum(line.total) always equals invoice Subtotal;
  // GST/tax is applied once at the invoice level on (Subtotal - Invoice Discount).
  const computeLineTotal = (line: InvoiceLineItem): number => {
    const base = Math.max(
      0,
      (Number(line.quantity) || 1) * (Number(line.unitPrice) || 0) - (Number(line.discount) || 0)
    );
    return Math.round(base * 100) / 100;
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

  const previewInvoiceNumber = useMemo(() => {
    if (editingInvoice) return editingInvoice.invoiceNumber || editingInvoice.id;
    const prefix = (settings.invoicePrefix || 'INV').trim() || 'INV';
    const existingNums = dataset.billing.flatMap((b) => [b.invoiceNumber, b.id]);
    return generateSequentialInvoiceNumber(prefix, existingNums);
  }, [editingInvoice, settings.invoicePrefix, dataset.billing]);

  // Unified Payments Dashboard (single source of truth, zero double counting)
  const dashboard = useMemo(
    () => buildPaymentsDashboard(dataset, todayISO),
    [dataset, todayISO]
  );

  // Treatments belonging to the currently selected patient in the Invoice Builder
  const patientTreatmentsForInvoice = useMemo(() => {
    if (!patientId) return [];
    return dataset.treatments
      .filter((t) => t.patientId === patientId)
      .filter((t) => includeAdvisedInInvoice || normalizeCoreTreatmentStatus(t.status) !== 'Advised')
      .sort((a, b) => (b.treatmentDate || '').localeCompare(a.treatmentDate || ''));
  }, [dataset.treatments, patientId, includeAdvisedInInvoice]);

  const advisedTreatmentCountForPatient = useMemo(() => {
    if (!patientId) return 0;
    return dataset.treatments.filter(
      (t) => t.patientId === patientId && normalizeCoreTreatmentStatus(t.status) === 'Advised'
    ).length;
  }, [dataset.treatments, patientId]);

  // Existing payments already recorded against the selected treatments (for new invoices)
  const existingPaymentsForSelectedTreatments = useMemo(() => {
    if (editingInvoice || selectedTreatmentIds.length === 0) return [];
    const ids = new Set(selectedTreatmentIds);
    const seen = new Set<string>();
    const out: PaymentRecord[] = [];
    for (const p of dashboard.uniquePayments) {
      if (p.treatmentId && ids.has(p.treatmentId) && !seen.has(p.id)) {
        seen.add(p.id);
        out.push(p);
      }
    }
    return out.sort((a, b) => (a.paymentDate || '').localeCompare(b.paymentDate || ''));
  }, [editingInvoice, selectedTreatmentIds, dashboard.uniquePayments]);

  const existingPaidForSelectedTreatments = useMemo(
    () =>
      roundMoney(
        existingPaymentsForSelectedTreatments.reduce((s, p) => s + (Number(p.amount) || 0), 0)
      ),
    [existingPaymentsForSelectedTreatments]
  );

  const existingPaidForEditing = useMemo(() => {
    if (!editingInvoice) return 0;
    const txns = getPaymentsForInvoice(editingInvoice, dashboard.uniquePayments);
    return roundMoney(txns.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  }, [editingInvoice, dashboard.uniquePayments]);

  const remainingBalancePreview = useMemo(() => {
    const paid = editingInvoice
      ? existingPaidForEditing
      : roundMoney(existingPaidForSelectedTreatments + Math.max(0, Number(initialPaid) || 0));
    return roundMoney(Math.max(0, totalsPreview.grandTotal - paid));
  }, [
    editingInvoice,
    existingPaidForEditing,
    existingPaidForSelectedTreatments,
    initialPaid,
    totalsPreview.grandTotal,
  ]);

  const openPrefilledForm = (ctx?: {
    patientId?: string;
    appointmentId?: string;
    treatmentId?: string;
    prescriptionId?: string;
    treatmentItems?: PrescriptionTreatmentItem[];
  }) => {
    setError(null);
    setEditingInvoice(null);
    setBillingDate(getTodayISO());
    setInvoiceDiscount('0');
    setTaxRateInput(settings.gstEnabled ? String(settings.defaultTaxRate || 0) : '0');
    setInitialPaid('');
    setInitialMode('');
    setInvoiceNotes('');
    setIncludeAdvisedInInvoice(false);
    invReqIdRef.current = generateRequestId();

    const pid = ctx?.patientId || '';
    const aid = ctx?.appointmentId || '';
    const tid = ctx?.treatmentId || '';
    setPatientId(pid);
    setAppointmentId(aid);
    setTreatmentId(tid);
    setSelectedTreatmentIds(tid ? [tid] : []);
    setActiveTab('invoices');

    const defaultTax = settings.gstEnabled ? settings.defaultTaxRate || 0 : 0;

    if (ctx?.treatmentItems && ctx.treatmentItems.length > 0) {
      const validRxItems = ctx.treatmentItems.filter((t) => t.treatmentName?.trim());
      if (validRxItems.length > 0) {
        setItems(
          validRxItems.map((t) => {
            const line: InvoiceLineItem = {
              name: t.treatmentName.trim(),
              toothNumber: Array.isArray(t.toothNumbers) ? t.toothNumbers.join(', ') : '',
              quantity: 1,
              unitPrice: Number(t.charges) || 0,
              discount: 0,
              taxRate: defaultTax,
              total: Number(t.charges) || 0,
            };
            return { ...line, total: computeLineTotal(line) };
          })
        );
        if (ctx.prescriptionId) {
          setInvoiceNotes(`Ref Prescription: ${ctx.prescriptionId}`);
        }
        setShowNewInvoice(true);
        return;
      }
    }
    if (ctx?.prescriptionId) {
      setInvoiceNotes(`Ref Prescription: ${ctx.prescriptionId}`);
    }

    if (aid) {
      const appt = dataset.appointments.find((a) => a.id === aid);
      if (appt && appt.treatments?.length > 0) {
        setItems(
          appt.treatments.map((t) => {
            const line: InvoiceLineItem = {
              name: t.treatmentName,
              toothNumber: '',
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
          toothNumber: '',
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
          name: tr.treatmentName,
          toothNumber: tr.toothNumber || '',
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
        toothNumber: '',
        quantity: 1,
        unitPrice: 0,
        discount: 0,
        taxRate: defaultTax,
        total: 0,
      },
    ]);
    setShowNewInvoice(true);
  };

  const openEditInvoice = (inv: BillingRecord) => {
    setError(null);
    setEditingInvoice(inv);
    setPatientId(inv.patientId);
    setAppointmentId(inv.appointmentId || '');
    setTreatmentId(inv.treatmentId || '');
    const linked = Array.isArray(inv.treatmentIds) && inv.treatmentIds.length > 0
      ? inv.treatmentIds
      : inv.treatmentId
        ? [inv.treatmentId]
        : [];
    setSelectedTreatmentIds(linked);
    setIncludeAdvisedInInvoice(false);
    setBillingDate(inv.billingDate || getTodayISO());
    setInvoiceDiscount(String(inv.discountAmount || 0));
    setTaxRateInput(String(inv.taxRate || 0));
    setInitialPaid('');
    setInitialMode('');
    setInvoiceNotes(inv.notes || '');
    setItems(
      inv.items && inv.items.length > 0
        ? inv.items.map((it) => ({
            ...it,
            toothNumber: it.toothNumber || '',
            total: computeLineTotal(it),
          }))
        : [
            {
              name: inv.treatmentName || '',
              toothNumber: '',
              quantity: 1,
              unitPrice: inv.totalAmount || 0,
              discount: 0,
              taxRate: inv.taxRate || 0,
              total: inv.totalAmount || 0,
            },
          ]
    );
    setActiveTab('invoices');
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
    const patientMap = new Map(dataset.patients.map((pt) => [pt.id, pt]));
    const enriched = [...dataset.billing]
      .sort((a, b) => `${b.billingDate} ${b.createdAt}`.localeCompare(`${a.billingDate} ${a.createdAt}`))
      .map((inv) => {
        const txns = getPaymentsForInvoice(inv, dashboard.uniquePayments).sort((a, b) =>
          `${b.paymentDate || ''} ${b.createdAt || ''}`.localeCompare(
            `${a.paymentDate || ''} ${a.createdAt || ''}`
          )
        );
        const totalReceived = roundMoney(txns.reduce((s, p) => s + (Number(p.amount) || 0), 0));
        const pendingBalance = roundMoney(Math.max(0, inv.totalAmount - totalReceived));
        const patient = patientMap.get(inv.patientId);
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

    const totalBilled = roundMoney(enriched.reduce((s, i) => s + i.totalAmount, 0));
    const totalCollected = dashboard.totalCollected;
    const totalPending = dashboard.totalOutstanding;
    const todaysCollection = dashboard.receivedToday;
    const monthlyCollection = roundMoney(
      dashboard.uniquePayments
        .filter((p) => (p.paymentDate || '').startsWith(monthPrefix))
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );

    return {
      enriched,
      totalBilled,
      totalCollected,
      totalPending,
      todaysCollection,
      monthlyCollection,
    };
  }, [dataset.billing, dataset.patients, dashboard, monthPrefix]);

  const filteredDueItems = useMemo(() => {
    const q = debouncedDueSearch.trim().toLowerCase();
    return dashboard.items.filter((item) => {
      if (dueFilter === 'outstanding' && item.remainingBalance <= 0) return false;
      if (dueFilter === 'paid' && item.remainingBalance > 0) return false;
      if (!q) return true;
      return (
        item.patientName.toLowerCase().includes(q) ||
        item.patientPhone.toLowerCase().includes(q) ||
        item.treatmentName.toLowerCase().includes(q) ||
        item.toothNumber.toLowerCase().includes(q)
      );
    });
  }, [dashboard.items, dueFilter, debouncedDueSearch]);

  const inspectedTreatmentEntry = useMemo(() => {
    if (!inspectTreatmentId) return null;
    return dashboard.treatmentLedgerMap.get(inspectTreatmentId) || null;
  }, [dashboard.treatmentLedgerMap, inspectTreatmentId]);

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

  // Sync line items when toggling treatment-wise or consolidated patient treatments
  const applySelectedTreatmentsToLines = (nextIds: string[]) => {
    setSelectedTreatmentIds(nextIds);
    setTreatmentId(nextIds.length === 1 ? nextIds[0] : nextIds[0] || '');
    const defaultTax = settings.gstEnabled ? settings.defaultTaxRate || 0 : 0;
    const trById = new Map(dataset.treatments.map((t) => [t.id, t]));
    const selectedTrs = nextIds.map((id) => trById.get(id)).filter(Boolean) as TreatmentRecord[];

    setItems((prev) => {
      // Preserve custom items added by the doctor (items that don't match any patient treatment name/tooth)
      const patientTrKeys = new Set(
        dataset.treatments
          .filter((t) => t.patientId === patientId)
          .map((t) => `${t.treatmentName.trim().toLowerCase()}__${(t.toothNumber || '').trim()}`)
      );
      const customRows = prev.filter((row) => {
        const trimmed = row.name.trim();
        if (!trimmed) return false;
        const key = `${trimmed.toLowerCase()}__${(row.toothNumber || '').trim()}`;
        return !patientTrKeys.has(key);
      });

      const trLines: InvoiceLineItem[] = selectedTrs.map((tr) => {
        const line: InvoiceLineItem = {
          name: tr.treatmentName,
          toothNumber: tr.toothNumber || undefined,
          quantity: 1,
          unitPrice: roundMoney(Number(tr.totalCost) || 0),
          discount: 0,
          taxRate: defaultTax,
          total: 0,
        };
        line.total = computeLineTotal(line);
        return line;
      });

      const merged = [...trLines, ...customRows];
      if (merged.length === 0) {
        return [
          {
            name: '',
            toothNumber: '',
            quantity: 1,
            unitPrice: 0,
            discount: 0,
            taxRate: defaultTax,
            total: 0,
          },
        ];
      }
      return merged;
    });
  };

  const toggleInvoiceTreatment = (tid: string) => {
    const nextIds = selectedTreatmentIds.includes(tid)
      ? selectedTreatmentIds.filter((id) => id !== tid)
      : [...selectedTreatmentIds, tid];
    applySelectedTreatmentsToLines(nextIds);
  };

  const selectAllPatientTreatments = () => {
    applySelectedTreatmentsToLines(patientTreatmentsForInvoice.map((t) => t.id));
  };

  const saveInvoiceAndRun = async (
    postAction: 'preview' | 'whatsapp' | 'email' | 'pdf' | 'print',
    allowOverpay = false
  ): Promise<void> => {
    if (saving || invSubmittingRef.current) return;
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
          toothNumber: (line.toothNumber || '').trim() || undefined,
          quantity: Math.max(1, Number(line.quantity) || 1),
          unitPrice: Math.max(0, Number(line.unitPrice) || 0),
          discount: Math.max(0, Number(line.discount) || 0),
          taxRate: 0,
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

    const effectiveTreatmentIds =
      selectedTreatmentIds.length > 0
        ? selectedTreatmentIds
        : treatmentId
          ? [treatmentId]
          : [];
    const invoiceType: BillingRecord['invoiceType'] =
      effectiveTreatmentIds.length > 1
        ? 'consolidated'
        : effectiveTreatmentIds.length === 1
          ? 'treatment'
          : 'custom';

    const now = new Date().toISOString();

    if (editingInvoice && onUpdateInvoice) {
      const updatedInvoice: BillingRecord = {
        ...editingInvoice,
        patientId: patient.id,
        patientName: patient.name,
        patientPhone: patient.phone,
        patientAge: patient.age,
        patientGender: patient.gender,
        appointmentId,
        treatmentId: effectiveTreatmentIds[0] || '',
        treatmentIds: effectiveTreatmentIds,
        invoiceType,
        treatmentName: cleanedItems
          .map((i) => (i.toothNumber ? `${i.name} (#${i.toothNumber})` : i.name))
          .join(', '),
        items: cleanedItems,
        subtotal: totalsPreview.rawSubtotal,
        discountAmount: totalsPreview.invDisc,
        taxRate: totalsPreview.effectiveTaxRate,
        taxAmount: totalsPreview.taxAmount,
        totalAmount: grandTotal,
        billingDate: billingDate || todayISO,
        notes: invoiceNotes.trim(),
        updatedAt: now,
      };
      const existingTxns = getPaymentsForInvoice(updatedInvoice, dashboard.uniquePayments);
      const totalPaid = roundMoney(existingTxns.reduce((s, p) => s + (Number(p.amount) || 0), 0));

      setSaving(true);
      try {
        await onUpdateInvoice(
          updatedInvoice,
          editingInvoice,
          `Edited invoice ${updatedInvoice.invoiceNumber || updatedInvoice.id}`
        );
        setEditingInvoice(null);
        setPatientId('');
        setAppointmentId('');
        setTreatmentId('');
        setSelectedTreatmentIds([]);
        setInitialPaid('');
        setInitialMode('');
        setInvoiceNotes('');
        setShowNewInvoice(false);

        setPreviewInvoiceId(updatedInvoice.id);
        if (postAction === 'pdf') {
          const pdfMod = await loadPdfGenerator();
          await pdfMod.downloadInvoicePdf(updatedInvoice, existingTxns, settings);
        } else if (postAction === 'print') {
          setPendingPrintInvoiceId(updatedInvoice.id);
        } else if (postAction === 'whatsapp') {
          setShareInvoice({
            invoice: updatedInvoice,
            txns: existingTxns,
            totalReceived: totalPaid,
            pendingBalance: roundMoney(Math.max(0, grandTotal - totalPaid)),
          });
        } else if (postAction === 'email') {
          setShareEmailInvoice({
            invoice: updatedInvoice,
            txns: existingTxns,
            totalReceived: totalPaid,
            pendingBalance: roundMoney(Math.max(0, grandTotal - totalPaid)),
            gmailOpenState: null,
          });
        }
      } catch (err: any) {
        setError(err?.message || 'Could not update invoice in Google Sheets.');
      } finally {
        setSaving(false);
      }
      return;
    }

    const paidNow = roundMoney(Number(initialPaid) || 0);
    if (paidNow < 0) {
      setError('Initial payment cannot be negative.');
      return;
    }

    const remainingBeforeNewPay = roundMoney(
      Math.max(0, grandTotal - existingPaidForSelectedTreatments)
    );
    if (!allowOverpay && paidNow > 0 && isOverpayment(paidNow, remainingBeforeNewPay)) {
      setConfirmOverpay({
        kind: 'invoice',
        postAction,
        amount: paidNow,
        remaining: remainingBeforeNewPay,
      });
      return;
    }

    const prefix = (settings.invoicePrefix || 'INV').trim() || 'INV';
    const existingNums = dataset.billing.flatMap((b) => [b.invoiceNumber, b.id]);
    const invoiceId = generateSequentialInvoiceNumber(prefix, existingNums);

    const invoice: BillingRecord = {
      id: invoiceId,
      invoiceNumber: invoiceId,
      patientId: patient.id,
      patientName: patient.name,
      patientPhone: patient.phone,
      patientAge: patient.age,
      patientGender: patient.gender,
      appointmentId,
      treatmentId: effectiveTreatmentIds[0] || '',
      treatmentIds: effectiveTreatmentIds,
      invoiceType,
      treatmentName: cleanedItems
        .map((i) => (i.toothNumber ? `${i.name} (#${i.toothNumber})` : i.name))
        .join(', '),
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

    const singleLinkedTreatment =
      effectiveTreatmentIds.length === 1
        ? dataset.treatments.find((t) => t.id === effectiveTreatmentIds[0])
        : undefined;

    const initialPayment: PaymentRecord | undefined =
      paidNow > 0
        ? {
            id: generateId('PAY'),
            invoiceId,
            patientId: patient.id,
            patientName: patient.name,
            amount: paidNow,
            paymentDate: billingDate || todayISO,
            paymentMode: normalizePaymentMode(initialMode),
            treatmentId: singleLinkedTreatment?.id,
            treatmentName: singleLinkedTreatment?.treatmentName,
            notes:
              paidNow >= remainingBeforeNewPay ? 'Full payment' : 'Advance / Partial payment',
            createdAt: now,
          }
        : undefined;

    invSubmittingRef.current = true;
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
      setSelectedTreatmentIds([]);
      setInitialPaid('');
      setInitialMode('');
      setInvoiceNotes('');
      invReqIdRef.current = generateRequestId();
      setShowNewInvoice(false);

      const allTxns = getPaymentsForInvoice(
        invoice,
        initialPayment ? [...dashboard.uniquePayments, initialPayment] : dashboard.uniquePayments
      );
      const totalPaid = roundMoney(allTxns.reduce((s, p) => s + (Number(p.amount) || 0), 0));
      setPreviewInvoiceId(invoice.id);
      if (postAction === 'pdf') {
        const pdfMod = await loadPdfGenerator();
        await pdfMod.downloadInvoicePdf(invoice, allTxns, settings);
      } else if (postAction === 'print') {
        setPendingPrintInvoiceId(invoice.id);
      } else if (postAction === 'whatsapp') {
        setShareInvoice({
          invoice,
          txns: allTxns,
          totalReceived: totalPaid,
          pendingBalance: roundMoney(Math.max(0, grandTotal - totalPaid)),
        });
      } else if (postAction === 'email') {
        setShareEmailInvoice({
          invoice,
          txns: allTxns,
          totalReceived: totalPaid,
          pendingBalance: roundMoney(Math.max(0, grandTotal - totalPaid)),
          gmailOpenState: null,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save invoice to Google Sheets.');
    } finally {
      invSubmittingRef.current = false;
      setSaving(false);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveInvoiceAndRun('preview');
  };

  const submitInvoiceInstallment = async (
    invoice: (typeof ledger.enriched)[number],
    amt: number
  ) => {
    if (saving || paySubmittingRef.current) return;
    const singleTreatmentId =
      invoice.treatmentIds && invoice.treatmentIds.length === 1
        ? invoice.treatmentIds[0]
        : !invoice.treatmentIds?.length && invoice.treatmentId
          ? invoice.treatmentId
          : undefined;
    const singleTr = singleTreatmentId
      ? dataset.treatments.find((t) => t.id === singleTreatmentId)
      : undefined;

    const payment: PaymentRecord = {
      id: generateId('PAY'),
      invoiceId: invoice.id,
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      amount: amt,
      paymentDate: payDate || todayISO,
      paymentMode: normalizePaymentMode(payMode),
      treatmentId: singleTr?.id,
      treatmentName: singleTr?.treatmentName,
      notes: payNotes.trim(),
      createdAt: new Date().toISOString(),
    };

    paySubmittingRef.current = true;
    setSaving(true);
    try {
      await onAddPayment(payment, payReqIdRef.current);
      setPayAmount('');
      setPayMode('');
      setPayNotes('');
      payReqIdRef.current = generateRequestId();
      setActivePayInvoiceId(null);
      setExpandedInvoiceId(invoice.id);
    } catch (err: any) {
      setError(err?.message || 'Could not record payment transaction in Google Sheets.');
    } finally {
      paySubmittingRef.current = false;
      setSaving(false);
    }
  };

  const handleAddInstallment = async (
    e: React.FormEvent,
    invoice: (typeof ledger.enriched)[number]
  ) => {
    e.preventDefault();
    setError(null);
    const amt = roundMoney(Number(payAmount));
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Please enter a valid payment amount greater than 0.');
      return;
    }

    if (isOverpayment(amt, invoice.pendingBalance)) {
      setConfirmOverpay({
        kind: 'installment',
        invoiceId: invoice.id,
        amount: amt,
        remaining: invoice.pendingBalance,
      });
      return;
    }

    await submitInvoiceInstallment(invoice, amt);
  };

  const handleQuickPaymentSubmit = async (params: {
    payment: PaymentRecord;
    requestId: string;
    auditSummary: string;
  }) => {
    if (onRecordTreatmentPayment) {
      await onRecordTreatmentPayment(params);
    } else {
      await onAddPayment(params.payment, params.requestId);
    }
  };

  return (
    <div className="space-y-5">
      {/* Simple Payments Summary Strip (zero double counting, Advised excluded) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#B98742]/30 bg-[#B98742]/12 p-4">
          <p className="text-xs font-medium text-[#8C6328]">Total Outstanding Amount</p>
          <p className="mt-1 text-xl font-bold font-mono text-[#8C6328] tabular-nums">
            {formatCurrency(dashboard.totalOutstanding, currency)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#B98742]/90">
            {dashboard.outstandingItems.length} outstanding item
            {dashboard.outstandingItems.length === 1 ? '' : 's'} · Advised excluded
          </p>
        </div>
        <div className="rounded-xl border border-[#C6A46A]/30 bg-[#E8D6B3]/40 p-4">
          <p className="text-xs font-medium text-[#8F6F36]">Payments Received Today</p>
          <p className="mt-1 text-xl font-bold font-mono text-[#8F6F36] tabular-nums">
            {formatCurrency(dashboard.receivedToday, currency)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#9B7B42]/90">{formatDisplayDate(todayISO)}</p>
        </div>
        <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-4">
          <p className="text-xs font-medium text-[#68747C]">Total Collected</p>
          <p className="mt-1 text-xl font-bold font-mono text-[#247A63] tabular-nums">
            {formatCurrency(dashboard.totalCollected, currency)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C]">
            This month: {formatCurrency(ledger.monthlyCollection, currency)}
          </p>
        </div>
      </section>

      {/* Simple 2-way View Switch + Generate Invoice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-[#F4F0E7] p-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'payments'
                ? 'bg-[#FFFEFB] text-[#172B3A] shadow-xs'
                : 'text-[#68747C] hover:text-[#172B3A]'
            }`}
          >
            Payments & Dues ({dashboard.outstandingItems.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'invoices'
                ? 'bg-[#FFFEFB] text-[#172B3A] shadow-xs'
                : 'text-[#68747C] hover:text-[#172B3A]'
            }`}
          >
            Invoices ({ledger.enriched.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showNewInvoice) {
              setShowNewInvoice(false);
            } else {
              openPrefilledForm();
            }
          }}
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{showNewInvoice ? 'Close Invoice Builder' : 'Generate Invoice'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-4 py-3 text-xs text-[#9B3A3A]">
          {error}
        </div>
      )}

      {/* PAYMENTS & DUES VIEW */}
      {activeTab === 'payments' && !showNewInvoice && (
        <div className="space-y-5">
          <QuickPaymentPanel
            patients={dataset.patients}
            outstandingItems={dashboard.outstandingItems}
            allItems={dashboard.items}
            settings={settings}
            preselectItem={quickPreselect}
            onClearPreselect={() => setQuickPreselect(null)}
            onRecordPayment={handleQuickPaymentSubmit}
          />

          {/* Outstanding Patient List */}
          <section className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#EFECE4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#172B3A]">Outstanding Patient List</h2>
                <p className="text-xs text-[#68747C]">
                  Track balances per treatment and send gentle WhatsApp reminders.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-none sm:w-56">
                  <Search className="h-3.5 w-3.5 text-[#68747C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={dueSearch}
                    onChange={(e) => setDueSearch(e.target.value)}
                    placeholder="Search patient or treatment..."
                    className="w-full min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-[#F4F0E7] p-0.5">
                  {(
                    [
                      ['outstanding', 'Due'],
                      ['paid', 'Paid'],
                      ['all', 'All'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDueFilter(val)}
                      className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium ${
                        dueFilter === val
                          ? 'bg-[#FFFEFB] text-[#172B3A] shadow-xs'
                          : 'text-[#68747C] hover:text-[#172B3A]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredDueItems.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <Wallet className="mx-auto h-7 w-7 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-[#3C4D58]">
                  {dueFilter === 'outstanding'
                    ? 'No outstanding balances'
                    : 'No matching payment records'}
                </p>
                <p className="mt-0.5 text-xs text-[#68747C]">
                  Advised treatments stay hidden here until started or in progress.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[#EFECE4] text-[#68747C] border-b border-[#E5DFD3]">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Patient</th>
                        <th className="py-2.5 px-4 font-semibold">Treatment</th>
                        <th className="py-2.5 px-3 font-semibold">Tooth #</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Charges</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Paid</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Balance</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4]">
                      {filteredDueItems.map((item) => {
                        const reminderMsg = buildTreatmentPaymentReminderMessage({
                          clinic: settings,
                          patientName: item.patientName,
                          treatmentName: item.treatmentName,
                          toothNumber: item.toothNumber,
                          remainingBalance: item.remainingBalance,
                        });
                        const smsMsg = buildPaymentSmsMessage({
                          clinic: settings,
                          patientName: item.patientName,
                          treatmentName: item.treatmentName,
                          toothNumber: item.toothNumber,
                          pendingAmount: item.remainingBalance,
                          invoiceId: item.kind === 'legacy-invoice' ? item.id : undefined,
                        });
                        return (
                          <tr key={`${item.kind}-${item.id}`} className="hover:bg-[#EFECE4]">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#172B3A]">{item.patientName}</p>
                              {item.patientPhone && (
                                <p className="font-mono text-[11px] text-[#68747C]">
                                  {item.patientPhone}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#253A4A]">{item.treatmentName}</p>
                              <p className="text-[11px] text-[#68747C]">{item.statusLabel}</p>
                            </td>
                            <td className="py-3 px-3 font-mono text-[#8F6F36] font-semibold">
                              {item.toothNumber ? `#${item.toothNumber}` : '—'}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-[#253A4A]">
                              {formatCurrency(item.totalCharges, currency)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-[#247A63] font-semibold">
                              {formatCurrency(item.totalPaid, currency)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-bold">
                              <span
                                className={
                                  item.remainingBalance > 0
                                    ? 'text-[#B98742]'
                                    : 'text-[#247A63]'
                                }
                              >
                                {item.remainingBalance > 0
                                  ? formatCurrency(item.remainingBalance, currency)
                                  : 'Paid'}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                {item.remainingBalance > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setQuickPreselect({
                                        patientId: item.patientId,
                                        itemId: item.id,
                                      })
                                    }
                                    className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap"
                                  >
                                    Collect
                                  </button>
                                )}
                                {item.remainingBalance > 0 && (
                                  <PatientCommGroup
                                    phone={item.patientPhone}
                                    whatsappMessage={reminderMsg}
                                    smsMessage={smsMsg}
                                    whatsappTooltip="Send balance reminder on WhatsApp"
                                    callTooltip="Call patient"
                                    smsTooltip="Send balance reminder SMS"
                                  />
                                )}
                                {item.treatmentId && (
                                  <button
                                    type="button"
                                    onClick={() => setInspectTreatmentId(item.treatmentId || null)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1.5 text-[11px] font-medium text-[#3C4D58] hover:bg-[#EFECE4] whitespace-nowrap"
                                  >
                                    <Stethoscope className="h-3 w-3" />
                                    Visits
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPrefilledForm({
                                      patientId: item.patientId,
                                      treatmentId: item.treatmentId,
                                    })
                                  }
                                  className="rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-2.5 py-1.5 text-[11px] font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 whitespace-nowrap"
                                >
                                  Invoice
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-[#EFECE4]">
                  {filteredDueItems.map((item) => {
                    const reminderMsg = buildTreatmentPaymentReminderMessage({
                      clinic: settings,
                      patientName: item.patientName,
                      treatmentName: item.treatmentName,
                      toothNumber: item.toothNumber,
                      remainingBalance: item.remainingBalance,
                    });
                    const smsMsg = buildPaymentSmsMessage({
                      clinic: settings,
                      patientName: item.patientName,
                      treatmentName: item.treatmentName,
                      toothNumber: item.toothNumber,
                      pendingAmount: item.remainingBalance,
                      invoiceId: item.kind === 'legacy-invoice' ? item.id : undefined,
                    });
                    return (
                      <div key={`${item.kind}-${item.id}`} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#172B3A] truncate">
                              {item.patientName}
                            </p>
                            <p className="text-xs text-[#3C4D58]">
                              {item.treatmentName}
                              {item.toothNumber ? (
                                <span className="ml-1.5 font-mono font-bold text-[#8F6F36]">
                                  #{item.toothNumber}
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <span
                            className={`font-mono text-xs font-bold shrink-0 ${
                              item.remainingBalance > 0 ? 'text-[#B98742]' : 'text-[#247A63]'
                            }`}
                          >
                            {item.remainingBalance > 0
                              ? `Due ${formatCurrency(item.remainingBalance, currency)}`
                              : 'Paid'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-[#68747C]">
                          <span>Charges: {formatCurrency(item.totalCharges, currency)}</span>
                          <span className="text-[#247A63]">
                            Paid: {formatCurrency(item.totalPaid, currency)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.remainingBalance > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuickPreselect({ patientId: item.patientId, itemId: item.id })
                              }
                              className="min-h-[36px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                            >
                              Collect Payment
                            </button>
                          )}
                          {item.remainingBalance > 0 && (
                            <PatientCommGroup
                              phone={item.patientPhone}
                              whatsappMessage={reminderMsg}
                              smsMessage={smsMsg}
                              whatsappTooltip="Send balance reminder on WhatsApp"
                              callTooltip="Call patient"
                              smsTooltip="Send balance reminder SMS"
                            />
                          )}
                          {item.treatmentId && (
                            <button
                              type="button"
                              onClick={() => setInspectTreatmentId(item.treatmentId || null)}
                              className="min-h-[36px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58]"
                            >
                              Visits
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              openPrefilledForm({
                                patientId: item.patientId,
                                treatmentId: item.treatmentId,
                              })
                            }
                            className="min-h-[36px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-1.5 text-xs font-semibold text-[#8F6F36]"
                          >
                            Invoice
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* INVOICES LIST FILTER STRIP */}
      {activeTab === 'invoices' && !showNewInvoice && (
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F4F0E7] p-1 self-start w-fit">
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
                  ? 'bg-[#FFFEFB] text-[#172B3A] shadow-xs'
                  : 'text-[#68747C] hover:text-[#172B3A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Itemized Invoice Builder */}
      {showNewInvoice && (
        <form
          onSubmit={handleCreateInvoice}
          className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] pb-3">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#9B7B42]" />
              <div>
                <h2 className="text-sm font-bold text-[#172B3A]">
                  {editingInvoice
                    ? `Edit Invoice · ${editingInvoice.invoiceNumber || editingInvoice.id}`
                    : 'Create Itemized Patient Invoice'}
                </h2>
                <p className="text-[11px] font-mono text-[#68747C]">
                  Invoice #: <strong className="text-[#8F6F36]">{previewInvoiceNumber}</strong>
                  {settings.clinicName ? ` · ${settings.clinicName}` : ''}
                  {settings.ownerName ? ` · ${settings.ownerName}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingInvoice(null);
                setShowNewInvoice(false);
              }}
              className="rounded-lg p-1 text-[#68747C] hover:bg-[#F4F0E7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selectedPatient && (
            <div className="rounded-lg border border-[#E5DFD3] bg-[#EFECE4] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#68747C]">Patient: </span>
                <strong className="text-[#172B3A]">{selectedPatient.name}</strong>
                <span className="ml-2 font-mono text-[#8F6F36] font-semibold">
                  ID: {selectedPatient.id}
                </span>
              </div>
              <span className="font-mono text-[#68747C]">
                {selectedPatient.phone ? `Mobile: ${selectedPatient.phone}` : 'No mobile on file'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Patient <span className="text-[#B94D4D]">*</span>
              </label>
              <select
                required
                value={patientId}
                onChange={(e) => {
                  setPatientId(e.target.value);
                  setAppointmentId('');
                  setTreatmentId('');
                  setSelectedTreatmentIds([]);
                  setIncludeAdvisedInInvoice(false);
                }}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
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
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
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
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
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
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Invoice Date
              </label>
              <input
                type="date"
                required
                value={billingDate}
                onChange={(e) => setBillingDate(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {/* Patient Treatments Picker (Treatment-wise or Consolidated Invoice) */}
          {selectedPatient && (patientTreatmentsForInvoice.length > 0 || advisedTreatmentCountForPatient > 0) && (
            <div className="rounded-xl border border-[#C6A46A]/30 bg-[#E8D6B3]/40 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#8F6F36]">
                    Include Patient Treatments (Treatment-wise or Consolidated)
                  </p>
                  <p className="text-[11px] text-[#8F6F36]/80">
                    Select one treatment or combine multiple treatments. Previously recorded
                    payments will automatically appear on this invoice.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {advisedTreatmentCountForPatient > 0 && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#3C4D58] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeAdvisedInInvoice}
                        onChange={(e) => setIncludeAdvisedInInvoice(e.target.checked)}
                        className="rounded border-[#DDD5C7] text-[#9B7B42]"
                      />
                      Show Advised ({advisedTreatmentCountForPatient})
                    </label>
                  )}
                  {patientTreatmentsForInvoice.length > 1 && (
                    <button
                      type="button"
                      onClick={selectAllPatientTreatments}
                      className="rounded-lg border border-[#C6A46A]/30 bg-[#FFFEFB] px-2.5 py-1 text-[11px] font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                    >
                      Select All for Consolidated Invoice
                    </button>
                  )}
                </div>
              </div>

              {patientTreatmentsForInvoice.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {patientTreatmentsForInvoice.map((tr) => {
                    const checked = selectedTreatmentIds.includes(tr.id);
                    const trEntry = dashboard.treatmentLedgerMap.get(tr.id);
                    return (
                      <label
                        key={tr.id}
                        className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'border-[#C6A46A]/65 bg-[#FFFEFB] shadow-xs'
                            : 'border-[#E5DFD3] bg-[#FFFEFB] hover:bg-[#FFFEFB]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleInvoiceTreatment(tr.id)}
                          className="mt-0.5 rounded border-[#DDD5C7] text-[#9B7B42]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#172B3A] truncate">
                              {tr.treatmentName}
                              {tr.toothNumber ? (
                                <span className="ml-1 font-mono text-[#8F6F36]">
                                  #{tr.toothNumber}
                                </span>
                              ) : null}
                            </span>
                            <span className="font-mono font-bold text-[#172B3A] shrink-0">
                              {formatCurrency(tr.totalCost || 0, currency)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#68747C] font-mono">
                            {normalizeCoreTreatmentStatus(tr.status)}
                            {trEntry && trEntry.totalPaid > 0
                              ? ` · Paid: ${formatCurrency(trEntry.totalPaid, currency)} · Bal: ${formatCurrency(trEntry.remainingBalance, currency)}`
                              : ''}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {!editingInvoice && existingPaymentsForSelectedTreatments.length > 0 && (
                <div className="rounded-lg border border-[#247A63]/30 bg-[#247A63]/12 px-3 py-2 text-[11px] text-[#1D6350] space-y-1">
                  <p className="font-semibold">
                    {existingPaymentsForSelectedTreatments.length} previously received payment
                    {existingPaymentsForSelectedTreatments.length === 1 ? '' : 's'} will be included
                    (Total Paid: {formatCurrency(existingPaidForSelectedTreatments, currency)}):
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono">
                    {existingPaymentsForSelectedTreatments.map((p) => (
                      <span key={p.id}>
                        {formatDisplayDate(p.paymentDate)} · {normalizePaymentMode(p.paymentMode)} ·{' '}
                        {formatCurrency(p.amount, currency)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Line Items */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#68747C]">
                  Treatment Line Items
                </h3>
                <VoiceLanguageToggle />
              </div>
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
                className="inline-flex items-center gap-1 min-h-[36px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-1 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Line Item
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((line, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="sm:col-span-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-[#68747C]">
                        Treatment / Item
                      </label>
                      {activeCatalog.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) applyCatalogItemToRow(idx, e.target.value);
                          }}
                          className="text-[11px] text-[#9B7B42] bg-transparent font-medium cursor-pointer"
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
                    <VoiceInputField
                      value={line.name}
                      onChangeValue={(next) => updateLineItem(idx, { name: next })}
                      size="xs"
                      label={`Line item ${idx + 1} description`}
                    >
                      {(ref) => (
                        <input
                          ref={ref}
                          type="text"
                          required
                          value={line.name}
                          onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                          placeholder="e.g., Zirconia Crown"
                          className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-8 py-1.5 text-sm"
                        />
                      )}
                    </VoiceInputField>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
                      Tooth # (Opt)
                    </label>
                    <input
                      type="text"
                      value={line.toothNumber || ''}
                      onChange={(e) => updateLineItem(idx, { toothNumber: e.target.value })}
                      placeholder="e.g., 46"
                      className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
                      Qty
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={line.quantity}
                      onChange={(e) =>
                        updateLineItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-2 py-1.5 text-sm font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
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
                      className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#68747C] mb-1">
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
                      className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-2.5 py-1.5 text-sm font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2 flex items-center justify-between gap-2">
                    <div className="text-right flex-1">
                      <p className="text-[11px] text-[#68747C]">Line Total</p>
                      <p className="font-mono text-sm font-bold text-[#172B3A] tabular-nums">
                        {formatCurrency(line.total, currency)}
                      </p>
                    </div>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg p-2 text-[#B94D4D] hover:bg-[#B94D4D]/12"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#EFECE4]">
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Invoice Discount ({currency})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={invoiceDiscount}
                onChange={(e) => setInvoiceDiscount(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
              />
            </div>

            {settings.gstEnabled ? (
              <div>
                <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                  GST / Tax Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={taxRateInput}
                  onChange={(e) => setTaxRateInput(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-[#E5DFD3] bg-[#EFECE4] px-3 py-2 flex flex-col justify-center">
                <span className="text-[11px] font-semibold text-[#68747C]">Tax / GST</span>
                <span className="text-xs text-[#68747C]">
                  Disabled in Clinic Settings (0% tax)
                </span>
              </div>
            )}

            {editingInvoice ? (
              <div className="sm:col-span-2 rounded-lg border border-[#2A7D75]/30 bg-[#2A7D75]/12 px-3 py-2 flex flex-col justify-center">
                <span className="text-[11px] font-semibold text-[#1D665F]">
                  Existing Payments Preserved
                </span>
                <span className="text-xs font-mono text-[#1D665F]">
                  Paid so far: {formatCurrency(existingPaidForEditing, currency)} (use + Add Payment for installments)
                </span>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Payment Received Now ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={initialPaid}
                    onChange={(e) => setInitialPaid(e.target.value)}
                    placeholder="0 (leave 0 for Pending)"
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                    Payment Mode (optional)
                  </label>
                  <select
                    value={initialMode}
                    onChange={(e) => setInitialMode(e.target.value)}
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
                  >
                    <option value="">Not Specified</option>
                    {SIMPLE_PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-7">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">Notes</label>
              <VoiceInputField
                value={invoiceNotes}
                onChangeValue={setInvoiceNotes}
                label="Invoice Notes"
              >
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={invoiceNotes}
                    onChange={(e) => setInvoiceNotes(e.target.value)}
                    placeholder="Installment plan notes or billing remarks..."
                    className="w-full min-h-[42px] rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[#C6A46A]/30 bg-[#E8D6B3]/40 p-3.5 space-y-1 text-xs font-mono">
              <div className="flex justify-between text-[#68747C]">
                <span>Subtotal:</span>
                <span>{formatCurrency(totalsPreview.rawSubtotal, currency)}</span>
              </div>
              {totalsPreview.invDisc > 0 && (
                <div className="flex justify-between text-[#68747C]">
                  <span>Discount:</span>
                  <span>- {formatCurrency(totalsPreview.invDisc, currency)}</span>
                </div>
              )}
              {settings.gstEnabled && (
                <div className="flex justify-between text-[#68747C]">
                  <span>GST ({totalsPreview.effectiveTaxRate}%):</span>
                  <span>{formatCurrency(totalsPreview.taxAmount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#172B3A] border-t border-[#C6A46A]/30 pt-1">
                <span>Grand Total:</span>
                <span>{formatCurrency(totalsPreview.grandTotal, currency)}</span>
              </div>
              <div className="flex justify-between text-[#247A63]">
                <span>Amount Paid:</span>
                <span>
                  {formatCurrency(
                    editingInvoice
                      ? existingPaidForEditing
                      : roundMoney(
                          existingPaidForSelectedTreatments +
                            Math.max(0, Number(initialPaid) || 0)
                        ),
                    currency
                  )}
                </span>
              </div>
              <div className="flex justify-between font-bold text-[#B98742]">
                <span>Remaining Balance:</span>
                <span>{formatCurrency(remainingBalancePreview, currency)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EFECE4]">
            <div>
              {selectedPatient && !selectedPatientPhoneValidation.valid && (
                <p className="text-[11px] font-medium text-[#B98742]">
                  WhatsApp sharing disabled: {selectedPatientPhoneValidation.error}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingInvoice(null);
                  setShowNewInvoice(false);
                }}
                className="min-h-[42px] rounded-lg border border-[#E5DFD3] px-3.5 py-2 text-xs font-medium text-[#3C4D58]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
              >
                <Eye className="h-3.5 w-3.5" />
                {saving
                  ? 'Saving...'
                  : editingInvoice
                    ? 'Save Changes & Preview'
                    : 'Save & Preview'}
              </button>
              <button
                type="button"
                disabled={saving || !selectedPatient || !selectedPatientPhoneValidation.valid}
                title={
                  !selectedPatient
                    ? 'Select a patient first'
                    : selectedPatientPhoneValidation.error || 'Save and share PDF via WhatsApp'
                }
                aria-label="Share invoice via WhatsApp"
                onClick={() => saveInvoiceAndRun('whatsapp')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg bg-[#25D366] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1EBE5D] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <WhatsAppBrandIcon className="h-4 w-4" />
                <span>WhatsApp</span>
              </button>
              <EmailShareAction
                size="md"
                label="Email"
                disabled={saving || !selectedPatient}
                title={
                  !selectedPatient
                    ? 'Select a patient first'
                    : 'Save and share invoice PDF via Email'
                }
                onClick={() => saveInvoiceAndRun('email')}
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => saveInvoiceAndRun('pdf')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3.5 py-2 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveInvoiceAndRun('print')}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-2 text-xs font-semibold text-[#253A4A] hover:bg-[#EFECE4] disabled:opacity-60"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Invoices List */}
      {activeTab === 'invoices' && (
      <div className="space-y-3">
        {visibleInvoices.length === 0 ? (
          <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] px-6 py-12 text-center">
            <Wallet className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-[#253A4A]">No invoices found</p>
            <p className="mt-1 text-xs text-[#68747C]">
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
                ? 'bg-[#247A63]/12 text-[#1D6350] border-[#247A63]/30'
                : inv.status === 'Partial'
                  ? 'bg-[#B98742]/12 text-[#8C6328] border-[#B98742]/30'
                  : 'bg-[#B94D4D]/12 text-[#9B3A3A] border-[#B94D4D]/30';

            return (
              <div
                key={inv.id}
                className="cv-auto rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#8F6F36]">
                        {inv.invoiceNumber || inv.id}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${statusTone}`}
                      >
                        {inv.status}
                      </span>
                      <span className="text-sm font-bold text-[#172B3A]">
                        {inv.patientName || inv.patientId}
                      </span>
                      <span className="text-xs font-mono text-[#68747C]">
                        {formatDisplayDate(inv.billingDate)}
                      </span>
                    </div>

                    <p className="text-xs text-[#3C4D58]">{inv.treatmentName}</p>

                    <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
                      <span className="text-[#68747C]">
                        Total:{' '}
                        <strong className="text-[#172B3A]">
                          {formatCurrency(inv.totalAmount, currency)}
                        </strong>
                      </span>
                      <span className="text-[#247A63]">
                        Paid: <strong>{formatCurrency(inv.totalReceived, currency)}</strong>
                      </span>
                      <span
                        className={
                          inv.pendingBalance > 0
                            ? 'text-[#B98742] font-semibold'
                            : 'text-[#247A63] font-semibold'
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
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#9B7B42]" />
                      Preview
                    </button>
                    {(() => {
                      const valid = validatePatientWhatsAppPhone(inv.patientPhone);
                      return (
                        <>
                          <button
                            type="button"
                            disabled={!valid.valid}
                            title={
                              valid.valid
                                ? `Share invoice PDF via WhatsApp (${valid.e164})`
                                : valid.error || 'Patient phone number required'
                            }
                            aria-label={
                              valid.valid
                                ? `Share invoice via WhatsApp (${valid.e164})`
                                : 'WhatsApp unavailable: patient phone required'
                            }
                            onClick={() =>
                              setShareInvoice({
                                invoice: inv,
                                txns: inv.txns,
                                totalReceived: inv.totalReceived,
                                pendingBalance: inv.pendingBalance,
                              })
                            }
                            className="inline-flex items-center justify-center h-9 w-9 min-h-[38px] min-w-[38px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg bg-[#25D366] text-white hover:bg-[#1EBE5D] disabled:bg-[#F4F0E7] disabled:text-[#7A858C] disabled:border disabled:border-[#E5DFD3] disabled:cursor-not-allowed transition-colors"
                          >
                            <WhatsAppBrandIcon className="h-4 w-4" />
                          </button>
                          <EmailShareAction
                            iconOnly
                            title="Send invoice by Email (downloads PDF & opens Gmail)"
                            onClick={() => {
                              const invNum = inv.invoiceNumber || inv.id;
                              const recipient =
                                dataset.patients.find((p) => p.id === inv.patientId)?.email || '';
                              const subject = buildInvoiceEmailSubject(settings, invNum);
                              const body = buildInvoiceEmailBody({
                                clinic: settings,
                                patientName: inv.patientName,
                                invoiceNumber: invNum,
                                invoiceDate: inv.billingDate,
                                totalAmount: inv.totalAmount,
                                amountPaid: inv.totalReceived,
                                balanceDue: inv.pendingBalance,
                              });
                              const gmailUrl = buildGmailComposeUrl({
                                to: recipient,
                                subject,
                                body,
                              });
                              const opened = openGmailComposeTab(gmailUrl);
                              setShareEmailInvoice({
                                invoice: inv,
                                txns: inv.txns,
                                totalReceived: inv.totalReceived,
                                pendingBalance: inv.pendingBalance,
                                gmailOpenState: opened ? 'opened' : 'blocked',
                              });
                            }}
                          />
                        </>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => {
                        void loadPdfGenerator().then((m) =>
                          m.downloadInvoicePdf(inv, inv.txns, settings)
                        );
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-1.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download PDF
                    </button>
                    {onUpdateInvoice && (
                      <button
                        type="button"
                        onClick={() => openEditInvoice(inv)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewInvoiceId(inv.id);
                        setPendingPrintInvoiceId(inv.id);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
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
                          className="min-h-[40px] sm:min-h-[36px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap"
                        >
                          + Add Payment
                        </button>
                        <PatientCommGroup
                          phone={inv.patientPhone}
                          whatsappMessage={buildPaymentReminderMessage({
                            clinic: settings,
                            patientName: inv.patientName,
                            treatmentName: inv.treatmentName,
                            pendingAmount: inv.pendingBalance,
                            invoiceId: inv.invoiceNumber || inv.id,
                          })}
                          smsMessage={buildPaymentSmsMessage({
                            clinic: settings,
                            patientName: inv.patientName,
                            treatmentName: inv.treatmentName,
                            pendingAmount: inv.pendingBalance,
                            invoiceId: inv.invoiceNumber || inv.id,
                          })}
                          whatsappTooltip="Send payment reminder on WhatsApp"
                          callTooltip="Call patient"
                          smsTooltip="Send payment reminder SMS"
                        />
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedInvoiceId(expanded ? null : inv.id)}
                      className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[36px] rounded-lg border border-[#E5DFD3] px-3 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4] whitespace-nowrap"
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
                    className="border-t border-[#E5DFD3] bg-[#E8D6B3]/40 px-4 sm:px-5 py-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#8F6F36]">
                        Record Payment for {inv.invoiceNumber || inv.id}
                      </p>
                      <VoiceLanguageToggle />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#3C4D58] mb-1">
                          Amount Received ({currency})
                        </label>
                        <input
                          type="number"
                          required
                          min="1"
                          step="0.01"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#3C4D58] mb-1">
                          Payment Mode (optional)
                        </label>
                        <select
                          value={payMode}
                          onChange={(e) => setPayMode(e.target.value)}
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
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#3C4D58] mb-1">
                          Notes
                        </label>
                        <VoiceInputField
                          value={payNotes}
                          onChangeValue={setPayNotes}
                          size="xs"
                          label="Payment Reference / Note"
                        >
                          {(ref) => (
                            <input
                              ref={ref}
                              type="text"
                              value={payNotes}
                              onChange={(e) => setPayNotes(e.target.value)}
                              placeholder="UPI ref / receipt note"
                              className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] pl-3 pr-8 py-1.5 text-sm"
                            />
                          )}
                        </VoiceInputField>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActivePayInvoiceId(null)}
                        className="min-h-[38px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-1.5 text-xs font-medium text-[#3C4D58]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="min-h-[38px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
                      >
                        {saving ? 'Recording...' : 'Save Payment Transaction'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Expanded Payments + Receipt Export */}
                {expanded && (
                  <div className="border-t border-[#EFECE4] bg-[#EFECE4] px-4 sm:px-5 py-3">
                    {inv.txns.length === 0 ? (
                      <p className="text-xs text-[#68747C]">
                        No payments recorded yet for this invoice.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {inv.txns.map((txn) => (
                          <div
                            key={txn.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-semibold text-[#253A4A]">
                                {txn.id}
                              </span>
                              <span className="font-mono text-[#68747C]">
                                {formatDisplayDate(txn.paymentDate)}
                              </span>
                              <span className="font-medium text-[#3C4D58]">{txn.paymentMode}</span>
                              {txn.notes && (
                                <span className="text-[#68747C]">· {txn.notes}</span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-[#247A63] tabular-nums">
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
                                className="inline-flex items-center gap-1 rounded border border-[#E5DFD3] px-2 py-1 text-[11px] font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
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
                                className="inline-flex items-center gap-1 rounded border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-2 py-1 text-[11px] font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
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
      )}

      {/* A4 Invoice Print & PDF Preview Modal */}
      {previewInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3C]/45 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Invoice A4 Preview"
        >
          <div className="w-full max-w-4xl bg-[#FFFEFB] rounded-2xl shadow-2xl border border-[#E5DFD3] overflow-hidden my-auto">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] bg-[#EFECE4] px-4 sm:px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#172B3A]">
                  A4 Invoice Preview · {previewInvoice.invoiceNumber || previewInvoice.id}
                </h3>
                <p className="text-xs text-[#68747C]">
                  Status: {previewInvoice.status} · Balance:{' '}
                  {formatCurrency(previewInvoice.pendingBalance, currency)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const valid = validatePatientWhatsAppPhone(previewInvoice.patientPhone);
                  return (
                    <>
                      <button
                        type="button"
                        disabled={!valid.valid}
                        title={
                          valid.valid
                            ? `Share invoice PDF via WhatsApp (${valid.e164})`
                            : valid.error || 'Patient phone number required'
                        }
                        aria-label="Share invoice via WhatsApp"
                        onClick={() =>
                          setShareInvoice({
                            invoice: previewInvoice,
                            txns: previewInvoice.txns,
                            totalReceived: previewInvoice.totalReceived,
                            pendingBalance: previewInvoice.pendingBalance,
                          })
                        }
                        className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1EBE5D] disabled:bg-[#EAE4D6] disabled:text-[#68747C] disabled:cursor-not-allowed"
                      >
                        <WhatsAppBrandIcon className="h-4 w-4" />
                        <span>{valid.valid ? 'WhatsApp' : 'No Phone'}</span>
                      </button>
                      <EmailShareAction
                        label="Email"
                        title="Send invoice by Email (downloads PDF & opens Gmail)"
                        onClick={() => {
                          const invNum = previewInvoice.invoiceNumber || previewInvoice.id;
                          const recipient =
                            dataset.patients.find((p) => p.id === previewInvoice.patientId)
                              ?.email || '';
                          const subject = buildInvoiceEmailSubject(settings, invNum);
                          const body = buildInvoiceEmailBody({
                            clinic: settings,
                            patientName: previewInvoice.patientName,
                            invoiceNumber: invNum,
                            invoiceDate: previewInvoice.billingDate,
                            totalAmount: previewInvoice.totalAmount,
                            amountPaid: previewInvoice.totalReceived,
                            balanceDue: previewInvoice.pendingBalance,
                          });
                          const gmailUrl = buildGmailComposeUrl({
                            to: recipient,
                            subject,
                            body,
                          });
                          const opened = openGmailComposeTab(gmailUrl);
                          setShareEmailInvoice({
                            invoice: previewInvoice,
                            txns: previewInvoice.txns,
                            totalReceived: previewInvoice.totalReceived,
                            pendingBalance: previewInvoice.pendingBalance,
                            gmailOpenState: opened ? 'opened' : 'blocked',
                          });
                        }}
                      />
                    </>
                  );
                })()}
                {onUpdateInvoice && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewInvoice;
                      setPreviewInvoiceId(null);
                      openEditInvoice(target);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-1.5 text-xs font-semibold text-[#253A4A] hover:bg-[#F4F0E7]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Invoice
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void loadPdfGenerator().then((m) =>
                      m.downloadInvoicePdf(previewInvoice, previewInvoice.txns, settings)
                    );
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3.5 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3.5 py-1.5 text-xs font-semibold text-[#253A4A] hover:bg-[#F4F0E7]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewInvoiceId(null)}
                  aria-label="Close invoice preview"
                  className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg p-1.5 text-[#68747C] hover:bg-[#EAE4D6]"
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
                          <td className="py-2 px-3 font-medium text-slate-900">
                            {item.name}
                            {item.toothNumber && !item.name.includes(item.toothNumber) && (
                              <span className="ml-1.5 font-mono text-[11px] font-semibold text-teal-800">
                                (Tooth {item.toothNumber})
                              </span>
                            )}
                          </td>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3C]/45 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Payment Receipt Preview"
        >
          <div className="w-full max-w-2xl bg-[#FFFEFB] rounded-2xl shadow-2xl border border-[#E5DFD3] overflow-hidden my-auto">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD3] bg-[#EFECE4] px-4 sm:px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#172B3A]">
                Payment Receipt · {previewReceipt.payment.id}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-xs font-semibold text-[#253A4A] hover:bg-[#F4F0E7]"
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
                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewReceipt(null)}
                  aria-label="Close payment receipt preview"
                  className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg p-1.5 text-[#68747C] hover:bg-[#EAE4D6]"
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
      {/* Email Invoice PDF Sharing Modal */}
      {shareEmailInvoice && (
        <EmailPdfShareModal
          open={Boolean(shareEmailInvoice)}
          onClose={() => setShareEmailInvoice(null)}
          documentKind="invoice"
          documentId={shareEmailInvoice.invoice.invoiceNumber || shareEmailInvoice.invoice.id}
          documentLabel={`Invoice #${shareEmailInvoice.invoice.invoiceNumber || shareEmailInvoice.invoice.id}`}
          patientId={shareEmailInvoice.invoice.patientId}
          patientName={shareEmailInvoice.invoice.patientName}
          patientEmail={
            dataset.patients.find((p) => p.id === shareEmailInvoice.invoice.patientId)?.email || ''
          }
          defaultSubject={buildInvoiceEmailSubject(
            settings,
            shareEmailInvoice.invoice.invoiceNumber || shareEmailInvoice.invoice.id
          )}
          defaultMessage={buildInvoiceEmailBody({
            clinic: settings,
            patientName: shareEmailInvoice.invoice.patientName,
            invoiceNumber: shareEmailInvoice.invoice.invoiceNumber || shareEmailInvoice.invoice.id,
            invoiceDate: shareEmailInvoice.invoice.billingDate,
            totalAmount: shareEmailInvoice.invoice.totalAmount,
            amountPaid: shareEmailInvoice.totalReceived,
            balanceDue: shareEmailInvoice.pendingBalance,
          })}
          spreadsheetId={settings.spreadsheetId}
          autoDownloadOnOpen
          initialGmailOpenState={shareEmailInvoice.gmailOpenState}
          generatePdfFile={() =>
            loadPdfGenerator().then((m) =>
              m.buildInvoicePdfFile(shareEmailInvoice.invoice, shareEmailInvoice.txns, settings)
            )
          }
        />
      )}
      {/* Treatment Visits & Payments Modal (opened from Outstanding Patient List) */}
      {inspectedTreatmentEntry && onUpdateTreatment && onRecordTreatmentPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3C]/45 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Treatment Visits and Payments"
        >
          <div className="w-full max-w-3xl rounded-2xl bg-[#EFECE4] shadow-2xl border border-[#E5DFD3] overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] bg-[#FFFEFB] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#172B3A]">
                  {inspectedTreatmentEntry.treatment.treatmentName} ·{' '}
                  {inspectedTreatmentEntry.patientName}
                </h3>
                <p className="text-xs text-[#68747C]">
                  Add visits, collect payments, or download receipts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectTreatmentId(null)}
                className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#F4F0E7]"
                aria-label="Close treatment details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 max-h-[82dvh] overflow-y-auto">
              <TreatmentCard
                entry={inspectedTreatmentEntry}
                settings={settings}
                defaultExpanded
                onUpdateTreatment={onUpdateTreatment}
                onRecordTreatmentPayment={onRecordTreatmentPayment}
                onGeneratePrescription={onGeneratePrescription}
                onGenerateInvoice={(pid, aid, tid) => {
                  setInspectTreatmentId(null);
                  openPrefilledForm({ patientId: pid, appointmentId: aid, treatmentId: tid });
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Overpayment Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmOverpay)}
        title="Confirm Overpayment?"
        description={
          confirmOverpay
            ? `The entered amount (${formatCurrency(confirmOverpay.amount, currency)}) exceeds the remaining balance (${formatCurrency(confirmOverpay.remaining, currency)}). Do you still want to record this payment?`
            : ''
        }
        confirmLabel="Yes, Record Payment"
        cancelLabel="Cancel"
        busy={saving}
        onCancel={() => setConfirmOverpay(null)}
        onConfirm={async () => {
          const pending = confirmOverpay;
          setConfirmOverpay(null);
          if (!pending) return;
          if (pending.kind === 'invoice') {
            await saveInvoiceAndRun(pending.postAction, true);
          } else {
            const target = ledger.enriched.find((inv) => inv.id === pending.invoiceId);
            if (target) {
              await submitInvoiceInstallment(target, pending.amount);
            }
          }
        }}
      />
    </div>
  );
}
