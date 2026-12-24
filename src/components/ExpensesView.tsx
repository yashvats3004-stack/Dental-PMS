import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Receipt, X } from 'lucide-react';
import { LoadMoreBar } from './LoadMoreBar';
import { VoiceInputField, VoiceLanguageToggle } from './VoiceInputButton';
import {
  formatCurrency,
  formatDisplayDate,
  generateId,
  generateRequestId,
  getTodayISO,
} from '../lib/utils';
import type { ClinicDataset, ExpenseCategory, ExpenseRecord } from '../types/pms';

interface ExpensesViewProps {
  dataset: ClinicDataset;
  onCreateExpense: (expense: ExpenseRecord, requestId: string) => Promise<void>;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Lab Payment',
  'Staff Salary',
  'Rent',
  'Materials',
  'Other Expenses',
];

export function ExpensesView({ dataset, onCreateExpense }: ExpensesViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'All' | ExpenseCategory>('All');
  const [visibleCount, setVisibleCount] = useState(40);

  const [expenseDate, setExpenseDate] = useState(getTodayISO());
  const [category, setCategory] = useState<ExpenseCategory>('Lab Payment');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const reqIdRef = useRef<string>(generateRequestId());

  const currency = dataset.settings.currencySymbol || '₹';
  const todayISO = getTodayISO();
  const monthPrefix = todayISO.slice(0, 7);

  const summary = useMemo(() => {
    const dailyTotal = dataset.expenses
      .filter((e) => e.expenseDate === todayISO)
      .reduce((s, e) => s + e.amount, 0);
    const monthlyTotal = dataset.expenses
      .filter((e) => e.expenseDate.startsWith(monthPrefix))
      .reduce((s, e) => s + e.amount, 0);
    const allTimeTotal = dataset.expenses.reduce((s, e) => s + e.amount, 0);
    return { dailyTotal, monthlyTotal, allTimeTotal };
  }, [dataset.expenses, todayISO, monthPrefix]);

  useEffect(() => {
    setVisibleCount(40);
  }, [categoryFilter]);

  const filtered = useMemo(() => {
    return [...dataset.expenses]
      .sort((a, b) => (b.expenseDate || '').localeCompare(a.expenseDate || ''))
      .filter((e) => (categoryFilter === 'All' ? true : e.category === categoryFilter));
  }, [dataset.expenses, categoryFilter]);

  const visibleExpenses = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || submittingRef.current) return;
    setError(null);
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      setError('Please enter a valid expense amount greater than 0.');
      return;
    }

    const record: ExpenseRecord = {
      id: generateId('EXP'),
      expenseDate: expenseDate || todayISO,
      category,
      amount: numAmt,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    submittingRef.current = true;
    setSaving(true);
    try {
      await onCreateExpense(record, reqIdRef.current);
      setAmount('');
      setNotes('');
      reqIdRef.current = generateRequestId();
      setShowAdd(false);
    } catch (err: any) {
      setError(err?.message || 'Could not save expense to Google Sheets.');
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Daily & Monthly Expense Totals */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5">
          <p className="text-xs font-medium text-[#68747C]">Today’s Expenses</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-[#172B3A] tabular-nums">
            {formatCurrency(summary.dailyTotal, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5">
          <p className="text-xs font-medium text-[#68747C]">This Month’s Expenses</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-[#B94D4D] tabular-nums">
            {formatCurrency(summary.monthlyTotal, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5">
          <p className="text-xs font-medium text-[#68747C]">Total Recorded Expenses</p>
          <p className="mt-1.5 text-2xl font-bold font-mono text-[#172B3A] tabular-nums">
            {formatCurrency(summary.allTimeTotal, currency)}
          </p>
        </div>
      </section>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F4F0E7] p-1">
          {(['All', ...EXPENSE_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[#FFFEFB] text-[#172B3A] shadow-xs'
                  : 'text-[#68747C] hover:text-[#172B3A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setShowAdd((v) => !v);
          }}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-4 py-2 text-sm font-semibold text-[#FFFEFB] hover:bg-[#203D50] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{showAdd ? 'Close Form' : 'Add Expense'}</span>
        </button>
      </div>

      {/* Add Expense Form */}
      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#EFECE4] pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#9B7B42]" />
              <h2 className="text-sm font-bold text-[#172B3A]">Record Clinic Expense</h2>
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
            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Expense Date <span className="text-[#B94D4D]">*</span>
              </label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Category <span className="text-[#B94D4D]">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-lg border border-[#DDD5C7] bg-[#FFFEFB] px-3 py-2 text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">
                Amount ({currency}) <span className="text-[#B94D4D]">*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1500"
                className="w-full rounded-lg border border-[#DDD5C7] px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4D58] mb-1">Notes</label>
              <VoiceInputField
                value={notes}
                onChangeValue={setNotes}
                label="Expense Notes"
              >
                {(ref) => (
                  <input
                    ref={ref}
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Dental lab bill, composite refill..."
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
              className="rounded-[14px] bg-[#142B3C] shadow-[0_4px_14px_rgba(20,43,60,0.16)] border border-[#E8D6B3]/25 px-5 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      )}

      {/* Expense Ledger */}
      <div className="rounded-xl border border-[#E5DFD3] bg-[#FFFEFB] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Receipt className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-[#253A4A]">No expenses recorded</p>
            <p className="mt-1 text-xs text-[#68747C]">
              Track lab payments, staff salaries, rent, and dental materials for accurate net
              collection reporting.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Expense Cards (< md) */}
            <div className="md:hidden divide-y divide-[#EFECE4]">
              {visibleExpenses.map((exp) => (
                <div key={exp.id} className="cv-auto p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#172B3A] truncate">{exp.category}</p>
                      <p className="text-xs font-mono text-[#68747C]">
                        {formatDisplayDate(exp.expenseDate)} · {exp.id}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#B94D4D] tabular-nums shrink-0">
                      {formatCurrency(exp.amount, currency)}
                    </span>
                  </div>
                  {exp.notes && <p className="text-xs text-[#68747C]">{exp.notes}</p>}
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5DFD3] bg-[#EFECE4] text-xs font-semibold text-[#68747C]">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Expense ID</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {visibleExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-[#EFECE4]">
                      <td className="px-4 py-3 font-mono text-xs text-[#68747C] whitespace-nowrap">
                        {formatDisplayDate(exp.expenseDate)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#68747C] whitespace-nowrap">
                        {exp.id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#172B3A] whitespace-nowrap">
                        {exp.category}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#68747C]">{exp.notes || '—'}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-[#B94D4D] tabular-nums whitespace-nowrap">
                        {formatCurrency(exp.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="p-3 border-t border-[#EFECE4]">
          <LoadMoreBar
            shownCount={visibleExpenses.length}
            totalCount={filtered.length}
            pageSize={40}
            itemLabel="expenses"
            onShowMore={() => setVisibleCount((c) => c + 40)}
            onShowAll={() => setVisibleCount(filtered.length)}
          />
        </div>
      </div>
    </div>
  );
}
