import React, { useEffect } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { ClinicLogo } from './ClinicLogo';
import { formatCurrency, formatDisplayDate } from '../lib/utils';
import type { ClinicSettings } from '../types/pms';

const loadPdfGenerator = () => import('../lib/pdfGenerator');

export interface PaymentReceiptData {
  receiptId: string;
  referenceLabel?: string;
  referenceValue?: string;
  patientName: string;
  patientId: string;
  patientPhone?: string;
  treatmentLabel: string;
  amountReceived: number;
  paymentDate: string;
  paymentMode: string;
  totalCharges: number;
  totalPaid: number;
  remainingBalance: number;
  notes?: string;
}

interface PaymentReceiptModalProps {
  receipt: PaymentReceiptData | null;
  settings: ClinicSettings;
  onClose: () => void;
}

export function PaymentReceiptModal({
  receipt,
  settings,
  onClose,
}: PaymentReceiptModalProps) {
  const currency = settings.currencySymbol || '₹';

  useEffect(() => {
    if (!receipt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receipt, onClose]);

  if (!receipt) return null;

  const handleDownloadPdf = async () => {
    const pdf = await loadPdfGenerator();
    await pdf.downloadStandaloneReceiptPdf({ ...receipt, settings });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142B3C]/45 p-3 sm:p-6 flex items-center justify-center overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Payment Receipt"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#FFFEFB] shadow-2xl border border-[#E5DFD3] overflow-hidden my-auto">
        <div className="no-print flex items-center justify-between border-b border-[#E5DFD3] bg-[#EFECE4] px-5 py-3">
          <h3 className="text-sm font-bold text-[#172B3A]">Payment Receipt</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1.5 text-xs font-semibold text-[#3C4D58] hover:bg-[#F4F0E7]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-3 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#EAE4D6] hover:text-[#3C4D58]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 print-area">
          {/* Clinic Header */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3 min-w-0">
              <ClinicLogo
                logoDataUrl={settings.logoDataUrl}
                clinicName={settings.clinicName}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 truncate">
                  {settings.clinicName}
                </p>
                {settings.address && (
                  <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                    {settings.address}
                  </p>
                )}
                {(settings.clinicPhone || settings.whatsappNumber) && (
                  <p className="text-xs text-slate-500 font-mono">
                    Ph: {settings.clinicPhone || settings.whatsappNumber}
                  </p>
                )}
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="inline-block rounded bg-teal-700 px-2.5 py-1 text-[10px] font-bold tracking-wider text-white uppercase">
                Receipt
              </span>
              <p className="text-[11px] font-mono font-semibold text-slate-800 mt-1.5">
                {receipt.receiptId}
              </p>
              <p className="text-[11px] font-mono text-slate-500">
                {formatDisplayDate(receipt.paymentDate)}
              </p>
            </div>
          </div>

          {/* Highlighted Amount Box */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-teal-800">
                Amount Received
              </p>
              <p className="text-2xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatCurrency(receipt.amountReceived, currency)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Payment Mode
              </p>
              <p className="text-sm font-semibold text-teal-900 mt-0.5">
                {receipt.paymentMode || 'Not Specified'}
              </p>
            </div>
          </div>

          {/* Details Rows */}
          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500 font-medium">Patient Name</dt>
              <dd className="text-slate-900 font-semibold text-right">
                {receipt.patientName}{' '}
                <span className="font-mono text-[11px] font-normal text-slate-500">
                  ({receipt.patientId})
                </span>
              </dd>
            </div>
            {receipt.patientPhone && (
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500 font-medium">Mobile Number</dt>
                <dd className="text-slate-900 font-mono text-right">{receipt.patientPhone}</dd>
              </div>
            )}
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500 font-medium">Related Treatment</dt>
              <dd className="text-slate-900 font-semibold text-right">
                {receipt.treatmentLabel}
              </dd>
            </div>
            {receipt.referenceValue && (
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500 font-medium">
                  {receipt.referenceLabel || 'Reference'}
                </dt>
                <dd className="text-slate-900 font-mono text-right">
                  {receipt.referenceValue}
                </dd>
              </div>
            )}
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500 font-medium">Total Charges</dt>
              <dd className="text-slate-900 font-mono tabular-nums text-right">
                {formatCurrency(receipt.totalCharges, currency)}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500 font-medium">Total Paid</dt>
              <dd className="text-emerald-700 font-mono font-semibold tabular-nums text-right">
                {formatCurrency(receipt.totalPaid, currency)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-900 font-bold">Remaining Balance</dt>
              <dd
                className={`font-mono font-bold tabular-nums text-right ${
                  receipt.remainingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(Math.max(0, receipt.remainingBalance), currency)}
              </dd>
            </div>
            {receipt.notes && (
              <div className="py-2 flex justify-between gap-4">
                <dt className="text-slate-500 font-medium">Notes</dt>
                <dd className="text-slate-700 text-right">{receipt.notes}</dd>
              </div>
            )}
          </dl>

          <div className="pt-2 border-t border-slate-100 flex items-end justify-between gap-4 text-[11px] text-slate-500">
            <p className="italic">{settings.invoiceFooterText || 'Thank you for visiting us.'}</p>
            <div className="text-right shrink-0">
              <p className="font-semibold text-slate-800">
                {settings.ownerName || 'Authorized Signatory'}
              </p>
              {settings.qualifications && <p>{settings.qualifications}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
