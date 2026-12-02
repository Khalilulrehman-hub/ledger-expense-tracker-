export type TransactionType = 'income' | 'expense';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR';

export type NavSection = 'overview' | 'transactions' | 'budgets';

export interface TransactionRecord {
  id: number;
  date: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  payment_method: string;
  created_at: string;
}

export interface SummaryMetrics {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  savingsRate: number;
  transactionCount: number;
}

export interface MonthlyCashflowPoint {
  month: string;
  income: number;
  expense: number;
  netSavings: number;
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  count: number;
  sharePct: number;
}

export interface BudgetProgressItem {
  id: number;
  category: string;
  month: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  pctUsed: number;
  status: 'On Track' | 'Approaching' | 'Over Budget';
}

export interface DailyTrendPoint {
  date: string;
  dailySpend: number;
  cumulativeSpend: number;
}

export interface WeekdaySpendPoint {
  day: string;
  amount: number;
}

export interface PaymentBreakdownItem {
  method: string;
  amount: number;
}

export interface SavingsGoalRecord {
  id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  created_at: string;
}

export interface DashboardPayload {
  availableMonths: string[];
  activeMonth: string;
  budgetTargetMonth: string;
  summary: SummaryMetrics;
  previousMonthSummary: SummaryMetrics | null;
  monthlyCashflow: MonthlyCashflowPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  paymentBreakdown: PaymentBreakdownItem[];
  weekdayBreakdown: WeekdaySpendPoint[];
  budgetsProgress: BudgetProgressItem[];
  dailyTrend: DailyTrendPoint[];
  recentTransactions: TransactionRecord[];
  savingsGoals: SavingsGoalRecord[];
  habits: {
    topCategory: CategoryBreakdownItem | null;
    averageExpense: number;
    largestExpense: TransactionRecord | null;
  };
}

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Investments',
  'Side Hustle',
  'Refunds',
  'Other Income',
];

export const EXPENSE_CATEGORIES = [
  'Housing & Rent',
  'Groceries',
  'Dining Out',
  'Transportation',
  'Utilities & Bills',
  'Healthcare',
  'Entertainment',
  'Shopping',
  'Travel',
  'Subscriptions',
  'Education',
  'Other Expense',
];

export const PAYMENT_METHODS = [
  'Debit Card',
  'Credit Card',
  'Bank Transfer',
  'Cash',
  'Digital Wallet',
];

export const CATEGORY_COLORS: Record<string, string> = {
  'Housing & Rent': '#0F766E',
  Groceries: '#0284C7',
  'Dining Out': '#D97706',
  Transportation: '#4F46E5',
  'Utilities & Bills': '#0891B2',
  Healthcare: '#DC2626',
  Entertainment: '#7C3AED',
  Shopping: '#DB2777',
  Travel: '#059669',
  Subscriptions: '#6366F1',
  Education: '#2563EB',
  'Other Expense': '#64748B',
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
};

export function formatMoney(amount: number, currency: CurrencyCode = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'all') return 'All Months';
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}
