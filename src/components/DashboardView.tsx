import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  FolderOpen,
  Pill,
  Plus,
  Search,
  Smile,
  Stethoscope,
  Table2,
  TrendingUp,
  User,
  UserX,
  Users,
  Wallet,
} from 'lucide-react';
import { buildPaymentsDashboard } from '../lib/treatmentLedger';
import { ClinicLogo } from './ClinicLogo';
import { PatientCommGroup, WhatsAppAction } from './WhatsAppAction';
import { buildAppointmentSmsMessage, buildFollowUpSmsMessage } from '../lib/communication';
import {
  addDaysISO,
  buildAppointmentConfirmationMessage,
  buildBookViaWhatsAppMessage,
  buildFollowUpReminderMessage,
  diffDaysFromToday,
  formatCurrency,
  formatDisplayDate,
  formatDisplayTime,
  getAppointmentDisplayStatusLabel,
  getGoogleDriveFolderUrl,
  getGoogleSheetUrl,
  getGreeting,
  getTodayISO,
  inferLocaleFromCurrency,
  normalizeAppointmentType,
} from '../lib/utils';
import type { AppointmentRecord, ClinicDataset, NavSection } from '../types/pms';

interface DashboardViewProps {
  dataset: ClinicDataset;
  onNavigate: (section: NavSection) => void;
  onQuickBook: () => void;
  onOpenPatientChart: (patientId: string) => void;
  onOpenPatientProfile?: (patientId: string) => void;
  onOpenVisitWorkspace?: (apt: AppointmentRecord) => void;
  onCheckInAppointment?: (apt: AppointmentRecord) => void;
  onScheduleNextVisit?: (patientId: string) => void;
  onGeneratePrescription: (patientId: string, appointmentId?: string) => void;
  onGenerateInvoice: (patientId: string, appointmentId?: string, treatmentId?: string) => void;
}

function getLastNMonthKeys(
  count: number,
  locale?: string
): Array<{ key: string; label: string }> {
  const now = new Date();
  const out: Array<{ key: string; label: string }> = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString(locale || 'en-US', { month: 'short' });
    out.push({ key, label });
  }
  return out;
}

const LiveClockHeader = React.memo(function LiveClockHeader({
  ownerName,
  clinicName,
  locale,
  timeZone,
}: {
  ownerName: string;
  clinicName: string;
  locale?: string;
  timeZone?: string;
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const tzOpt = timeZone ? { timeZone } : {};
  const formattedDate = now.toLocaleDateString(locale || 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...tzOpt,
  });
  const formattedTime = now.toLocaleTimeString(locale || 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    ...tzOpt,
  });

  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold text-[#9B7B42]">
        {getGreeting()}, {ownerName}
      </p>
      <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#142B3C] truncate">
        {clinicName}
      </h2>
      <p className="mt-0.5 text-xs text-[#68747C] tabular-nums">
        {formattedDate} · {formattedTime}
      </p>
    </div>
  );
});

export function DashboardView({
  dataset,
  onNavigate,
  onQuickBook,
  onOpenPatientChart,
  onOpenPatientProfile,
  onOpenVisitWorkspace,
  onCheckInAppointment,
  onScheduleNextVisit,
  onGeneratePrescription,
  onGenerateInvoice,
}: DashboardViewProps) {
  const todayISO = getTodayISO();
  const currentMonthPrefix = todayISO.slice(0, 7);
  const currency = dataset.settings.currencySymbol || '₹';
  const locale = inferLocaleFromCurrency(currency);
  const timeZone = dataset.settings.timeZone || undefined;

  const metrics = useMemo(() => {
    const todaysAppointments = dataset.appointments
      .filter((a) => a.date === todayISO)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    const upcomingAppointments = dataset.appointments
      .filter(
        (a) =>
          a.date > todayISO &&
          a.status !== 'Cancelled' &&
          a.status !== 'No Show' &&
          a.status !== 'Completed'
      )
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

    const completedAppointments = dataset.appointments.filter((a) => a.status === 'Completed');
    const cancelledAppointments = dataset.appointments.filter(
      (a) => a.status === 'Cancelled' || a.status === 'No Show'
    );

    const totalPatients = dataset.patients.length;
    const newPatients = dataset.patients.filter((p) => p.patientType === 'New').length;

    const ledger = buildPaymentsDashboard(dataset, todayISO);
    const todaysRevenue = ledger.receivedToday;

    const monthlyRevenue =
      Math.round(
        ledger.uniquePayments
          .filter((p) => (p.paymentDate || '').startsWith(currentMonthPrefix))
          .reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100
      ) / 100;

    const paidByInvoice = new Map<string, number>();
    for (const pay of ledger.uniquePayments) {
      if (!pay.invoiceId) continue;
      paidByInvoice.set(
        pay.invoiceId,
        Math.round(((paidByInvoice.get(pay.invoiceId) || 0) + (Number(pay.amount) || 0)) * 100) / 100
      );
    }

    let pendingInvoicesCount = 0;
    let partialInvoicesCount = 0;
    let paidInvoicesCount = 0;

    for (const inv of dataset.billing) {
      const paid = paidByInvoice.get(inv.id) || 0;
      const balance = Math.round(Math.max(0, (Number(inv.totalAmount) || 0) - paid) * 100) / 100;
      if (balance <= 0) paidInvoicesCount += 1;
      else if (paid > 0) partialInvoicesCount += 1;
      else pendingInvoicesCount += 1;
    }

    const outstandingBalance = ledger.totalOutstanding;
    const activeTreatmentsCount = dataset.treatments.filter(
      (t) => t.status === 'Started' || t.status === 'In Progress'
    ).length;

    const invoicesWithPendingBalance = pendingInvoicesCount + partialInvoicesCount;

    const activeFollowUps = dataset.followUps.filter(
      (f) => f.status !== 'Completed' && f.status !== 'Cancelled'
    );
    const urgentFollowUps = activeFollowUps
      .filter((f) => {
        const diff = diffDaysFromToday(f.followUpDate);
        return diff !== null && diff <= 0;
      })
      .sort((a, b) => (a.followUpDate || '').localeCompare(b.followUpDate || ''))
      .slice(0, 6);

    const monthBuckets = getLastNMonthKeys(6, locale);
    const revByMonth = new Map<string, number>();
    for (const pay of dataset.payments) {
      const mKey = (pay.paymentDate || '').slice(0, 7);
      if (mKey) {
        revByMonth.set(mKey, (revByMonth.get(mKey) || 0) + (Number(pay.amount) || 0));
      }
    }
    const monthlyRevSeries = monthBuckets.map((m) => ({
      ...m,
      value: Math.round((revByMonth.get(m.key) || 0) * 100) / 100,
    }));

    const apptByDate = new Map<string, number>();
    for (const apt of dataset.appointments) {
      if (apt.date) {
        apptByDate.set(apt.date, (apptByDate.get(apt.date) || 0) + 1);
      }
    }
    const apptTrendSeries = Array.from({ length: 7 }, (_, idx) => {
      const iso = addDaysISO(todayISO, idx - 6);
      const [, , d] = iso.split('-');
      return { iso, label: d, count: apptByDate.get(iso) || 0 };
    });

    const treatmentCounts = new Map<string, number>();
    for (const tr of dataset.treatments) {
      const key = tr.treatmentName.trim() || 'General Care';
      treatmentCounts.set(key, (treatmentCounts.get(key) || 0) + 1);
    }
    if (treatmentCounts.size === 0) {
      for (const apt of dataset.appointments) {
        for (const item of apt.treatments || []) {
          const key = item.treatmentName.trim();
          if (key) treatmentCounts.set(key, (treatmentCounts.get(key) || 0) + 1);
        }
      }
    }
    const treatmentDist = Array.from(treatmentCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }));

    const patientsByMonth = new Map<string, number>();
    for (const p of dataset.patients) {
      const mKey = (p.createdAt || '').slice(0, 7);
      if (mKey) {
        patientsByMonth.set(mKey, (patientsByMonth.get(mKey) || 0) + 1);
      }
    }
    const patientGrowthSeries = monthBuckets.map((m) => ({
      ...m,
      count: patientsByMonth.get(m.key) || 0,
    }));

    const recentPatients = [...dataset.patients]
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 5);

    const recentTreatments = [...dataset.treatments]
      .sort((a, b) => `${b.treatmentDate} ${b.createdAt}`.localeCompare(`${a.treatmentDate} ${a.createdAt}`))
      .slice(0, 5);

    const recentPayments = [...dataset.payments]
      .sort((a, b) => `${b.paymentDate} ${b.createdAt}`.localeCompare(`${a.paymentDate} ${a.createdAt}`))
      .slice(0, 5);

    const recentInvoices = [...dataset.billing]
      .sort((a, b) => `${b.billingDate} ${b.createdAt}`.localeCompare(`${a.billingDate} ${a.createdAt}`))
      .slice(0, 5)
      .map((inv) => {
        const paid = paidByInvoice.get(inv.id) || 0;
        const balance = Math.max(0, inv.totalAmount - paid);
        return { ...inv, paid, balance };
      });

    return {
      todaysAppointments,
      upcomingAppointments,
      completedAppointments,
      cancelledAppointments,
      totalPatients,
      newPatients,
      todaysRevenue,
      monthlyRevenue,
      invoicesWithPendingBalance,
      outstandingBalance,
      activeTreatmentsCount,
      pendingInvoicesCount,
      partialInvoicesCount,
      paidInvoicesCount,
      urgentFollowUps,
      monthlyRevSeries,
      apptTrendSeries,
      treatmentDist,
      patientGrowthSeries,
      recentPatients,
      recentTreatments,
      recentPayments,
      recentInvoices,
    };
  }, [dataset, todayISO, currentMonthPrefix, locale]);

  const maxRev = Math.max(1, ...metrics.monthlyRevSeries.map((d) => d.value));
  const maxAppt = Math.max(1, ...metrics.apptTrendSeries.map((d) => d.count));
  const maxTreatment = Math.max(1, ...metrics.treatmentDist.map((d) => d.count));
  const maxGrowth = Math.max(1, ...metrics.patientGrowthSeries.map((d) => d.count));
  const totalInvoicesForDonut = Math.max(
    1,
    metrics.paidInvoicesCount + metrics.partialInvoicesCount + metrics.pendingInvoicesCount
  );
  const fmtDate = (iso: string) => formatDisplayDate(iso, { locale, timeZone });

  const waitingPatientsCount = metrics.todaysAppointments.filter(
    (a) =>
      normalizeAppointmentType(a.appointmentType) !== 'Tele Consultation' &&
      (a.status === 'Checked In' || a.status === 'Waiting')
  ).length;
  const activeChairsideCount = metrics.todaysAppointments.filter(
    (a) => a.status === 'Checked In' || a.status === 'Waiting' || a.status === 'In Progress'
  ).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Light Luxury Welcome Hero with subtle flowing wave pattern */}
      <section className="relative overflow-hidden rounded-[24px] df-hero-surface p-4 sm:p-6">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-24 opacity-55"
          viewBox="0 0 1200 96"
          preserveAspectRatio="none"
        >
          <path
            d="M0,56 C240,12 520,92 840,42 C1020,14 1120,44 1200,28 L1200,96 L0,96 Z"
            fill="#E8D6B3"
            fillOpacity="0.28"
          />
          <path
            d="M0,56 C240,12 520,92 840,42 C1020,14 1120,44 1200,28"
            fill="none"
            stroke="#C6A46A"
            strokeOpacity="0.32"
            strokeWidth="1.2"
          />
        </svg>

        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <ClinicLogo
              logoDataUrl={dataset.settings.logoDataUrl}
              clinicName={dataset.settings.clinicName}
              size="lg"
            />
            <LiveClockHeader
              ownerName={dataset.settings.ownerName}
              clinicName={dataset.settings.clinicName}
              locale={locale}
              timeZone={timeZone}
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onQuickBook}
              className="col-span-2 sm:col-span-1 df-btn-primary min-h-[46px] sm:min-h-[42px] px-4.5 py-2 text-xs sm:text-sm whitespace-nowrap"
            >
              <Plus className="h-4 w-4 text-[#E8D6B3]" />
              <span>Book Appointment</span>
            </button>
            <a
              href={getGoogleSheetUrl(dataset.settings.spreadsheetId)}
              target="_blank"
              rel="noopener noreferrer"
              className="df-btn-secondary min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-xs whitespace-nowrap"
            >
              <Table2 className="h-3.5 w-3.5 text-[#247A63] shrink-0" />
              <span>Sheet</span>
              <ExternalLink className="h-3 w-3 text-[#68747C] shrink-0" />
            </a>
            <a
              href={getGoogleDriveFolderUrl(dataset.settings.clinicFolderId)}
              target="_blank"
              rel="noopener noreferrer"
              className="df-btn-secondary min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-xs whitespace-nowrap"
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#B98742] shrink-0" />
              <span>Drive</span>
              <ExternalLink className="h-3 w-3 text-[#68747C] shrink-0" />
            </a>
          </div>
        </div>

        {/* One-Tap Quick Actions Bar */}
        <div className="relative mt-4 pt-4 border-t border-[#E5DFD3] grid grid-cols-4 sm:grid-cols-5 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('patients')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 min-h-[54px] sm:min-h-[44px] rounded-[15px] border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-2 text-[11px] sm:text-xs font-semibold text-[#142B3C] shadow-[0_2px_6px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:bg-[#FAF7F0] transition-all cursor-pointer"
          >
            <Search className="h-4 w-4 text-[#9B7B42] shrink-0" />
            <span className="truncate">Patients</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 min-h-[54px] sm:min-h-[44px] rounded-[15px] border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-2 text-[11px] sm:text-xs font-semibold text-[#142B3C] shadow-[0_2px_6px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:bg-[#FAF7F0] transition-all cursor-pointer"
          >
            <Calendar className="h-4 w-4 text-[#247A63] shrink-0" />
            <span className="truncate">Schedule</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('prescriptions')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 min-h-[54px] sm:min-h-[44px] rounded-[15px] border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-2 text-[11px] sm:text-xs font-semibold text-[#142B3C] shadow-[0_2px_6px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:bg-[#FAF7F0] transition-all cursor-pointer"
          >
            <Pill className="h-4 w-4 text-[#142B3C] shrink-0" />
            <span className="truncate">Rx</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 min-h-[54px] sm:min-h-[44px] rounded-[15px] border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-2 text-[11px] sm:text-xs font-semibold text-[#142B3C] shadow-[0_2px_6px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:bg-[#FAF7F0] transition-all cursor-pointer"
          >
            <CreditCard className="h-4 w-4 text-[#247A63] shrink-0" />
            <span className="truncate">Payments</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dental-chart')}
            className="hidden sm:flex items-center justify-center gap-2 min-h-[44px] rounded-[15px] border border-[#E5DFD3] bg-[#FFFEFB] px-2 py-2 text-xs font-semibold text-[#142B3C] shadow-[0_2px_6px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:bg-[#FAF7F0] transition-all cursor-pointer"
          >
            <Smile className="h-4 w-4 text-[#9B7B42] shrink-0" />
            <span className="truncate">Dental Chart</span>
          </button>
        </div>
      </section>

      {/* 9 Light Luxury Porcelain KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('patients')}
          className="text-left rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)] transition-all min-w-0 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium text-[#68747C] truncate">
              Total Patients
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFECE4] text-[#142B3C] shrink-0">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#142B3C] font-mono tabular-nums">
            {metrics.totalPatients}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C] tabular-nums truncate">
            {metrics.newPatients} new · {metrics.totalPatients - metrics.newPatients} existing
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)] hover:border-[#247A63]/55 hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)] transition-all min-w-0 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium text-[#68747C] truncate">
              Today’s Appts
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#247A63]/10 text-[#247A63] shrink-0">
              <CalendarCheck2 className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#1D6350] font-mono tabular-nums">
            {metrics.todaysAppointments.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C] truncate">
            {waitingPatientsCount} waiting · {activeChairsideCount} active
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)] transition-all min-w-0 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium text-[#68747C] truncate">Upcoming</p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFECE4] text-[#142B3C] shrink-0">
              <CalendarClock className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#142B3C] font-mono tabular-nums">
            {metrics.upcomingAppointments.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C] truncate">Scheduled future visits</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)] hover:border-[#247A63]/55 hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)] transition-all min-w-0 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium text-[#68747C] truncate">Completed</p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#247A63]/10 text-[#247A63] shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#247A63] font-mono tabular-nums">
            {metrics.completedAppointments.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C] truncate">Finished visits</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)] hover:border-[#B94D4D]/45 hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)] transition-all min-w-0 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium text-[#68747C] truncate">Cancelled</p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#B94D4D]/10 text-[#B94D4D] shrink-0">
              <UserX className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-bold text-[#B94D4D] font-mono tabular-nums">
            {metrics.cancelledAppointments.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C] truncate">Missed / no show</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="text-left rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)] transition-all min-w-0 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium text-[#68747C] truncate">
              Today’s Rev.
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8D6B3]/45 text-[#9B7B42] shrink-0">
              <Banknote className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-lg sm:text-2xl font-bold text-[#142B3C] font-mono tabular-nums truncate">
            {formatCurrency(metrics.todaysRevenue, currency, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C] truncate">Collected today</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="text-left rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)] hover:border-[#C6A46A] hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)] transition-all min-w-0 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium text-[#68747C] truncate">
              Monthly Rev.
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8D6B3]/45 text-[#9B7B42] shrink-0">
              <TrendingUp className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-lg sm:text-2xl font-bold text-[#142B3C] font-mono tabular-nums truncate">
            {formatCurrency(metrics.monthlyRevenue, currency, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C] truncate">This month</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="text-left rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,60,0.04)] hover:border-[#B98742]/60 hover:shadow-[0_8px_22px_rgba(20,43,60,0.08)] transition-all min-w-0 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium text-[#68747C] truncate">
              Pending Bills
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#B98742]/12 text-[#B98742] shrink-0">
              <FileText className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-xl sm:text-2xl font-bold text-[#9A6E31] font-mono tabular-nums">
            {metrics.invoicesWithPendingBalance}
          </p>
          <p className="mt-0.5 text-[11px] text-[#68747C] truncate">Unsettled invoices</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="col-span-2 sm:col-span-1 xl:col-span-2 text-left rounded-[20px] df-hero-surface p-3.5 sm:p-4 hover:border-[#C6A46A] hover:shadow-[0_10px_26px_rgba(20,43,60,0.09)] transition-all flex items-center justify-between gap-3 min-w-0 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 text-[#E8D6B3] shrink-0">
                <Wallet className="h-3.5 w-3.5" />
              </span>
              <p className="text-xs font-semibold text-[#142B3C] truncate">Outstanding Balance</p>
            </div>
            <p
              className={`mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums truncate ${
                metrics.outstandingBalance > 0 ? 'text-[#9A6E31]' : 'text-[#247A63]'
              }`}
            >
              {formatCurrency(metrics.outstandingBalance, currency, locale)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#68747C] truncate">
              {metrics.activeTreatmentsCount} active treatment(s) · receivable total
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-[#9B7B42] shrink-0" />
        </button>
      </section>

      {/* 5 Real-Data Light Luxury Analytics Charts */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* Chart 1: Monthly Revenue */}
        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-5 shadow-[0_2px_10px_rgba(20,43,60,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#142B3C]">Monthly Revenue</h3>
              <p className="text-[11px] text-[#68747C]">Last 6 months collected</p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#9B7B42] tabular-nums">
              {formatCurrency(metrics.monthlyRevenue, currency, locale)}
            </span>
          </div>
          <div className="h-36 flex items-end gap-2 pt-4">
            {metrics.monthlyRevSeries.map((pt) => {
              const pct = Math.max(4, Math.round((pt.value / maxRev) * 100));
              return (
                <div
                  key={pt.key}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                >
                  <span className="font-mono text-[10px] text-[#68747C] tabular-nums">
                    {pt.value > 0 ? `${Math.round(pt.value / 1000)}k` : '0'}
                  </span>
                  <div className="w-full max-w-[32px] bg-[#EFECE4] rounded-t-md h-24 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-gradient-to-t from-[#142B3C] via-[#203D50] to-[#C6A46A] rounded-t-md transition-all"
                      style={{ height: `${pt.value > 0 ? pct : 3}%` }}
                      title={`${pt.label}: ${formatCurrency(pt.value, currency, locale)}`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#68747C]">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Appointment Trends */}
        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-5 shadow-[0_2px_10px_rgba(20,43,60,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#142B3C]">Appointment Trends</h3>
              <p className="text-[11px] text-[#68747C]">Daily bookings (last 7 days)</p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#172B3A] tabular-nums">
              {dataset.appointments.length} total
            </span>
          </div>
          <svg viewBox="0 0 280 110" className="w-full h-36 overflow-visible">
            <line x1="8" y1="85" x2="272" y2="85" stroke="#E5DFD3" strokeWidth="1" />
            {(() => {
              const pts = metrics.apptTrendSeries.map((pt, idx) => {
                const x = 18 + idx * 40;
                const y = 82 - Math.round((pt.count / maxAppt) * 62);
                return { x, y, ...pt };
              });
              const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
              return (
                <>
                  <polyline
                    fill="none"
                    stroke="#247A63"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={poly}
                  />
                  {pts.map((p) => (
                    <g key={p.iso}>
                      <circle cx={p.x} cy={p.y} r="4" fill="#247A63" />
                      <text
                        x={p.x}
                        y={p.y - 8}
                        textAnchor="middle"
                        fontSize="9"
                        fill="#142B3C"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                      >
                        {p.count}
                      </text>
                      <text x={p.x} y="102" textAnchor="middle" fontSize="9" fill="#68747C">
                        {p.label}
                      </text>
                    </g>
                  ))}
                </>
              );
            })()}
          </svg>
        </div>

        {/* Chart 3: Payment Status Breakdown */}
        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-5 shadow-[0_2px_10px_rgba(20,43,60,0.04)] space-y-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#142B3C]">Payment Status</h3>
            <p className="text-[11px] text-[#68747C]">Live invoice settlement ratio</p>
          </div>
          {dataset.billing.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-[#68747C]">
              No invoices created yet.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 pt-2">
              <div
                className="h-24 w-24 sm:h-28 sm:w-28 rounded-full shrink-0 relative mx-auto sm:mx-0"
                style={{
                  background: `conic-gradient(#247A63 0deg ${Math.round(
                    (metrics.paidInvoicesCount / totalInvoicesForDonut) * 360
                  )}deg, #C6A46A ${Math.round(
                    (metrics.paidInvoicesCount / totalInvoicesForDonut) * 360
                  )}deg ${Math.round(
                    ((metrics.paidInvoicesCount + metrics.partialInvoicesCount) /
                      totalInvoicesForDonut) *
                      360
                  )}deg, #B94D4D ${Math.round(
                    ((metrics.paidInvoicesCount + metrics.partialInvoicesCount) /
                      totalInvoicesForDonut) *
                      360
                  )}deg 360deg)`,
                }}
              >
                <div className="absolute inset-4 rounded-full bg-[#FFFEFB] flex flex-col items-center justify-center shadow-inner">
                  <span className="font-mono text-sm font-bold text-[#142B3C] tabular-nums">
                    {dataset.billing.length}
                  </span>
                  <span className="text-[10px] text-[#68747C]">Invoices</span>
                </div>
              </div>
              <div className="space-y-2.5 text-xs flex-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[#4B5861]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#247A63]" />
                    Paid
                  </span>
                  <strong className="font-mono text-[#142B3C] tabular-nums">
                    {metrics.paidInvoicesCount}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[#4B5861]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#C6A46A]" />
                    Partial
                  </span>
                  <strong className="font-mono text-[#142B3C] tabular-nums">
                    {metrics.partialInvoicesCount}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[#4B5861]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#B94D4D]" />
                    Pending
                  </span>
                  <strong className="font-mono text-[#142B3C] tabular-nums">
                    {metrics.pendingInvoicesCount}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chart 4: Treatment Distribution */}
        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-5 shadow-[0_2px_10px_rgba(20,43,60,0.04)] space-y-3 md:col-span-1 xl:col-span-2">
          <div>
            <h3 className="font-display text-sm font-bold text-[#142B3C]">Treatment Distribution</h3>
            <p className="text-[11px] text-[#68747C]">Top procedures across your clinic</p>
          </div>
          {metrics.treatmentDist.length === 0 ? (
            <div className="h-28 flex items-center justify-center text-xs text-[#68747C]">
              Record treatments or book procedures to see treatment mix.
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {metrics.treatmentDist.map((item) => (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-[#172B3A] truncate">{item.name}</span>
                    <span className="font-mono font-semibold text-[#68747C] tabular-nums shrink-0">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EFECE4] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#142B3C] to-[#247A63]"
                      style={{
                        width: `${Math.max(8, Math.round((item.count / maxTreatment) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chart 5: New Patient Growth */}
        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] p-5 shadow-[0_2px_10px_rgba(20,43,60,0.04)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#142B3C]">New Patient Growth</h3>
              <p className="text-[11px] text-[#68747C]">Registrations over last 6 months</p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#142B3C] tabular-nums">
              {metrics.totalPatients} total
            </span>
          </div>
          <div className="h-28 flex items-end gap-2 pt-2">
            {metrics.patientGrowthSeries.map((pt) => {
              const pct = Math.max(5, Math.round((pt.count / maxGrowth) * 100));
              return (
                <div
                  key={pt.key}
                  className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                >
                  <span className="font-mono text-[10px] text-[#68747C] tabular-nums">
                    {pt.count}
                  </span>
                  <div className="w-full max-w-[28px] bg-[#EFECE4] rounded-t-md h-16 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-gradient-to-t from-[#247A63] to-[#49A58C] rounded-t-md"
                      style={{ height: `${pt.count > 0 ? pct : 4}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-[#68747C]">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Schedule + Upcoming + Urgent Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_2px_10px_rgba(20,43,60,0.04)] overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-[#E5DFD3] px-5 py-4 bg-[#FAF8F3]/60">
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-[#142B3C] truncate">
                Today’s Appointment Schedule
              </h3>
              <p className="text-xs text-[#68747C]">{fmtDate(todayISO)}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onQuickBook}
                className="df-btn-primary min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5 text-[#E8D6B3]" />
                Add
              </button>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-semibold text-[#68747C] hover:text-[#142B3C] px-2 py-1.5 cursor-pointer"
              >
                View all
              </button>
            </div>
          </div>

          {metrics.todaysAppointments.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Calendar className="mx-auto h-8 w-8 text-[#9BA5AC]" />
              <p className="mt-2.5 text-sm font-semibold text-[#142B3C]">
                No appointments scheduled for today
              </p>
              <button
                type="button"
                onClick={onQuickBook}
                className="mt-3.5 df-btn-primary min-h-[42px] px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5 text-[#E8D6B3]" />
                Book Appointment
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {metrics.todaysAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="px-5 py-3.5 space-y-2.5 hover:bg-[#FAF8F3] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                      <span className="font-mono text-xs font-bold text-[#9B7B42] tabular-nums">
                        {formatDisplayTime(apt.time)}
                      </span>
                      <span className="font-semibold text-[#142B3C] truncate">
                        {apt.patientName}
                      </span>
                      <span className="text-[11px] text-[#68747C]">
                        · {getAppointmentDisplayStatusLabel(apt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-[#142B3C]">
                      Type: {normalizeAppointmentType(apt.appointmentType)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#68747C]">
                      {apt.chiefComplaint}
                      {apt.purpose ? ` · ${apt.purpose}` : ''}
                      {apt.totalCharges > 0
                        ? ` · ${formatCurrency(apt.totalCharges, currency, locale)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <PatientCommGroup
                      phone={apt.patientPhone}
                      whatsappMessage={buildAppointmentConfirmationMessage({
                        clinic: dataset.settings,
                        patientName: apt.patientName,
                        date: apt.date,
                        time: apt.time,
                        doctorName: dataset.settings.ownerName,
                        chiefComplaint: apt.chiefComplaint,
                        treatments: apt.treatments?.map((t) => t.treatmentName),
                        totalCharges: apt.totalCharges,
                        appointmentId: apt.id,
                        purpose: apt.purpose,
                      })}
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
                    <WhatsAppAction
                      phone={dataset.settings.whatsappNumber || dataset.settings.clinicPhone}
                      label="Book via WhatsApp"
                      variant="teal"
                      message={buildBookViaWhatsAppMessage({
                        clinic: dataset.settings,
                        patientName: apt.patientName,
                        date: apt.date,
                        time: apt.time,
                        chiefComplaint: apt.chiefComplaint,
                        treatments: apt.treatments?.map((t) => t.treatmentName),
                        totalCharges: apt.totalCharges,
                        appointmentId: apt.id,
                      })}
                    />
                    {onOpenVisitWorkspace && (
                      <button
                        type="button"
                        onClick={() => onOpenVisitWorkspace(apt)}
                        className="df-btn-primary min-h-[40px] sm:min-h-[34px] px-3 py-1 text-xs"
                      >
                        <Stethoscope className="h-3.5 w-3.5 text-[#E8D6B3]" />
                        Visit / Pay
                      </button>
                    )}
                    {onCheckInAppointment &&
                      (apt.status === 'Scheduled' || apt.status === 'Confirmed') && (
                        <button
                          type="button"
                          onClick={() => onCheckInAppointment(apt)}
                          className="df-btn-secondary min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#247A63]" />
                          {normalizeAppointmentType(apt.appointmentType) === 'Tele Consultation'
                            ? 'Mark Ready'
                            : 'Check In'}
                        </button>
                      )}
                    {onOpenPatientProfile && (
                      <button
                        type="button"
                        onClick={() => onOpenPatientProfile(apt.patientId)}
                        className="df-btn-secondary min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 text-xs"
                      >
                        <User className="h-3.5 w-3.5 text-[#142B3C]" />
                        Patient
                      </button>
                    )}
                    {onScheduleNextVisit && (
                      <button
                        type="button"
                        onClick={() => onScheduleNextVisit(apt.patientId)}
                        className="df-btn-secondary min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 text-xs"
                      >
                        <CalendarClock className="h-3.5 w-3.5 text-[#9B7B42]" />
                        Next Visit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onGeneratePrescription(apt.patientId, apt.id)}
                      className="df-btn-secondary min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 text-xs"
                    >
                      <Pill className="h-3.5 w-3.5 text-[#247A63]" />
                      Rx
                    </button>
                    <button
                      type="button"
                      onClick={() => onGenerateInvoice(apt.patientId, apt.id)}
                      className="df-btn-secondary min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 text-xs"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#9B7B42]" />
                      Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPatientChart(apt.patientId)}
                      className="df-btn-secondary min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 text-xs"
                    >
                      <Smile className="h-3.5 w-3.5 text-[#142B3C]" />
                      Chart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="lg:col-span-5 space-y-5">
          <section className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_2px_10px_rgba(20,43,60,0.04)] overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-[#E5DFD3] px-5 py-3.5 bg-[#FAF8F3]/60">
              <h3 className="font-display text-sm font-bold text-[#142B3C]">
                Upcoming Appointments
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-semibold text-[#9B7B42] hover:text-[#142B3C] cursor-pointer"
              >
                View all
              </button>
            </div>
            {metrics.upcomingAppointments.length === 0 ? (
              <p className="px-5 py-6 text-xs text-[#68747C]">
                No upcoming future appointments scheduled.
              </p>
            ) : (
              <div className="divide-y divide-[#EFECE4]">
                {metrics.upcomingAppointments.slice(0, 4).map((apt) => (
                  <div
                    key={apt.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-[#FAF8F3] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#142B3C] truncate">{apt.patientName}</p>
                      <p className="text-[#68747C] truncate">{apt.purpose || apt.chiefComplaint}</p>
                      <p className="text-[10px] font-medium text-[#142B3C] mt-0.5">
                        Type: {normalizeAppointmentType(apt.appointmentType)} ·{' '}
                        {getAppointmentDisplayStatusLabel(apt)}
                      </p>
                    </div>
                    <div className="text-right font-mono shrink-0 tabular-nums">
                      <p className="font-semibold text-[#9B7B42]">{fmtDate(apt.date)}</p>
                      <p className="text-[#68747C]">{formatDisplayTime(apt.time)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_2px_10px_rgba(20,43,60,0.04)] overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-[#E5DFD3] px-5 py-3.5 bg-[#FAF8F3]/60">
              <div>
                <h3 className="font-display text-sm font-bold text-[#142B3C]">
                  Follow-up Reminders
                </h3>
                <p className="text-[11px] text-[#68747C]">Overdue &amp; due today</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('follow-ups')}
                className="text-xs font-semibold text-[#9B7B42] hover:text-[#142B3C] cursor-pointer"
              >
                Manage
              </button>
            </div>
            {metrics.urgentFollowUps.length === 0 ? (
              <p className="px-5 py-6 text-xs text-[#68747C]">
                No overdue or due-today follow-ups.
              </p>
            ) : (
              <div className="divide-y divide-[#EFECE4]">
                {metrics.urgentFollowUps.map((f) => {
                  const diff = diffDaysFromToday(f.followUpDate);
                  const isOverdue = diff !== null && diff < 0;
                  return (
                    <div
                      key={f.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#142B3C] truncate">
                          {f.patientName}
                        </p>
                        <p className="text-[11px] text-[#68747C] truncate">
                          {f.treatment || 'Follow-up'} ·{' '}
                          <span
                            className={
                              isOverdue
                                ? 'text-[#B94D4D] font-semibold'
                                : 'text-[#9A6E31] font-semibold'
                            }
                          >
                            {isOverdue ? `Overdue (${fmtDate(f.followUpDate)})` : 'Due Today'}
                          </span>
                        </p>
                      </div>
                      <PatientCommGroup
                        phone={f.patientPhone}
                        whatsappMessage={buildFollowUpReminderMessage({
                          clinic: dataset.settings,
                          patientName: f.patientName,
                          treatment: f.treatment,
                          followUpDate: f.followUpDate,
                          preferredTime: f.preferredTime,
                          doctorName: dataset.settings.ownerName,
                        })}
                        smsMessage={buildFollowUpSmsMessage({
                          clinic: dataset.settings,
                          patientName: f.patientName,
                          treatment: f.treatment,
                          followUpDate: f.followUpDate,
                          preferredTime: f.preferredTime,
                        })}
                        whatsappTooltip="Send follow-up reminder on WhatsApp"
                        callTooltip="Call patient"
                        smsTooltip="Send follow-up reminder SMS"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom 4 Live Activity Feeds */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_2px_10px_rgba(20,43,60,0.04)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] px-5 py-3.5 bg-[#FAF8F3]/60">
            <h3 className="font-display text-sm font-bold text-[#142B3C]">Recent Patients</h3>
            <button
              type="button"
              onClick={() => onNavigate('patients')}
              className="text-xs font-semibold text-[#9B7B42] hover:text-[#142B3C] cursor-pointer"
            >
              All Patients
            </button>
          </div>
          {metrics.recentPatients.length === 0 ? (
            <p className="px-5 py-6 text-xs text-[#68747C]">No patients registered yet.</p>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {metrics.recentPatients.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-[#FAF8F3] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#142B3C] truncate">
                      {p.name} <span className="font-mono text-[#68747C]">({p.id})</span>
                    </p>
                    <p className="text-[#68747C] truncate">
                      {p.age ? `${p.age} yrs` : ''} {p.gender} {p.phone ? `· ${p.phone}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onGeneratePrescription(p.id)}
                      className="df-btn-secondary min-h-[38px] sm:min-h-[32px] px-3 sm:px-2.5 py-1 text-xs sm:text-[11px]"
                    >
                      Rx
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPatientChart(p.id)}
                      className="df-btn-secondary min-h-[38px] sm:min-h-[32px] px-3 sm:px-2.5 py-1 text-xs sm:text-[11px]"
                    >
                      Chart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_2px_10px_rgba(20,43,60,0.04)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] px-5 py-3.5 bg-[#FAF8F3]/60">
            <h3 className="font-display text-sm font-bold text-[#142B3C]">Recent Treatments</h3>
            <button
              type="button"
              onClick={() => onNavigate('treatments')}
              className="text-xs font-semibold text-[#9B7B42] hover:text-[#142B3C] cursor-pointer"
            >
              All Treatments
            </button>
          </div>
          {metrics.recentTreatments.length === 0 ? (
            <p className="px-5 py-6 text-xs text-[#68747C]">No treatments recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {metrics.recentTreatments.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-[#FAF8F3] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#142B3C] truncate">
                      {t.treatmentName} {t.toothNumber ? `(#${t.toothNumber})` : ''}
                    </p>
                    <p className="text-[#68747C] truncate">
                      {t.patientName} · {fmtDate(t.treatmentDate)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#142B3C] shrink-0 tabular-nums">
                    {formatCurrency(t.totalCost, currency, locale)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_2px_10px_rgba(20,43,60,0.04)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] px-5 py-3.5 bg-[#FAF8F3]/60">
            <h3 className="font-display text-sm font-bold text-[#142B3C]">Recent Payments</h3>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-xs font-semibold text-[#9B7B42] hover:text-[#142B3C] cursor-pointer"
            >
              Billing Ledger
            </button>
          </div>
          {metrics.recentPayments.length === 0 ? (
            <p className="px-5 py-6 text-xs text-[#68747C]">No payments recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {metrics.recentPayments.map((pay) => (
                <div
                  key={pay.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-[#FAF8F3] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#142B3C] truncate">{pay.patientName}</p>
                    <p className="text-[#68747C] font-mono truncate">
                      {fmtDate(pay.paymentDate)} · {pay.paymentMode} · {pay.invoiceId}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-[#247A63] shrink-0 tabular-nums">
                    + {formatCurrency(pay.amount, currency, locale)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-[20px] border border-[#E5DFD3] bg-[#FFFEFB] shadow-[0_2px_10px_rgba(20,43,60,0.04)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5DFD3] px-5 py-3.5 bg-[#FAF8F3]/60">
            <h3 className="font-display text-sm font-bold text-[#142B3C]">Recent Invoices</h3>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-xs font-semibold text-[#9B7B42] hover:text-[#142B3C] cursor-pointer"
            >
              Manage Invoices
            </button>
          </div>
          {metrics.recentInvoices.length === 0 ? (
            <p className="px-5 py-6 text-xs text-[#68747C]">No invoices generated yet.</p>
          ) : (
            <div className="divide-y divide-[#EFECE4]">
              {metrics.recentInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs hover:bg-[#FAF8F3] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#142B3C] truncate">
                      {inv.patientName}{' '}
                      <span className="font-mono text-[#68747C]">
                        ({inv.invoiceNumber || inv.id})
                      </span>
                    </p>
                    <p className="text-[#68747C] truncate">{inv.treatmentName}</p>
                  </div>
                  <div className="text-right font-mono shrink-0 tabular-nums">
                    <p className="font-bold text-[#142B3C]">
                      {formatCurrency(inv.totalAmount, currency, locale)}
                    </p>
                    <p className={inv.balance > 0 ? 'text-[#9A6E31] font-semibold' : 'text-[#247A63] font-semibold'}>
                      {inv.balance > 0
                        ? `Due ${formatCurrency(inv.balance, currency, locale)}`
                        : 'Paid'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
