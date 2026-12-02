import {
  CreditCard,
  LayoutDashboard,
  Menu,
  Plus,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  createTransaction,
  deleteBudget,
  deleteTransaction,
  fetchDashboard,
  fetchTransactions,
  saveBudget,
  updateTransaction,
} from './api';
import { BudgetsPage } from './components/BudgetsPage';
import { OverviewPage } from './components/OverviewPage';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsPage } from './components/TransactionsPage';
import {
  CurrencyCode,
  DashboardPayload,
  NavSection,
  TransactionRecord,
  TransactionType,
  formatMonthLabel,
} from './types';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: CreditCard },
  { id: 'budgets', label: 'Budgets', icon: Target },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [initialMonthApplied, setInitialMonthApplied] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);

  const loadAll = useCallback(async (monthParam: string) => {
    setLoading(true);
    setError(null);
    try {
      const [dash, txs] = await Promise.all([
        fetchDashboard(monthParam),
        fetchTransactions({ month: monthParam }),
      ]);
      if (!initialMonthApplied && monthParam === 'all' && dash.availableMonths.length > 0) {
        const latest = dash.availableMonths[0];
        setInitialMonthApplied(true);
        setSelectedMonth(latest);
        const [scopedDash, scopedTxs] = await Promise.all([
          fetchDashboard(latest),
          fetchTransactions({ month: latest }),
        ]);
        setDashboard(scopedDash);
        setTransactions(scopedTxs);
      } else {
        setInitialMonthApplied(true);
        setDashboard(dash);
        setTransactions(txs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load financial data.');
    } finally {
      setLoading(false);
    }
  }, [initialMonthApplied]);

  useEffect(() => {
    void loadAll(selectedMonth);
  }, [selectedMonth, loadAll]);

  async function handleSaveTransaction(payload: {
    id?: number;
    date: string;
    type: TransactionType;
    category: string;
    description: string;
    amount: number;
    payment_method: string;
  }) {
    if (payload.id) {
      await updateTransaction(payload.id, payload);
    } else {
      await createTransaction(payload);
    }
    await loadAll(selectedMonth);
  }

  async function handleDeleteTransaction(id: number) {
    await deleteTransaction(id);
    await loadAll(selectedMonth);
  }

  async function handleSaveBudget(payload: { category: string; month: string; monthlyLimit: number }) {
    await saveBudget(payload);
    await loadAll(selectedMonth);
  }

  async function handleDeleteBudget(id: number) {
    await deleteBudget(id);
    await loadAll(selectedMonth);
  }

  const activeNav = NAV_ITEMS.find((item) => item.id === section) ?? NAV_ITEMS[0];
  const availableMonths = dashboard?.availableMonths ?? [];
  const budgetTargetMonth =
    dashboard?.budgetTargetMonth ?? new Date().toISOString().slice(0, 7);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-5">
      <div className="space-y-7">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Wallet className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            LedgerFlow
          </span>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-4 border-t border-slate-200 pt-5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-500">Reporting Period</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Reporting Period"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-teal-700"
            >
              <option value="all">All Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-500">Display Currency</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              aria-label="Display Currency"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-teal-700"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="INR">INR (₹)</option>
            </select>
          </label>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
        <p className="font-medium text-slate-700">Local SQLite Ledger</p>
        <p className="mt-0.5">Persistent personal finance records</p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-8 border-b border-slate-200 bg-white/95 px-6 py-3.5 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Personal Finance</span>
                <span aria-hidden="true">/</span>
                <span className="truncate font-medium text-slate-700">{activeNav.label}</span>
              </div>
              <h1 className="truncate text-lg font-bold text-slate-900">{activeNav.label}</h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-6">
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {!dashboard && loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : dashboard ? (
            <>
              {section === 'overview' && (
                <OverviewPage
                  data={dashboard}
                  currency={currency}
                  onNavigate={setSection}
                  onOpenNewTransaction={() => {
                    setEditingTx(null);
                    setModalOpen(true);
                  }}
                />
              )}
              {section === 'transactions' && (
                <TransactionsPage
                  transactions={transactions}
                  currency={currency}
                  loading={loading}
                  onAddNew={() => {
                    setEditingTx(null);
                    setModalOpen(true);
                  }}
                  onEdit={(tx) => {
                    setEditingTx(tx);
                    setModalOpen(true);
                  }}
                  onDelete={handleDeleteTransaction}
                />
              )}
              {section === 'budgets' && (
                <BudgetsPage
                  month={budgetTargetMonth}
                  budgets={dashboard.budgetsProgress}
                  currency={currency}
                  onSaveBudget={handleSaveBudget}
                  onDeleteBudget={handleDeleteBudget}
                />
              )}
            </>
          ) : null}
        </main>
      </div>

      <TransactionModal
        isOpen={modalOpen}
        editingTransaction={editingTx}
        currency={currency}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSaveTransaction}
      />
    </div>
  );
}
