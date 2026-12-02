import type { DashboardPayload, TransactionRecord, TransactionType } from './types';

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function fetchDashboard(month: string): Promise<DashboardPayload> {
  const res = await fetch(`/api/dashboard?month=${encodeURIComponent(month)}`);
  return handleResponse<DashboardPayload>(res);
}

export async function fetchTransactions(params: {
  type?: string;
  category?: string;
  month?: string;
  search?: string;
}): Promise<TransactionRecord[]> {
  const qs = new URLSearchParams();
  if (params.type && params.type !== 'all') qs.set('type', params.type);
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.month && params.month !== 'all') qs.set('month', params.month);
  if (params.search && params.search.trim()) qs.set('search', params.search.trim());

  const res = await fetch(`/api/transactions?${qs.toString()}`);
  return handleResponse<TransactionRecord[]>(res);
}

export async function createTransaction(payload: {
  date: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  payment_method: string;
}): Promise<TransactionRecord> {
  const res = await fetch('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<TransactionRecord>(res);
}

export async function updateTransaction(
  id: number,
  payload: {
    date: string;
    type: TransactionType;
    category: string;
    description: string;
    amount: number;
    payment_method: string;
  }
): Promise<TransactionRecord> {
  const res = await fetch(`/api/transactions/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<TransactionRecord>(res);
}

export async function deleteTransaction(id: number): Promise<void> {
  const res = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
  await handleResponse<{ deleted: boolean }>(res);
}

export async function saveBudget(payload: {
  category: string;
  month: string;
  monthlyLimit: number;
}): Promise<void> {
  const res = await fetch('/api/budgets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await handleResponse(res);
}

export async function deleteBudget(id: number): Promise<void> {
  const res = await fetch(`/api/budgets/${id}`, { method: 'DELETE' });
  await handleResponse(res);
}

export async function createSavingsGoal(payload: {
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string | null;
}): Promise<void> {
  const res = await fetch('/api/savings-goals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await handleResponse(res);
}

export async function contributeSavingsGoal(id: number, amount: number): Promise<void> {
  const res = await fetch(`/api/savings-goals/${id}/contribute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount }),
  });
  await handleResponse(res);
}

export async function deleteSavingsGoal(id: number): Promise<void> {
  const res = await fetch(`/api/savings-goals/${id}`, { method: 'DELETE' });
  await handleResponse(res);
}

export async function importTransactionsCsv(csv: string): Promise<{ imported: number }> {
  const res = await fetch('/api/import/csv', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ csv }),
  });
  return handleResponse<{ imported: number }>(res);
}

export async function resetDemoData(): Promise<void> {
  const res = await fetch('/api/reset-demo', { method: 'POST' });
  await handleResponse(res);
}

export async function clearAllData(): Promise<void> {
  const res = await fetch('/api/clear-all', { method: 'POST' });
  await handleResponse(res);
}
