import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import type { Data } from 'plotly.js-dist-min';
import { ChangeEvent, useState } from 'react';
import {
  CURRENCY_SYMBOLS,
  CurrencyCode,
  DashboardPayload,
  formatMoney,
  formatMonthLabel,
} from '../types';
import { PlotlyChart } from './PlotlyChart';

interface ReportsPageProps {
  data: DashboardPayload;
  currency: CurrencyCode;
  onImportCsv: (csvText: string) => Promise<number>;
  onResetDemo: () => Promise<void>;
  onClearAll: () => Promise<void>;
}

export function ReportsPage({
  data,
  currency,
  onImportCsv,
  onResetDemo,
  onClearAll,
}: ReportsPageProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const symbol = CURRENCY_SYMBOLS[currency];

  const dailyData: Data[] = [
    {
      type: 'bar',
      name: 'Daily Spend',
      x: data.dailyTrend.map((d) => d.date),
      y: data.dailyTrend.map((d) => d.dailySpend),
      marker: { color: '#94A3B8' },
      hovertemplate: `%{x}<br>Daily: ${symbol}%{y:,.2f}<extra></extra>`,
    },
    {
      type: 'scatter',
      mode: 'lines+markers',
      name: 'Cumulative Spend',
      x: data.dailyTrend.map((d) => d.date),
      y: data.dailyTrend.map((d) => d.cumulativeSpend),
      line: { color: '#0F766E', width: 2.5 },
      fill: 'tozeroy',
      fillcolor: 'rgba(15, 118, 110, 0.08)',
      hovertemplate: `%{x}<br>Cumulative: ${symbol}%{y:,.2f}<extra></extra>`,
    },
  ];

  const weekdayData: Data[] = [
    {
      type: 'bar',
      x: data.weekdayBreakdown.map((w) => w.day),
      y: data.weekdayBreakdown.map((w) => w.amount),
      marker: { color: '#0284C7' },
      hovertemplate: `<b>%{x}</b><br>Total Spent: ${symbol}%{y:,.2f}<extra></extra>`,
    },
  ];

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const text = await file.text();
      const importedCount = await onImportCsv(text);
      setStatusMessage(`Imported ${importedCount} transactions from ${file.name}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import CSV file.');
    } finally {
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-6">
      {/* Habit Insights Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Top Spending Category</span>
          <p className="mt-2 text-lg font-bold text-slate-900">
            {data.habits.topCategory ? data.habits.topCategory.category : 'No expenses'}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-slate-500">
            {data.habits.topCategory
              ? `${formatMoney(data.habits.topCategory.amount, currency)} (${data.habits.topCategory.sharePct}% of spend)`
              : 'Record expenses to analyze'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Average Expense Entry</span>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatMoney(data.habits.averageExpense, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Per transaction in {formatMonthLabel(data.activeMonth)}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Largest Single Expense</span>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {data.habits.largestExpense ? formatMoney(data.habits.largestExpense.amount, currency) : formatMoney(0, currency)}
          </p>
          <p className="mt-1 truncate text-xs text-slate-500">
            {data.habits.largestExpense
              ? `${data.habits.largestExpense.description} · ${data.habits.largestExpense.date}`
              : 'No expenses recorded'}
          </p>
        </div>
      </section>

      {/* Plotly Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="text-base font-bold text-slate-900">
            Daily & Cumulative Spend ({formatMonthLabel(data.budgetTargetMonth)})
          </h2>
          <p className="mb-2 text-xs text-slate-500">Track spending velocity across the month</p>
          {data.dailyTrend.length > 0 ? (
            <PlotlyChart
              data={dailyData}
              height={320}
              layout={{
                yaxis: { tickprefix: symbol, gridcolor: '#E2E8F0' },
                legend: { orientation: 'h', y: 1.12, x: 1, xanchor: 'right' },
                margin: { l: 56, r: 16, t: 32, b: 36 },
              }}
            />
          ) : (
            <div className="flex h-[320px] items-center justify-center text-sm text-slate-500">
              No daily expense data for {formatMonthLabel(data.budgetTargetMonth)}.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">Spending by Day of Week</h2>
          <p className="mb-2 text-xs text-slate-500">Identify which days drive the highest spending</p>
          <PlotlyChart
            data={weekdayData}
            height={320}
            layout={{
              yaxis: { tickprefix: symbol, gridcolor: '#E2E8F0' },
              margin: { l: 56, r: 16, t: 20, b: 36 },
            }}
          />
        </div>
      </section>

      {/* Payment Method Breakdown + CSV Data Tools */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">Payment Methods</h2>
          <p className="mb-4 text-xs text-slate-500">Outflows grouped by funding account</p>
          {data.paymentBreakdown.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No expense entries yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.paymentBreakdown.map((pm) => (
                <div key={pm.method} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-slate-700">{pm.method}</span>
                  <span className="font-mono font-medium tabular-nums text-slate-900">
                    {formatMoney(pm.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="text-base font-bold text-slate-900">Data Portability & Reset</h2>
          <p className="mt-1 text-xs text-slate-500">
            Export your SQLite ledger as CSV, bulk import CSV records, or reset sample data.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={`/api/export/csv?month=${encodeURIComponent(data.activeMonth)}`}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <Download className="h-4 w-4" />
              Export CSV ({data.activeMonth === 'all' ? 'All' : data.activeMonth})
            </a>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
              <Upload className="h-4 w-4" />
              Import CSV
              <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
            </label>

            <button
              type="button"
              onClick={async () => {
                setStatusMessage(null);
                setErrorMessage(null);
                await onResetDemo();
                setStatusMessage('Restored 4-month sample personal finance dataset.');
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              Load Sample Data
            </button>

            {confirmClear ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs">
                <span className="font-medium text-red-700">Erase all records?</span>
                <button
                  type="button"
                  onClick={async () => {
                    await onClearAll();
                    setConfirmClear(false);
                    setStatusMessage('All transactions, budgets, and goals cleared.');
                  }}
                  className="font-semibold text-red-700 underline"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                Clear Database
              </button>
            )}
          </div>

          <p className="mt-3 text-xs text-slate-500">
            CSV format required for import: <code className="font-mono">date,type,category,description,amount,payment_method</code>
          </p>

          {statusMessage && (
            <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              {statusMessage}
            </p>
          )}
          {errorMessage && (
            <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
