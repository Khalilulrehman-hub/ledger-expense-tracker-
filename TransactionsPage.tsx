import { ArrowUpDown, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CurrencyCode,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TransactionRecord,
  formatMoney,
} from '../types';

interface TransactionsPageProps {
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  loading: boolean;
  onAddNew: () => void;
  onEdit: (tx: TransactionRecord) => void;
  onDelete: (id: number) => Promise<void>;
}

type SortField = 'date' | 'amount';

export function TransactionsPage({
  transactions,
  currency,
  loading,
  onAddNew,
  onEdit,
  onDelete,
}: TransactionsPageProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const allCategories = useMemo(
    () => Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])).sort(),
    []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (q) {
        const hay = `${tx.description} ${tx.category} ${tx.payment_method}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.date.localeCompare(b.date) || a.id - b.id;
      } else {
        cmp = a.amount - b.amount;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [transactions, search, typeFilter, categoryFilter, sortField, sortAsc]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense };
  }, [filtered]);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, category, or method..."
              aria-label="Search transactions"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-teal-700 focus:bg-white focus:ring-2 focus:ring-teal-700/15"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'expense', 'income'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setTypeFilter(opt)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  typeFilter === opt
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-teal-700"
          >
            <option value="all">All Categories</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4 border-t border-slate-100 pt-3 text-xs lg:border-t-0 lg:pt-0">
          <span className="text-slate-500">
            Showing <strong className="font-mono tabular-nums text-slate-900">{filtered.length}</strong> entries
          </span>
          <span className="text-slate-300" aria-hidden="true">
            |
          </span>
          <span className="font-mono tabular-nums text-emerald-700">
            +{formatMoney(filteredTotals.income, currency)}
          </span>
          <span className="font-mono tabular-nums text-red-700">
            -{formatMoney(filteredTotals.expense, currency)}
          </span>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-9 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-base font-semibold text-slate-900">No matching transactions</p>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Try clearing your search or category filter, or record a new income or expense entry.
            </p>
            <button
              type="button"
              onClick={onAddNew}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Record Transaction
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Date
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Amount
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs tabular-nums text-slate-600">
                      {tx.date}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{tx.description}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{tx.category}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500">{tx.payment_method}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs font-medium">
                      <span className={tx.type === 'income' ? 'text-emerald-700' : 'text-red-700'}>
                        {tx.type === 'income' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-2.5 text-right font-mono text-sm font-medium tabular-nums ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.amount, currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {confirmDeleteId === tx.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(tx.id);
                              setConfirmDeleteId(null);
                            }}
                            className="text-xs font-semibold text-red-700 hover:underline"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs text-slate-500 hover:text-slate-900"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            aria-label={`Edit ${tx.description}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx.id)}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                            aria-label={`Delete ${tx.description}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
