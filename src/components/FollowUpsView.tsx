import React, { useMemo, useRef, useState } from 'react';
import { BellRing, Plus, X } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { PatientCommGroup } from './WhatsAppAction';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import { buildFollowUpSmsMessage } from '../lib/communication';
import {
  addDaysISO,
  buildFollowUpReminderMessage,
  diffDaysFromToday,
  formatDisplayDate,
  formatDisplayTime,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type { ClinicDataset, FollowUpRecord, FollowUpStatus } from '../types/pms';

interface FollowUpsViewProps {
  dataset: ClinicDataset;
  onCreateFollowUp: (record: FollowUpRecord, requestId: string) => Promise<void>;
  onUpdateFollowUp: (
    updated: FollowUpRecord,
    previous: FollowUpRecord,
    summary: string
  ) => Promise<void>;
}

interface FollowUpGroup {
  key: string;
  title: string;
  subtitle: string;
  accentText: string;
  items: FollowUpRecord[];
}

export function FollowUpsView({
  dataset,
  onCreateFollowUp,
  onUpdateFollowUp,
}: FollowUpsViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [treatment, setTreatment] = useState('');
  const [followUpDate, setFollowUpDate] = useState(addDaysISO(getTodayISO(), 3));
  const [preferredTime, setPreferredTime] = useState('10:30');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(false);
  const submittingRef = useRef(false);
  const reqIdRef = useRef<string>(generateRequestId());

  const [pendingStatusUpdate, setPendingStatusUpdate] = useState<{
    followUp: FollowUpRecord;
    nextStatus: FollowUpStatus;
  } | null>(null);

  const grouped = useMemo(() => {
    const overdue: FollowUpRecord[] = [];
    const today: FollowUpRecord[] = [];
    const tomorrow: FollowUpRecord[] = [];
    const in2Days: FollowUpRecord[] = [];
    const in3Days: FollowUpRecord[] = [];
    const upcoming: FollowUpRecord[] = [];
    const closed: FollowUpRecord[] = [];

    const sorted = [...dataset.followUps].sort((a, b) =>
      (a.followUpDate || '').localeCompare(b.followUpDate || '')
    );

    for (const item of sorted) {
      if (item.status === 'Completed' || item.status === 'Cancelled') {
        closed.push(item);
        continue;
      }
      const diff = diffDaysFromToday(item.followUpDate);
      if (diff === null) {
        upcoming.push(item);
      } else if (diff < 0) {
        overdue.push(item);
      } else if (diff === 0) {
        today.push(item);
      } else if (diff === 1) {
        tomorrow.push(item);
      } else if (diff === 2) {
        in2Days.push(item);
      } else if (diff === 3) {
        in3Days.push(item);
      } else {
        upcoming.push(item);
      }
    }

    const groups: FollowUpGroup[] = [
      {
        key: 'overdue',
        title: 'Overdue Follow-ups',
        subtitle: 'Past scheduled follow-up date',
        accentText: 'text-[#B94D4D]',
        items: overdue,
      },
      {
        key: 'today',
        title: 'Due Today',
        subtitle: formatDisplayDate(getTodayISO()),
        accentText: 'text-[#B98742]',
        items: today,
      },
      {
        key: 'tomorrow',
        title: 'Due Tomorrow',
        subtitle: formatDisplayDate(addDaysISO(getTodayISO(), 1)),
        accentText: 'text-[#9B7B42]',
        items: tomorrow,
      },
      {
        key: 'in2days',
        title: 'Due in 2 Days',
        subtitle: formatDisplayDate(addDaysISO(getTodayISO(), 2)),
        accentText: 'text-[#2A7D75]',
        items: in2Days,
      },
      {
        key: 'in3days',
        title: 'Due in 3 Days',
        subtitle: formatDisplayDate(addDaysISO(getTodayISO(), 3)),
        accentText: 'text-[#3C4D58]',
        items: in3Days,
      },
      {
        key: 'upcoming',
        title: 'Upcoming Follow-ups',
        subtitle: '4+ days ahead',
        accentText: 'text-[#3C4D58]',
        items: upcoming,
      },
    ];

    return { groups, closed };
  }, [dataset.followUps]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || submittingRef.current) return;
    setError(null);
    const patient = dataset.patients.find((p) => p.id === patientId);
    if (!patient) {
      setError('Please select a patient.');
      return;
    }
    if (!followUpDate) {
      setError('Follow-up date is required.');
      return;
    }

    const now = new Date().toISOString();
    const record: FollowUpRecord = {
      id: generateId('FUP'),
      patientId: patient.id,
      patientName: patient.name,
      patientPhone: patient.phone,
      treatment: treatment.trim() || patient.chiefComplaint,
      followUpDate,
      preferredTime: preferredTime || '10:30',
      status: 'Pending',
      notes: notes.trim(),
      lastRemindedAt: '',
      createdAt: now,
      updatedAt: now,
    };

    submittingRef.current = true;
    setSaving(true);
    try {
      await onCreateFollowUp(record, reqIdRef.current);
      setPatientId('');
      setTreatment('');
      setNotes('');
      reqIdRef.current = generateRequestId();
      setShowAdd(false);
    } catch (err: any) {
      setError(err?.message || 'Could not save follow-up to Google Sheets.');
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const confirmStatusChange = async () => {
    if (!pendingStatusUpdate || saving || submittingRef.current) return;
    submittingRef.current = true;
    setSaving(true);
    try {
      const { followUp, nextStatus } = pendingStatusUpdate;
      await onUpdateFollowUp(
        {
          ...followUp,
          status: nextStatus,
          lastRemindedAt:
            nextStatus === 'Reminded' ? new Date().toISOString() : followUp.lastRemindedAt,
        },
        followUp,
        `Updated follow-up ${followUp.id} status from ${followUp.status} to ${nextStatus}`
      );
      setPendingStatusUpdate(null);
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const renderGroupCard = (group: FollowUpGroup) => (
    <section
      key={group.key}
      className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-[#E5DFD3] bg-[#EFECE4] px-5 py-3">
        <div>
          <h3 className={`text-sm font-bold ${group.accentText}`}>{group.title}</h3>
          <p className="text-xs text-[#68747C]">{group.subtitle}</p>
        </div>
        <span className="font-mono text-xs font-semibold text-[#68747C] tabular-nums">
          {group.items.length}
        </span>
      </div>

      {group.items.length === 0 ? (
        <p className="px-5 py-5 text-xs text-[#68747C]">No follow-ups in this group.</p>
      ) : (
        <div className="divide-y divide-[#EFECE4]">
          {group.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#EFECE4]"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#172B3A]">
                  {item.patientName || item.patientId}
                  <span className="ml-2 font-mono text-xs font-normal text-[#68747C]">
                    {item.patientPhone || 'No phone'}
                  </span>
                </p>
                <p className="text-xs text-[#3C4D58] mt-0.5">
                  {item.treatment || 'Follow-up review'}
                  {item.notes ? ` · ${item.notes}` : ''}
                </p>
                <p className="text-[11px] font-mono text-[#68747C] mt-0.5 tabular-nums">
                  {formatDisplayDate(item.followUpDate)} · {formatDisplayTime(item.preferredTime)} ·{' '}
                  {item.id}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={item.status}
                  aria-label={`Update status for ${item.id}`}
                  onChange={(e) => {
                    const next = e.target.value as FollowUpStatus;
                    if (next !== item.status) {
                      setPendingStatusUpdate({ followUp: item, nextStatus: next });
                    }
                  }}
                  className="min-h-[40px] sm:min-h-[36px] rounded-md border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1.5 text-xs font-medium text-[#3C4D58]"
                >
                  <option value="Pending">Pending</option>
                  <option value="Reminded">Reminded</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>

                {/* Opens WhatsApp, Dialer, or SMS without creating any duplicate appointment */}
                <PatientCommGroup
                  phone={item.patientPhone}
                  whatsappMessage={buildFollowUpReminderMessage({
                    clinic: dataset.settings,
                    patientName: item.patientName,
                    treatment: item.treatment,
                    followUpDate: item.followUpDate,
                    preferredTime: item.preferredTime,
                    doctorName: dataset.settings.ownerName,
                  })}
                  smsMessage={buildFollowUpSmsMessage({
                    clinic: dataset.settings,
                    patientName: item.patientName,
                    treatment: item.treatment,
                    followUpDate: item.followUpDate,
                    preferredTime: item.preferredTime,
                  })}
                  whatsappTooltip="Send follow-up reminder on WhatsApp"
                  callTooltip="Call patient"
                  smsTooltip="Send follow-up reminder SMS"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#68747C]">
            Sending a WhatsApp reminder never creates a duplicate appointment. Follow-ups stay
            visible until you update their status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="min-h-[40px] rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4] whitespace-nowrap"
          >
            {showCompleted
              ? 'Hide Completed'
              : `Completed / Closed (${grouped.closed.length})`}
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowAdd((v) => !v);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{showAdd ? 'Close Form' : 'Add Follow-up'}</span>
          </button>
        </div>
      </div>

      {/* Add Follow-up Form */}
      {showAdd && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#EFECE4] pb-3">
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-[#9B7B42]" />
              <h2 className="text-sm font-bold text-[#172B3A]">Schedule Follow-up</h2>
            </div>
            <div className="flex items-center gap-2">
              <VoiceLanguageToggle />
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg p-1 text-[#68747C] hover:bg-[#F4F0E7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-[#B94D4D]/30 bg-[#B94D4D]/12 px-3 py-2 text-xs text-[#9B3A3A]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Patient <span className="text-[#B94D4D]">*</span>
              </label>
              <select
                required
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
              >
                <option value="">Select patient...</option>
                {dataset.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name || 'Walk-in Patient'} ({p.id}) {p.phone ? `— ${p.phone}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Follow-up Date <span className="text-[#B94D4D]">*</span>
              </label>
              <input
                type="date"
                required
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Preferred Time
              </label>
              <input
                type="time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">Treatment</label>
              <VoiceInputField
                value={treatment}
                onChangeValue={setTreatment}
                label="Follow-up Treatment"
              >
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={treatment}
                    onChange={(e) => setTreatment(e.target.value)}
                    placeholder="e.g., Suture removal, Crown cementation, RCT obturation"
                    className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">Notes</label>
              <VoiceInputField
                value={notes}
                onChangeValue={setNotes}
                label="Follow-up Notes"
              >
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Lab crown arrival check, post-op checkup..."
                    className="w-full rounded-lg border border-[#DDD5C7] pl-3 pr-9 py-2 text-sm"
                  />
                )}
              </VoiceInputField>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-[#E5DFD3] px-4 py-2 text-xs font-medium text-[#3C4D58]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Follow-up'}
            </button>
          </div>
        </form>
      )}

      {/* Grouped Follow-up Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {grouped.groups.map(renderGroupCard)}
      </div>

      {showCompleted && (
        <div className="pt-2">
          {renderGroupCard({
            key: 'closed',
            title: 'Completed & Cancelled Follow-ups',
            subtitle: 'Archived follow-up history',
            accentText: 'text-[#3C4D58]',
            items: grouped.closed,
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingStatusUpdate)}
        title="Update follow-up status?"
        description="This updates only the status field for this follow-up record in Google Sheets and logs the change in AuditLog."
        details={
          pendingStatusUpdate
            ? [
                `Follow-up: ${pendingStatusUpdate.followUp.id}`,
                `Patient: ${pendingStatusUpdate.followUp.patientName || pendingStatusUpdate.followUp.patientId}`,
                `Status: ${pendingStatusUpdate.followUp.status} → ${pendingStatusUpdate.nextStatus}`,
              ]
            : undefined
        }
        confirmLabel="Confirm Status Update"
        busy={saving}
        onConfirm={confirmStatusChange}
        onCancel={() => setPendingStatusUpdate(null)}
      />
    </div>
  );
}
