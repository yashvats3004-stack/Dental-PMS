import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, FileText, Pill, Plus, Search, Smile, X } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { LoadMoreBar } from './LoadMoreBar';
import { CallNowAction, WhatsAppAction } from './WhatsAppAction';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  buildAppointmentConfirmationMessage,
  buildBookViaWhatsAppMessage,
  formatCurrency,
  formatDisplayDate,
  formatDisplayTime,
  getTodayISO,
} from '../lib/utils';
import type { AppointmentRecord, AppointmentStatus, ClinicDataset } from '../types/pms';

const STATUS_LIST: AppointmentStatus[] = [
  'Scheduled',
  'Confirmed',
  'Waiting',
  'In Progress',
  'Completed',
  'Cancelled',
  'No Show',
];

function getStatusClasses(status: AppointmentStatus): string {
  switch (status) {
    case 'Completed':
      return 'border-emerald-200 text-emerald-800';
    case 'Confirmed':
      return 'border-teal-200 text-teal-800';
    case 'Waiting':
      return 'border-amber-200 text-amber-800';
    case 'In Progress':
      return 'border-indigo-200 text-indigo-800';
    case 'Cancelled':
    case 'No Show':
      return 'border-rose-200 text-rose-700';
    default:
      return 'border-sky-200 text-sky-800';
  }
}

interface AppointmentsViewProps {
  dataset: ClinicDataset;
  recentlyBooked: AppointmentRecord | null;
  onDismissRecentlyBooked: () => void;
  onOpenBookingModal: (patientId?: string) => void;
  onUpdateAppointment: (
    updated: AppointmentRecord,
    previous: AppointmentRecord,
    summary: string
  ) => Promise<void>;
  onOpenDentalChart: (patientId: string) => void;
  onGeneratePrescription: (patientId: string, appointmentId: string) => void;
  onGenerateInvoice: (patientId: string, appointmentId: string) => void;
}

export function AppointmentsView({
  dataset,
  recentlyBooked,
  onDismissRecentlyBooked,
  onOpenBookingModal,
  onUpdateAppointment,
  onOpenDentalChart,
  onGeneratePrescription,
  onGenerateInvoice,
}: AppointmentsViewProps) {
  const [dateFilter, setDateFilter] = useState<'today' | 'upcoming' | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [visibleCount, setVisibleCount] = useState(35);
  const [saving, setSaving] = useState(false);

  const [pendingStatusChange, setPendingStatusChange] = useState<{
    appointment: AppointmentRecord;
    nextStatus: AppointmentStatus;
  } | null>(null);

  const todayISO = getTodayISO();
  const currency = dataset.settings.currencySymbol || '₹';

  useEffect(() => {
    setVisibleCount(35);
  }, [dateFilter, statusFilter, debouncedSearch]);

  const filteredAppointments = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return [...dataset.appointments]
      .sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return (b.time || '').localeCompare(a.time || '');
      })
      .filter((a) => {
        if (dateFilter === 'today' && a.date !== todayISO) return false;
        if (dateFilter === 'upcoming' && a.date < todayISO) return false;
        if (statusFilter !== 'All' && a.status !== statusFilter) return false;
        if (!q) return true;
        return (
          a.patientName.toLowerCase().includes(q) ||
          a.patientPhone.toLowerCase().includes(q) ||
          a.chiefComplaint.toLowerCase().includes(q) ||
          a.purpose.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q) ||
          a.patientId.toLowerCase().includes(q)
        );
      });
  }, [dataset.appointments, dateFilter, statusFilter, debouncedSearch, todayISO]);

  const visibleAppointments = useMemo(
    () => filteredAppointments.slice(0, visibleCount),
    [filteredAppointments, visibleCount]
  );

  const confirmStatusUpdate = async () => {
    if (!pendingStatusChange) return;
    setSaving(true);
    try {
      const { appointment, nextStatus } = pendingStatusChange;
      await onUpdateAppointment(
        { ...appointment, status: nextStatus },
        appointment,
        `Changed appointment ${appointment.id} status from ${appointment.status} to ${nextStatus}`
      );
      setPendingStatusChange(null);
    } finally {
      setSaving(false);
    }
  };

  const renderMessagePayload = (apt: AppointmentRecord) => {
    const treatmentsList =
      apt.treatments && apt.treatments.length > 0
        ? apt.treatments.map((t) => t.treatmentName)
        : apt.purpose
        ? [apt.purpose]
        : [];
    return {
      clinic: dataset.settings,
      patientName: apt.patientName,
      date: apt.date,
      time: apt.time,
      chiefComplaint: apt.chiefComplaint,
      treatments: treatmentsList,
      totalCharges: apt.totalCharges,
      appointmentId: apt.id,
    };
  };

  return (
    <div className="space-y-5">
      {/* Post-booking Confirmation Card */}
      {recentlyBooked && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-emerald-950">
                Appointment Saved ({recentlyBooked.id})
              </p>
              <p className="text-xs text-emerald-900 mt-0.5">
                {recentlyBooked.patientName || 'Patient'} ·{' '}
                {formatDisplayDate(recentlyBooked.date)} at {formatDisplayTime(recentlyBooked.time)}{' '}
                · {recentlyBooked.chiefComplaint}
                {recentlyBooked.totalCharges > 0
                  ? ` · Est. ${formatCurrency(recentlyBooked.totalCharges, currency)}`
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <WhatsAppAction
              phone={recentlyBooked.patientPhone}
              label="WhatsApp"
              size="md"
              message={buildAppointmentConfirmationMessage(renderMessagePayload(recentlyBooked))}
            />
            <WhatsAppAction
              phone={dataset.settings.whatsappNumber}
              label="Book via WhatsApp"
              size="md"
              variant="teal"
              message={buildBookViaWhatsAppMessage(renderMessagePayload(recentlyBooked))}
            />
            <CallNowAction phone={recentlyBooked.patientPhone} size="md" />
            <button
              type="button"
              onClick={onDismissRecentlyBooked}
              className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-100"
              aria-label="Dismiss confirmation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient, complaint, treatment, or ID..."
              className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 self-start">
            {(
              [
                ['today', 'Today'],
                ['upcoming', 'Upcoming'],
                ['all', 'All History'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setDateFilter(val)}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  dateFilter === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | AppointmentStatus)}
            className="w-full sm:w-auto min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="All">All statuses</option>
            {STATUS_LIST.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => onOpenBookingModal()}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Appointment</span>
        </button>
      </div>

      {/* Appointments List */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {filteredAppointments.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Calendar className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-800">No appointments found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try switching date filters or click New Appointment to book a visit.
            </p>
            <button
              type="button"
              onClick={() => onOpenBookingModal()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Book Appointment
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Appointment Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {visibleAppointments.map((apt) => (
                <div key={apt.id} className="cv-auto p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {apt.patientName || 'Unnamed Patient'}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {formatDisplayDate(apt.date)} · {formatDisplayTime(apt.time)} · {apt.id}
                      </p>
                    </div>
                    <select
                      value={apt.status}
                      aria-label={`Change status for ${apt.id}`}
                      onChange={(e) => {
                        const next = e.target.value as AppointmentStatus;
                        if (next !== apt.status) {
                          setPendingStatusChange({ appointment: apt, nextStatus: next });
                        }
                      }}
                      className={`rounded-lg border px-2 py-1 text-xs font-semibold bg-white shrink-0 ${getStatusClasses(
                        apt.status
                      )}`}
                    >
                      {STATUS_LIST.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="text-xs space-y-1">
                    <p className="font-medium text-slate-800">{apt.chiefComplaint}</p>
                    {apt.purpose && <p className="text-slate-600">{apt.purpose}</p>}
                    {apt.totalCharges > 0 && (
                      <p className="font-mono font-semibold text-teal-800">
                        Est. Charges: {formatCurrency(apt.totalCharges, currency)}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <WhatsAppAction
                      phone={apt.patientPhone}
                      label="WhatsApp"
                      message={buildAppointmentConfirmationMessage(renderMessagePayload(apt))}
                    />
                    <WhatsAppAction
                      phone={dataset.settings.whatsappNumber}
                      label="Book via WhatsApp"
                      variant="teal"
                      message={buildBookViaWhatsAppMessage(renderMessagePayload(apt))}
                    />
                    <CallNowAction phone={apt.patientPhone} label="Call Now" />
                    <button
                      type="button"
                      onClick={() => onGeneratePrescription(apt.patientId, apt.id)}
                      className="min-h-[40px] inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <Pill className="h-3.5 w-3.5 text-teal-600" />
                      Rx
                    </button>
                    <button
                      type="button"
                      onClick={() => onGenerateInvoice(apt.patientId, apt.id)}
                      className="min-h-[40px] inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <FileText className="h-3.5 w-3.5 text-sky-600" />
                      Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDentalChart(apt.patientId)}
                      className="min-h-[40px] inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <Smile className="h-3.5 w-3.5 text-teal-600" />
                      Chart
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Date & Time</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Complaint & Treatments</th>
                    <th className="px-4 py-3">Charges</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatDisplayDate(apt.date)}
                        </p>
                        <p className="font-mono text-xs text-teal-700 tabular-nums">
                          {formatDisplayTime(apt.time)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {apt.patientName || 'Unnamed Patient'}
                        </p>
                        <p className="text-xs text-slate-500 font-mono">
                          {apt.id} · {apt.patientPhone || 'No phone'}
                        </p>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-xs font-medium text-slate-900">{apt.chiefComplaint}</p>
                        {apt.purpose && (
                          <p className="text-xs text-slate-500 truncate">{apt.purpose}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {apt.totalCharges > 0 ? formatCurrency(apt.totalCharges, currency) : '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <select
                          value={apt.status}
                          aria-label={`Change status for ${apt.id}`}
                          onChange={(e) => {
                            const next = e.target.value as AppointmentStatus;
                            if (next !== apt.status) {
                              setPendingStatusChange({ appointment: apt, nextStatus: next });
                            }
                          }}
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold bg-white ${getStatusClasses(
                            apt.status
                          )}`}
                        >
                          {STATUS_LIST.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenDentalChart(apt.patientId)}
                            title="Open Dental Chart"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Chart
                          </button>
                          <button
                            type="button"
                            onClick={() => onGeneratePrescription(apt.patientId, apt.id)}
                            title="Generate Prescription"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Rx
                          </button>
                          <button
                            type="button"
                            onClick={() => onGenerateInvoice(apt.patientId, apt.id)}
                            title="Generate Invoice"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Invoice
                          </button>
                          <CallNowAction phone={apt.patientPhone} label="Call" />
                          <WhatsAppAction
                            phone={apt.patientPhone}
                            label="WhatsApp"
                            message={buildAppointmentConfirmationMessage(renderMessagePayload(apt))}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-3 border-t border-slate-100">
              <LoadMoreBar
                shownCount={visibleAppointments.length}
                totalCount={filteredAppointments.length}
                pageSize={35}
                itemLabel="appointments"
                onShowMore={() => setVisibleCount((c) => c + 35)}
                onShowAll={() => setVisibleCount(filteredAppointments.length)}
              />
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingStatusChange)}
        title="Update appointment status?"
        description="This will update only this appointment's status row in your clinic Google Sheet and record the change in AuditLog."
        details={
          pendingStatusChange
            ? [
                `Appointment: ${pendingStatusChange.appointment.id}`,
                `Patient: ${pendingStatusChange.appointment.patientName || 'Patient'}`,
                `Status change: ${pendingStatusChange.appointment.status} → ${pendingStatusChange.nextStatus}`,
              ]
            : undefined
        }
        confirmLabel="Confirm Status Change"
        busy={saving}
        onConfirm={confirmStatusUpdate}
        onCancel={() => setPendingStatusChange(null)}
      />
    </div>
  );
}
