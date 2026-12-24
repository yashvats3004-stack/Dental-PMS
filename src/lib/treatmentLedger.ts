import { formatCurrency, generateId, getTodayISO } from './utils.ts';
import type {
  BillingRecord,
  ClinicDataset,
  ClinicSettings,
  PaymentMode,
  PaymentRecord,
  PrescriptionRecord,
  PrescriptionTreatmentItem,
  TreatmentRecord,
  TreatmentStatus,
} from '../types/pms.ts';

export const SIMPLE_PAYMENT_MODES: PaymentMode[] = ['Cash', 'UPI', 'Card'];
export const TREATMENT_STATUS_LIST: TreatmentStatus[] = [
  'Advised',
  'Started',
  'In Progress',
  'Done',
];

export function roundMoney(val: number): number {
  const safe = Number.isFinite(val) ? val : 0;
  return Math.round(safe * 100) / 100;
}

export function normalizePaymentMode(raw?: string | null): PaymentMode {
  if (
    raw === 'Cash' ||
    raw === 'UPI' ||
    raw === 'Card' ||
    raw === 'Bank Transfer' ||
    raw === 'Other'
  ) {
    return raw;
  }
  return 'Not Specified';
}

export function normalizeCoreTreatmentStatus(raw?: string | null): TreatmentStatus {
  if (raw === 'Advised' || raw === 'Started' || raw === 'In Progress' || raw === 'Done') {
    return raw;
  }
  // Legacy "Planned" maps cleanly to "Advised" so it never creates unintended payment dues
  if (raw === 'Planned') {
    return 'Advised';
  }
  return 'Done';
}

/**
 * Advised treatments must NEVER automatically create payment due entries.
 */
export function isTreatmentBillable(treatment: Pick<TreatmentRecord, 'status' | 'totalCost'>): boolean {
  return normalizeCoreTreatmentStatus(treatment.status) !== 'Advised' && (Number(treatment.totalCost) || 0) > 0;
}

/**
 * Ensures one payment ID is never counted twice across treatments, invoices, or dashboards.
 */
export function dedupePaymentsById(payments: PaymentRecord[]): PaymentRecord[] {
  const seen = new Set<string>();
  const out: PaymentRecord[] = [];
  for (const p of payments) {
    if (!p || !p.id || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}

export interface TreatmentLedgerEntry {
  treatment: TreatmentRecord;
  status: TreatmentStatus;
  patientName: string;
  patientPhone: string;
  isBillable: boolean;
  totalCharges: number;
  payments: PaymentRecord[];
  totalPaid: number;
  remainingBalance: number;
  paymentStatus: 'Advised' | 'Paid' | 'Partial' | 'Pending';
}

export interface OutstandingLedgerItem {
  kind: 'treatment' | 'legacy-invoice';
  id: string; // treatmentId or invoiceId
  patientId: string;
  patientName: string;
  patientPhone: string;
  treatmentName: string;
  toothNumber: string;
  statusLabel: string;
  totalCharges: number;
  totalPaid: number;
  remainingBalance: number;
  date: string;
  treatmentId?: string;
  invoiceId?: string;
  payments: PaymentRecord[];
}

export function getPaymentsForTreatment(
  treatment: TreatmentRecord,
  allPayments: PaymentRecord[],
  allBilling: BillingRecord[]
): PaymentRecord[] {
  // Legacy fallback: single-treatment invoices pointing to this treatment ID
  const singleInvIds = new Set(
    allBilling
      .filter(
        (inv) =>
          inv.treatmentId === treatment.id &&
          (!inv.treatmentIds || inv.treatmentIds.length <= 1) &&
          inv.invoiceType !== 'consolidated'
      )
      .map((inv) => inv.id)
  );

  const matched = allPayments.filter((p) => {
    if (p.treatmentId) {
      return p.treatmentId === treatment.id;
    }
    return Boolean(p.invoiceId && singleInvIds.has(p.invoiceId));
  });

  return dedupePaymentsById(matched).sort((a, b) =>
    `${b.paymentDate || ''} ${b.createdAt || ''}`.localeCompare(
      `${a.paymentDate || ''} ${a.createdAt || ''}`
    )
  );
}

export function computeTreatmentLedger(
  treatment: TreatmentRecord,
  allPayments: PaymentRecord[],
  allBilling: BillingRecord[],
  patientMap?: Map<string, { name: string; phone: string }>
): TreatmentLedgerEntry {
  const status = normalizeCoreTreatmentStatus(treatment.status);
  const totalCharges = roundMoney(Math.max(0, Number(treatment.totalCost) || 0));
  const billable = status !== 'Advised' && totalCharges > 0;
  const payments = getPaymentsForTreatment(treatment, allPayments, allBilling);
  const totalPaid = roundMoney(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  const remainingBalance = billable ? roundMoney(Math.max(0, totalCharges - totalPaid)) : 0;

  let paymentStatus: TreatmentLedgerEntry['paymentStatus'];
  if (status === 'Advised') {
    paymentStatus = 'Advised';
  } else if (remainingBalance <= 0 && (totalCharges > 0 || totalPaid > 0)) {
    paymentStatus = 'Paid';
  } else if (totalPaid > 0) {
    paymentStatus = 'Partial';
  } else {
    paymentStatus = 'Pending';
  }

  const pInfo = patientMap?.get(treatment.patientId);
  return {
    treatment,
    status,
    patientName: pInfo?.name || treatment.patientName || treatment.patientId,
    patientPhone: pInfo?.phone || '',
    isBillable: billable,
    totalCharges,
    payments,
    totalPaid,
    remainingBalance,
    paymentStatus,
  };
}

/**
 * Collects unique payments linked to an invoice and/or any of its linked treatment IDs,
 * guaranteeing every transaction appears and is summed EXACTLY ONCE.
 */
export function getPaymentsForInvoice(
  invoice: BillingRecord,
  allPayments: PaymentRecord[]
): PaymentRecord[] {
  const linkedTreatmentIds = new Set<string>();
  if (invoice.treatmentId) linkedTreatmentIds.add(invoice.treatmentId);
  if (Array.isArray(invoice.treatmentIds)) {
    for (const id of invoice.treatmentIds) {
      if (id) linkedTreatmentIds.add(id);
    }
  }

  const matched = allPayments.filter((p) => {
    if (p.invoiceId && p.invoiceId === invoice.id) return true;
    if (p.treatmentId && linkedTreatmentIds.has(p.treatmentId)) return true;
    return false;
  });

  return dedupePaymentsById(matched).sort((a, b) =>
    `${a.paymentDate || ''} ${a.createdAt || ''}`.localeCompare(
      `${b.paymentDate || ''} ${b.createdAt || ''}`
    )
  );
}

/**
 * Builds the single unified Payments Dashboard summary and list from Treatments + legacy unlinked Invoices.
 * Zero double counting:
 * - Advised treatments are excluded from Outstanding Amount & Outstanding List.
 * - Invoices already linked to a TreatmentRecord do NOT duplicate that treatment's balance.
 * - Payments Received Today sums every unique PaymentRecord dated today.
 */
export function buildPaymentsDashboard(
  dataset: Pick<ClinicDataset, 'patients' | 'treatments' | 'billing' | 'payments'>,
  todayISO: string = getTodayISO()
) {
  const patientMap = new Map(
    dataset.patients.map((p) => [p.id, { name: p.name || p.id, phone: p.phone || '' }])
  );
  const uniquePayments = dedupePaymentsById(dataset.payments);

  const treatmentLedgers = dataset.treatments.map((t) =>
    computeTreatmentLedger(t, uniquePayments, dataset.billing, patientMap)
  );

  // Track treatment IDs that exist in the Treatments tab so linked invoices don't double-count dues
  const knownTreatmentIds = new Set(dataset.treatments.map((t) => t.id));

  const items: OutstandingLedgerItem[] = [];

  for (const entry of treatmentLedgers) {
    if (!entry.isBillable) continue;
    items.push({
      kind: 'treatment',
      id: entry.treatment.id,
      patientId: entry.treatment.patientId,
      patientName: entry.patientName,
      patientPhone: entry.patientPhone,
      treatmentName: entry.treatment.treatmentName,
      toothNumber: entry.treatment.toothNumber || '',
      statusLabel: entry.status,
      totalCharges: entry.totalCharges,
      totalPaid: entry.totalPaid,
      remainingBalance: entry.remainingBalance,
      date: entry.treatment.treatmentDate || entry.treatment.createdAt?.slice(0, 10) || '',
      treatmentId: entry.treatment.id,
      payments: entry.payments,
    });
  }

  // Include standalone legacy invoices that are NOT backed by a TreatmentRecord
  for (const inv of dataset.billing) {
    const linkedIds = [
      ...(inv.treatmentId ? [inv.treatmentId] : []),
      ...(Array.isArray(inv.treatmentIds) ? inv.treatmentIds : []),
    ];
    const isCoveredByTreatment = linkedIds.some((id) => knownTreatmentIds.has(id));
    if (isCoveredByTreatment) continue;

    const txns = getPaymentsForInvoice(inv, uniquePayments);
    const totalPaid = roundMoney(txns.reduce((s, p) => s + (Number(p.amount) || 0), 0));
    const totalCharges = roundMoney(Math.max(0, Number(inv.totalAmount) || 0));
    const remainingBalance = roundMoney(Math.max(0, totalCharges - totalPaid));
    const pInfo = patientMap.get(inv.patientId);

    items.push({
      kind: 'legacy-invoice',
      id: inv.id,
      patientId: inv.patientId,
      patientName: pInfo?.name || inv.patientName || inv.patientId,
      patientPhone: pInfo?.phone || inv.patientPhone || '',
      treatmentName: inv.treatmentName || `Invoice ${inv.invoiceNumber || inv.id}`,
      toothNumber: '',
      statusLabel: remainingBalance <= 0 ? 'Paid' : totalPaid > 0 ? 'Partial' : 'Pending',
      totalCharges,
      totalPaid,
      remainingBalance,
      date: inv.billingDate || inv.createdAt?.slice(0, 10) || '',
      invoiceId: inv.id,
      payments: txns,
    });
  }

  items.sort((a, b) => {
    // Outstanding items first, then most recent date
    if (a.remainingBalance > 0 && b.remainingBalance <= 0) return -1;
    if (b.remainingBalance > 0 && a.remainingBalance <= 0) return 1;
    return (b.date || '').localeCompare(a.date || '');
  });

  const totalOutstanding = roundMoney(
    items.reduce((s, item) => s + item.remainingBalance, 0)
  );
  const receivedToday = roundMoney(
    uniquePayments
      .filter((p) => p.paymentDate === todayISO)
      .reduce((s, p) => s + (Number(p.amount) || 0), 0)
  );
  const totalCollected = roundMoney(
    uniquePayments.reduce((s, p) => s + (Number(p.amount) || 0), 0)
  );

  return {
    items,
    outstandingItems: items.filter((i) => i.remainingBalance > 0),
    treatmentLedgers,
    treatmentLedgerMap: new Map(treatmentLedgers.map((l) => [l.treatment.id, l])),
    totalOutstanding,
    receivedToday,
    totalCollected,
    uniquePayments,
  };
}

export function isOverpayment(amount: number, remainingBalance: number): boolean {
  return roundMoney(amount) > roundMoney(Math.max(0, remainingBalance)) + 0.009;
}

/**
 * Generates the patient-friendly WhatsApp reminder message for an outstanding treatment.
 * Uses wa.me link — never auto-sent, zero paid API.
 */
export function buildTreatmentPaymentReminderMessage(params: {
  clinic: Pick<ClinicSettings, 'clinicName' | 'currencySymbol' | 'clinicPhone' | 'whatsappNumber'>;
  patientName: string;
  treatmentName: string;
  toothNumber?: string;
  remainingBalance: number;
}): string {
  const sym = params.clinic.currencySymbol || '₹';
  const treatmentLabel = params.toothNumber?.trim()
    ? `${params.treatmentName} (Tooth #${params.toothNumber.trim()})`
    : params.treatmentName;
  const contact = params.clinic.clinicPhone || params.clinic.whatsappNumber;

  const lines = [
    `Hello ${params.patientName.trim() || 'there'},`,
    '',
    `This is a gentle payment reminder from *${params.clinic.clinicName || 'our dental clinic'}*.`,
    '',
    `Treatment: ${treatmentLabel}`,
    `Remaining Balance: *${formatCurrency(params.remainingBalance, sym)}*`,
  ];
  if (contact) {
    lines.push(`Clinic Contact: ${contact}`);
  }
  lines.push(
    '',
    'Please let us know if you have already made this payment or would like assistance. Thank you!'
  );
  return lines.join('\n');
}

/**
 * Computes which TreatmentRecords to create or update when saving a Prescription.
 * Never creates duplicate records for the same prescriptionItemId or treatmentId,
 * and strictly preserves existing visits and linked payments.
 */
export function planPrescriptionTreatmentSync(params: {
  prescription: Pick<
    PrescriptionRecord,
    'id' | 'patientId' | 'patientName' | 'appointmentId' | 'prescriptionDate'
  >;
  items: PrescriptionTreatmentItem[];
  existingTreatments: TreatmentRecord[];
  nowIso?: string;
}): {
  toCreate: TreatmentRecord[];
  toUpdate: Array<{ updated: TreatmentRecord; previous: TreatmentRecord }>;
  updatedItems: PrescriptionTreatmentItem[];
} {
  const now = params.nowIso || new Date().toISOString();
  const toCreate: TreatmentRecord[] = [];
  const toUpdate: Array<{ updated: TreatmentRecord; previous: TreatmentRecord }> = [];
  const updatedItems: PrescriptionTreatmentItem[] = [];

  for (const item of params.items) {
    const cleanName = (item.treatmentName || '').trim();
    if (!cleanName) continue;

    const toothStr = Array.isArray(item.toothNumbers) ? item.toothNumbers.join(', ') : '';
    const status = normalizeCoreTreatmentStatus(item.status);
    const charges = roundMoney(Math.max(0, Number(item.charges) || 0));

    // Match by explicit treatmentId first, then by (prescriptionId + prescriptionItemId)
    const existing = params.existingTreatments.find(
      (t) =>
        (item.treatmentId && t.id === item.treatmentId) ||
        (t.prescriptionId === params.prescription.id && t.prescriptionItemId === item.id)
    );

    if (existing) {
      const changed =
        existing.treatmentName !== cleanName ||
        existing.toothNumber !== toothStr ||
        roundMoney(existing.totalCost) !== charges ||
        normalizeCoreTreatmentStatus(existing.status) !== status ||
        (item.description || '').trim() !== existing.details ||
        (item.notes || '').trim() !== existing.notes;

      if (changed) {
        const updated: TreatmentRecord = {
          ...existing,
          treatmentName: cleanName,
          toothNumber: toothStr,
          totalCost: charges,
          status,
          details: (item.description || '').trim() || existing.details,
          notes: (item.notes || '').trim() || existing.notes,
          updatedAt: now,
        };
        toUpdate.push({ updated, previous: existing });
      }
      updatedItems.push({ ...item, treatmentId: existing.id, status });
    } else {
      const newId = item.treatmentId || generateId('TRT');
      const created: TreatmentRecord = {
        id: newId,
        patientId: params.prescription.patientId,
        patientName: params.prescription.patientName,
        treatmentName: cleanName,
        toothNumber: toothStr,
        treatmentDate: params.prescription.prescriptionDate || getTodayISO(),
        details: (item.description || '').trim(),
        totalCost: charges,
        notes: (item.notes || '').trim(),
        nextFollowUpDate: '',
        appointmentId: params.prescription.appointmentId || '',
        status,
        visits: [],
        prescriptionId: params.prescription.id,
        prescriptionItemId: item.id,
        createdAt: now,
        updatedAt: now,
      };
      toCreate.push(created);
      updatedItems.push({ ...item, treatmentId: newId, status });
    }
  }

  return { toCreate, toUpdate, updatedItems };
}
