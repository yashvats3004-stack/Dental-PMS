import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Mail,
  Share2,
  X,
} from 'lucide-react';
import { pmsApi } from '../lib/apiClient';
import {
  buildDocumentEmailFilename,
  buildGmailComposeUrl,
  openGmailComposeTab,
  validatePatientEmail,
} from '../lib/communication';
import {
  canUseNativeFileShare,
  isLikelyMobileDevice,
  triggerPdfFileDownload,
} from '../lib/whatsappShare';

export type InitialGmailOpenState = 'opened' | 'blocked' | null;

interface EmailPdfShareModalProps {
  open: boolean;
  onClose: () => void;
  documentKind: 'prescription' | 'invoice';
  documentId: string;
  documentLabel: string;
  patientId: string;
  patientName: string;
  patientEmail: string;
  defaultSubject: string;
  defaultMessage: string;
  spreadsheetId: string;
  /** When true, automatically downloads the renamed PDF once generation finishes. */
  autoDownloadOnOpen?: boolean;
  /** Result of synchronous window.open() attempted directly in the user's Email button click. */
  initialGmailOpenState?: InitialGmailOpenState;
  generatePdfFile: () => Promise<{ file: File; filename: string }> | { file: File; filename: string };
  onAuditRecorded?: () => void;
}

type ShareOutcome =
  | null
  | { type: 'gmail_opened'; text: string }
  | { type: 'gmail_blocked'; text: string }
  | { type: 'pdf_downloaded'; text: string }
  | { type: 'native_shared'; text: string }
  | { type: 'native_cancelled'; text: string }
  | { type: 'error'; text: string };

export function EmailPdfShareModal({
  open,
  onClose,
  documentKind,
  documentId,
  documentLabel,
  patientId,
  patientName,
  patientEmail,
  defaultSubject,
  defaultMessage,
  spreadsheetId,
  autoDownloadOnOpen = false,
  initialGmailOpenState = null,
  generatePdfFile,
  onAuditRecorded,
}: EmailPdfShareModalProps) {
  const [emailInput, setEmailInput] = useState(patientEmail || '');
  const [subject, setSubject] = useState(defaultSubject);
  const [messageText, setMessageText] = useState(defaultMessage);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [outcome, setOutcome] = useState<ShareOutcome>(null);
  const [gmailBlocked, setGmailBlocked] = useState(false);
  const [pdfDownloaded, setPdfDownloaded] = useState(false);

  const [pdfAsset, setPdfAsset] = useState<{ file: File; filename: string } | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const autoDownloadedDocRef = useRef<string | null>(null);
  const auditRecordedRef = useRef<boolean>(false);

  const targetFilename = useMemo(
    () => buildDocumentEmailFilename(patientName, documentKind),
    [patientName, documentKind]
  );

  useEffect(() => {
    if (!open) {
      autoDownloadedDocRef.current = null;
      auditRecordedRef.current = false;
      return;
    }
    setEmailInput((patientEmail || '').trim());
    setSubject(defaultSubject);
    setMessageText(defaultMessage);
    setCopiedMessage(false);
    setPdfDownloaded(false);
    setGmailBlocked(initialGmailOpenState === 'blocked');

    if (initialGmailOpenState === 'opened') {
      setOutcome({
        type: 'gmail_opened',
        text: `Gmail Compose opened in a new tab. Downloading "${targetFilename}" now — please attach the downloaded PDF in Gmail before sending.`,
      });
    } else if (initialGmailOpenState === 'blocked') {
      setOutcome({
        type: 'gmail_blocked',
        text: `Your browser blocked opening Gmail in a new tab. Downloading "${targetFilename}" now — click "Open Gmail" below, then attach the downloaded PDF before sending.`,
      });
    } else {
      setOutcome(null);
    }
  }, [
    open,
    documentId,
    patientEmail,
    defaultSubject,
    defaultMessage,
    initialGmailOpenState,
    targetFilename,
  ]);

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

  const recordShareAudit = (channel: 'gmail_compose' | 'native_share_sheet') => {
    if (!spreadsheetId || auditRecordedRef.current) return;
    auditRecordedRef.current = true;
    const entityType = documentKind === 'prescription' ? 'Prescriptions' : 'Billing';
    const action =
      documentKind === 'prescription' ? 'PRESCRIPTION_EMAIL_SHARE' : 'INVOICE_EMAIL_SHARE';
    const channelText =
      channel === 'native_share_sheet'
        ? 'device share sheet (PDF attached)'
        : `Gmail compose (PDF ${targetFilename} downloaded locally for manual attachment)`;

    pmsApi
      .logAudit({
        spreadsheetId,
        action,
        entityType,
        entityId: documentId,
        summary: `Prepared email share of ${documentLabel} for patient ${patientName} (${patientId}) via ${channelText}`,
      })
      .then(() => onAuditRecorded?.())
      .catch(() => {
        // Non-blocking audit logging failure should not interrupt sharing
      });
  };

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
        if (cancelled) return;
        const renamedFile = new File([res.file], targetFilename, {
          type: 'application/pdf',
        });
        const asset = { file: renamedFile, filename: targetFilename };
        setPdfAsset(asset);
        setPdfGenerating(false);

        if (autoDownloadOnOpen && autoDownloadedDocRef.current !== `${documentKind}:${documentId}`) {
          autoDownloadedDocRef.current = `${documentKind}:${documentId}`;
          triggerPdfFileDownload(renamedFile);
          setPdfDownloaded(true);
          if (initialGmailOpenState === 'opened') {
            setOutcome({
              type: 'gmail_opened',
              text: `"${targetFilename}" has been downloaded and Gmail Compose was opened in a new tab. Please attach "${targetFilename}" in Gmail before clicking Send. DentFlow PMS does not send the email or attach the file automatically.`,
            });
            recordShareAudit('gmail_compose');
          } else if (initialGmailOpenState === 'blocked') {
            setOutcome({
              type: 'gmail_blocked',
              text: `"${targetFilename}" has been downloaded, but your browser blocked opening Gmail in a new tab. Click "Open Gmail" below, then attach "${targetFilename}" before clicking Send.`,
            });
            recordShareAudit('gmail_compose');
          } else {
            setOutcome({
              type: 'pdf_downloaded',
              text: `"${targetFilename}" has been downloaded. Click "Open Gmail" below to compose the email in Gmail, then attach "${targetFilename}" before clicking Send.`,
            });
          }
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
  }, [open, documentId, documentKind, targetFilename]);

  const emailTrimmed = emailInput.trim();
  const emailValidation = useMemo(
    () => (emailTrimmed ? validatePatientEmail(emailTrimmed) : { valid: true, email: '' }),
    [emailTrimmed]
  );

  const gmailUrl = useMemo(
    () =>
      buildGmailComposeUrl({
        to: emailValidation.valid ? emailValidation.email : undefined,
        subject,
        body: messageText,
      }),
    [emailValidation.valid, emailValidation.email, subject, messageText]
  );

  const supportsNativeFileShare = useMemo(
    () => (pdfAsset ? canUseNativeFileShare(pdfAsset.file) : false),
    [pdfAsset]
  );

  const isMobile = useMemo(() => isLikelyMobileDevice(), []);

  if (!open) return null;

  const handleOpenGmailClick = (e?: React.MouseEvent<HTMLButtonElement>) => {
    if (e) {
      e.preventDefault();
    }
    const opened = openGmailComposeTab(gmailUrl);
    if (pdfAsset && !pdfDownloaded) {
      triggerPdfFileDownload(pdfAsset.file);
      setPdfDownloaded(true);
    }
    if (opened) {
      setGmailBlocked(false);
      setOutcome({
        type: 'gmail_opened',
        text: `Gmail Compose opened in a new tab${pdfAsset ? ` and "${pdfAsset.filename}" is downloaded` : ''}. Please attach "${targetFilename}" in Gmail before clicking Send. DentFlow PMS does not send the email or attach the file automatically.`,
      });
      recordShareAudit('gmail_compose');
    } else {
      setGmailBlocked(true);
      setOutcome({
        type: 'gmail_blocked',
        text: `Your browser blocked the Gmail popup tab. Click the "Open Gmail" link button below to launch Gmail Compose, and attach "${targetFilename}" before clicking Send.`,
      });
    }
  };

  const handleNativeShare = async () => {
    if (!pdfAsset) return;
    setOutcome(null);
    try {
      await navigator.share({
        files: [pdfAsset.file],
        title: subject,
        text: emailValidation.valid && emailValidation.email
          ? `${messageText}\n\nRecipient Email: ${emailValidation.email}`
          : messageText,
      });
      setOutcome({
        type: 'native_shared',
        text: `Share sheet completed for ${pdfAsset.filename}. Confirm the recipient and attachment in your email app before sending.`,
      });
      recordShareAudit('native_share_sheet');
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setOutcome({
          type: 'native_cancelled',
          text: 'Share sheet was closed before sharing — the email was not sent.',
        });
        return;
      }
      setOutcome({
        type: 'error',
        text:
          err?.message ||
          'Direct file sharing is not supported in this browser. Use "Open Gmail" and attach the downloaded PDF.',
      });
    }
  };

  const handleDownloadOnly = () => {
    if (!pdfAsset) return;
    triggerPdfFileDownload(pdfAsset.file);
    setPdfDownloaded(true);
    setOutcome({
      type: 'pdf_downloaded',
      text: `"${pdfAsset.filename}" has been downloaded. Please attach it in Gmail before clicking Send.`,
    });
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${messageText}`);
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
      aria-label="Send Document via Gmail"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5DFD3] bg-[#2A7D75]/12 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2A7D75] text-[#FFFEFB] shrink-0">
              <Mail className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#172B3A] truncate">
                {documentKind === 'prescription'
                  ? 'Send Prescription by Email'
                  : 'Send Invoice by Email'}
              </h3>
              <p className="text-xs text-[#68747C] truncate">{documentLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#68747C] hover:bg-[#EAE4D6]"
            aria-label="Close email share dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[85dvh] overflow-y-auto safe-pb">
          {/* Recipient & PDF Status */}
          <div className="rounded-xl border border-[#E5DFD3] bg-[#EFECE4] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                <span className="text-[#68747C]">Patient: </span>
                <strong className="text-[#172B3A]">{patientName}</strong>
                <span className="ml-1 font-mono text-[#68747C]">({patientId})</span>
              </span>
              {pdfGenerating ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#FFFEFB] border border-[#E5DFD3] px-2 py-0.5 font-mono text-[11px] text-[#68747C]">
                  Generating PDF...
                </span>
              ) : pdfAsset ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#FFFEFB] border border-[#E5DFD3] px-2 py-0.5 font-mono text-[11px] text-[#3C4D58]">
                  <FileText className="h-3 w-3 text-[#2A7D75]" />
                  {pdfAsset.filename}
                </span>
              ) : pdfError ? (
                <span className="inline-flex items-center gap-1 rounded bg-[#B94D4D]/12 border border-[#B94D4D]/30 px-2 py-0.5 text-[11px] text-[#B94D4D]">
                  {pdfError}
                </span>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="email-share-recipient"
                className="block text-xs font-semibold text-[#3C4D58] mb-1"
              >
                Patient Email Address{' '}
                <span className="font-normal text-[#68747C]">(optional — pre-filled if available)</span>
              </label>
              <input
                id="email-share-recipient"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Enter recipient email (or add it inside Gmail)"
                className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm text-[#172B3A] focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              {emailTrimmed && !emailValidation.valid && (
                <p className="mt-1.5 flex items-start gap-1.5 text-xs text-[#8C6328]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{emailValidation.error} Gmail will open without a recipient pre-filled.</span>
                </p>
              )}
            </div>
          </div>

          {/* Outcome / Manual Attachment Banner */}
          {outcome ? (
            <div
              className={`rounded-xl border px-3.5 py-3 text-xs flex items-start gap-2.5 ${
                outcome.type === 'gmail_blocked' ||
                outcome.type === 'error' ||
                outcome.type === 'native_cancelled'
                  ? 'border-[#B98742]/30 bg-[#B98742]/12 text-[#8C6328]'
                  : 'border-[#247A63]/30 bg-[#247A63]/12 text-[#1D6350]'
              }`}
              role="status"
            >
              {outcome.type === 'gmail_blocked' ||
              outcome.type === 'error' ||
              outcome.type === 'native_cancelled' ? (
                <AlertTriangle className="h-4 w-4 text-[#B98742] shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-[#247A63] shrink-0 mt-0.5" />
              )}
              <div className="leading-relaxed space-y-1">
                <p className="font-semibold">
                  {outcome.type === 'gmail_blocked'
                    ? 'Popup blocked — click Open Gmail below'
                    : outcome.type === 'gmail_opened'
                    ? 'PDF downloaded — attach it in Gmail before sending'
                    : outcome.type === 'pdf_downloaded'
                    ? 'PDF downloaded — open Gmail and attach it before sending'
                    : 'Action update'}
                </p>
                <p>{outcome.text}</p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#2A7D75]/30 bg-[#2A7D75]/12 p-3 text-xs text-[#1D665F] flex items-start gap-2">
              <Info className="h-4 w-4 text-[#2A7D75] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Manual attachment required:</strong> The PDF will download as{' '}
                <span className="font-mono font-semibold">{targetFilename}</span>. Gmail Compose
                opens using your active browser account — please attach the downloaded PDF in Gmail
                before clicking Send. DentFlow PMS never sends the email automatically.
              </p>
            </div>
          )}

          {/* Subject */}
          <div className="space-y-1">
            <label htmlFor="email-share-subject" className="block text-xs font-semibold text-[#3C4D58]">
              Email Subject
            </label>
            <input
              id="email-share-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full min-h-[40px] rounded-lg border border-[#DDD5C7] px-3 py-2 text-xs text-[#172B3A]"
            />
          </div>

          {/* Message Body */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="email-share-body" className="text-xs font-semibold text-[#3C4D58]">
                Email Message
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
              id="email-share-body"
              rows={5}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-lg border border-[#DDD5C7] px-3 py-2 text-xs leading-relaxed text-[#253A4A] font-sans"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5 pt-1 border-t border-[#EFECE4]">
            {/* Primary Open Gmail button uses native anchor navigation on fallback/direct open so popup blockers never block it */}
            {gmailBlocked || initialGmailOpenState !== 'opened' ? (
              <a
                href={gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (pdfAsset && !pdfDownloaded) {
                    triggerPdfFileDownload(pdfAsset.file);
                    setPdfDownloaded(true);
                  }
                  setGmailBlocked(false);
                  setOutcome({
                    type: 'gmail_opened',
                    text: `"${targetFilename}" is downloaded. Please attach it in the Gmail tab before clicking Send. DentFlow PMS does not send the email or attach the file automatically.`,
                  });
                  recordShareAudit('gmail_compose');
                }}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#2A7D75] px-4 py-2.5 text-sm font-semibold text-[#FFFEFB] hover:bg-[#2A7D75] transition-colors"
              >
                <Mail className="h-4 w-4" />
                <span>{pdfDownloaded ? 'Open Gmail' : 'Download PDF & Open Gmail'}</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-90" />
              </a>
            ) : (
              <button
                type="button"
                onClick={handleOpenGmailClick}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl border border-[#2A7D75]/30 bg-[#2A7D75]/12 px-4 py-2.5 text-sm font-semibold text-[#1D665F] hover:bg-[#2A7D75]/18 transition-colors"
              >
                <Mail className="h-4 w-4" />
                <span>Open Gmail Again</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-90" />
              </button>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {pdfAsset && (
                  <button
                    type="button"
                    onClick={handleDownloadOnly}
                    className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-3 py-1.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {pdfDownloaded ? 'Download PDF Again' : 'Download PDF'}
                  </button>
                )}
                {supportsNativeFileShare && isMobile && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-1.5 text-xs font-semibold text-[#3C4D58] hover:bg-[#EFECE4]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Device Share Sheet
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
