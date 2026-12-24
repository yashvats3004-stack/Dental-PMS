import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Share2,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { pmsApi } from '../lib/apiClient';
import {
  buildValidatedPatientWhatsAppUrl,
  canUseNativeFileShare,
  isLikelyMobileDevice,
  triggerPdfFileDownload,
  validatePatientWhatsAppPhone,
} from '../lib/whatsappShare';

import { WhatsAppBrandIcon } from './WhatsAppAction';

export const WhatsAppIcon = WhatsAppBrandIcon;

interface WhatsAppPdfShareModalProps {
  open: boolean;
  onClose: () => void;
  documentKind: 'prescription' | 'invoice';
  documentId: string;
  documentLabel: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  defaultMessage: string;
  spreadsheetId: string;
  generatePdfFile: () => Promise<{ file: File; filename: string }> | { file: File; filename: string };
  onAuditRecorded?: () => void;
}

type ShareOutcome =
  | null
  | { type: 'native_shared'; text: string }
  | { type: 'native_cancelled'; text: string }
  | { type: 'web_opened'; text: string }
  | { type: 'error'; text: string };

export function WhatsAppPdfShareModal({
  open,
  onClose,
  documentKind,
  documentId,
  documentLabel,
  patientId,
  patientName,
  patientPhone,
  defaultMessage,
  spreadsheetId,
  generatePdfFile,
  onAuditRecorded,
}: WhatsAppPdfShareModalProps) {
  const [recipientConfirmed, setRecipientConfirmed] = useState(false);
  const [messageText, setMessageText] = useState(defaultMessage);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [outcome, setOutcome] = useState<ShareOutcome>(null);

  useEffect(() => {
    if (!open) return;
    setRecipientConfirmed(false);
    setMessageText(defaultMessage);
    setCopiedMessage(false);
    setOutcome(null);
  }, [open, documentId, defaultMessage]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const phoneValidation = useMemo(
    () => validatePatientWhatsAppPhone(patientPhone),
    [patientPhone]
  );

  const [pdfAsset, setPdfAsset] = useState<{ file: File; filename: string } | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPdfAsset(null);
      setPdfGenerating(false);
      setPdfError(null);
      return;
    }
    let cancelled = false;
    setPdfGenerating(true);
    setPdfError(null);
    Promise.resolve()
      .then(() => generatePdfFile())
      .then((res) => {
        if (!cancelled) {
          setPdfAsset(res);
          setPdfGenerating(false);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setPdfError(err?.message || 'Unable to generate PDF document.');
          setPdfGenerating(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, documentId]);

  const supportsNativeFileShare = useMemo(
    () => (pdfAsset ? canUseNativeFileShare(pdfAsset.file) : false),
    [pdfAsset]
  );

  const isMobile = useMemo(() => isLikelyMobileDevice(), []);

  if (!open) return null;

  const waUrl = phoneValidation.valid
    ? buildValidatedPatientWhatsAppUrl(phoneValidation.digits, messageText)
    : '#';

  const recordShareAudit = (channel: 'native_share_sheet' | 'whatsapp_web_downloaded') => {
    if (!spreadsheetId) return;
    const entityType = documentKind === 'prescription' ? 'Prescriptions' : 'Billing';
    const action =
      documentKind === 'prescription'
        ? 'PRESCRIPTION_WHATSAPP_SHARE'
        : 'INVOICE_WHATSAPP_SHARE';
    const channelText =
      channel === 'native_share_sheet'
        ? 'mobile native share sheet (PDF attached)'
        : 'WhatsApp Web fallback (PDF downloaded locally)';

    pmsApi
      .logAudit({
        spreadsheetId,
        action,
        entityType,
        entityId: documentId,
        summary: `Verified & initiated WhatsApp PDF share of ${documentLabel} to patient ${patientName} (${phoneValidation.e164 || patientPhone}) via ${channelText}`,
      })
      .then(() => onAuditRecorded?.())
      .catch(() => {
        // Non-blocking audit logging failure should not confuse sharing UX
      });
  };

  const handleNativeShare = async () => {
    if (!recipientConfirmed || !phoneValidation.valid || !pdfAsset) return;
    setOutcome(null);
    try {
      await navigator.share({
        files: [pdfAsset.file],
        title: documentLabel,
        text: messageText,
      });
      setOutcome({
        type: 'native_shared',
        text: `Share sheet completed for ${pdfAsset.filename}. Confirm in WhatsApp that the PDF was sent to ${patientName} (${phoneValidation.e164}).`,
      });
      recordShareAudit('native_share_sheet');
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setOutcome({
          type: 'native_cancelled',
          text: 'Share sheet was closed before sharing — the PDF was not sent.',
        });
        return;
      }
      setOutcome({
        type: 'error',
        text:
          err?.message ||
          'Direct file sharing is not supported by this browser. Use "Download PDF & Open WhatsApp Web" below.',
      });
    }
  };

  const handleDownloadAndOpenWhatsApp = () => {
    if (!recipientConfirmed || !phoneValidation.valid || !pdfAsset) return;
    triggerPdfFileDownload(pdfAsset.file);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(messageText).catch(() => {});
    }
    setOutcome({
      type: 'web_opened',
      text: `WhatsApp opened for ${patientName} (${phoneValidation.e164}) and "${pdfAsset.filename}" was downloaded. Attach the downloaded PDF in the WhatsApp chat before pressing Send.`,
    });
    recordShareAudit('whatsapp_web_downloaded');
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-[#142B3C]/45 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Send PDF via WhatsApp"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5DFD3] bg-[#247A63]/12 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#25D366] text-white shrink-0">
              <WhatsAppIcon className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#172B3A] truncate">
                Send PDF via WhatsApp
              </h3>
              <p className="text-xs text-[#68747C] truncate">{documentLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#EAE4D6]"
            aria-label="Close WhatsApp share dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[85dvh] overflow-y-auto safe-pb">
          {/* Recipient Verification Box */}
          <div className="rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#253A4A]">
                <ShieldCheck className="h-4 w-4 text-[#9B7B42]" />
                Patient Recipient Verification
              </span>
              {pdfGenerating ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#FFFEFB] border border-[#E5DFD3] px-2 py-0.5 font-mono text-[11px] text-[#68747C]">
                  Preparing PDF...
                </span>
              ) : pdfAsset ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#FFFEFB] border border-[#E5DFD3] px-2 py-0.5 font-mono text-[11px] text-[#3C4D58]">
                  <FileText className="h-3 w-3 text-[#9B7B42]" />
                  {pdfAsset.filename}
                </span>
              ) : pdfError ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#B94D4D]/12 border border-[#B94D4D]/30 px-2 py-0.5 text-[11px] text-[#B94D4D]">
                  {pdfError}
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-0.5">
              <div>
                <span className="text-[#68747C]">Patient: </span>
                <strong className="text-[#172B3A]">{patientName}</strong>
                <span className="ml-1 font-mono text-[#68747C]">({patientId})</span>
              </div>
              <div className="sm:text-right">
                <span className="text-[#68747C]">Saved Patient Phone: </span>
                <strong className="font-mono text-[#172B3A]">
                  {phoneValidation.valid ? phoneValidation.e164 : patientPhone || 'Missing'}
                </strong>
              </div>
            </div>

            {!phoneValidation.valid ? (
              <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3 py-2 text-xs text-[#9B3A3A] flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  {phoneValidation.error} Please update the patient’s profile phone number — the
                  clinic’s own WhatsApp number is never used as a patient recipient.
                </span>
              </div>
            ) : (
              <label className="flex items-start gap-2 pt-1 text-xs text-[#253A4A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={recipientConfirmed}
                  onChange={(e) => setRecipientConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-[#DDD5C7] text-[#247A63] focus:ring-emerald-600"
                />
                <span>
                  I verify this <strong>{documentKind}</strong> PDF is for{' '}
                  <strong>{patientName}</strong> and authorize sharing to{' '}
                  <strong className="font-mono">{phoneValidation.e164}</strong>.
                </span>
              </label>
            )}
          </div>

          {/* Pre-filled Message Review */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#3C4D58]">
                Pre-filled WhatsApp Message
              </label>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1 text-[11px] font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
              >
                {copiedMessage ? (
                  <>
                    <Check className="h-3 w-3 text-[#247A63]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy Text
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={6}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-lg border border-[#DDD5C7] px-3 py-2 text-xs leading-relaxed text-[#253A4A] font-sans"
            />
          </div>

          {/* Honest Browser Capability / Privacy Explanation */}
          <div className="rounded-xl border border-[#2A7D75]/30 bg-[#2A7D75]/12 p-3 text-xs text-[#1D665F] flex items-start gap-2">
            {isMobile && supportsNativeFileShare ? (
              <Smartphone className="h-4 w-4 text-[#2A7D75] shrink-0 mt-0.5" />
            ) : (
              <Info className="h-4 w-4 text-[#2A7D75] shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 leading-relaxed">
              {supportsNativeFileShare ? (
                <p>
                  <strong>PDF File Sharing Ready:</strong>{' '}
                  {isMobile
                    ? 'Tap "Share PDF via WhatsApp / Share Sheet" below to attach the actual PDF file directly in your device’s native share sheet and choose WhatsApp.'
                    : 'Your browser supports native file sharing, or you can use "Download PDF & Open WhatsApp Web" below to attach the downloaded PDF directly in WhatsApp Web.'}
                </p>
              ) : (
                <p>
                  <strong>Desktop WhatsApp Web Mode:</strong> Web browsers cannot attach local PDFs
                  into WhatsApp Web links automatically. Clicking below downloads the private PDF
                  locally and opens WhatsApp Web with the patient’s number and pre-filled message —
                  attach the downloaded PDF in chat before sending. No public Drive link is ever
                  created.
                </p>
              )}
            </div>
          </div>

          {/* Outcome Banner */}
          {outcome && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                outcome.type === 'error' || outcome.type === 'native_cancelled'
                  ? 'border-[#B98742]/30 bg-[#B98742]/12 text-[#8C6328]'
                  : 'border-[#247A63]/30 bg-[#247A63]/12 text-[#1D6350]'
              }`}
            >
              {outcome.type === 'error' || outcome.type === 'native_cancelled' ? (
                <AlertTriangle className="h-4 w-4 text-[#B98742] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-[#247A63] shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{outcome.text}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5 pt-1 border-t border-[#EFECE4]">
            {supportsNativeFileShare && isMobile && (
              <button
                type="button"
                disabled={!phoneValidation.valid || !recipientConfirmed || !pdfAsset}
                onClick={handleNativeShare}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#16A34A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>Share PDF via WhatsApp / Share Sheet</span>
                <Share2 className="h-3.5 w-3.5 opacity-90" />
              </button>
            )}

            {phoneValidation.valid && recipientConfirmed && pdfAsset ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleDownloadAndOpenWhatsApp}
                className={`w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                  supportsNativeFileShare && isMobile
                    ? 'border border-[#247A63]/30 bg-[#247A63]/12 text-[#1D6350] hover:bg-[#247A63]/18'
                    : 'bg-[#16A34A] text-white hover:bg-[#15803D]'
                }`}
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>Download PDF & Open WhatsApp Web</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-90" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#EAE4D6] px-4 py-2.5 text-sm font-semibold text-[#68747C] cursor-not-allowed"
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>
                  {pdfGenerating
                    ? 'Preparing PDF Document...'
                    : !phoneValidation.valid
                      ? 'Patient Phone Number Required'
                      : 'Confirm Patient Verification Above to Share'}
                </span>
              </button>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {supportsNativeFileShare && !isMobile && (
                  <button
                    type="button"
                    disabled={!phoneValidation.valid || !recipientConfirmed || !pdfAsset}
                    onClick={handleNativeShare}
                    className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4] disabled:opacity-50"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Device Share Sheet
                  </button>
                )}
                {pdfAsset && (
                  <button
                    type="button"
                    onClick={() => triggerPdfFileDownload(pdfAsset.file)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-1.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF Only
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-lg border border-[#E5DFD3] px-4 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
