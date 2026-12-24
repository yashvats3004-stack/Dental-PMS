import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Search,
  ShieldAlert,
  SkipForward,
  Users,
  X,
} from 'lucide-react';
import {
  type DailyQuotaSnapshot,
  type PendingWhatsAppRecipient,
  buildAttemptKey,
  getDefaultBulkTemplate,
  isPatientWhatsAppOptedOut,
  renderBulkMessage,
  splitQueueByQuota,
} from '../lib/whatsappBulkQuota';
import { buildValidatedPatientWhatsAppUrl, validatePatientWhatsAppPhone } from '../lib/whatsappShare';
import type {
  ClinicSettings,
  PatientRecord,
  WhatsAppMessageType,
  WhatsAppQuotaLogRecord,
  WhatsAppSendStatus,
} from '../types/pms';

interface WhatsAppSafetyNoticeModalProps {
  open: boolean;
  onContinue: () => void;
  onCancel: () => void;
}

export function WhatsAppSafetyNoticeModal({
  open,
  onContinue,
  onCancel,
}: WhatsAppSafetyNoticeModalProps) {
  const [agreed, setAgreed] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-safety-notice-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E6AE52]/30 bg-[#171C22] shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6AE52]/18 text-[#F5D391]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 id="wa-safety-notice-title" className="text-base font-bold text-[#F5F5F2]">
                WhatsApp Safety Notice
              </h2>
              <p className="text-xs text-[#8E96A4] mt-0.5">
                Daily precautionary bulk messaging limit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close safety notice"
            className="rounded-lg p-1.5 text-[#778190] hover:bg-[#1D242C] hover:text-[#C7CDD6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-[#C7CDD6] leading-relaxed">
          <p>
            To help protect your WhatsApp number from spam reports, excessive messaging and potential
            account restrictions, DentFlow PMS limits bulk messaging to a maximum of 50 messages per
            day.
          </p>
          <p>
            Please send messages responsibly and only to patients who have agreed to receive
            WhatsApp communications.
          </p>
          <p className="rounded-lg border border-[#E6AE52]/30 bg-[#E6AE52]/12 px-3 py-2 text-xs text-[#F5D391] font-medium">
            This daily limit is a precautionary measure. It does not guarantee protection from
            WhatsApp restrictions or account bans.
          </p>
        </div>

        <ul className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#12161B] p-3.5 text-xs text-[#C7CDD6] list-disc list-inside">
          <li>Maximum 50 bulk messages per day.</li>
          <li>Messages are processed one by one.</li>
          <li>Manual sending confirmation is required.</li>
          <li>Send only relevant messages to consenting patients.</li>
          <li>Avoid unwanted, repetitive or excessive messages.</li>
        </ul>

        <label className="flex items-start gap-2.5 cursor-pointer select-none rounded-lg border border-white/[0.08] p-3 hover:bg-[#12161B]">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-white/14 text-[#D6B46A] focus:ring-[#D6B46A]/25"
          />
          <span className="text-xs font-semibold text-[#F5F5F2]">
            I understand and agree to the daily WhatsApp messaging limit.
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setAgreed(false);
              onCancel();
            }}
            className="min-h-[40px] rounded-lg border border-white/[0.08] bg-[#171C22] px-4 py-2 text-xs font-semibold text-[#C7CDD6] hover:bg-[#12161B]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!agreed}
            onClick={() => {
              setAgreed(false);
              onContinue();
            }}
            className="min-h-[40px] rounded-lg bg-[#D6B46A] px-5 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-[#D6B46A] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

interface WhatsAppQuotaExceededModalProps {
  open: boolean;
  onClose: () => void;
}

export function WhatsAppQuotaExceededModal({
  open,
  onClose,
}: WhatsAppQuotaExceededModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-quota-exceeded-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E36B6B]/30 bg-[#171C22] shadow-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E36B6B]/18 text-[#E36B6B]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 id="wa-quota-exceeded-title" className="text-base font-bold text-[#F5F5F2]">
              Daily WhatsApp Limit Reached
            </h2>
            <p className="mt-1.5 text-sm text-[#C7CDD6] leading-relaxed">
              You have used all 50 bulk messages allowed for today. Your bulk messaging quota will
              reset at 12:00 AM.
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-[#D6B46A] px-5 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-[#D6B46A]"
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
}

interface BulkWhatsAppQueueModalProps {
  open: boolean;
  messageType: WhatsAppMessageType;
  settings: ClinicSettings;
  patients: PatientRecord[];
  quotaSnapshot: DailyQuotaSnapshot;
  todayLogs: WhatsAppQuotaLogRecord[];
  pendingQueue: PendingWhatsAppRecipient[];
  onClose: () => void;
  onRecordAttempt: (params: {
    patientId: string;
    patientName: string;
    patientPhone: string;
    messageType: WhatsAppMessageType;
    status: WhatsAppSendStatus;
    attemptKey: string;
  }) => Promise<{ ok: boolean; quotaExceeded?: boolean; error?: string }>;
  onSavePendingQueue: (items: PendingWhatsAppRecipient[]) => void;
  onReviewSafetyNotice: () => void;
  onQuotaExceeded: () => void;
}

export function BulkWhatsAppQueueModal({
  open,
  messageType,
  settings,
  patients,
  quotaSnapshot,
  todayLogs,
  pendingQueue,
  onClose,
  onRecordAttempt,
  onSavePendingQueue,
  onReviewSafetyNotice,
  onQuotaExceeded,
}: BulkWhatsAppQueueModalProps) {
  const [tab, setTab] = useState<'select' | 'queue' | 'pending' | 'log'>('select');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [messageTemplate, setMessageTemplate] = useState(() =>
    getDefaultBulkTemplate(messageType, settings)
  );
  const [activeQueue, setActiveQueue] = useState<PendingWhatsAppRecipient[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [chatOpenedKey, setChatOpenedKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const eligiblePatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients
      .map((p) => {
        const phoneCheck = validatePatientWhatsAppPhone(p.phone);
        const optedOut = isPatientWhatsAppOptedOut(p);
        return {
          patient: p,
          phoneValid: phoneCheck.valid,
          normalizedPhone: phoneCheck.valid ? phoneCheck.e164 : p.phone,
          digits: phoneCheck.digits,
          optedOut,
          phoneError: phoneCheck.error,
        };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.patient.name.toLowerCase().includes(q) ||
          item.patient.phone.toLowerCase().includes(q) ||
          item.patient.id.toLowerCase().includes(q)
        );
      });
  }, [patients, search]);

  const toggleSelect = (pid: string) => {
    setSelectedIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const selectEligibleVisible = () => {
    const validIds = eligiblePatients
      .filter((e) => e.phoneValid && !e.optedOut)
      .map((e) => e.patient.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...validIds])));
  };

  const handleStartQueue = () => {
    setActionError(null);
    setActionMessage(null);

    if (quotaSnapshot.remaining <= 0) {
      onQuotaExceeded();
      return;
    }

    const recipients: PendingWhatsAppRecipient[] = selectedIds
      .map((id) => {
        const p = patients.find((x) => x.id === id);
        if (!p) return null;
        if (isPatientWhatsAppOptedOut(p)) return null;
        const phoneCheck = validatePatientWhatsAppPhone(p.phone);
        if (!phoneCheck.valid) return null;
        const attemptKey = buildAttemptKey({
          date: quotaSnapshot.date,
          patientId: p.id,
          messageType,
        });
        // Skip patients who were already confirmed Initiated for this messageType today
        if (quotaSnapshot.countedAttemptKeys.has(attemptKey)) return null;
        return {
          patientId: p.id,
          patientName: p.name,
          patientPhone: phoneCheck.e164,
          messageType,
          messageText: renderBulkMessage(messageTemplate, p.name),
          queuedForDate: quotaSnapshot.date,
          attemptKey,
        };
      })
      .filter((x): x is PendingWhatsAppRecipient => x !== null);

    if (recipients.length === 0) {
      setActionError(
        'No eligible consenting recipients selected (opted-out, invalid phone, or already sent today).'
      );
      return;
    }

    const { activeBatch, pendingOverflow } = splitQueueByQuota(recipients, quotaSnapshot.remaining);
    setActiveQueue(activeBatch);
    setCurrentIndex(0);
    setChatOpenedKey(null);

    if (pendingOverflow.length > 0) {
      const mergedPending = [
        ...pendingQueue.filter(
          (pq) => !pendingOverflow.some((o) => o.attemptKey === pq.attemptKey)
        ),
        ...pendingOverflow,
      ];
      onSavePendingQueue(mergedPending);
      setActionMessage(
        `${activeBatch.length} recipient(s) loaded within today's remaining quota (${quotaSnapshot.remaining}). ${pendingOverflow.length} unprocessed recipient(s) saved to Pending Queue for the next eligible day.`
      );
    }

    setTab('queue');
  };

  const handleLoadFromPending = () => {
    setActionError(null);
    setActionMessage(null);
    if (quotaSnapshot.remaining <= 0) {
      onQuotaExceeded();
      return;
    }
    const eligible = pendingQueue.filter((item) => {
      const p = patients.find((x) => x.id === item.patientId);
      if (p && isPatientWhatsAppOptedOut(p)) return false;
      const refreshedKey = buildAttemptKey({
        date: quotaSnapshot.date,
        patientId: item.patientId,
        messageType: item.messageType,
      });
      return !quotaSnapshot.countedAttemptKeys.has(refreshedKey);
    });
    const refreshed = eligible.map((item) => ({
      ...item,
      queuedForDate: quotaSnapshot.date,
      attemptKey: buildAttemptKey({
        date: quotaSnapshot.date,
        patientId: item.patientId,
        messageType: item.messageType,
      }),
    }));
    const { activeBatch, pendingOverflow } = splitQueueByQuota(refreshed, quotaSnapshot.remaining);
    if (activeBatch.length === 0) {
      setActionError('No eligible pending recipients remain.');
      return;
    }
    setActiveQueue(activeBatch);
    setCurrentIndex(0);
    setChatOpenedKey(null);
    onSavePendingQueue(pendingOverflow);
    setTab('queue');
  };

  const currentItem = activeQueue[currentIndex] || null;

  const handleOpenWhatsAppChat = (item: PendingWhatsAppRecipient) => {
    setActionError(null);
    const check = validatePatientWhatsAppPhone(item.patientPhone);
    if (!check.valid) {
      setActionError(check.error || 'Invalid patient phone number.');
      return;
    }
    const url = buildValidatedPatientWhatsAppUrl(check.digits, item.messageText);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setChatOpenedKey(item.attemptKey);
    setActionMessage(
      'WhatsApp chat opened. Opening the chat does NOT count against your quota — click "Confirm Sent" only after sending manually.'
    );
  };

  const handleCommitStatus = async (status: WhatsAppSendStatus) => {
    if (!currentItem || busyKey) return;
    setActionError(null);
    setActionMessage(null);

    if (status === 'Initiated' && quotaSnapshot.remaining <= 0) {
      onQuotaExceeded();
      return;
    }

    setBusyKey(currentItem.attemptKey);
    try {
      const res = await onRecordAttempt({
        patientId: currentItem.patientId,
        patientName: currentItem.patientName,
        patientPhone: currentItem.patientPhone,
        messageType: currentItem.messageType,
        status,
        attemptKey: currentItem.attemptKey,
      });

      if (res.quotaExceeded) {
        onQuotaExceeded();
        return;
      }
      if (!res.ok) {
        setActionError(res.error || 'Could not record status. Please retry.');
        return;
      }

      if (currentIndex + 1 < activeQueue.length) {
        setCurrentIndex((idx) => idx + 1);
        setChatOpenedKey(null);
      } else {
        setActionMessage('All recipients in this active session have been processed.');
        setCurrentIndex(activeQueue.length);
        setChatOpenedKey(null);
      }
    } finally {
      setBusyKey(null);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Bulk WhatsApp ${messageType}`}
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-white/[0.08] bg-[#171C22] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4 bg-[#12161B]">
          <div>
            <h2 className="text-base font-bold text-[#F5F5F2]">
              Bulk WhatsApp — {messageType}
            </h2>
            <p className="text-xs text-[#8E96A4]">
              Semi-automatic workflow · Manual confirmation required · Shared quota across Greetings & Updates
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReviewSafetyNotice}
              className="rounded-lg border border-[#E6AE52]/30 bg-[#E6AE52]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#F5D391] hover:bg-[#E6AE52]/18"
            >
              Safety Notice
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bulk WhatsApp modal"
              className="rounded-lg p-1.5 text-[#778190] hover:bg-[#252E38] hover:text-[#C7CDD6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Quota Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-white/[0.08] bg-[#171C22] px-5 py-3 text-center">
          <div className="rounded-lg bg-[#12161B] px-3 py-1.5 border border-white/[0.08]">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8E96A4]">Daily Limit</p>
            <p className="font-mono text-base font-bold text-[#F5F5F2]">{quotaSnapshot.dailyLimit}</p>
          </div>
          <div className="rounded-lg bg-[#E6AE52]/12 px-3 py-1.5 border border-[#E6AE52]/30">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#F5D391]">Used Today</p>
            <p className="font-mono text-base font-bold text-[#F5D391]">{quotaSnapshot.usedToday}</p>
          </div>
          <div
            className={`rounded-lg px-3 py-1.5 border ${
              quotaSnapshot.remaining > 0
                ? 'bg-[#42B883]/12 border-[#42B883]/30 text-[#7ED9B0]'
                : 'bg-[#E36B6B]/12 border-[#E36B6B]/30 text-[#F3A5A5]'
            }`}
          >
            <p className="text-[10px] font-semibold uppercase tracking-wide opacity-80">Remaining</p>
            <p className="font-mono text-base font-bold">{quotaSnapshot.remaining}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-white/[0.08] px-5 pt-2 bg-[#171C22]">
          {(
            [
              { id: 'select', label: `Select Patients (${selectedIds.length})` },
              { id: 'queue', label: `Active Queue (${Math.max(0, activeQueue.length - currentIndex)})` },
              { id: 'pending', label: `Pending Queue (${pendingQueue.length})` },
              { id: 'log', label: `Today's Log (${todayLogs.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-[#D6B46A]/65 text-[#E8CC8D]'
                  : 'border-transparent text-[#8E96A4] hover:text-[#E4E7EC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {actionError && (
            <div className="rounded-lg border border-[#E36B6B]/30 bg-[#E36B6B]/12 px-3.5 py-2.5 text-xs text-[#F3A5A5]">
              {actionError}
            </div>
          )}
          {actionMessage && (
            <div className="rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-3.5 py-2.5 text-xs text-[#E8CC8D]">
              {actionMessage}
            </div>
          )}

          {tab === 'select' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#C7CDD6] mb-1">
                  Message Template (use {'{name}'} for patient name)
                </label>
                <textarea
                  rows={3}
                  value={messageTemplate}
                  onChange={(e) => setMessageTemplate(e.target.value)}
                  className="w-full rounded-lg border border-white/14 bg-[#171C22] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#778190]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter patients by name, phone, or ID..."
                    className="w-full rounded-lg border border-white/[0.08] pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectEligibleVisible}
                    className="rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs font-semibold text-[#C7CDD6] hover:bg-[#12161B]"
                  >
                    Select Eligible
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs font-medium text-[#A6ADB7] hover:bg-[#12161B]"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto rounded-xl border border-white/[0.08] divide-y divide-white/[0.06]">
                {eligiblePatients.map(({ patient, phoneValid, normalizedPhone, optedOut, phoneError }) => {
                  const attemptKey = buildAttemptKey({
                    date: quotaSnapshot.date,
                    patientId: patient.id,
                    messageType,
                  });
                  const alreadySent = quotaSnapshot.countedAttemptKeys.has(attemptKey);
                  const disabled = optedOut || !phoneValid || alreadySent;
                  const checked = selectedIds.includes(patient.id);

                  return (
                    <label
                      key={patient.id}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs ${
                        disabled ? 'bg-[#12161B] opacity-65 cursor-not-allowed' : 'hover:bg-[#D6B46A]/10 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          disabled={disabled}
                          checked={checked}
                          onChange={() => toggleSelect(patient.id)}
                          className="h-4 w-4 rounded border-white/14 text-[#D6B46A]"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#F5F5F2] truncate">{patient.name}</p>
                          <p className="font-mono text-[11px] text-[#8E96A4]">
                            {patient.id} · {normalizedPhone || 'No phone'}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0">
                        {optedOut ? (
                          <span className="rounded bg-[#E36B6B]/18 px-2 py-0.5 text-[10px] font-bold text-[#F3A5A5]">
                            Opted Out
                          </span>
                        ) : alreadySent ? (
                          <span className="rounded bg-[#42B883]/18 px-2 py-0.5 text-[10px] font-bold text-[#7ED9B0]">
                            Sent Today
                          </span>
                        ) : !phoneValid ? (
                          <span
                            title={phoneError}
                            className="rounded bg-[#E6AE52]/18 px-2 py-0.5 text-[10px] font-bold text-[#F5D391]"
                          >
                            Invalid Phone
                          </span>
                        ) : (
                          <span className="rounded bg-[#1D242C] px-2 py-0.5 text-[10px] font-semibold text-[#A6ADB7]">
                            Eligible
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-[#A6ADB7]">
                  Selected: <strong>{selectedIds.length}</strong> · Remaining quota today:{' '}
                  <strong>{quotaSnapshot.remaining}</strong>
                  {selectedIds.length > quotaSnapshot.remaining && (
                    <span className="text-[#E6AE52]">
                      {' '}
                      (excess will move to Pending Queue)
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={handleStartQueue}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg bg-[#D6B46A] px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-[#D6B46A] disabled:opacity-45"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Start {messageType} Queue</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'queue' && (
            <div className="space-y-4">
              {!currentItem ? (
                <div className="rounded-xl border border-white/[0.08] bg-[#12161B] p-6 text-center space-y-2">
                  <CheckCircle2 className="h-8 w-8 text-[#D6B46A] mx-auto" />
                  <p className="text-sm font-bold text-[#F5F5F2]">No active recipient in queue</p>
                  <p className="text-xs text-[#8E96A4]">
                    Select eligible patients or load unprocessed recipients from Pending Queue.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-[#D6B46A]/30 bg-[#D6B46A]/10/30 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#E8CC8D]">
                        Recipient {currentIndex + 1} of {activeQueue.length} · {currentItem.messageType}
                      </p>
                      <h3 className="text-base font-bold text-[#F5F5F2]">
                        {currentItem.patientName}
                      </h3>
                      <p className="text-xs font-mono text-[#A6ADB7]">
                        {currentItem.patientId} · {currentItem.patientPhone}
                      </p>
                    </div>
                    {chatOpenedKey === currentItem.attemptKey && (
                      <span className="rounded-md bg-[#38A8A0]/18 px-2.5 py-1 text-[11px] font-semibold text-[#7CE0D8]">
                        Chat Opened — awaiting confirmation
                      </span>
                    )}
                  </div>

                  <div className="rounded-lg border border-white/[0.08] bg-[#171C22] p-3 text-xs text-[#E4E7EC] whitespace-pre-wrap">
                    {currentItem.messageText}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenWhatsAppChat(currentItem)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-emerald-600 bg-[#42B883] px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-[#42B883]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open WhatsApp Chat</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleCommitStatus('Initiated')}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg bg-[#D6B46A] px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-[#E8CC8D] disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{busyKey ? 'Saving...' : 'Confirm Sent (Counts 1)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleCommitStatus('Pending Confirmation')}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-[#E6AE52]/30 bg-[#E6AE52]/12 px-3.5 py-2 text-xs font-semibold text-[#F5D391] hover:bg-[#E6AE52]/18 disabled:opacity-50"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>Pending Confirmation</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleCommitStatus('Skipped')}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-white/14 bg-[#171C22] px-3.5 py-2 text-xs font-semibold text-[#C7CDD6] hover:bg-[#12161B] disabled:opacity-50"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Skip</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'pending' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#A6ADB7]">
                  Unprocessed recipients exceeding your daily quota are kept here for the next eligible day.
                </p>
                {pendingQueue.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadFromPending}
                      className="rounded-lg bg-[#D6B46A] px-3 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-[#D6B46A]"
                    >
                      Load Eligible into Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => onSavePendingQueue([])}
                      className="rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-[#A6ADB7] hover:bg-[#12161B]"
                    >
                      Clear Pending
                    </button>
                  </div>
                )}
              </div>
              {pendingQueue.length === 0 ? (
                <p className="text-xs text-[#8E96A4] py-6 text-center">No pending recipients saved.</p>
              ) : (
                <div className="max-h-64 overflow-y-auto rounded-xl border border-white/[0.08] divide-y divide-white/[0.06]">
                  {pendingQueue.map((item) => (
                    <div key={item.attemptKey} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-[#F5F5F2]">{item.patientName}</p>
                        <p className="font-mono text-[11px] text-[#8E96A4]">
                          {item.patientId} · {item.patientPhone} · {item.messageType}
                        </p>
                      </div>
                      <span className="rounded bg-[#E6AE52]/12 border border-[#E6AE52]/30 px-2 py-0.5 text-[10px] font-semibold text-[#F5D391]">
                        Pending Next Day
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'log' && (
            <div className="space-y-2">
              {todayLogs.length === 0 ? (
                <p className="text-xs text-[#8E96A4] py-6 text-center">
                  No bulk WhatsApp attempts logged for {quotaSnapshot.date}.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#12161B] border-b border-white/[0.08] text-[#A6ADB7]">
                      <tr>
                        <th className="px-3 py-2">Patient</th>
                        <th className="px-3 py-2">Phone</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {todayLogs.map((log) => (
                        <tr key={log.id || log.attemptKey}>
                          <td className="px-3 py-2 font-medium text-[#F5F5F2]">
                            {log.patientName} <span className="text-[#778190] font-mono">({log.patientId})</span>
                          </td>
                          <td className="px-3 py-2 font-mono">{log.patientPhone}</td>
                          <td className="px-3 py-2">{log.messageType}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                log.status === 'Initiated'
                                  ? 'bg-[#42B883]/18 text-[#7ED9B0]'
                                  : log.status === 'Pending Confirmation'
                                    ? 'bg-[#E6AE52]/18 text-[#F5D391]'
                                    : 'bg-[#1D242C] text-[#C7CDD6]'
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-[#8E96A4]">
                            {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
