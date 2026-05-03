// ── Finance Items ─────────────────────────────────────────────────────
export interface FinanceItem {
  id:              number;
  name:            string;
  category:        string;
  value?:          number;
  current_value?:  number;
  purchase_value?: number;
  date_added?:     string;
}

export interface NewAsset {
  name:            string;
  category:        string;
  current_value:   number;
  purchase_value?: number;
}

export interface NewLiability {
  name:     string;
  category: string;
  value:    number;
}

// ── Modal ─────────────────────────────────────────────────────────────
export type ModalType = 'assets' | 'liabilities' | 'income' | 'expenses';

// ── Auth — matches backend response shape ─────────────────────────────
export interface AuthUser {
  id:    number;
  name:  string;
  email: string;
}

// Raw shape returned by the backend login/register endpoint
export interface AuthUserRaw {
  user_id:    number;
  user_name:  string;
  user_email: string;
}

// Normalise raw → AuthUser
export function normaliseAuthUser(raw: AuthUserRaw): AuthUser {
  return { id: raw.user_id, name: raw.user_name, email: raw.user_email };
}

// ── History ───────────────────────────────────────────────────────────
export interface HistorySnapshot {
  month:             string;
  total_assets:      number;
  total_liabilities: number;
  net_worth:         number;
}

// ── Metric card ───────────────────────────────────────────────────────
export type Sentiment = 'pos' | 'neg' | 'neutral';

// ── Page ─────────────────────────────────────────────────────────────
export type Page =
  | 'dashboard'
  | 'history'
  | 'goals'
  | 'investments'
  | 'cashflow'
  | 'assets'
  | 'liabilities';