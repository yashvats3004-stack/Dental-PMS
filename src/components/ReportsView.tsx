import React, { useMemo, useState } from 'react';
import { addDaysISO, formatCurrency, getTodayISO } from '../lib/utils';
import type { ClinicDataset } from '../types/pms';

interface ReportsViewProps {
  dataset: ClinicDataset;
}

type RangePreset = 'today' | '7d' | 'month' | '30d' | 'year' | 'all' | 'custom';

export function ReportsView({ dataset }: ReportsViewProps) {
  const todayISO = getTodayISO();
  const monthStartISO = `${todayISO.slice(0, 7)}-01`;
  const yearStartISO = `${todayISO.slice(0, 4)}-01-01`;

  const [preset, setPreset] = useState<RangePreset>('month');
  const [startDate, setStartDate] = useState(monthStartISO);
  const [endDate, setEndDate] = useState(todayISO);

  const currency = dataset.settings.currencySymbol || '₹';

  const applyPreset = (p: RangePreset) => {
    setPreset(p);
    if (p === 'today') {
      setStartDate(todayISO);
      setEndDate(todayISO);
    } else if (p === '7d') {
      setStartDate(addDaysISO(todayISO, -6));
      setEndDate(todayISO);
    } else if (p === 'month') {
      setStartDate(monthStartISO);
      setEndDate(todayISO);
    } else if (p === '30d') {
      setStartDate(addDaysISO(todayISO, -29));
      setEndDate(todayISO);
    } else if (p === 'year') {
      setStartDate(yearStartISO);
      setEndDate(todayISO);
    } else if (p === 'all') {
      setStartDate('');
      setEndDate('');
    }
  };

  const inRange = (dateStr: string) => {
    if (!dateStr) return preset === 'all';
    const iso = dateStr.slice(0, 10);
    if (startDate && iso < startDate) return false;
    if (endDate && iso > endDate) return false;
    return true;
  };

  const report = useMemo(() => {
    const monthPrefix = todayISO.slice(0, 7);

    const dailyCollection =
      Math.round(
        dataset.payments
          .filter((p) => (p.paymentDate || '').slice(0, 10) === todayISO)
          .reduce((s, p) => s + (Number(p.amount) || 0), 0) * 100
      ) / 100;

    const monthlyCollection =
      Math.round(
        dataset.payments
          .filter((p) => (p.paymentDate || '').startsWith(monthPrefix))
          .reduce((s, p) => s + (Number(p.amount) || 0), 0) * 100
      ) / 100;

    const rangePayments = dataset.payments.filter((p) => inRange(p.paymentDate));
    const rangeCollection =
      Math.round(rangePayments.reduce((s, p) => s + (Number(p.amount) || 0), 0) * 100) / 100;

    const rangeInvoices = dataset.billing.filter((b) => inRange(b.billingDate));
    const totalBilled =
      Math.round(rangeInvoices.reduce((s, b) => s + (Number(b.totalAmount) || 0), 0) * 100) / 100;

    const paidByInvoice = new Map<string, number>();
    for (const p of dataset.payments) {
      paidByInvoice.set(
        p.invoiceId,
        Math.round(((paidByInvoice.get(p.invoiceId) || 0) + (Number(p.amount) || 0)) * 100) / 100
      );
    }
    const pendingPayments =
      Math.round(
        rangeInvoices.reduce((s, inv) => {
          const paid = paidByInvoice.get(inv.id) || 0;
          return s + Math.max(0, (Number(inv.totalAmount) || 0) - paid);
        }, 0) * 100
      ) / 100;

    const rangeExpenses = dataset.expenses.filter((e) => inRange(e.expenseDate));
    const totalExpenses =
      Math.round(rangeExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0) * 100) / 100;
    const netCollection = Math.round((rangeCollection - totalExpenses) * 100) / 100;

    const rangePatients = dataset.patients.filter((p) => inRange(p.createdAt));
    const newPatients = rangePatients.filter((p) => p.patientType === 'New').length;
    const existingPatients = rangePatients.filter((p) => p.patientType === 'Existing').length;

    // Treatment-wise revenue (from Billing + Treatments in range)
    const treatmentRevMap = new Map<string, { revenue: number; count: number }>();
    for (const inv of rangeInvoices) {
      const label = inv.treatmentName.trim() || 'General Dental Care';
      const curr = treatmentRevMap.get(label) || { revenue: 0, count: 0 };
      curr.revenue += inv.totalAmount;
      curr.count += 1;
      treatmentRevMap.set(label, curr);
    }
    const treatmentRevenue = Array.from(treatmentRevMap.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.revenue - a.revenue);

    // Expense breakdown by category
    const expenseCatMap = new Map<string, number>();
    for (const exp of rangeExpenses) {
      expenseCatMap.set(exp.category, (expenseCatMap.get(exp.category) || 0) + exp.amount);
    }
    const expenseCategories = Array.from(expenseCatMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    // Payment mode breakdown
    const paymentModeMap = new Map<string, number>();
    for (const p of rangePayments) {
      paymentModeMap.set(p.paymentMode, (paymentModeMap.get(p.paymentMode) || 0) + p.amount);
    }
    const paymentModes = Array.from(paymentModeMap.entries())
      .map(([mode, amount]) => ({ mode, amount }))
      .sort((a, b) => b.amount - a.amount);

    return {
      dailyCollection,
      monthlyCollection,
      rangeCollection,
      totalBilled,
      pendingPayments,
      totalExpenses,
      netCollection,
      patientCount: rangePatients.length,
      newPatients,
      existingPatients,
      treatmentRevenue,
      expenseCategories,
      paymentModes,
    };
  }, [dataset, startDate, endDate, preset, todayISO]);

  const maxTreatmentRev = report.treatmentRevenue[0]?.revenue || 1;

  return (
    <div className="space-y-6">
      {/* Date Range Filter */}
      <section className="rounded-xl border border-white/[0.08] bg-[#171C22] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#1D242C] p-1">
          {(
            [
              ['today', 'Today'],
              ['7d', 'Last 7d'],
              ['month', 'This Month'],
              ['30d', 'Last 30d'],
              ['year', 'This Year'],
              ['all', 'All Time'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => applyPreset(val)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                preset === val
                  ? 'bg-[#171C22] text-[#F5F5F2] shadow-xs'
                  : 'text-[#A6ADB7] hover:text-[#F5F5F2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="text-[#8E96A4] font-medium">From</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setPreset('custom');
              setStartDate(e.target.value);
            }}
            className="rounded-lg border border-white/[0.08] px-2.5 py-1.5 font-mono text-[#E4E7EC]"
          />
          <label className="text-[#8E96A4] font-medium">To</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setPreset('custom');
              setEndDate(e.target.value);
            }}
            className="rounded-lg border border-white/[0.08] px-2.5 py-1.5 font-mono text-[#E4E7EC]"
          />
        </div>
      </section>

      {/* Core Financial Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5">
          <p className="text-xs font-medium text-[#8E96A4]">Daily Collection (Today)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-[#D6B46A] tabular-nums">
            {formatCurrency(report.dailyCollection, currency)}
          </p>
          <p className="mt-1 text-xs text-[#8E96A4] tabular-nums">
            Monthly: {formatCurrency(report.monthlyCollection, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5">
          <p className="text-xs font-medium text-[#8E96A4]">Total Billed (Selected Range)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-[#F5F5F2] tabular-nums">
            {formatCurrency(report.totalBilled, currency)}
          </p>
          <p className="mt-1 text-xs text-[#E6AE52] font-medium tabular-nums">
            Pending: {formatCurrency(report.pendingPayments, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5">
          <p className="text-xs font-medium text-[#8E96A4]">Total Expenses (Selected Range)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-[#E36B6B] tabular-nums">
            {formatCurrency(report.totalExpenses, currency)}
          </p>
          <p className="mt-1 text-xs text-[#8E96A4] tabular-nums">
            Collected: {formatCurrency(report.rangeCollection, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5">
          <p className="text-xs font-medium text-[#8E96A4]">Net Collection After Expenses</p>
          <p
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              report.netCollection >= 0 ? 'text-[#42B883]' : 'text-[#E36B6B]'
            }`}
          >
            {formatCurrency(report.netCollection, currency)}
          </p>
          <p className="mt-1 text-xs text-[#8E96A4] tabular-nums">
            Patients in range: {report.patientCount} ({report.newPatients} new ·{' '}
            {report.existingPatients} existing)
          </p>
        </div>
      </section>

      {/* Treatment-wise Revenue + Breakdown Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#171C22] p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#F5F5F2]">Treatment-wise Revenue</h2>
              <p className="text-xs text-[#8E96A4]">Billed amount grouped by treatment name</p>
            </div>
            <span className="font-mono text-xs text-[#8E96A4] tabular-nums">
              {report.treatmentRevenue.length} categories
            </span>
          </div>

          {report.treatmentRevenue.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#8E96A4]">
              No billed treatments in the selected date range.
            </p>
          ) : (
            <div className="space-y-3.5">
              {report.treatmentRevenue.map((item) => {
                const pct = Math.max(4, Math.round((item.revenue / maxTreatmentRev) * 100));
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#E4E7EC] truncate">{item.name}</span>
                      <span className="font-mono font-semibold text-[#F5F5F2] tabular-nums shrink-0">
                        {formatCurrency(item.revenue, currency)}{' '}
                        <span className="font-normal text-[#8E96A4]">({item.count})</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#1D242C] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#B08F4B] to-[#E8CC8D]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="lg:col-span-5 space-y-5">
          {/* Patient Mix */}
          <section className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5">
            <h3 className="text-sm font-bold text-[#F5F5F2] mb-3">
              Patient Count — New vs Existing
            </h3>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-[#12161B] p-3">
                <p className="text-[11px] text-[#8E96A4]">Total</p>
                <p className="mt-1 text-xl font-bold font-mono text-[#F5F5F2] tabular-nums">
                  {report.patientCount}
                </p>
              </div>
              <div className="rounded-lg bg-[#D6B46A]/10 p-3">
                <p className="text-[11px] text-[#E8CC8D]">New</p>
                <p className="mt-1 text-xl font-bold font-mono text-[#E8CC8D] tabular-nums">
                  {report.newPatients}
                </p>
              </div>
              <div className="rounded-lg bg-[#38A8A0]/12 p-3">
                <p className="text-[11px] text-[#7CE0D8]">Existing</p>
                <p className="mt-1 text-xl font-bold font-mono text-[#7CE0D8] tabular-nums">
                  {report.existingPatients}
                </p>
              </div>
            </div>
          </section>

          {/* Payment Modes */}
          <section className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5">
            <h3 className="text-sm font-bold text-[#F5F5F2] mb-3">Collections by Payment Mode</h3>
            {report.paymentModes.length === 0 ? (
              <p className="text-xs text-[#8E96A4]">No payments collected in this range.</p>
            ) : (
              <div className="divide-y divide-white/[0.06] text-xs">
                {report.paymentModes.map((pm) => (
                  <div key={pm.mode} className="flex justify-between py-2">
                    <span className="font-medium text-[#C7CDD6]">{pm.mode}</span>
                    <span className="font-mono font-semibold text-[#42B883] tabular-nums">
                      {formatCurrency(pm.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Expenses by Category */}
          <section className="rounded-xl border border-white/[0.08] bg-[#171C22] p-5">
            <h3 className="text-sm font-bold text-[#F5F5F2] mb-3">Expenses by Category</h3>
            {report.expenseCategories.length === 0 ? (
              <p className="text-xs text-[#8E96A4]">No expenses recorded in this range.</p>
            ) : (
              <div className="divide-y divide-white/[0.06] text-xs">
                {report.expenseCategories.map((ec) => (
                  <div key={ec.category} className="flex justify-between py-2">
                    <span className="font-medium text-[#C7CDD6]">{ec.category}</span>
                    <span className="font-mono font-semibold text-[#E36B6B] tabular-nums">
                      {formatCurrency(ec.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
