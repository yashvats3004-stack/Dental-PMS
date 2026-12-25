import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, FileText, Pencil, Pill, Plus, Search, Smile, Stethoscope, User, X } from 'lucide-react';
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
  getAppointmentDisplayStatusLabel,
  getAppointmentPriorityGroup,
  getTodayISO,
  normalizeAppointmentType,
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
      return 'border-[#247A63]/30 text-[#1D6350]';
    case 'Confirmed':
      return 'border-[#C6A46A]/30 text-[#8F6F36]';
    case 'Checked In':
    case 'Waiting':
      return 'border-[#B98742]/30 text-[#8C6328]';
    case 'In Progress':
      return 'border-[#2A7D75]/30 text-[#1D665F]';
    case 'Cancelled':
    case 'No Show':
      return 'border-[#B94D4D]/30 text-[#B94D4D]';
    default:
      return 'border-[#2A7D75]/30 text-[#1D665F]';
  }
}

const PRIORITY_BADGE_MAP: Record<
  AppointmentPriorityGroup,
  { label: string; className: string }
> = {
  today: {
    label: 'Today',
    className: 'bg-[#E8D6B3]/40 text-[#8F6F36] border-[#C6A46A]/30',
  },
  future: {
    label: 'Upcoming',
    className: 'bg-[#2A7D75]/12 text-[#1D665F] border-[#2A7D75]/30',
  },
  past: {
    label: 'Past',
    className: 'bg-[#B98742]/12 text-[#8C6328] border-[#B98742]/30',
  },
  completed: {
    label: 'Completed',
    className: 'bg-[#247A63]/12 text-[#1D6350] border-[#247A63]/30',
  },
  cancelled: {
    label: 'Closed',
    className: 'bg-[#F4F0E7] text-[#68747C] border-[#E5DFD3]',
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
  onOpenVisitWorkspace?: (appointment: AppointmentRecord) => void;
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
  onOpenVisitWorkspace,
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
        {
          ...appointment,
          status: nextStatus,
          checkedInAt:
            nextStatus === 'Checked In'
              ? appointment.checkedInAt || new Date().toISOString()
              : appointment.checkedInAt || '',
        },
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
        <div className="rounded-2xl border border-[#247A63]/30 bg-[#247A63]/12 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-[#247A63] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#1D6350]">
                Appointment Saved ({recentlyBooked.id})
              </p>
              <p className="text-xs text-[#1D6350] mt-0.5">
                {recentlyBooked.patientName || 'Patient'} ·{' '}
                {formatDisplayDate(recentlyBooked.date)} at {formatDisplayTime(recentlyBooked.time)}
                {recentlyBooked.chiefComplaint ? ` · ${recentlyBooked.chiefComplaint}` : ''}
                {recentlyBooked.status
                  ? ` · ${getAppointmentDisplayStatusLabel(recentlyBooked)}`
                  : ''}
                {recentlyBooked.totalCharges > 0
                  ? ` · Est. ${formatCurrency(recentlyBooked.totalCharges, currency)}`
                  : ''}
              </p>
              <p className="text-[11px] font-semibold text-[#1D6350]/90 mt-0.5">
                Type: {normalizeAppointmentType(recentlyBooked.appointmentType)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenPatientProfile && (
              <button
                type="button"
                onClick={() => onOpenPatientProfile(recentlyBooked.patientId)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#247A63]/30 bg-[#FFFEFB] px-3 py-1.5 text-xs font-semibold text-[#1D6350] hover:bg-[#247A63]/18"
              >
                <User className="h-3.5 w-3.5" />
                Patient Profile
              </button>
            )}
            <button
              type="button"
              onClick={() => onGeneratePrescription(recentlyBooked.patientId, recentlyBooked.id)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#C6A46A]/30 bg-[#FFFEFB] px-3 py-1.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
            >
              <Pill className="h-3.5 w-3.5 text-[#9B7B42]" />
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
              className="rounded-lg p-1.5 text-[#247A63] hover:bg-[#247A63]/18"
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
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68747C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient, complaint, treatment, or ID..."
              className="w-full min-h-[42px] rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F4F0E7] p-1 self-start">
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
                    ? 'bg-[#FFFEFB] text-[#172B3A] shadow-xs'
                    : 'text-[#68747C] hover:text-[#172B3A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | AppointmentStatus)}
            className="w-full sm:w-auto min-h-[42px] rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] px-3 py-2 text-xs font-medium text-[#3C4D58]"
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
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Appointment</span>
        </button>
      </div>

      {/* Appointments List */}
      <div className="rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden">
        {filteredAppointments.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Calendar className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-[#253A4A]">No appointments found</p>
            <p className="mt-1 text-xs text-[#68747C]">
              Try switching date filters or click New Appointment to book a visit.
            </p>
            <button
              type="button"
              onClick={() => onOpenBookingModal()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
            >
              <Plus className="h-3.5 w-3.5" />
              Book Appointment
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Appointment Cards (< md) */}
            <div className="md:hidden divide-y divide-[#EFECE4]">
              {visibleAppointments.map((apt) => {
                const priorityGroup = getAppointmentPriorityGroup(apt, todayISO);
                const priorityBadge = PRIORITY_BADGE_MAP[priorityGroup];
                const linkedPatient = patientMap.get(apt.patientId);
                return (
                <div
                  key={apt.id}
                  className={`cv-auto p-4 space-y-2.5 ${
                    recentlyBooked?.id === apt.id ? 'bg-[#E8D6B3]/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-[#172B3A] truncate">
                          {apt.patientName || 'Unnamed Patient'}
                        </p>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${priorityBadge.className}`}
                        >
                          {priorityBadge.label}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-[#68747C]">
                        {formatDisplayDate(apt.date)} · {formatDisplayTime(apt.time)} · {apt.id}
                      </p>
                      <p className="text-[11px] font-medium text-[#142B3C] mt-0.5">
                        Type: {normalizeAppointmentType(apt.appointmentType)}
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
                      className={`rounded-lg border px-2 py-1 text-xs font-semibold bg-[#FFFEFB] shrink-0 ${getStatusClasses(
                        apt.status
                      )}`}
                    >
                      {getRowStatusOptions(apt.status).map((s) => (
                        <option key={s} value={s}>
                          {s === 'Checked In'
                            ? normalizeAppointmentType(apt.appointmentType) === 'Tele Consultation'
                              ? 'Ready for Tele Consultation'
                              : 'Waiting in Clinic'
                            : s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="text-xs space-y-1">
                    {apt.chiefComplaint ? (
                      <p className="font-medium text-[#253A4A]">{apt.chiefComplaint}</p>
                    ) : (
                      <p className="text-[#68747C] italic">No chief complaint recorded</p>
                    )}
                    {linkedPatient?.medicalHistory && (
                      <p className="text-[11px] text-[#8C6328] bg-[#B98742]/12 border border-[#B98742]/30/70 rounded px-2 py-0.5 inline-block">
                        History: {linkedPatient.medicalHistory}
                      </p>
                    )}
                    {apt.purpose && <p className="text-[#68747C]">{apt.purpose}</p>}
                    {apt.notes && <p className="text-[#68747C]">{apt.notes}</p>}
                    {apt.totalCharges > 0 && (
                      <p className="font-mono font-semibold text-[#8F6F36]">
                        Est. Charges: {formatCurrency(apt.totalCharges, currency)}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {onOpenVisitWorkspace && (
                      <button
                        type="button"
                        onClick={() => onOpenVisitWorkspace(apt)}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-[#142B3C] px-2.5 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                      >
                        <Stethoscope className="h-3.5 w-3.5 text-[#E8D6B3]" />
                        Visit / Pay
                      </button>
                    )}
                    {onOpenPatientProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenPatientProfile(apt.patientId)}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1.5 text-xs font-medium text-[#3C4D58]"
                      >
                        <User className="h-3.5 w-3.5 text-[#68747C]" />
                        Profile
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditAppointment(apt)}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1.5 text-xs font-medium text-[#3C4D58]"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#68747C]" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onGeneratePrescription(apt.patientId, apt.id)}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-2.5 py-1.5 text-xs font-semibold text-[#8F6F36]"
                    >
                      <Pill className="h-3.5 w-3.5 text-[#9B7B42]" />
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
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1.5 text-xs font-medium text-[#3C4D58]"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#2A7D75]" />
                      Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDentalChart(apt.patientId)}
                      className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2.5 py-1.5 text-xs font-medium text-[#3C4D58]"
                    >
                      <Smile className="h-3.5 w-3.5 text-[#9B7B42]" />
                      Chart
                    </button>
                  </div>
                </div>
              );})}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5DFD3] bg-[#EFECE4] text-xs font-semibold text-[#68747C]">
                  <tr>
                    <th className="px-4 py-3">Date & Time</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Chief Complaint & Notes</th>
                    <th className="px-4 py-3">Charges</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {visibleAppointments.map((apt) => {
                    const priorityGroup = getAppointmentPriorityGroup(apt, todayISO);
                    const priorityBadge = PRIORITY_BADGE_MAP[priorityGroup];
                    const linkedPatient = patientMap.get(apt.patientId);
                    return (
                    <tr
                      key={apt.id}
                      className={`hover:bg-[#EFECE4] ${
                        recentlyBooked?.id === apt.id ? 'bg-[#E8D6B3]/40' : ''
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <p className="font-mono text-xs font-semibold text-[#172B3A] tabular-nums">
                            {formatDisplayDate(apt.date)}
                          </p>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${priorityBadge.className}`}
                          >
                            {priorityBadge.label}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-[#9B7B42] tabular-nums">
                          {formatDisplayTime(apt.time)}
                        </p>
                        <p className="text-[11px] font-medium text-[#142B3C] mt-0.5">
                          Type: {normalizeAppointmentType(apt.appointmentType)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {onOpenPatientProfile ? (
                          <button
                            type="button"
                            onClick={() => onOpenPatientProfile(apt.patientId)}
                            className="font-semibold text-[#172B3A] hover:text-[#9B7B42] hover:underline text-left"
                          >
                            {apt.patientName || 'Unnamed Patient'}
                          </button>
                        ) : (
                          <p className="font-semibold text-[#172B3A]">
                            {apt.patientName || 'Unnamed Patient'}
                          </p>
                        )}
                        <p className="text-xs text-[#68747C] font-mono">
                          {apt.id} · {apt.patientPhone || 'No phone'}
                        </p>
                        {linkedPatient?.medicalHistory && (
                          <p
                            className="mt-0.5 text-[10px] text-[#8C6328] truncate max-w-[200px]"
                            title={linkedPatient.medicalHistory}
                          >
                            History: {linkedPatient.medicalHistory}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        {apt.chiefComplaint ? (
                          <p className="text-xs font-medium text-[#172B3A]">{apt.chiefComplaint}</p>
                        ) : (
                          <p className="text-xs text-[#68747C] italic">—</p>
                        )}
                        {apt.purpose && (
                          <p className="text-xs text-[#68747C] truncate">{apt.purpose}</p>
                        )}
                        {apt.notes && (
                          <p className="text-xs text-[#68747C] truncate">{apt.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#172B3A] tabular-nums whitespace-nowrap">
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
                          className={`rounded-md border px-2.5 py-1 text-xs font-semibold bg-[#FFFEFB] ${getStatusClasses(
                            apt.status
                          )}`}
                        >
                          {getRowStatusOptions(apt.status).map((s) => (
                            <option key={s} value={s}>
                              {s === 'Checked In'
                                ? normalizeAppointmentType(apt.appointmentType) === 'Tele Consultation'
                                  ? 'Ready for Tele Consultation'
                                  : 'Waiting in Clinic'
                                : s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {onOpenVisitWorkspace && (
                            <button
                              type="button"
                              onClick={() => onOpenVisitWorkspace(apt)}
                              title="Open One-Visit Workspace"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#142B3C] px-2.5 py-1.5 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
                            >
                              <Stethoscope className="h-3.5 w-3.5 text-[#E8D6B3]" />
                              Visit / Pay
                            </button>
                          )}
                          {onOpenPatientProfile && (
                            <button
                              type="button"
                              onClick={() => onOpenPatientProfile(apt.patientId)}
                              title="Open Patient Profile"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                            >
                              <User className="h-3.5 w-3.5 text-[#68747C]" />
                              Profile
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditAppointment(apt)}
                            title="Edit Appointment"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                          >
                            <Pencil className="h-3.5 w-3.5 text-[#68747C]" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onGeneratePrescription(apt.patientId, apt.id)}
                            title="Create Prescription"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C6A46A]/30 bg-[#E8D6B3]/40 px-2 py-1.5 text-xs font-semibold text-[#8F6F36] hover:bg-[#E8D6B3]/65"
                          >
                            <Pill className="h-3.5 w-3.5 text-[#9B7B42]" />
                            Rx
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDentalChart(apt.patientId)}
                            title="Open Dental Chart"
                            className="rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
                          >
                            Chart
                          </button>
                          <button
                            type="button"
                            onClick={() => onGenerateInvoice(apt.patientId, apt.id)}
                            title="Generate Invoice"
                            className="rounded-lg border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-1.5 text-xs font-medium text-[#3C4D58] hover:bg-[#EFECE4]"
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
            <div className="p-3 border-t border-[#EFECE4]">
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
