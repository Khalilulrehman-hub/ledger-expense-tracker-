import { Plus, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { CURRENCY_SYMBOLS, CurrencyCode, SavingsGoalRecord, formatMoney } from '../types';

interface SavingsPageProps {
  goals: SavingsGoalRecord[];
  currency: CurrencyCode;
  onCreateGoal: (payload: {
    name: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: string | null;
  }) => Promise<void>;
  onContribute: (id: number, amount: number) => Promise<void>;
  onDeleteGoal: (id: number) => Promise<void>;
}

function monthsUntil(targetDate: string | null): number | null {
  if (!targetDate) return null;
  const now = new Date();
  const [y, m] = targetDate.split('-').map(Number);
  if (!y || !m) return null;
  const diff = (y - now.getFullYear()) * 12 + (m - (now.getMonth() + 1));
  return Math.max(diff, 1);
}

export function SavingsPage({
  goals,
  currency,
  onCreateGoal,
  onContribute,
  onDeleteGoal,
}: SavingsPageProps) {
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('5000');
  const [currentAmount, setCurrentAmount] = useState('500');
  const [targetDate, setTargetDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customAmounts, setCustomAmounts] = useState<Record<number, string>>({});

  const symbol = CURRENCY_SYMBOLS[currency];
  const totalSaved = goals.reduce((s, g) => s + g.current_amount, 0);
  const totalTarget = goals.reduce((s, g) => s + g.target_amount, 0);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const targetNum = Number(targetAmount);
    const currentNum = Number(currentAmount || 0);
    if (!name.trim()) {
      setError('Goal name is required.');
      return;
    }
    if (!Number.isFinite(targetNum) || targetNum <= 0) {
      setError('Target amount must be greater than zero.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateGoal({
        name: name.trim(),
        targetAmount: targetNum,
        currentAmount: currentNum,
        targetDate: targetDate || null,
      });
      setName('');
      setTargetDate('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create goal.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Total Saved Across Goals</span>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {formatMoney(totalSaved, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{goals.length} active savings targets</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Combined Goal Target</span>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatMoney(totalTarget, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalTarget > 0 ? `${((totalSaved / totalTarget) * 100).toFixed(1)}% overall completion` : 'No goals yet'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <span className="text-xs font-medium text-slate-500">Remaining to Fund</span>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatMoney(Math.max(totalTarget - totalSaved, 0), currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across all open goals</p>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create Goal Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-base font-bold text-slate-900">New Savings Goal</h2>
          <p className="mt-1 text-xs text-slate-500">Define a target reserve and track monthly contributions.</p>

          <form onSubmit={handleCreate} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Goal Name</span>
              <input
                type="text"
                required
                placeholder="e.g., Emergency Fund"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">Target ({symbol})</span>
                <input
                  type="number"
                  required
                  min="1"
                  step="50"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-teal-700"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-600">Starting ({symbol})</span>
                <input
                  type="number"
                  min="0"
                  step="25"
                  value={currentAmount}
                  onChange={(e) => setCurrentAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-teal-700"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">Target Date (Optional)</span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700"
              />
            </label>

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {submitting ? 'Creating...' : 'Create Savings Goal'}
            </button>
          </form>
        </div>

        {/* Goals List */}
        <div className="space-y-4 lg:col-span-8">
          {goals.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
              <p className="text-sm text-slate-500">No savings goals created yet. Add one on the left.</p>
            </div>
          ) : (
            goals.map((goal) => {
              const pct = Math.min((goal.current_amount / goal.target_amount) * 100, 100);
              const remaining = Math.max(goal.target_amount - goal.current_amount, 0);
              const mLeft = monthsUntil(goal.target_date);
              const monthlyNeeded = mLeft ? remaining / mLeft : null;
              const customVal = customAmounts[goal.id] ?? '100';

              return (
                <div key={goal.id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{goal.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {goal.target_date ? `Target date ${goal.target_date}` : 'Flexible timeline'}
                        {monthlyNeeded !== null && remaining > 0
                          ? ` · Suggested ${formatMoney(monthlyNeeded, currency)}/mo`
                          : ''}
                        {remaining === 0 ? ' · Goal reached' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      className="rounded p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                      aria-label={`Delete ${goal.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {formatMoney(goal.current_amount, currency)}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        of {formatMoney(goal.target_amount, currency)} ({pct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full transition-all ${remaining === 0 ? 'bg-emerald-600' : 'bg-teal-700'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onContribute(goal.id, 50)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-medium tabular-nums text-slate-700 hover:bg-slate-50"
                      >
                        +{symbol}50
                      </button>
                      <button
                        type="button"
                        onClick={() => onContribute(goal.id, 250)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-medium tabular-nums text-slate-700 hover:bg-slate-50"
                      >
                        +{symbol}250
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        step="10"
                        value={customVal}
                        onChange={(e) =>
                          setCustomAmounts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                        }
                        aria-label={`Custom contribution for ${goal.name}`}
                        className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 outline-none focus:border-teal-700"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const amt = Number(customVal);
                          if (Number.isFinite(amt) && amt > 0) {
                            void onContribute(goal.id, amt);
                          }
                        }}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                      >
                        Add Funds
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
