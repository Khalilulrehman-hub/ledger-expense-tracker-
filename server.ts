import express from 'express';
import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'expense_tracker.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL CHECK(amount > 0),
    payment_method TEXT NOT NULL DEFAULT 'Debit Card',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    month TEXT NOT NULL,
    monthly_limit REAL NOT NULL CHECK(monthly_limit > 0),
    UNIQUE(category, month)
  );

  CREATE TABLE IF NOT EXISTS savings_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    target_amount REAL NOT NULL CHECK(target_amount > 0),
    current_amount REAL NOT NULL DEFAULT 0 CHECK(current_amount >= 0),
    target_date TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

interface TransactionRow {
  id: number;
  date: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
  payment_method: string;
  created_at: string;
}

interface BudgetRow {
  id: number;
  category: string;
  month: string;
  monthly_limit: number;
}

interface SavingsGoalRow {
  id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  created_at: string;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidMonth(value: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(value)) return false;
  const [y, m] = value.split('-').map(Number);
  return y >= 1970 && y <= 2100 && m >= 1 && m <= 12;
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function seedSampleData(force = false): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM transactions').get() as { cnt: number };
  if (!force && countRow.cnt > 0) return;

  if (force) {
    db.exec('DELETE FROM transactions; DELETE FROM budgets; DELETE FROM savings_goals;');
  }

  const today = new Date();
  const months: Date[] = [];
  for (let i = 3; i >= 0; i--) {
    const dt = new Date(today.getFullYear(), today.getMonth() - i, 1);
    months.push(dt);
  }

  const insertTx = db.prepare(
    `INSERT INTO transactions (date, type, category, description, amount, payment_method, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const upsertBudget = db.prepare(
    `INSERT INTO budgets (category, month, monthly_limit) VALUES (?, ?, ?)
     ON CONFLICT(category, month) DO UPDATE SET monthly_limit = excluded.monthly_limit`
  );
  const insertGoal = db.prepare(
    `INSERT INTO savings_goals (name, target_amount, current_amount, target_date, created_at)
     VALUES (?, ?, ?, ?, ?)`
  );

  const nowIso = new Date().toISOString().slice(0, 19);

  db.exec('BEGIN');
  try {
    months.forEach((mStart, idx) => {
      const isCurrent = mStart.getFullYear() === today.getFullYear() && mStart.getMonth() === today.getMonth();
      const maxDay = isCurrent ? today.getDate() : 28;
      const d = (dayNum: number) => {
        const clamped = Math.min(dayNum, maxDay);
        return formatDate(new Date(mStart.getFullYear(), mStart.getMonth(), clamped));
      };

      insertTx.run(d(1), 'income', 'Salary', 'Monthly Net Payroll', 5400.0, 'Bank Transfer', nowIso);
      if (idx % 2 === 0) {
        insertTx.run(d(12), 'income', 'Freelance', 'UX Audit Retainer', 850.0, 'Bank Transfer', nowIso);
      } else {
        insertTx.run(d(15), 'income', 'Investments', 'Quarterly Index Dividend', 320.0, 'Bank Transfer', nowIso);
      }

      insertTx.run(d(1), 'expense', 'Housing & Rent', 'Apartment Lease', 1650.0, 'Bank Transfer', nowIso);
      insertTx.run(d(3), 'expense', 'Utilities & Bills', 'Electric & Fiber Internet', 168.4, 'Debit Card', nowIso);
      insertTx.run(d(4), 'expense', 'Groceries', "Trader Joe's Weekly Run", 142.85, 'Credit Card', nowIso);

      if (maxDay >= 10) {
        insertTx.run(d(9), 'expense', 'Subscriptions', 'Cloud Storage & Music Plan', 29.99, 'Credit Card', nowIso);
        insertTx.run(d(10), 'expense', 'Transportation', 'City Transit & Fuel', 94.5, 'Debit Card', nowIso);
      }
      if (maxDay >= 14) {
        insertTx.run(d(13), 'expense', 'Dining Out', 'Bistro Dinner with Friends', 76.2, 'Credit Card', nowIso);
        insertTx.run(d(14), 'expense', 'Groceries', 'Whole Foods Market', 164.1, 'Credit Card', nowIso);
      }
      if (maxDay >= 19) {
        insertTx.run(d(17), 'expense', 'Healthcare', 'Pharmacy & Dental Copay', 62.0, 'Debit Card', nowIso);
        insertTx.run(d(19), 'expense', 'Entertainment', 'Cinema & Concert Tickets', 88.0, 'Digital Wallet', nowIso);
      }
      if (maxDay >= 24) {
        insertTx.run(d(22), 'expense', 'Shopping', 'Running Shoes & Apparel', 134.5, 'Credit Card', nowIso);
        insertTx.run(d(25), 'expense', 'Groceries', 'Neighborhood Co-op', 118.4, 'Debit Card', nowIso);
        insertTx.run(d(27), 'expense', 'Dining Out', 'Weekend Coffee & Brunch', 48.75, 'Digital Wallet', nowIso);
      }

      const monthKey = `${mStart.getFullYear()}-${String(mStart.getMonth() + 1).padStart(2, '0')}`;
      const defaults: Record<string, number> = {
        'Housing & Rent': 1700,
        Groceries: 500,
        'Dining Out': 200,
        Transportation: 180,
        'Utilities & Bills': 220,
        Entertainment: 150,
        Shopping: 200,
        Subscriptions: 60,
      };
      for (const [cat, limit] of Object.entries(defaults)) {
        upsertBudget.run(cat, monthKey, limit);
      }
    });

    insertGoal.run('Emergency Fund (6 Months)', 15000, 9850, formatDate(addDays(today, 240)), nowIso);
    insertGoal.run('Autumn Kyoto Travel Fund', 4200, 2650, formatDate(addDays(today, 180)), nowIso);
    insertGoal.run('Home Studio Upgrade', 2400, 1450, formatDate(addDays(today, 90)), nowIso);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

seedSampleData(false);

function computeSummary(rows: TransactionRow[]) {
  let totalIncome = 0;
  let totalExpenses = 0;
  for (const row of rows) {
    if (row.type === 'income') totalIncome += row.amount;
    else totalExpenses += row.amount;
  }
  const netBalance = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (netBalance / totalIncome) * 100 : 0;
  return {
    totalIncome: Math.round(totalIncome * 100) / 100,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    netBalance: Math.round(netBalance * 100) / 100,
    savingsRate: Math.round(savingsRate * 10) / 10,
    transactionCount: rows.length,
  };
}

function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const prev = new Date(y, m - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/dashboard', (req, res) => {
  const requestedMonth = typeof req.query.month === 'string' && isValidMonth(req.query.month) ? req.query.month : 'all';

  const allTransactions = db
    .prepare('SELECT id, date, type, category, description, amount, payment_method, created_at FROM transactions ORDER BY date DESC, id DESC')
    .all() as unknown as TransactionRow[];

  const monthSet = new Set<string>();
  for (const tx of allTransactions) {
    monthSet.add(tx.date.slice(0, 7));
  }
  const availableMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

  const scopedTransactions =
    requestedMonth === 'all'
      ? allTransactions
      : allTransactions.filter((tx) => tx.date.slice(0, 7) === requestedMonth);

  const summary = computeSummary(scopedTransactions);

  let previousMonthSummary = null;
  if (requestedMonth !== 'all') {
    const prevKey = getPreviousMonthKey(requestedMonth);
    const prevRows = allTransactions.filter((tx) => tx.date.slice(0, 7) === prevKey);
    if (prevRows.length > 0) {
      previousMonthSummary = computeSummary(prevRows);
    }
  }

  // Monthly cashflow across all available months sorted ascending
  const monthlyMap = new Map<string, { month: string; income: number; expense: number; netSavings: number }>();
  for (const tx of allTransactions) {
    const m = tx.date.slice(0, 7);
    const entry = monthlyMap.get(m) ?? { month: m, income: 0, expense: 0, netSavings: 0 };
    if (tx.type === 'income') entry.income += tx.amount;
    else entry.expense += tx.amount;
    entry.netSavings = entry.income - entry.expense;
    monthlyMap.set(m, entry);
  }
  const monthlyCashflow = Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      month: m.month,
      income: Math.round(m.income * 100) / 100,
      expense: Math.round(m.expense * 100) / 100,
      netSavings: Math.round(m.netSavings * 100) / 100,
    }));

  // Expense category breakdown for scoped period
  const categoryMap = new Map<string, { category: string; amount: number; count: number }>();
  for (const tx of scopedTransactions) {
    if (tx.type !== 'expense') continue;
    const item = categoryMap.get(tx.category) ?? { category: tx.category, amount: 0, count: 0 };
    item.amount += tx.amount;
    item.count += 1;
    categoryMap.set(tx.category, item);
  }
  const totalScopedExpense = Array.from(categoryMap.values()).reduce((sum, c) => sum + c.amount, 0);
  const categoryBreakdown = Array.from(categoryMap.values())
    .sort((a, b) => b.amount - a.amount)
    .map((c) => ({
      category: c.category,
      amount: Math.round(c.amount * 100) / 100,
      count: c.count,
      sharePct: totalScopedExpense > 0 ? Math.round((c.amount / totalScopedExpense) * 1000) / 10 : 0,
    }));

  // Payment method breakdown
  const paymentMap = new Map<string, number>();
  for (const tx of scopedTransactions) {
    if (tx.type !== 'expense') continue;
    paymentMap.set(tx.payment_method, (paymentMap.get(tx.payment_method) ?? 0) + tx.amount);
  }
  const paymentBreakdown = Array.from(paymentMap.entries())
    .map(([method, amount]) => ({ method, amount: Math.round(amount * 100) / 100 }))
    .sort((a, b) => b.amount - a.amount);

  // Budgets progress for active month (or latest month if 'all')
  const budgetTargetMonth =
    requestedMonth !== 'all'
      ? requestedMonth
      : availableMonths[0] ?? formatDate(new Date()).slice(0, 7);

  const budgets = db
    .prepare('SELECT id, category, month, monthly_limit FROM budgets WHERE month = ? ORDER BY category ASC')
    .all(budgetTargetMonth) as unknown as BudgetRow[];

  const monthExpenseMap = new Map<string, number>();
  for (const tx of allTransactions) {
    if (tx.type === 'expense' && tx.date.slice(0, 7) === budgetTargetMonth) {
      monthExpenseMap.set(tx.category, (monthExpenseMap.get(tx.category) ?? 0) + tx.amount);
    }
  }
  const budgetsProgress = budgets
    .map((b) => {
      const spent = Math.round((monthExpenseMap.get(b.category) ?? 0) * 100) / 100;
      const remaining = Math.round((b.monthly_limit - spent) * 100) / 100;
      const pctUsed = Math.round((spent / b.monthly_limit) * 1000) / 10;
      const status = pctUsed > 100 ? 'Over Budget' : pctUsed >= 80 ? 'Approaching' : 'On Track';
      return {
        id: b.id,
        category: b.category,
        month: b.month,
        monthlyLimit: b.monthly_limit,
        spent,
        remaining,
        pctUsed,
        status,
      };
    })
    .sort((a, b) => b.pctUsed - a.pctUsed);

  // Daily spending trend for target month
  const dailyMap = new Map<string, number>();
  for (const tx of allTransactions) {
    if (tx.type === 'expense' && tx.date.slice(0, 7) === budgetTargetMonth) {
      dailyMap.set(tx.date, (dailyMap.get(tx.date) ?? 0) + tx.amount);
    }
  }
  let cumulative = 0;
  const dailyTrend = Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([dateStr, dailySpend]) => {
      cumulative += dailySpend;
      return {
        date: dateStr,
        dailySpend: Math.round(dailySpend * 100) / 100,
        cumulativeSpend: Math.round(cumulative * 100) / 100,
      };
    });

  // Day-of-week spending habit
  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weekdayTotals = new Array(7).fill(0);
  for (const tx of scopedTransactions) {
    if (tx.type !== 'expense') continue;
    const dt = new Date(`${tx.date}T12:00:00Z`);
    weekdayTotals[dt.getUTCDay()] += tx.amount;
  }
  const weekdayBreakdown = weekdayNames.map((day, idx) => ({
    day,
    amount: Math.round(weekdayTotals[idx] * 100) / 100,
  }));

  const savingsGoals = db
    .prepare('SELECT id, name, target_amount, current_amount, target_date, created_at FROM savings_goals ORDER BY id ASC')
    .all() as unknown as SavingsGoalRow[];

  const expenseTxs = scopedTransactions.filter((t) => t.type === 'expense');
  const avgExpense =
    expenseTxs.length > 0
      ? Math.round((expenseTxs.reduce((s, t) => s + t.amount, 0) / expenseTxs.length) * 100) / 100
      : 0;
  const largestExpense = expenseTxs.length > 0 ? expenseTxs.reduce((max, t) => (t.amount > max.amount ? t : max), expenseTxs[0]) : null;

  res.json({
    availableMonths,
    activeMonth: requestedMonth,
    budgetTargetMonth,
    summary,
    previousMonthSummary,
    monthlyCashflow,
    categoryBreakdown,
    paymentBreakdown,
    weekdayBreakdown,
    budgetsProgress,
    dailyTrend,
    recentTransactions: scopedTransactions.slice(0, 6),
    savingsGoals,
    habits: {
      topCategory: categoryBreakdown[0] ?? null,
      averageExpense: avgExpense,
      largestExpense,
    },
  });
});

app.get('/api/transactions', (req, res) => {
  const { type, category, month, search } = req.query;
  let sql = 'SELECT id, date, type, category, description, amount, payment_method, created_at FROM transactions WHERE 1=1';
  const params: Array<string | number> = [];

  if (type === 'income' || type === 'expense') {
    sql += ' AND type = ?';
    params.push(type);
  }
  if (typeof category === 'string' && category.trim() && category !== 'all') {
    sql += ' AND category = ?';
    params.push(category.trim());
  }
  if (typeof month === 'string' && month !== 'all' && isValidMonth(month)) {
    sql += ' AND substr(date, 1, 7) = ?';
    params.push(month);
  }
  if (typeof search === 'string' && search.trim()) {
    sql += ' AND (LOWER(description) LIKE ? OR LOWER(category) LIKE ? OR LOWER(payment_method) LIKE ?)';
    const pat = `%${search.trim().toLowerCase()}%`;
    params.push(pat, pat, pat);
  }

  sql += ' ORDER BY date DESC, id DESC';
  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

app.post('/api/transactions', (req, res) => {
  const { date, type, category, description, amount, payment_method } = req.body ?? {};
  if (typeof date !== 'string' || !isValidIsoDate(date)) {
    return res.status(400).json({ error: 'Valid ISO date (YYYY-MM-DD) is required.' });
  }
  if (type !== 'income' && type !== 'expense') {
    return res.status(400).json({ error: "Type must be 'income' or 'expense'." });
  }
  if (typeof category !== 'string' || !category.trim()) {
    return res.status(400).json({ error: 'Category is required.' });
  }
  if (typeof description !== 'string' || !description.trim()) {
    return res.status(400).json({ error: 'Description is required.' });
  }
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than zero.' });
  }

  const nowIso = new Date().toISOString().slice(0, 19);
  const method = typeof payment_method === 'string' && payment_method.trim() ? payment_method.trim() : 'Debit Card';
  const result = db
    .prepare(
      `INSERT INTO transactions (date, type, category, description, amount, payment_method, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(date, type, category.trim(), description.trim(), Math.round(numericAmount * 100) / 100, method, nowIso);

  const created = db.prepare('SELECT * FROM transactions WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json(created);
});

app.put('/api/transactions/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid transaction ID.' });
  }
  const { date, type, category, description, amount, payment_method } = req.body ?? {};
  if (typeof date !== 'string' || !isValidIsoDate(date)) {
    return res.status(400).json({ error: 'Valid ISO date (YYYY-MM-DD) is required.' });
  }
  if (type !== 'income' && type !== 'expense') {
    return res.status(400).json({ error: "Type must be 'income' or 'expense'." });
  }
  if (typeof category !== 'string' || !category.trim() || typeof description !== 'string' || !description.trim()) {
    return res.status(400).json({ error: 'Category and description are required.' });
  }
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than zero.' });
  }

  const method = typeof payment_method === 'string' && payment_method.trim() ? payment_method.trim() : 'Debit Card';
  const result = db
    .prepare(
      `UPDATE transactions
       SET date = ?, type = ?, category = ?, description = ?, amount = ?, payment_method = ?
       WHERE id = ?`
    )
    .run(date, type, category.trim(), description.trim(), Math.round(numericAmount * 100) / 100, method, id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }
  const updated = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
  return res.json(updated);
});

app.delete('/api/transactions/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid transaction ID.' });
  }
  const result = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Transaction not found.' });
  }
  return res.json({ deleted: true });
});

app.post('/api/budgets', (req, res) => {
  const { category, month, monthlyLimit } = req.body ?? {};
  if (typeof category !== 'string' || !category.trim()) {
    return res.status(400).json({ error: 'Category is required.' });
  }
  if (typeof month !== 'string' || !isValidMonth(month)) {
    return res.status(400).json({ error: 'Valid month (YYYY-MM) is required.' });
  }
  const limitNum = Number(monthlyLimit);
  if (!Number.isFinite(limitNum) || limitNum <= 0) {
    return res.status(400).json({ error: 'Monthly limit must be greater than zero.' });
  }

  db.prepare(
    `INSERT INTO budgets (category, month, monthly_limit) VALUES (?, ?, ?)
     ON CONFLICT(category, month) DO UPDATE SET monthly_limit = excluded.monthly_limit`
  ).run(category.trim(), month, Math.round(limitNum * 100) / 100);

  const row = db
    .prepare('SELECT id, category, month, monthly_limit FROM budgets WHERE category = ? AND month = ?')
    .get(category.trim(), month);
  return res.status(201).json(row);
});

app.delete('/api/budgets/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid budget ID.' });
  }
  const result = db.prepare('DELETE FROM budgets WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Budget not found.' });
  }
  return res.json({ deleted: true });
});

app.post('/api/savings-goals', (req, res) => {
  const { name, targetAmount, currentAmount, targetDate } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Goal name is required.' });
  }
  const target = Number(targetAmount);
  const current = Number(currentAmount ?? 0);
  if (!Number.isFinite(target) || target <= 0) {
    return res.status(400).json({ error: 'Target amount must be greater than zero.' });
  }
  if (!Number.isFinite(current) || current < 0) {
    return res.status(400).json({ error: 'Starting saved amount cannot be negative.' });
  }
  if (targetDate && (typeof targetDate !== 'string' || !isValidIsoDate(targetDate))) {
    return res.status(400).json({ error: 'Target date must be YYYY-MM-DD.' });
  }

  const nowIso = new Date().toISOString().slice(0, 19);
  const result = db
    .prepare(
      `INSERT INTO savings_goals (name, target_amount, current_amount, target_date, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(name.trim(), Math.round(target * 100) / 100, Math.round(current * 100) / 100, targetDate || null, nowIso);

  const created = db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json(created);
});

app.post('/api/savings-goals/:id/contribute', (req, res) => {
  const id = Number(req.params.id);
  const delta = Number(req.body?.amount);
  if (!Number.isInteger(id) || id <= 0 || !Number.isFinite(delta) || delta === 0) {
    return res.status(400).json({ error: 'Valid goal ID and non-zero contribution amount required.' });
  }
  const result = db
    .prepare('UPDATE savings_goals SET current_amount = MAX(0, ROUND(current_amount + ?, 2)) WHERE id = ?')
    .run(delta, id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Savings goal not found.' });
  }
  const updated = db.prepare('SELECT * FROM savings_goals WHERE id = ?').get(id);
  return res.json(updated);
});

app.delete('/api/savings-goals/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid goal ID.' });
  }
  const result = db.prepare('DELETE FROM savings_goals WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Savings goal not found.' });
  }
  return res.json({ deleted: true });
});

app.get('/api/export/csv', (req, res) => {
  const month = typeof req.query.month === 'string' && monthIsValidOrAll(req.query.month) ? req.query.month : 'all';
  const rows = (
    month === 'all'
      ? db.prepare('SELECT date, type, category, description, amount, payment_method FROM transactions ORDER BY date DESC, id DESC').all()
      : db
          .prepare('SELECT date, type, category, description, amount, payment_method FROM transactions WHERE substr(date, 1, 7) = ? ORDER BY date DESC, id DESC')
          .all(month)
  ) as unknown as TransactionRow[];

  const lines = ['date,type,category,description,amount,payment_method'];
  for (const r of rows) {
    lines.push(
      [
        escapeCsvCell(r.date),
        escapeCsvCell(r.type),
        escapeCsvCell(r.category),
        escapeCsvCell(r.description),
        escapeCsvCell(r.amount.toFixed(2)),
        escapeCsvCell(r.payment_method),
      ].join(',')
    );
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="ledgerflow_${month}.csv"`);
  res.send(lines.join('\n'));
});

function monthIsValidOrAll(val: string): boolean {
  return val === 'all' || isValidMonth(val);
}

app.post('/api/import/csv', (req, res) => {
  const csvText = typeof req.body?.csv === 'string' ? req.body.csv.trim() : '';
  if (!csvText) {
    return res.status(400).json({ error: 'CSV content is empty.' });
  }
  const lines = csvText.split(/\r?\n/).filter((l: string) => l.trim().length > 0);
  if (lines.length < 2) {
    return res.status(400).json({ error: 'CSV must include a header row and at least one transaction.' });
  }
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = {
    date: headers.indexOf('date'),
    type: headers.indexOf('type'),
    category: headers.indexOf('category'),
    description: headers.indexOf('description'),
    amount: headers.indexOf('amount'),
    paymentMethod: headers.indexOf('payment_method'),
  };
  if (idx.date < 0 || idx.type < 0 || idx.category < 0 || idx.description < 0 || idx.amount < 0) {
    return res.status(400).json({ error: 'CSV must include columns: date, type, category, description, amount.' });
  }

  const insertStmt = db.prepare(
    `INSERT INTO transactions (date, type, category, description, amount, payment_method, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const nowIso = new Date().toISOString().slice(0, 19);
  let inserted = 0;

  db.exec('BEGIN');
  try {
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const dateStr = cols[idx.date] ?? '';
      const txType = (cols[idx.type] ?? '').toLowerCase();
      const cat = cols[idx.category] ?? '';
      const desc = cols[idx.description] ?? '';
      const amt = Number(cols[idx.amount]);
      const method = idx.paymentMethod >= 0 && cols[idx.paymentMethod] ? cols[idx.paymentMethod] : 'Debit Card';

      if (!isValidIsoDate(dateStr) || (txType !== 'income' && txType !== 'expense') || !cat || !desc || !Number.isFinite(amt) || amt <= 0) {
        throw new Error(`Invalid row on line ${i + 1}.`);
      }
      insertStmt.run(dateStr, txType, cat, desc, Math.round(amt * 100) / 100, method, nowIso);
      inserted++;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to import CSV.' });
  }

  return res.json({ imported: inserted });
});

app.post('/api/reset-demo', (_req, res) => {
  seedSampleData(true);
  return res.json({ reset: true });
});

app.post('/api/clear-all', (_req, res) => {
  db.exec('DELETE FROM transactions; DELETE FROM budgets; DELETE FROM savings_goals;');
  return res.json({ cleared: true });
});

async function startServer() {
  const PORT = 3000;
  const distPath = path.join(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LedgerFlow server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
