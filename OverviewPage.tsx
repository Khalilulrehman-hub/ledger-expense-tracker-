import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import {
  CATEGORY_COLORS,
  CURRENCY_SYMBOLS,
  CurrencyCode,
  DashboardPayload,
  NavSection,
  formatMoney,
  formatMonthLabel,
} from '../types';
import { PlotlyChart } from './PlotlyChart';

interface OverviewPageProps {
  data: DashboardPayload;
  currency: CurrencyCode;
  onNavigate: (section: NavSection) => void;
  onOpenNewTransaction: () => void;
}

function pctDelta(current: number, previous: number | undefined): number | null {
  if (previous === undefined || previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export function OverviewPage({
  data,
  currency,
  onNavigate,
  onOpenNewTransaction,
}: OverviewPageProps) {
  const { summary, previousMonthSummary, categoryBreakdown, budgetsProgress, recentTransactions } = data;
  const symbol = CURRENCY_SYMBOLS[currency];

  const incomeDelta = pctDelta(summary.totalIncome, previousMonthSummary?.totalIncome);
  const expenseDelta = pctDelta(summary.totalExpenses, previousMonthSummary?.totalExpenses);
  const netDelta = pctDelta(summary.netBalance, previousMonthSummary?.netBalance);

  const totalCatExpense = categoryBreakdown.reduce((acc, item) => acc + item.amount, 0);
  const donutData: Data[] = [
    {
      type: 'pie',
      labels: categoryBreakdown.map((c) => c.category),
      values: categoryBreakdown.map((c) => c.amount),
      hole: 0.6,
      marker: {
        colors: categoryBreakdown.map((c) => CATEGORY_COLORS[c.category] ?? '#64748B'),
        line: { color: '#FFFFFF', width: 2 },
      },
      textinfo: 'percent',
      textposition: 'inside',
      hovertemplate: `<b>%{label}</b><br>${symbol}%{value:,.2f} (%{percent})<extra></extra>`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 4-column Summary KPI Grid */}
      <section aria-label="Financial summary cards" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Income</span>
            {incomeDelta !== null && (
              <span
                className={`inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums ${
                  incomeDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {incomeDelta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {Math.abs(incomeDelta)}% vs prev
              </span>
            )}
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            {formatMoney(summary.totalIncome, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{formatMonthLabel(data.activeMonth)}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Expenses</span>
            {expenseDelta !== null && (
              <span
                className={`inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums ${
                  expenseDelta <= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {expenseDelta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {Math.abs(expenseDelta)}% vs prev
              </span>
            )}
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            {formatMoney(summary.totalExpenses, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {categoryBreakdown.length} active expense {categoryBreakdown.length === 1 ? 'category' : 'categories'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Net Balance</span>
            {netDelta !== null && (
              <span
                className={`inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums ${
                  netDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {netDelta >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {Math.abs(netDelta)}% vs prev
              </span>
            )}
          </div>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              summary.netBalance >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatMoney(summary.netBalance, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.netBalance >= 0 ? 'Surplus retained' : 'Net deficit'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Savings Rate</span>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {summary.transactionCount} entries
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
            {summary.savingsRate.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.savingsRate >= 20 ? 'Above 20% benchmark' : 'Target 20% of income'}
          </p>
        </div>
      </section>

      {/* Expense Breakdown & Budget Watchlist */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-2">
            <h2 className="text-base font-bold text-slate-900">Expense Breakdown</h2>
            <p className="text-xs text-slate-500">Share of spending for {formatMonthLabel(data.activeMonth)}</p>
          </div>
          {categoryBreakdown.length > 0 ? (
            <PlotlyChart
              data={donutData}
              height={320}
              layout={{
                showlegend: true,
                legend: { orientation: 'v', x: 1.02, y: 0.5, font: { size: 11 } },
                margin: { l: 12, r: 12, t: 16, b: 16 },
                annotations: [
                  {
                    text: `<b>${formatMoney(totalCatExpense, currency)}</b><br><span style="font-size:11px;color:#64748B">Expenses</span>`,
                    x: 0.5,
                    y: 0.5,
                    showarrow: false,
                    font: { size: 14, color: '#0F172A' },
                  },
                ],
              }}
            />
          ) : (
            <div className="flex h-[320px] items-center justify-center text-sm text-slate-500">
              No expense records in this period.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Budget Watchlist</h2>
              <p className="text-xs text-slate-500">{formatMonthLabel(data.budgetTargetMonth)}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {budgetsProgress.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No category budgets configured for {formatMonthLabel(data.budgetTargetMonth)}.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {budgetsProgress.slice(0, 5).map((item) => {
                const barWidth = Math.min(item.pctUsed, 100);
                const barColor =
                  item.status === 'Over Budget'
                    ? 'bg-red-600'
                    : item.status === 'Approaching'
                      ? 'bg-amber-600'
                      : 'bg-teal-700';
                const statusTextColor =
                  item.status === 'Over Budget'
                    ? 'text-red-700'
                    : item.status === 'Approaching'
                      ? 'text-amber-700'
                      : 'text-emerald-700';

                return (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-900">{item.category}</span>
                      <span className="font-mono text-xs tabular-nums text-slate-600">
                        {formatMoney(item.spent, currency)} / {formatMoney(item.monthlyLimit, currency)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full ${barColor}`} style={{ width: `${barWidth}%` }} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className={`font-medium ${statusTextColor}`}>{item.status}</span>
                      <span className="font-mono tabular-nums text-slate-500">{item.pctUsed.toFixed(0)}% used</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Recent Transactions Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Transactions</h2>
              <p className="text-xs text-slate-500">Latest activity in {formatMonthLabel(data.activeMonth)}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              View Ledger
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm text-slate-500">No transactions recorded for this period.</p>
              <button
                type="button"
                onClick={onOpenNewTransaction}
                className="mt-3 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Add Transaction
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="pb-2.5 pr-4">Date</th>
                    <th className="pb-2.5 pr-4">Description</th>
                    <th className="pb-2.5 pr-4">Category</th>
                    <th className="pb-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentTransactions.map((tx) => (
                    <tr key={tx.id} className="transition-colors hover:bg-slate-50/75">
                      <td className="whitespace-nowrap py-2.5 pr-4 font-mono text-xs tabular-nums text-slate-500">
                        {tx.date}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{tx.description}</td>
                      <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-slate-600">
                        {tx.category} · {tx.payment_method}
                      </td>
                      <td
                        className={`whitespace-nowrap py-2.5 text-right font-mono text-sm font-medium tabular-nums ${
                          tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>
    </div>
  );
}
