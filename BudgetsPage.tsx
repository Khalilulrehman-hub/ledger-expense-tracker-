import { Trash2 } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { FormEvent, useState } from 'react';
import {
  BudgetProgressItem,
  CURRENCY_SYMBOLS,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  formatMoney,
  formatMonthLabel,
} from '../types';
import { PlotlyChart } from './PlotlyChart';

interface BudgetsPageProps {
  month: string;
  budgets: BudgetProgressItem[];
  currency: CurrencyCode;
  onSaveBudget: (payload: { category: string; month: string; monthlyLimit: number }) => Promise<void>;
  onDeleteBudget: (id: number) => Promise<void>;
}

export function BudgetsPage({
  month,
  budgets,
  currency,
  onSaveBudget,
  onDeleteBudget,
}: BudgetsPageProps) {
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[1]);
  const [limit, setLimit] = useState('450');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const symbol = CURRENCY_SYMBOLS[currency];

  const totalBudgeted = budgets.reduce((sum, b) => sum + b.monthlyLimit, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);
  const totalRemaining = totalBudgeted - totalSpent;

  const ordered = [...budgets].sort((a, b) => a.pctUsed - b.pctUsed);
  const comparisonData: Data[] = [
    {
      type: 'bar',
      orientation: 'h',
      name: 'Monthly Limit',
      y: ordered.map((b) => b.category),
      x: ordered.map((b) => b.monthlyLimit),
      marker: { color: '#CBD5E1' },
      hovertemplate: `<b>%{y}</b><br>Limit: ${symbol}%{x:,.2f}<extra></extra>`,
    },
    {
      type: 'bar',
      orientation: 'h',
      name: 'Actual Spent',
      y: ordered.map((b) => b.category),
      x: ordered.map((b) => b.spent),
      marker: {
        color: ordered.map((b) =>
          b.status === 'Over Budget' ? '#DC2626' : b.status === 'Approaching' ? '#D97706' : '#0F766E'
        ),
      },
      hovertemplate: `<b>%{y}</b><br>Spent: ${symbol}%{x:,.2f}<extra></extra>`,
    },
  ];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const val = Number(limit);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Budget limit must be greater than zero.');
      return;
    }
    setSaving(true);
    try {
      await onSaveBudget({ category, month, monthlyLimit: val });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save budget.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Total Monthly Budget</span>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatMoney(totalBudgeted, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{formatMonthLabel(month)}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Spent Against Budgets</span>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatMoney(totalSpent, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalBudgeted > 0 ? `${((totalSpent / totalBudgeted) * 100).toFixed(1)}% of total allocation` : 'No limits set'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Remaining Headroom</span>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              totalRemaining >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatMoney(totalRemaining, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalRemaining >= 0 ? 'Within overall monthly cap' : 'Exceeded combined budget'}
          </p>
        </div>
      </section>

      {/* Budget Planner Form + Plotly Chart */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-base font-bold text-slate-900">Set Category Limit</h2>
          <p className="mt-1 text-xs text-slate-500">
            Create or update a monthly spending cap for {formatMonthLabel(month)}.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Expense Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">
                Monthly Limit ({symbol})
              </span>
              <input
                type="number"
                required
                min="1"
                step="10"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </label>

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Budget Limit'}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="mb-2">
            <h2 className="text-base font-bold text-slate-900">Budget vs. Actual Spend</h2>
            <p className="text-xs text-slate-500">Comparing configured category caps against recorded expenses</p>
          </div>
          {budgets.length > 0 ? (
            <PlotlyChart
              data={comparisonData}
              height={Math.max(280, budgets.length * 42)}
              layout={{
                barmode: 'overlay',
                xaxis: { tickprefix: symbol, gridcolor: '#E2E8F0' },
                yaxis: { automargin: true },
                legend: { orientation: 'h', y: 1.12, x: 1, xanchor: 'right' },
                margin: { l: 130, r: 16, t: 32, b: 36 },
              }}
            />
          ) : (
            <div className="flex h-[280px] items-center justify-center text-sm text-slate-500">
              No category budgets set for {formatMonthLabel(month)} yet.
            </div>
          )}
        </div>
      </section>

      {/* Budget Breakdown Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Category Allocations</h2>
        </div>
        {budgets.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            Add your first category budget on the left to start tracking monthly limits.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3 text-right">Limit</th>
                  <th className="px-5 py-3 text-right">Spent</th>
                  <th className="px-5 py-3 text-right">Remaining</th>
                  <th className="px-5 py-3">Progress</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {budgets.map((item) => {
                  const pctClamped = Math.min(item.pctUsed, 100);
                  const barColor =
                    item.status === 'Over Budget'
                      ? 'bg-red-600'
                      : item.status === 'Approaching'
                        ? 'bg-amber-600'
                        : 'bg-teal-700';
                  const statusColor =
                    item.status === 'Over Budget'
                      ? 'text-red-700'
                      : item.status === 'Approaching'
                        ? 'text-amber-700'
                        : 'text-emerald-700';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3 font-medium text-slate-900">{item.category}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatMoney(item.monthlyLimit, currency)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-900">
                        {formatMoney(item.spent, currency)}
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-mono tabular-nums ${
                          item.remaining >= 0 ? 'text-slate-700' : 'text-red-700'
                        }`}
                      >
                        {formatMoney(item.remaining, currency)}
                      </td>
                      <td className="min-w-[160px] px-5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div className={`h-full ${barColor}`} style={{ width: `${pctClamped}%` }} />
                          </div>
                          <span className="w-11 text-right font-mono text-xs tabular-nums text-slate-500">
                            {item.pctUsed.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className={`whitespace-nowrap px-5 py-3 text-xs font-semibold ${statusColor}`}>
                        {item.status}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteBudget(item.id)}
                          className="rounded p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                          aria-label={`Remove ${item.category} budget`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
