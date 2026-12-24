import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, FileText, Pencil, Pill, Plus, Search, Smile, User, X } from 'lucide-react';
import { ConfirmDialog } from './ConfirmDialog';
import { LoadMoreBar } from './LoadMoreBar';
import { PatientCommGroup } from './WhatsAppAction';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { buildAppointmentSmsMessage } from '../lib/communication';
import {
  buildAppointmentConfirmationMessage,
  formatCurrency,
  formatDisplayDate,
  formatDisplayTime,
  getAppointmentPriorityGroup,
  getTodayISO,
  sortAppointmentsByPriority,
  type AppointmentPriorityGroup,
} from '../lib/utils';
import type { AppointmentRecord, AppointmentStatus, ClinicDataset } from '../types/pms';

const STATUS_LIST: AppointmentStatus[] = [
  'Scheduled',
  'Confirmed',
  'Checked In',
  'Completed',
  'Cancelled',
  'No Show',
];

function getRowStatusOptions(current: AppointmentStatus): AppointmentStatus[] {
  return STATUS_LIST.includes(current) ? STATUS_LIST : [current, ...STATUS_LIST];
}

function getStatusClasses(status: AppointmentStatus): string {
  switch (status) {
    case 'Completed':
      return 'border-[#42B883]/30 text-[#7ED9B0]';
    case 'Confirmed':
      return 'border-[#D6B46A]/30 text-[#E8CC8D]';
    case 'Checked In':
    case 'Waiting':
      return 'border-[#E6AE52]/30 text-[#F5D391]';
    case 'In Progress':
      return 'border-[#38A8A0]/30 text-[#7CE0D8]';
    case 'Cancelled':
    case 'No Show':
      return 'border-[#E36B6B]/30 text-[#E36B6B]';
    default:
      return 'border-[#38A8A0]/30 text-[#7CE0D8]';
  }
}

const PRIORITY_BADGE_MAP: Record<
  AppointmentPriorityGroup,
  { label: string; className: string }
> = {
  today: {
    label: 'Today',
    className: 'bg-[#D6B46A]/10 text-[#E8CC8D] border-[#D6B46A]/30',
  },
  future: {
    label: 'Upcoming',
    className: 'bg-[#38A8A0]/12 text-[#7CE0D8] border-[#38A8A0]/30',
  },
  past: {
    label: 'Past',
    className: 'bg-[#E6AE52]/12 text-[#F5D391] border-[#E6AE52]/30',
  },
  completed: {
    label: 'Completed',
    className: 'bg-[#42B883]/12 text-[#7ED9B0] border-[#42B883]/30',
  },
  cancelled: {
    label: 'Closed',
    className: 'bg-[#1D242C] text-[#A6ADB7] border-white/[0.08]',
  },
};

interface AppointmentsViewProps {
  dataset: ClinicDataset;
  recentlyBooked: AppointmentRecord | null;
  onDismissRecentlyBooked: () => void;
  onOpenBookingModal: (patientId?: string) => void;
  onEditAppointment: (appointment: AppointmentRecord) => void;
  onUpdateAppointment: (
    updated: AppointmentRecord,
    previous: AppointmentRecord,
    summary: string
  ) => Promise<void>;
  onOpenPatientProfile?: (patientId: string) => void;
  onOpenDentalChart: (patientId: string) => void;
  onGeneratePrescription: (patientId: string, appointmentId: string) => void;
  onGenerateInvoice: (patientId: string, appointmentId: string) => void;
}

export function AppointmentsView({
  dataset,
  recentlyBooked,
  onDismissRecentlyBooked,
  onOpenBookingModal,
  onEditAppointment,
  onUpdateAppointment,
  onOpenPatientProfile,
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

  // Ensure a newly booked appointment is never hidden by active filters
  useEffect(() => {
    if (!recentlyBooked) return;
    setDateFilter('all');
    setStatusFilter('All');
    setSearch('');
  }, [recentlyBooked?.id]);

  const patientMap = useMemo(
    () => new Map(dataset.patients.map((p) => [p.id, p])),
    [dataset.patients]
  );

  useEffect(() => {
    setVisibleCount(35);
  }, [dateFilter, statusFilter, debouncedSearch]);

  const sortedAppointmentsIndex = useMemo(() => {
    return sortAppointmentsByPriority(dataset.appointments, todayISO).map((a) => ({
      appointment: a,
      searchKey: `${a.patientName || ''} ${a.patientPhone || ''} ${a.chiefComplaint || ''} ${a.purpose || ''} ${a.id || ''} ${a.patientId || ''}`.toLowerCase(),
    }));
  }, [dataset.appointments, todayISO]);

  const filteredAppointments = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return sortedAppointmentsIndex
      .filter(({ appointment: a, searchKey }) => {
        if (dateFilter === 'today' && a.date !== todayISO) return false;
        if (dateFilter === 'upcoming' && a.date < todayISO) return false;
        if (statusFilter !== 'All' && a.status !== statusFilter) return false;
        if (!q) return true;
        return searchKey.includes(q);
      })
      .map(({ appointment }) => appointment);
  }, [sortedAppointmentsIndex, dateFilter, statusFilter, debouncedSearch, todayISO]);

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
        <div className="rounded-2xl border border-[#42B883]/30 bg-[#42B883]/12 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-[#42B883] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#7ED9B0]">
                Appointment Saved ({recentlyBooked.id})
              </p>
              <p className="text-xs text-[#7ED9B0] mt-0.5">
                {recentlyBooked.patientName || 'Patient'} ·{' '}
                {formatDisplayDate(recentlyBooked.date)} at {formatDisplayTime(recentlyBooked.time)}
                {recentlyBooked.chiefComplaint ? ` · ${recentlyBooked.chiefComplaint}` : ''}
                {recentlyBooked.status ? ` · ${recentlyBooked.status}` : ''}
                {recentlyBooked.totalCharges > 0
                  ? ` · Est. ${formatCurrency(recentlyBooked.totalCharges, currency)}`
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenPatientProfile && (
              <button
                type="button"
                onClick={() => onOpenPatientProfile(recentlyBooked.patientId)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#42B883]/30 bg-[#171C22] px-3 py-1.5 text-xs font-semibold text-[#7ED9B0] hover:bg-[#42B883]/18"
              >
                <User className="h-3.5 w-3.5" />
                Patient Profile
              </button>
            )}
            <button
              type="button"
              onClick={() => onGeneratePrescription(recentlyBooked.patientId, recentlyBooked.id)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#D6B46A]/30 bg-[#171C22] px-3 py-1.5 text-xs font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/10"
            >
              <Pill className="h-3.5 w-3.5 text-[#D6B46A]" />
              Create Rx
            </button>
            <PatientCommGroup
              phone={recentlyBooked.patientPhone}
              size="md"
              whatsappMessage={buildAppointmentConfirmationMessage(renderMessagePayload(recentlyBooked))}
              smsMessage={buildAppointmentSmsMessage({
                clinic: dataset.settings,
                patientName: recentlyBooked.patientName,
                date: recentlyBooked.date,
                time: recentlyBooked.time,
                doctorName: dataset.settings.ownerName,
              })}
              whatsappTooltip="Confirm appointment on WhatsApp"
              callTooltip="Call patient"
              smsTooltip="Send appointment confirmation SMS"
            />
            <button
              type="button"
              onClick={onDismissRecentlyBooked}
              className="rounded-lg p-1.5 text-[#42B883] hover:bg-[#42B883]/18"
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
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#778190]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient, complaint, treatment, or ID..."
              className="w-full min-h-[42px] rounded-xl border border-white/[0.08] bg-[#171C22] pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#1D242C] p-1 self-start">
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
                    ? 'bg-[#171C22] text-[#F5F5F2] shadow-xs'
                    : 'text-[#A6ADB7] hover:text-[#F5F5F2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | AppointmentStatus)}
            className="w-full sm:w-auto min-h-[42px] rounded-xl border border-white/[0.08] bg-[#171C22] px-3 py-2 text-xs font-medium text-[#C7CDD6]"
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
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#D6B46A] px-4 py-2 text-sm font-semibold text-[#0B0D10] hover:bg-[#D6B46A] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Appointment</span>
        </button>
      </div>

      {/* Appointments List */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#171C22] overflow-hidden">
        {filteredAppointments.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Calendar className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-[#E4E7EC]">No appointments found</p>
            <p className="mt-1 text-xs text-[#8E96A4]">
              Try switching date filters or click New Appointment to book a visit.
            </p>
            <button
              type="button"
              onClick={() => onOpenBookingModal()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#D6B46A] px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-[#D6B46A]"
            >
              <Plus className="h-3.5 w-3.5" />
              Book Appointment
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Appointment Cards (< md) */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {visibleAppointments.map((apt) => {
                const priorityGroup = getAppointmentPriorityGroup(apt, todayISO);
                const priorityBadge = PRIORITY_BADGE_MAP[priorityGroup];
                const linkedPatient = patientMap.get(apt.patientId);
                return (
                <div
                  key={apt.id}
                  className={`cv-auto p-4 space-y-2.5 ${
                    recentlyBooked?.id === apt.id ? 'bg-[#D6B46A]/10' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-[#F5F5F2] truncate">
                          {apt.patientName || 'Unnamed Patient'}
                        </p>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${priorityBadge.className}`}
                        >
                          {priorityBadge.label}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-[#8E96A4]">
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
                      className={`rounded-lg border px-2 py-1 text-xs font-semibold bg-[#171C22] shrink-0 ${getStatusClasses(
                        apt.status
                      )}`}
                    >
                      {getRowStatusOptions(apt.status).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="text-xs space-y-1">
                    {apt.chiefComplaint ? (
                      <p className="font-medium text-[#E4E7EC]">{apt.chiefComplaint}</p>
                    ) : (
                      <p className="text-[#778190] italic">No chief complaint recorded</p>
                    )}
                    {linkedPatient?.medicalHistory && (
                      <p className="text-[11px] text-[#F5D391] bg-[#E6AE52]/12 border border-[#E6AE52]/30/70 rounded px-2 py-0.5 inline-block">
                        History: {linkedPatient.medicalHistory}
                      </p>
                    )}
                    {apt.purpose && <p className="text-[#A6ADB7]">{apt.purpose}</p>}
                    {apt.notes && <p className="text-[#8E96A4]">{apt.notes}</p>}
                    {apt.totalCharges > 0 && (
                      <p className="font-mono font-semibold text-[#E8CC8D]">
                        Est. Charges: {formatCurrency(apt.totalCharges, currency)}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {onOpenPatientProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenPatientProfile(apt.patientId)}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171C22] px-2.5 py-1.5 text-xs font-medium text-[#C7CDD6]"
                      >
                        <User className="h-3.5 w-3.5 text-[#A6ADB7]" />
                        Profile
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditAppointment(apt)}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171C22] px-2.5 py-1.5 text-xs font-medium text-[#C7CDD6]"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#A6ADB7]" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onGeneratePrescription(apt.patientId, apt.id)}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-2.5 py-1.5 text-xs font-semibold text-[#E8CC8D]"
                    >
                      <Pill className="h-3.5 w-3.5 text-[#D6B46A]" />
                      Rx
                    </button>
                    <PatientCommGroup
                      phone={apt.patientPhone}
                      whatsappMessage={buildAppointmentConfirmationMessage(renderMessagePayload(apt))}
                      smsMessage={buildAppointmentSmsMessage({
                        clinic: dataset.settings,
                        patientName: apt.patientName,
                        date: apt.date,
                        time: apt.time,
                        doctorName: dataset.settings.ownerName,
                      })}
                      whatsappTooltip="Send appointment confirmation on WhatsApp"
                      callTooltip="Call patient"
                      smsTooltip="Send appointment confirmation SMS"
                    />
                    <button
                      type="button"
                      onClick={() => onGenerateInvoice(apt.patientId, apt.id)}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171C22] px-2.5 py-1.5 text-xs font-medium text-[#C7CDD6]"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#38A8A0]" />
                      Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDentalChart(apt.patientId)}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171C22] px-2.5 py-1.5 text-xs font-medium text-[#C7CDD6]"
                    >
                      <Smile className="h-3.5 w-3.5 text-[#D6B46A]" />
                      Chart
                    </button>
                  </div>
                </div>
              );})}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-[#12161B] text-xs font-semibold text-[#A6ADB7]">
                  <tr>
                    <th className="px-4 py-3">Date & Time</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Chief Complaint & Notes</th>
                    <th className="px-4 py-3">Charges</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {visibleAppointments.map((apt) => {
                    const priorityGroup = getAppointmentPriorityGroup(apt, todayISO);
                    const priorityBadge = PRIORITY_BADGE_MAP[priorityGroup];
                    const linkedPatient = patientMap.get(apt.patientId);
                    return (
                    <tr
                      key={apt.id}
                      className={`hover:bg-[#12161B] ${
                        recentlyBooked?.id === apt.id ? 'bg-[#D6B46A]/10' : ''
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <p className="font-mono text-xs font-semibold text-[#F5F5F2] tabular-nums">
                            {formatDisplayDate(apt.date)}
                          </p>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${priorityBadge.className}`}
                          >
                            {priorityBadge.label}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-[#D6B46A] tabular-nums">
                          {formatDisplayTime(apt.time)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {onOpenPatientProfile ? (
                          <button
                            type="button"
                            onClick={() => onOpenPatientProfile(apt.patientId)}
                            className="font-semibold text-[#F5F5F2] hover:text-[#D6B46A] hover:underline text-left"
                          >
                            {apt.patientName || 'Unnamed Patient'}
                          </button>
                        ) : (
                          <p className="font-semibold text-[#F5F5F2]">
                            {apt.patientName || 'Unnamed Patient'}
                          </p>
                        )}
                        <p className="text-xs text-[#8E96A4] font-mono">
                          {apt.id} · {apt.patientPhone || 'No phone'}
                        </p>
                        {linkedPatient?.medicalHistory && (
                          <p
                            className="mt-0.5 text-[10px] text-[#F5D391] truncate max-w-[200px]"
                            title={linkedPatient.medicalHistory}
                          >
                            History: {linkedPatient.medicalHistory}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        {apt.chiefComplaint ? (
                          <p className="text-xs font-medium text-[#F5F5F2]">{apt.chiefComplaint}</p>
                        ) : (
                          <p className="text-xs text-[#778190] italic">—</p>
                        )}
                        {apt.purpose && (
                          <p className="text-xs text-[#8E96A4] truncate">{apt.purpose}</p>
                        )}
                        {apt.notes && (
                          <p className="text-xs text-[#8E96A4] truncate">{apt.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#F5F5F2] tabular-nums whitespace-nowrap">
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
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold bg-[#171C22] ${getStatusClasses(
                            apt.status
                          )}`}
                        >
                          {getRowStatusOptions(apt.status).map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {onOpenPatientProfile && (
                            <button
                              type="button"
                              onClick={() => onOpenPatientProfile(apt.patientId)}
                              title="Open Patient Profile"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171C22] px-2 py-1.5 text-xs font-medium text-[#C7CDD6] hover:bg-[#12161B]"
                            >
                              <User className="h-3.5 w-3.5 text-[#8E96A4]" />
                              Profile
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditAppointment(apt)}
                            title="Edit Appointment"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#171C22] px-2 py-1.5 text-xs font-medium text-[#C7CDD6] hover:bg-[#12161B]"
                          >
                            <Pencil className="h-3.5 w-3.5 text-[#8E96A4]" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onGeneratePrescription(apt.patientId, apt.id)}
                            title="Create Prescription"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D6B46A]/30 bg-[#D6B46A]/10 px-2 py-1.5 text-xs font-semibold text-[#E8CC8D] hover:bg-[#D6B46A]/16"
                          >
                            <Pill className="h-3.5 w-3.5 text-[#D6B46A]" />
                            Rx
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDentalChart(apt.patientId)}
                            title="Open Dental Chart"
                            className="rounded-lg border border-white/[0.08] bg-[#171C22] px-2 py-1.5 text-xs font-medium text-[#C7CDD6] hover:bg-[#12161B]"
                          >
                            Chart
                          </button>
                          <button
                            type="button"
                            onClick={() => onGenerateInvoice(apt.patientId, apt.id)}
                            title="Generate Invoice"
                            className="rounded-lg border border-white/[0.08] bg-[#171C22] px-2 py-1.5 text-xs font-medium text-[#C7CDD6] hover:bg-[#12161B]"
                          >
                            Invoice
                          </button>
                          <PatientCommGroup
                            phone={apt.patientPhone}
                            whatsappMessage={buildAppointmentConfirmationMessage(renderMessagePayload(apt))}
                            smsMessage={buildAppointmentSmsMessage({
                              clinic: dataset.settings,
                              patientName: apt.patientName,
                              date: apt.date,
                              time: apt.time,
                              doctorName: dataset.settings.ownerName,
                            })}
                            whatsappTooltip="Send appointment confirmation on WhatsApp"
                            callTooltip="Call patient"
                            smsTooltip="Send appointment confirmation SMS"
                          />
                        </div>
                      </td>
                    </tr>
                  );})}
                </tbody>
              </table>
            </div>
            <div className="p-3 border-t border-white/[0.06]">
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
