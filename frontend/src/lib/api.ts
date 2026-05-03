/**
 * api.ts
 * ──────
 * Changes from original:
 * - Removed localStorage token helpers (Migrated to HttpOnly Cookies for security)
 * - Every request now sends: credentials: 'include'
 * - 401 response → fires 'auth:expired' event → App redirects to login
 * - console.log wrapped in DEV guard (no payload leaks in production)
 * - Added: loginUser(), registerUser(), fetchIncomeSummary()
 * - All original exports preserved exactly as-is
 * - Pagination Fix: Added default high limits to prevent silent data truncation.
 */
import type { FinanceItem, NewAsset, NewLiability } from '../types';

// Check if we are running on Vercel (Production) or Local Dev
const API_BASE = import.meta.env.PROD 
  ? '/api/v1' 
  : 'http://localhost:8000/api/v1';

// Add these exports so other files can use the centralized secure fetch settings
export const API = import.meta.env.PROD 
  ? '/api/v1' 
  : 'http://localhost:8000/api/v1';
export function fetchOpts(opts: RequestInit = {}): RequestInit {
  return {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    credentials: 'include', // Ensures HttpOnly cookies are always sent
  };
} 
// ── Core request ───────────────────────────────────────────────────────
async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept':       'application/json',
  };

  // SECURITY FIX: Send cookies with every request
  const options: RequestInit = { 
    method, 
    headers,
    credentials: 'include' // This instructs the browser to send the HttpOnly cookie
  };

  if (body !== undefined) {
    // Replace NaN with 0, undefined → null so fields appear in payload
    const clean = JSON.parse(JSON.stringify(body, (_k, v) => {
      if (typeof v === 'number' && isNaN(v)) return 0;
      return v ?? null;
    }));
    options.body = JSON.stringify(clean);
    // DEV-only logging — no payload leaks in production
    if (import.meta.env.DEV) {
      console.warn(`[API] ${method} ${path}`, clean);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, options);

  // 204 No Content — return void without trying to parse JSON
  if (res.status === 204) return undefined as T;

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ detail: res.statusText }));
    if (import.meta.env.DEV) {
      console.error(`[API] ${res.status} on ${method} ${path}:`, errBody);
    }
    // 401 → token expired or invalid — notify App to redirect to login
    if (res.status === 401) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    throw new Error(JSON.stringify(errBody));
  }

  return res.json();
}

// ── Auth ───────────────────────────────────────────────────────────────
export interface AuthResponse {
  access_token: string;
  token_type:   string;
  user_id:      number;
  user_name:    string;
  user_email:   string;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  // FastAPI OAuth2 expects form data for /auth/login
  const form = new URLSearchParams();
  form.append('username', email);
  form.append('password', password);

  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
    credentials: 'include' // Ensure cookie gets saved if cross-origin
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Login failed' }));
    throw new Error(err.detail ?? 'Login failed');
  }
  
  // We no longer setToken() here because the browser saves the HttpOnly cookie
  const data: AuthResponse = await res.json();
  return data;
}

export async function registerUser(name: string, email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
    credentials: 'include' // Ensure cookie gets saved if cross-origin
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Registration failed' }));
    throw new Error(err.detail ?? 'Registration failed');
  }
  
  // We no longer setToken() here because the browser saves the HttpOnly cookie
  const data: AuthResponse = await res.json();
  return data;
}

export async function logoutUser(): Promise<void> {
    // Notify backend to clear the HttpOnly cookie if you have a logout route
    // We swallow errors here because the local session will clear regardless
    try {
        await fetch(`${API_BASE}/auth/logout`, { 
            method: 'POST', 
            credentials: 'include' 
        });
    } catch {
        // Ignore
    }
}

// ── Assets ────────────────────────────────────────────────────────────
export const fetchAssets = (skip = 0, limit = 1000): Promise<FinanceItem[]> =>
  request(`/assets?skip=${skip}&limit=${limit}`);

export const addAsset = (body: NewAsset): Promise<FinanceItem> =>
  request('/assets', 'POST', body);

export const deleteAsset = (id: number): Promise<void> =>
  request(`/assets/${id}`, 'DELETE');

export const updateAsset = (id: number, body: Partial<NewAsset>): Promise<FinanceItem> =>
  request(`/assets/${id}`, 'PUT', body);

// ── Liabilities ───────────────────────────────────────────────────────
export const fetchLiabilities = (skip = 0, limit = 1000): Promise<FinanceItem[]> =>
  request(`/liabilities?skip=${skip}&limit=${limit}`);

export const addLiability = (body: NewLiability): Promise<FinanceItem> =>
  request('/liabilities', 'POST', body);

export const deleteLiability = (id: number): Promise<void> =>
  request(`/liabilities/${id}`, 'DELETE');

export const updateLiability = (id: number, body: Partial<NewLiability>): Promise<FinanceItem> =>
  request(`/liabilities/${id}`, 'PUT', body);

// ── Totals ─────────────────────────────────────────────────────────────
export const fetchTotalAssets = (): Promise<{ total_assets: number }> =>
  request('/total_assets');

export const fetchTotalLiabilities = (): Promise<{ total_liabilities: number }> =>
  request('/total_liabilities');

// ── Net Worth History ──────────────────────────────────────────────────
export interface HistorySnapshot {
  id:                number;
  month:             string;
  total_assets:      number;
  total_liabilities: number;
  net_worth:         number;
  growth_pct:        number | null;
  notes?:            string;
  created_at:        string;
}

export const fetchHistory = (): Promise<HistorySnapshot[]> =>
  request('/net-worth-history');

export const snapshotNow = (): Promise<{ message: string; month: string; net_worth: number }> =>
  request('/net-worth-history/snapshot-now', 'POST');

export const deleteSnapshot = (id: number): Promise<void> =>
  request(`/net-worth-history/${id}`, 'DELETE');

// ── Goals ──────────────────────────────────────────────────────────────
export interface Goal {
  id:             number;
  name:           string;
  category:       string;
  target_amount:  number;
  current_amount: number;
  progress_pct:   number;
  remaining:      number;
  target_date:    string | null;
  days_left:      number | null;
  is_complete:    boolean;
  notes:          string | null;
  created_at:     string;
}

export const fetchGoals = (): Promise<Goal[]> =>
  request('/goals');

export const createGoal = (body: {
  name: string; category: string; target_amount: number;
  current_amount?: number; target_date?: string | null; notes?: string | null;
}): Promise<Goal> => request('/goals', 'POST', body);

export const updateGoal = (id: number, body: Partial<{
  name: string; category: string; target_amount: number;
  current_amount: number; target_date: string | null; notes: string | null;
}>): Promise<Goal> => request(`/goals/${id}`, 'PUT', body);

export const contributeGoal = (id: number, amount: number): Promise<Goal> =>
  request(`/goals/${id}/contribute?amount=${amount}`, 'PATCH');

export const deleteGoal = (id: number): Promise<void> =>
  request(`/goals/${id}`, 'DELETE');

// ── Investments ────────────────────────────────────────────────────────
export interface Investment {
  id:             number;
  name:           string;
  ticker:         string | null;
  asset_type:     string;
  platform:       string | null;
  quantity:       number;
  buy_price:      number;
  current_price:  number;
  invested_value: number;
  current_value:  number;
  gain_loss:      number;
  gain_loss_pct:  number;
  is_profit:      boolean;
  risk_rating:    string | null;
  notes:          string | null;
  date_added:     string;
}

export const fetchInvestments = (skip = 0, limit = 1000): Promise<Investment[]> =>
  request(`/investments?skip=${skip}&limit=${limit}`);

export const createInvestment = (body: {
  name: string; asset_type: string; quantity: number;
  buy_price: number; current_price: number;
  ticker?: string | null; platform?: string | null;
  risk_rating?: string | null; notes?: string | null;
}): Promise<Investment> => request('/investments', 'POST', body);

export const updateInvestment = (id: number, body: Partial<{
  name: string; ticker: string; asset_type: string; platform: string;
  quantity: number; buy_price: number; current_price: number;
  risk_rating: string; notes: string;
}>): Promise<Investment> => request(`/investments/${id}`, 'PUT', body);

export const updateInvestmentPrice = (id: number, current_price: number): Promise<Investment> =>
  request(`/investments/${id}/price?current_price=${current_price}`, 'PATCH');

export const deleteInvestment = (id: number): Promise<void> =>
  request(`/investments/${id}`, 'DELETE');

export const fetchInvestmentsSummary = (): Promise<{
  total_invested: number; total_current: number;
  gain_loss: number; gain_loss_pct: number;
  is_profit: boolean; count: number;
  by_type: Record<string, number>;
}> => request('/investments/summary');

// ── Expenses ───────────────────────────────────────────────────────────
export interface Expense {
  id: number; title: string; category: string;
  amount: number; date: string; month: string;
  notes: string | null; created_at: string;
}
export interface ExpenseSummary {
  total:       number;
  by_category: Record<string, number>;
  monthly:     { month: string; total: number }[];
}

export const fetchExpenses = (month?: string, category?: string, skip = 0, limit = 1000): Promise<Expense[]> => {
  const params = new URLSearchParams();
  if (month)                        params.set('month', month);
  if (category && category !== 'all') params.set('category', category);
  params.set('skip', skip.toString());
  params.set('limit', limit.toString());
  return request(`/expenses?${params}`);
};

export const fetchExpenseSummary = (month?: string): Promise<ExpenseSummary> => {
  const params = month ? `?month=${month}` : '';
  return request(`/expenses/summary${params}`);
};

export const createExpense = (body: {
  title: string; category: string; amount: number; date: string; notes?: string | null;
}): Promise<Expense> => request('/expenses', 'POST', body);

export const updateExpense = (id: number, body: Partial<{
  title: string; category: string; amount: number; date: string; notes: string | null;
}>): Promise<Expense> => request(`/expenses/${id}`, 'PUT', body);

export const deleteExpense = (id: number): Promise<void> =>
  request(`/expenses/${id}`, 'DELETE');

// ── Income ─────────────────────────────────────────────────────────────
export interface IncomeItem {
  id:          number;
  name:        string;
  source_type: string;
  amount:      number;
  frequency:   string;
  month:       string;
  date:        string;
  notes:       string | null;
  created_at:  string;
}
export interface IncomeSummary {
  total:   number;
  by_type: Record<string, number>;
  monthly: { month: string; total: number }[];
}

export const fetchIncome = (month?: string, source_type?: string, skip = 0, limit = 1000): Promise<IncomeItem[]> => {
  const params = new URLSearchParams();
  if (month)       params.set('month', month);
  if (source_type) params.set('source_type', source_type);
  params.set('skip', skip.toString());
  params.set('limit', limit.toString());
  return request(`/income?${params}`);
};

export const fetchIncomeSummary = (month?: string): Promise<IncomeSummary> => {
  const params = month ? `?month=${month}` : '';
  return request(`/income/summary${params}`);
};

export const createIncome = (body: {
  name: string; source_type: string; amount: number;
  frequency: string; month: string; date: string; notes?: string | null;
}): Promise<IncomeItem> => request('/income', 'POST', body);

export const updateIncome = (id: number, body: Partial<{
  name: string; source_type: string; amount: number;
  frequency: string; month: string; date: string; notes: string | null;
}>): Promise<IncomeItem> => request(`/income/${id}`, 'PUT', body);

export const deleteIncome = (id: number): Promise<void> =>
  request(`/income/${id}`, 'DELETE');
