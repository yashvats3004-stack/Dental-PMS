import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  FileText,
  FolderOpen,
  Pill,
  Plus,
  Smile,
  Table2,
} from 'lucide-react';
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
  getGoogleDriveFolderUrl,
  getGoogleSheetUrl,
  getGreeting,
  getTodayISO,
} from '../lib/utils';
import type { ClinicDataset, NavSection } from '../types/pms';

interface DashboardViewProps {
  dataset: ClinicDataset;
  onNavigate: (section: NavSection) => void;
  onQuickBook: () => void;
  onOpenPatientChart: (patientId: string) => void;
  onGeneratePrescription: (patientId: string, appointmentId?: string) => void;
  onGenerateInvoice: (patientId: string, appointmentId?: string, treatmentId?: string) => void;
}

function getLastNMonthKeys(count: number): Array<{ key: string; label: string }> {
  const now = new Date();
  const out: Array<{ key: string; label: string }> = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short' });
    out.push({ key, label });
  }
  return out;
}

const LiveClockHeader = React.memo(function LiveClockHeader({
  ownerName,
  clinicName,
}: {
  ownerName: string;
  clinicName: string;
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const formattedDate = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const formattedTime = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-teal-700">
        {getGreeting()}, {ownerName}
      </p>
      <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
        {clinicName}
      </h2>
      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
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
  onGeneratePrescription,
  onGenerateInvoice,
}: DashboardViewProps) {
  const todayISO = getTodayISO();
  const currentMonthPrefix = todayISO.slice(0, 7);
  const currency = dataset.settings.currencySymbol || '₹';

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

    const todaysRevenue =
      Math.round(
        dataset.payments
          .filter((p) => (p.paymentDate || '').slice(0, 10) === todayISO)
          .reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100
      ) / 100;

    const monthlyRevenue =
      Math.round(
        dataset.payments
          .filter((p) => (p.paymentDate || '').startsWith(currentMonthPrefix))
          .reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100
      ) / 100;

    const paidByInvoice = new Map<string, number>();
    for (const pay of dataset.payments) {
      paidByInvoice.set(
        pay.invoiceId,
        Math.round(((paidByInvoice.get(pay.invoiceId) || 0) + (Number(pay.amount) || 0)) * 100) / 100
      );
    }

    let pendingInvoicesCount = 0;
    let partialInvoicesCount = 0;
    let paidInvoicesCount = 0;
    let outstandingBalance = 0;

    for (const inv of dataset.billing) {
      const paid = paidByInvoice.get(inv.id) || 0;
      const balance = Math.round(Math.max(0, (Number(inv.totalAmount) || 0) - paid) * 100) / 100;
      outstandingBalance = Math.round((outstandingBalance + balance) * 100) / 100;
      if (balance <= 0) paidInvoicesCount += 1;
      else if (paid > 0) partialInvoicesCount += 1;
      else pendingInvoicesCount += 1;
    }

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

    // Chart 1: Monthly Revenue (last 6 months)
    const monthBuckets = getLastNMonthKeys(6);
    const monthlyRevSeries = monthBuckets.map((m) => ({
      ...m,
      value: dataset.payments
        .filter((p) => p.paymentDate.startsWith(m.key))
        .reduce((s, p) => s + p.amount, 0),
    }));

    // Chart 2: Appointment Trends (last 7 days up to today)
    const apptTrendSeries = Array.from({ length: 7 }, (_, idx) => {
      const iso = addDaysISO(todayISO, idx - 6);
      const count = dataset.appointments.filter((a) => a.date === iso).length;
      const [, , d] = iso.split('-');
      return { iso, label: d, count };
    });

    // Chart 3: Treatment Distribution (top 5 from recorded Treatments + Appointment treatments)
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

    // Chart 4: New Patient Growth (last 6 months)
    const patientGrowthSeries = monthBuckets.map((m) => ({
      ...m,
      count: dataset.patients.filter((p) => (p.createdAt || '').startsWith(m.key)).length,
    }));

    // Recent Lists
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
  }, [dataset, todayISO, currentMonthPrefix]);

  const maxRev = Math.max(1, ...metrics.monthlyRevSeries.map((d) => d.value));
  const maxAppt = Math.max(1, ...metrics.apptTrendSeries.map((d) => d.count));
  const maxTreatment = Math.max(1, ...metrics.treatmentDist.map((d) => d.count));
  const maxGrowth = Math.max(1, ...metrics.patientGrowthSeries.map((d) => d.count));
  const totalInvoicesForDonut = Math.max(
    1,
    metrics.paidInvoicesCount + metrics.partialInvoicesCount + metrics.pendingInvoicesCount
  );

  return (
    <div className="space-y-6">
      {/* Clinic Hero Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <ClinicLogo
              logoDataUrl={dataset.settings.logoDataUrl}
              clinicName={dataset.settings.clinicName}
              size="lg"
            />
            <LiveClockHeader
              ownerName={dataset.settings.ownerName}
              clinicName={dataset.settings.clinicName}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onQuickBook}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Book Appointment</span>
            </button>
            <a
              href={getGoogleSheetUrl(dataset.settings.spreadsheetId)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Table2 className="h-3.5 w-3.5 text-emerald-700" />
              <span>Google Sheet</span>
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
            <a
              href={getGoogleDriveFolderUrl(dataset.settings.clinicFolderId)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <FolderOpen className="h-3.5 w-3.5 text-sky-700" />
              <span>Drive Folder</span>
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
          </div>
        </div>
      </section>

      {/* 9 Clickable Summary Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('patients')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Total Patients</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.totalPatients}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {metrics.newPatients} new · {metrics.totalPatients - metrics.newPatients} existing
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Today’s Appointments</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-teal-700 font-mono tabular-nums">
            {metrics.todaysAppointments.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {metrics.todaysAppointments.filter((a) => a.status === 'Checked In' || a.status === 'Waiting' || a.status === 'In Progress').length} active chairside
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Upcoming Appointments</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.upcomingAppointments.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Scheduled future visits</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Completed Visits</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-emerald-700 font-mono tabular-nums">
            {metrics.completedAppointments.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Finished appointments</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Cancelled / No Show</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-rose-700 font-mono tabular-nums">
            {metrics.cancelledAppointments.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Missed or cancelled</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Today’s Revenue</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold text-teal-700 font-mono tabular-nums">
            {formatCurrency(metrics.todaysRevenue, currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Collected today</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Monthly Revenue</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatCurrency(metrics.monthlyRevenue, currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Current calendar month</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Pending Payments</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {metrics.invoicesWithPendingBalance}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Unsettled invoices</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="col-span-2 sm:col-span-1 xl:col-span-2 text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-teal-300 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">Outstanding Balance</p>
            <p
              className={`mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums ${
                metrics.outstandingBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {formatCurrency(metrics.outstandingBalance, currency)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Total receivable across all patients</p>
          </div>
          <ArrowRight className="h-4 w-4 text-teal-700 shrink-0" />
        </button>
      </section>

      {/* 5 Real-Data Analytics Charts */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* Chart 1: Monthly Revenue */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Monthly Revenue</h3>
              <p className="text-[11px] text-slate-500">Last 6 months collected</p>
            </div>
            <span className="font-mono text-xs font-semibold text-teal-700">
              {formatCurrency(metrics.monthlyRevenue, currency)}
            </span>
          </div>
          <div className="h-36 flex items-end gap-2 pt-4">
            {metrics.monthlyRevSeries.map((pt) => {
              const pct = Math.max(4, Math.round((pt.value / maxRev) * 100));
              return (
                <div key={pt.key} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                    {pt.value > 0 ? Math.round(pt.value / 1000) + 'k' : '0'}
                  </span>
                  <div className="w-full max-w-[32px] bg-slate-100 rounded-t-md h-24 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-teal-600 rounded-t-md transition-all"
                      style={{ height: `${pt.value > 0 ? pct : 3}%` }}
                      title={`${pt.label}: ${formatCurrency(pt.value, currency)}`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-600">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Appointment Trends (7 Days) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Appointment Trends</h3>
              <p className="text-[11px] text-slate-500">Daily bookings (last 7 days)</p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-700">
              {dataset.appointments.length} total
            </span>
          </div>
          <svg viewBox="0 0 280 110" className="w-full h-36 overflow-visible">
            <line x1="8" y1="85" x2="272" y2="85" stroke="#e2e8f0" strokeWidth="1" />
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
                    stroke="#0d9488"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={poly}
                  />
                  {pts.map((p) => (
                    <g key={p.iso}>
                      <circle cx={p.x} cy={p.y} r="4" fill="#0d9488" />
                      <text
                        x={p.x}
                        y={p.y - 8}
                        textAnchor="middle"
                        fontSize="9"
                        fill="#334155"
                        fontFamily="monospace"
                      >
                        {p.count}
                      </text>
                      <text
                        x={p.x}
                        y="102"
                        textAnchor="middle"
                        fontSize="9"
                        fill="#64748b"
                      >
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
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Payment Status</h3>
            <p className="text-[11px] text-slate-500">Live invoice settlement ratio</p>
          </div>
          {dataset.billing.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-400">
              No invoices created yet.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 pt-2">
              <div
                className="h-24 w-24 sm:h-28 sm:w-28 rounded-full shrink-0 relative mx-auto sm:mx-0"
                style={{
                  background: `conic-gradient(#059669 0deg ${Math.round(
                    (metrics.paidInvoicesCount / totalInvoicesForDonut) * 360
                  )}deg, #d97706 ${Math.round(
                    (metrics.paidInvoicesCount / totalInvoicesForDonut) * 360
                  )}deg ${Math.round(
                    ((metrics.paidInvoicesCount + metrics.partialInvoicesCount) /
                      totalInvoicesForDonut) *
                      360
                  )}deg, #e11d48 ${Math.round(
                    ((metrics.paidInvoicesCount + metrics.partialInvoicesCount) /
                      totalInvoicesForDonut) *
                      360
                  )}deg 360deg)`,
                }}
              >
                <div className="absolute inset-4 rounded-full bg-white flex flex-col items-center justify-center">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {dataset.billing.length}
                  </span>
                  <span className="text-[10px] text-slate-500">Invoices</span>
                </div>
              </div>
              <div className="space-y-2 text-xs flex-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                    Paid
                  </span>
                  <strong className="font-mono">{metrics.paidInvoicesCount}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                    Partial
                  </span>
                  <strong className="font-mono">{metrics.partialInvoicesCount}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                    Pending
                  </span>
                  <strong className="font-mono">{metrics.pendingInvoicesCount}</strong>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chart 4: Treatment Distribution */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 md:col-span-1 xl:col-span-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Treatment Distribution</h3>
            <p className="text-[11px] text-slate-500">Top procedures across your clinic</p>
          </div>
          {metrics.treatmentDist.length === 0 ? (
            <div className="h-28 flex items-center justify-center text-xs text-slate-400">
              Record treatments or book procedures to see treatment mix.
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {metrics.treatmentDist.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 truncate">{item.name}</span>
                    <span className="font-mono font-semibold text-slate-700 tabular-nums">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600"
                      style={{ width: `${Math.max(8, Math.round((item.count / maxTreatment) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chart 5: New Patient Growth */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">New Patient Growth</h3>
              <p className="text-[11px] text-slate-500">Registrations over last 6 months</p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-700">
              {metrics.totalPatients} total
            </span>
          </div>
          <div className="h-28 flex items-end gap-2 pt-2">
            {metrics.patientGrowthSeries.map((pt) => {
              const pct = Math.max(5, Math.round((pt.count / maxGrowth) * 100));
              return (
                <div key={pt.key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <span className="font-mono text-[10px] text-slate-600">{pt.count}</span>
                  <div className="w-full max-w-[28px] bg-slate-100 rounded-t-md h-16 flex items-end overflow-hidden">
                    <div
                      className="w-full bg-sky-600 rounded-t-md"
                      style={{ height: `${pt.count > 0 ? pct : 4}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-600">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Schedule + Upcoming + Urgent Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Section 1: Today's Appointment Schedule */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Today’s Appointment Schedule</h3>
              <p className="text-xs text-slate-500">{formatDisplayDate(todayISO)}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onQuickBook}
                className="inline-flex items-center gap-1 min-h-[34px] rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1.5"
              >
                View all
              </button>
            </div>
          </div>

          {metrics.todaysAppointments.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Calendar className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                No appointments scheduled for today
              </p>
              <button
                type="button"
                onClick={onQuickBook}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Book Appointment
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.todaysAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="px-5 py-3.5 space-y-2.5 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono text-xs font-bold text-teal-700 tabular-nums">
                          {formatDisplayTime(apt.time)}
                        </span>
                        <span className="font-semibold text-slate-900 truncate">
                          {apt.patientName}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">· {apt.status}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {apt.chiefComplaint}
                        {apt.purpose ? ` · ${apt.purpose}` : ''}
                        {apt.totalCharges > 0
                          ? ` · ${formatCurrency(apt.totalCharges, currency)}`
                          : ''}
                      </p>
                    </div>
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
                    <button
                      type="button"
                      onClick={() => onGeneratePrescription(apt.patientId, apt.id)}
                      className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pill className="h-3.5 w-3.5 text-teal-600" />
                      Rx
                    </button>
                    <button
                      type="button"
                      onClick={() => onGenerateInvoice(apt.patientId, apt.id)}
                      className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileText className="h-3.5 w-3.5 text-teal-600" />
                      Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPatientChart(apt.patientId)}
                      className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Smile className="h-3.5 w-3.5 text-teal-600" />
                      Chart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 2 & 7: Upcoming Appointments + Follow-up Reminders */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Upcoming Appointments</h3>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                View all
              </button>
            </div>
            {metrics.upcomingAppointments.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-500">
                No upcoming future appointments scheduled.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {metrics.upcomingAppointments.slice(0, 4).map((apt) => (
                  <div
                    key={apt.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{apt.patientName}</p>
                      <p className="text-slate-600 truncate">{apt.purpose || apt.chiefComplaint}</p>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <p className="font-semibold text-teal-700">{formatDisplayDate(apt.date)}</p>
                      <p className="text-slate-500">{formatDisplayTime(apt.time)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Follow-up Reminders</h3>
                <p className="text-[11px] text-slate-500">Overdue & due today</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('follow-ups')}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800"
              >
                Manage
              </button>
            </div>
            {metrics.urgentFollowUps.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-500">
                No overdue or due-today follow-ups.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {metrics.urgentFollowUps.map((f) => {
                  const diff = diffDaysFromToday(f.followUpDate);
                  const isOverdue = diff !== null && diff < 0;
                  return (
                    <div
                      key={f.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {f.patientName}
                        </p>
                        <p className="text-[11px] text-slate-600 truncate">
                          {f.treatment || 'Follow-up'} ·{' '}
                          <span className={isOverdue ? 'text-rose-700 font-semibold' : 'text-amber-700 font-semibold'}>
                            {isOverdue ? `Overdue (${formatDisplayDate(f.followUpDate)})` : 'Due Today'}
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

      {/* Bottom 4 Live Feed Sections: Recent Patients, Recent Treatments, Recent Payments, Recent Invoices */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Recent Patients */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">Recent Patients</h3>
            <button
              type="button"
              onClick={() => onNavigate('patients')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              All Patients
            </button>
          </div>
          {metrics.recentPatients.length === 0 ? (
            <p className="px-5 py-6 text-xs text-slate-500">No patients registered yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.recentPatients.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {p.name} <span className="font-mono text-slate-400">({p.id})</span>
                    </p>
                    <p className="text-slate-500">
                      {p.age ? `${p.age} yrs` : ''} {p.gender} {p.phone ? `· ${p.phone}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onGeneratePrescription(p.id)}
                      className="min-h-[36px] rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Rx
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPatientChart(p.id)}
                      className="min-h-[36px] rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Chart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Treatments */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">Recent Treatments</h3>
            <button
              type="button"
              onClick={() => onNavigate('treatments')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              All Treatments
            </button>
          </div>
          {metrics.recentTreatments.length === 0 ? (
            <p className="px-5 py-6 text-xs text-slate-500">No treatments recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.recentTreatments.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {t.treatmentName} {t.toothNumber ? `(#${t.toothNumber})` : ''}
                    </p>
                    <p className="text-slate-500 truncate">
                      {t.patientName} · {formatDisplayDate(t.treatmentDate)}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-slate-900 shrink-0 tabular-nums">
                    {formatCurrency(t.totalCost, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Payments */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">Recent Payments</h3>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Billing Ledger
            </button>
          </div>
          {metrics.recentPayments.length === 0 ? (
            <p className="px-5 py-6 text-xs text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.recentPayments.map((pay) => (
                <div key={pay.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{pay.patientName}</p>
                    <p className="text-slate-500 font-mono">
                      {formatDisplayDate(pay.paymentDate)} · {pay.paymentMode} · {pay.invoiceId}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-700 shrink-0 tabular-nums">
                    + {formatCurrency(pay.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Invoices */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">Recent Invoices</h3>
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Manage Invoices
            </button>
          </div>
          {metrics.recentInvoices.length === 0 ? (
            <p className="px-5 py-6 text-xs text-slate-500">No invoices generated yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.recentInvoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {inv.patientName}{' '}
                      <span className="font-mono text-slate-400">
                        ({inv.invoiceNumber || inv.id})
                      </span>
                    </p>
                    <p className="text-slate-500 truncate">{inv.treatmentName}</p>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <p className="font-bold text-slate-900 tabular-nums">
                      {formatCurrency(inv.totalAmount, currency)}
                    </p>
                    <p className={inv.balance > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                      {inv.balance > 0 ? `Due ${formatCurrency(inv.balance, currency)}` : 'Paid'}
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
