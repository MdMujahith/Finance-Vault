/**
 * CashFlow.tsx
 * ────────────
 * Changes from original:
 * 1. Removed getToken() + authHeaders() (HttpOnly Cookie Migration)
 * 2. Added fetchOpts() helper to automatically inject credentials: 'include'
 * 3. Updated API base URL to use the new /api/v1 routing
 * 4. ✨ INTEGRATED: Custom ConfirmDeleteModal for safe deletions (Expenses & Income)
 * 5. All existing tabs, charts, modals, mobile sheet — UNTOUCHED
 */
import React, { useEffect, useState, useRef } from 'react';
import {
  PlusCircle, Trash2, Edit2, Receipt,
  TrendingUp, Wallet, ArrowUpCircle, ArrowDownCircle,
  Briefcase, Home, DollarSign, BarChart2, Package,
  UtensilsCrossed, Car, Zap, ShoppingBag, HeartPulse,
  Clapperboard, BookOpen, PiggyBank,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import { useSettings } from '../contexts/SettingsContext';
import ConfirmDeleteModal from '../components/ui/ConfirmDeleteModal'; // ✨ NEW IMPORT
import { API, fetchOpts } from '../lib/api';
import './CashFlow.css';

// ── Types ──────────────────────────────────────────────────────────────
interface Expense {
  id: number; title: string; category: string;
  amount: number; date: string; month: string;
  notes: string | null; created_at: string;
}
interface Income {
  id: number; name: string; source_type: string;
  amount: number; frequency: string; month: string;
  date: string; notes: string | null; created_at: string;
}
interface ExpenseSummary {
  total: number;
  by_category: Record<string, number>;
  monthly: { month: string; total: number }[];
}
interface IncomeSummary {
  total: number;
  by_type: Record<string, number>;
  monthly: { month: string; total: number }[];
}

interface Props {
  formatAmount?: (n: number) => string;
}

// ── Config — unchanged ─────────────────────────────────────────────────
const EXPENSE_CATS: Record<string, { color: string; bg: string; Icon: LucideIcon }> = {
  food:          { color: '#e53935', bg: 'rgba(229,57,53,.1)',   Icon: UtensilsCrossed },
  transport:     { color: '#fb8c00', bg: 'rgba(251,140,0,.1)',   Icon: Car             },
  utilities:     { color: '#1e88e5', bg: 'rgba(30,136,229,.1)',  Icon: Zap             },
  shopping:      { color: '#8e24aa', bg: 'rgba(142,36,170,.1)',  Icon: ShoppingBag     },
  health:        { color: '#00897b', bg: 'rgba(0,137,123,.1)',   Icon: HeartPulse      },
  entertainment: { color: '#f9a825', bg: 'rgba(249,168,37,.1)',  Icon: Clapperboard    },
  education:     { color: '#3949ab', bg: 'rgba(57,73,171,.1)',   Icon: BookOpen        },
  rent:          { color: '#6d4c41', bg: 'rgba(109,76,65,.1)',   Icon: Home            },
  savings:       { color: '#43a047', bg: 'rgba(67,160,71,.1)',   Icon: PiggyBank       },
  other:         { color: '#757575', bg: 'rgba(117,117,117,.1)', Icon: Package         },
};
const EXPENSE_KEYS = Object.keys(EXPENSE_CATS);

const INCOME_TYPES: Record<string, { color: string; bg: string; Icon: LucideIcon; label: string }> = {
  salary:     { color: '#1e88e5', bg: 'rgba(30,136,229,.1)',  Icon: Briefcase,  label: 'Salary'     },
  freelance:  { color: '#00897b', bg: 'rgba(0,137,123,.1)',   Icon: DollarSign, label: 'Freelance'  },
  rental:     { color: '#6d4c41', bg: 'rgba(109,76,65,.1)',   Icon: Home,       label: 'Rental'     },
  business:   { color: '#f9a825', bg: 'rgba(249,168,37,.1)',  Icon: BarChart2,  label: 'Business'   },
  investment: { color: '#34a853', bg: 'rgba(52,168,83,.1)',   Icon: TrendingUp, label: 'Investment' },
  other:      { color: '#757575', bg: 'rgba(117,117,117,.1)', Icon: Wallet,     label: 'Other'      },
};
const INCOME_TYPE_KEYS = Object.keys(INCOME_TYPES);
const FREQUENCIES = ['monthly','quarterly','annual','one_time'] as const;
const FREQ_LABELS: Record<string, string> = { monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Annual', one_time: 'One-time' };

function monthLabel(m: string) {
  const [y, mo] = m.split('-');
  return new Date(+y, +mo - 1).toLocaleString('en-IN', { month: 'short', year: '2-digit' });
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

function CatIcon({ cat, type }: { cat?: string; type?: string }) {
  const cfg = cat ? (EXPENSE_CATS[cat] ?? EXPENSE_CATS.other) : (INCOME_TYPES[type ?? 'other'] ?? INCOME_TYPES.other);
  const { Icon } = cfg;
  return (
    <div style={{ width: 38, height: 38, borderRadius: 10, background: cfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Icon size={17} color={cfg.color} strokeWidth={1.8} />
    </div>
  );
}

// ── Expense Modal ──────────────────────────────────────────────────────
function ExpenseModal({ initial, onClose, onSave, defaultDate }: {
  initial?: Expense | null; onClose: () => void;
  onSave: (e: Expense) => void; defaultDate: string;
}) {
  const editing = !!initial;
  const [title,  setTitle]  = useState(initial?.title    ?? '');
  const [cat,    setCat]    = useState(initial?.category ?? 'food');
  const [amount, setAmount] = useState(initial?.amount?.toString() ?? '');
  const [date,   setDate]   = useState(initial?.date     ?? defaultDate);
  const [notes,  setNotes]  = useState(initial?.notes    ?? '');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const lbl: React.CSSProperties = { display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 500, marginBottom: 5 };

  const save = async () => {
    setError('');
    if (!title.trim()) { setError('Title is required'); return; }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { setError('Enter a valid amount'); return; }
    if (!date) { setError('Date is required'); return; }
    setSaving(true);
    try {
      const url = editing ? `${API}/expenses/${initial!.id}` : `${API}/expenses`;
      const res = await fetch(url, fetchOpts({
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({ title: title.trim(), category: cat, amount: amt, date, notes: notes || null }),
      }));
      if (!res.ok) throw new Error(await res.text());
      onSave(await res.json());
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Save failed'); setSaving(false); }
  };

  return (
    <div className="cf-overlay" onClick={onClose}>
      <div className="cf-modal" onClick={e => e.stopPropagation()}>
        <div className="cf-handle" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <h2 style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>{editing ? 'Edit Expense' : 'Add Expense'}</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: 20, padding: 4 }}>✕</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ gridColumn: '1/-1' }}><label style={lbl}>Title *</label><input className="cf-inp" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Swiggy dinner" autoFocus /></div>
          <div><label style={lbl}>Category *</label><select className="cf-inp" value={cat} onChange={e => setCat(e.target.value)}>{EXPENSE_KEYS.map(k => <option key={k} value={k}>{k.charAt(0).toUpperCase()+k.slice(1)}</option>)}</select></div>
          <div><label style={lbl}>Date *</label><input className="cf-inp" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
          <div style={{ gridColumn: '1/-1' }}><label style={lbl}>Amount *</label><input className="cf-inp" type="number" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" min="0" /></div>
          <div style={{ gridColumn: '1/-1' }}><label style={lbl}>Notes</label><input className="cf-inp" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes…" /></div>
        </div>
        {error && <div style={{ background: 'var(--red-bg)', border: '1px solid rgba(229,57,53,.25)', borderRadius: 8, padding: '8px 12px', marginTop: 14, color: 'var(--red-text)', fontSize: 12 }}>{error}</div>}
        <div className="cf-modal-actions">
          <button onClick={onClose} style={{ background: 'none', border: '1px solid var(--border-md)', borderRadius: 20, padding: '8px 18px', color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          <button onClick={save} disabled={saving} style={{ background: '#e53935', border: 'none', borderRadius: 20, padding: '8px 20px', color: '#fff', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer', fontWeight: 500, opacity: saving ? .7 : 1 }}>
            {saving ? 'Saving…' : editing ? 'Update' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Income Modal ───────────────────────────────────────────────────────
function IncomeModal({ initial, onClose, onSave, defaultMonth, fmtAmt }: {
  initial?: Income | null; onClose: () => void;
  onSave: (i: Income) => void; defaultMonth: string;
  fmtAmt: (n: number) => string;
}) {
  const editing = !!initial;
  const [name,   setName]   = useState(initial?.name        ?? '');
  const [type,   setType]   = useState(initial?.source_type ?? 'salary');
  const [amount, setAmount] = useState(initial?.amount?.toString() ?? '');
  const [freq,   setFreq]   = useState(initial?.frequency   ?? 'monthly');
  const [date,   setDate]   = useState(initial?.date        ?? todayStr());
  const [notes,  setNotes]  = useState(initial?.notes       ?? '');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const month    = date ? date.slice(0, 7) : defaultMonth;
  const lbl: React.CSSProperties = { display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 500, marginBottom: 5 };
  const typeCfg  = INCOME_TYPES[type] ?? INCOME_TYPES.other;

  const save = async () => {
    setError('');
    if (!name.trim()) { setError('Name is required'); return; }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { setError('Enter a valid amount'); return; }
    if (!date) { setError('Date is required'); return; }
    setSaving(true);
    try {
      const url = editing ? `${API}/income/${initial!.id}` : `${API}/income`;
      const res = await fetch(url, fetchOpts({
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({ name: name.trim(), source_type: type, amount: amt, frequency: freq, month, date, notes: notes || null }),
      }));
      if (!res.ok) throw new Error(await res.text());
      onSave(await res.json());
    } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Save failed'); setSaving(false); }
  };

  return (
    <div className="cf-overlay" onClick={onClose}>
      <div className="cf-modal" onClick={e => e.stopPropagation()}>
        <div className="cf-handle" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <h2 style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>{editing ? 'Edit Income' : 'Add Income'}</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: 20, padding: 4 }}>✕</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ gridColumn: '1/-1' }}><label style={lbl}>Source name *</label><input className="cf-inp" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Monthly Salary" autoFocus /></div>
          <div><label style={lbl}>Type *</label><select className="cf-inp" value={type} onChange={e => setType(e.target.value)}>{INCOME_TYPE_KEYS.map(k => <option key={k} value={k}>{INCOME_TYPES[k].label}</option>)}</select></div>
          <div><label style={lbl}>Frequency</label><select className="cf-inp" value={freq} onChange={e => setFreq(e.target.value)}>{FREQUENCIES.map(f => <option key={f} value={f}>{FREQ_LABELS[f]}</option>)}</select></div>
          <div><label style={lbl}>Amount *</label><input className="cf-inp" type="number" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" min="0" /></div>
          <div><label style={lbl}>Date *</label><input className="cf-inp" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
          <div style={{ gridColumn: '1/-1' }}><label style={lbl}>Notes</label><input className="cf-inp" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes…" /></div>
        </div>
        {amount && !isNaN(parseFloat(amount)) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: typeCfg.bg, border: `1px solid ${typeCfg.color}30`, borderRadius: 10, padding: '10px 14px', marginTop: 14 }}>
            <CatIcon type={type} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{name || 'Income'}</div>
              <div style={{ fontSize: 18, fontWeight: 600, color: typeCfg.color, fontFamily: "'Google Sans Mono', monospace" }}>{fmtAmt(parseFloat(amount))}</div>
              <div style={{ fontSize: 11, color: 'var(--text-2)' }}>{FREQ_LABELS[freq]}</div>
            </div>
          </div>
        )}
        {error && <div style={{ background: 'var(--red-bg)', border: '1px solid rgba(229,57,53,.25)', borderRadius: 8, padding: '8px 12px', marginTop: 14, color: 'var(--red-text)', fontSize: 12 }}>{error}</div>}
        <div className="cf-modal-actions">
          <button onClick={onClose} style={{ background: 'none', border: '1px solid var(--border-md)', borderRadius: 20, padding: '8px 18px', color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          <button onClick={save} disabled={saving} style={{ background: 'var(--green)', border: 'none', borderRadius: 20, padding: '8px 20px', color: '#fff', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer', fontWeight: 500, opacity: saving ? .7 : 1 }}>
            {saving ? 'Saving…' : editing ? 'Update' : 'Add Income'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Overview Tab ───────────────────────────────────────────────────────
function OverviewTab({ filterMon, incomeTotal, expenseTotal, incomeSummary, expenseSummary, fmtAmt }: {
  filterMon: string; incomeTotal: number; expenseTotal: number;
  incomeSummary: IncomeSummary | null; expenseSummary: ExpenseSummary | null;
  fmtAmt: (n: number) => string;
}) {
  const savings     = incomeTotal - expenseTotal;
  const savingsRate = incomeTotal > 0 ? Math.round((savings / incomeTotal) * 100) : 0;
  const isHealthy   = savingsRate >= 20;

  const monthMap: Record<string, { income: number; expense: number }> = {};
  incomeSummary?.monthly.forEach(m => {
    if (!monthMap[m.month]) monthMap[m.month] = { income: 0, expense: 0 };
    monthMap[m.month].income = m.total;
  });
  expenseSummary?.monthly.forEach(m => {
    if (!monthMap[m.month]) monthMap[m.month] = { income: 0, expense: 0 };
    monthMap[m.month].expense = m.total;
  });
  const combinedData = Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, v]) => ({ month: monthLabel(month), ...v, savings: v.income - v.expense }));

  const expCatData = expenseSummary
    ? Object.entries(expenseSummary.by_category).map(([name, value]) => ({ name, value, color: EXPENSE_CATS[name]?.color ?? '#757575' }))
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px,1fr))', gap: 10 }}>
        {[
          { label: 'Income',       value: fmtAmt(incomeTotal),       color: 'var(--green-text)', icon: <ArrowUpCircle size={16} color="var(--green-text)" /> },
          { label: 'Expenses',     value: fmtAmt(expenseTotal),      color: 'var(--red-text)',   icon: <ArrowDownCircle size={16} color="var(--red-text)" /> },
          { label: 'Net Savings',  value: fmtAmt(Math.abs(savings)), color: savings >= 0 ? 'var(--green-text)' : 'var(--red-text)', icon: <Wallet size={16} color={savings >= 0 ? 'var(--green-text)' : 'var(--red-text)'} /> },
          { label: 'Savings Rate', value: `${savingsRate}%`,         color: isHealthy ? 'var(--green-text)' : savingsRate > 0 ? '#f9a825' : 'var(--red-text)', icon: null },
        ].map(s => (
          <div key={s.label} className="card" style={{ padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              {s.icon}
              <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--text-2)' }}>{s.label}</div>
            </div>
            <div style={{ fontSize: 18, fontWeight: 600, color: s.color, fontFamily: "'Google Sans Mono', monospace", overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Cash flow bar */}
      {incomeTotal > 0 && (
        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-3)', fontFamily: "'Google Sans', sans-serif" }}>Cash Flow — {monthLabel(filterMon)}</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: isHealthy ? 'var(--green-text)' : 'var(--red-text)', padding: '2px 10px', borderRadius: 10, background: isHealthy ? 'var(--green-bg)' : 'var(--red-bg)' }}>
              {savings >= 0 ? '▲' : '▼'} {savingsRate}% saved
            </span>
          </div>
          {[
            { label: 'Income',   icon: <ArrowUpCircle size={11} />,   value: fmtAmt(incomeTotal),       width: '100%',                                             color: 'var(--green)',  textColor: 'var(--green-text)' },
            { label: 'Expenses', icon: <ArrowDownCircle size={11} />, value: fmtAmt(expenseTotal),      width: `${Math.min((expenseTotal/incomeTotal)*100,100)}%`, color: 'var(--red)',    textColor: 'var(--red-text)'   },
            { label: 'Savings',  icon: <PiggyBank size={11} />,       value: `${savings>=0?'+':''}${fmtAmt(savings)}`, width: `${Math.max(savingsRate,0)}%`, color: savings>=0?'var(--blue)':'var(--red)', textColor: savings>=0?'var(--green-text)':'var(--red-text)' },
          ].map(r => (
            <div key={r.label} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-2)', marginBottom: 5 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>{r.icon} {r.label}</span>
                <span style={{ color: r.textColor, fontWeight: 600 }}>{r.value}</span>
              </div>
              <div style={{ height: 8, background: 'var(--border)', borderRadius: 4, overflow: 'hidden' }}>
                <div className="cf-flow-bar" style={{ width: r.width, background: r.color }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Combined bar chart */}
      {combinedData.length >= 2 && (
        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-3)', marginBottom: 14, fontFamily: "'Google Sans', sans-serif" }}>Income vs Expenses — 6 month trend</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={combinedData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} stroke="var(--text-2)" />
              <YAxis fontSize={11} tickLine={false} axisLine={false} stroke="var(--text-2)"
                tickFormatter={v => v >= 1000 ? `₹${Math.round(v/1000)}K` : `₹${v}`} />
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)', borderRadius: 8, fontSize: 12 }}
                formatter={(v: unknown, name: unknown) => [fmtAmt(v as number), name as string]} />
              <Bar dataKey="income"  name="Income"  radius={[4,4,0,0]} fill="var(--green)" />
              <Bar dataKey="expense" name="Expenses" radius={[4,4,0,0]} fill="var(--red)"   />
              <Bar dataKey="savings" name="Savings"  radius={[4,4,0,0]} fill="var(--blue)"  />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Breakdowns */}
      <div className="cf-analytics">
        {incomeSummary && Object.keys(incomeSummary.by_type).length > 0 && (
          <div className="card" style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-3)', marginBottom: 12, fontFamily: "'Google Sans', sans-serif" }}>Income by type</div>
            {Object.entries(incomeSummary.by_type).map(([k, v]) => {
              const cfg = INCOME_TYPES[k] ?? INCOME_TYPES.other;
              const { Icon } = cfg;
              const pct = incomeTotal > 0 ? Math.round((v / incomeTotal) * 100) : 0;
              return (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 9 }}>
                  <Icon size={13} color={cfg.color} strokeWidth={1.8} style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: 'var(--text-3)', flex: 1, textTransform: 'capitalize' }}>{cfg.label}</span>
                  <div style={{ width: 60, height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: cfg.color, borderRadius: 2, transition: 'width .4s' }} />
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-2)', minWidth: 36, textAlign: 'right' }}>{pct}%</span>
                </div>
              );
            })}
          </div>
        )}
        {expCatData.length > 0 && (
          <div className="card" style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-3)', marginBottom: 12, fontFamily: "'Google Sans', sans-serif" }}>Expenses by category</div>
            {expCatData.map(d => {
              const { Icon } = EXPENSE_CATS[d.name] ?? EXPENSE_CATS.other;
              const pct = expenseTotal > 0 ? Math.round((d.value / expenseTotal) * 100) : 0;
              return (
                <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 9 }}>
                  <Icon size={13} color={d.color} strokeWidth={1.8} style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: 'var(--text-3)', flex: 1, textTransform: 'capitalize' }}>{d.name}</span>
                  <div style={{ width: 60, height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: d.color, borderRadius: 2, transition: 'width .4s' }} />
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--text-2)', minWidth: 36, textAlign: 'right' }}>{pct}%</span>
                </div>
              );
            })}
          </div>
        )}
        {incomeTotal === 0 && expenseTotal === 0 && (
          <div className="card cf-full" style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-2)', fontSize: 13 }}>
            <Wallet size={32} style={{ opacity: .3, margin: '0 auto 12px', display: 'block' }} />
            Add income and expenses to see your cash flow overview.
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main CashFlow Page ─────────────────────────────────────────────────
type Tab = 'overview' | 'expenses' | 'income';

export default function CashFlow({ formatAmount: fmtProp }: Props) {
  const { formatAmount: fmtFromHook } = useSettings();
  const fmtAmt = fmtProp ?? fmtFromHook;

  const [tab,        setTab]        = useState<Tab>('overview');
  const [filterMon,  setFilterMon]  = useState(thisMonth());
  const [filterCat,  setFilterCat]  = useState('all');
  const [filterType, setFilterType] = useState('all');

  const [expenses,   setExpenses]   = useState<Expense[]>([]);
  const [expSummary, setExpSummary] = useState<ExpenseSummary | null>(null);
  const [expLoading, setExpLoading] = useState(true);
  const [expModal,   setExpModal]   = useState<'add'|'edit'|null>(null);
  const [selExp,     setSelExp]     = useState<Expense | null>(null);

  const [incomes,    setIncomes]    = useState<Income[]>([]);
  const [incSummary, setIncSummary] = useState<IncomeSummary | null>(null);
  const [incLoading, setIncLoading] = useState(true);
  const [incModal,   setIncModal]   = useState<'add'|'edit'|null>(null);
  const [selInc,     setSelInc]     = useState<Income | null>(null);

  // ✨ NEW STATE FOR DELETE MODAL
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deletingType, setDeletingType] = useState<'expense' | 'income' | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const expAbortRef = useRef<AbortController | null>(null);
  const incAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (expAbortRef.current) expAbortRef.current.abort();
    const ctrl = new AbortController(); expAbortRef.current = ctrl;
    const signal = ctrl.signal;
    const run = async () => {
      setExpLoading(true);
      try {
        const catParam = filterCat !== 'all' ? `&category=${filterCat}` : '';
        const [eR, sR] = await Promise.all([
          fetch(`${API}/expenses?month=${filterMon}${catParam}`, fetchOpts({ signal })),
          fetch(`${API}/expenses/summary?month=${filterMon}`,    fetchOpts({ signal })),
        ]);
        if (!signal.aborted) { setExpenses(await eR.json()); setExpSummary(await sR.json()); }
      } catch (e: unknown) {
          if (e instanceof Error && e.name !== 'AbortError') { }
      } finally { if (!signal.aborted) setExpLoading(false); }
    };
    run();
    return () => ctrl.abort();
  }, [filterMon, filterCat]);

  useEffect(() => {
    if (incAbortRef.current) incAbortRef.current.abort();
    const ctrl = new AbortController(); incAbortRef.current = ctrl;
    const signal = ctrl.signal;
    const run = async () => {
      setIncLoading(true);
      try {
        const typeParam = filterType !== 'all' ? `&source_type=${filterType}` : '';
        const [iR, sR] = await Promise.all([
          fetch(`${API}/income?month=${filterMon}${typeParam}`, fetchOpts({ signal })),
          fetch(`${API}/income/summary?month=${filterMon}`,     fetchOpts({ signal })),
        ]);
        if (!signal.aborted) { setIncomes(await iR.json()); setIncSummary(await sR.json()); }
      } catch (e: unknown) {
          if (e instanceof Error && e.name !== 'AbortError') { }
      } finally { if (!signal.aborted) setIncLoading(false); }
    };
    run();
    return () => ctrl.abort();
  }, [filterMon, filterType]);

  const handleMonthChange = (mon: string) => { setFilterCat('all'); setFilterType('all'); setFilterMon(mon); };

  const reloadExpSummary = () =>
    fetch(`${API}/expenses/summary?month=${filterMon}`, fetchOpts())
      .then(r => r.json()).then(setExpSummary).catch(() => {});
  const reloadIncSummary = () =>
    fetch(`${API}/income/summary?month=${filterMon}`, fetchOpts())
      .then(r => r.json()).then(setIncSummary).catch(() => {});

  const handleExpSave = (exp: Expense) => {
    setExpenses(prev => { const i = prev.findIndex(x => x.id===exp.id); if(i>=0){const n=[...prev];n[i]=exp;return n;} return [exp,...prev]; });
    setExpModal(null); reloadExpSummary();
  };
  
  const handleIncSave = (inc: Income) => {
    setIncomes(prev => { const i = prev.findIndex(x => x.id===inc.id); if(i>=0){const n=[...prev];n[i]=inc;return n;} return [inc,...prev]; });
    setIncModal(null); reloadIncSummary();
  };
  
  // ✨ UPDATED: Centralized delete confirmation logic for both tabs
  const confirmDelete = async () => {
    if (!deletingId || !deletingType) return;
    setIsDeleting(true);
    try {
      if (deletingType === 'expense') {
        await fetch(`${API}/expenses/${deletingId}`, fetchOpts({ method: 'DELETE' }));
        setExpenses(prev => prev.filter(e => e.id !== deletingId));
        reloadExpSummary();
      } else {
        await fetch(`${API}/income/${deletingId}`, fetchOpts({ method: 'DELETE' }));
        setIncomes(prev => prev.filter(i => i.id !== deletingId));
        reloadIncSummary();
      }
    } catch {
      // Ignore error for now
    } finally {
      setIsDeleting(false);
      setDeletingId(null);
      setDeletingType(null);
    }
  };

  const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);
  const incomeTotal  = incomes.reduce((s, i) => s + i.amount,  0);

  const availMonths: string[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    availMonths.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
  }

  const selInpStyle: React.CSSProperties = {
    background: 'var(--bg-input)', border: '1px solid var(--border-md)',
    borderRadius: 8, padding: '7px 12px', color: 'var(--text-1)',
    fontFamily: "'Google Sans Text', sans-serif", fontSize: 13,
    outline: 'none', boxSizing: 'border-box', WebkitAppearance: 'none',
  };

  const openAdd = () => {
    if (tab === 'income') { setSelInc(null); setIncModal('add'); }
    else { setSelExp(null); setExpModal('add'); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>Cash Flow</h2>
          <p style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>Income, expenses and savings in one view</p>
        </div>
        {tab !== 'overview' && (
          <button className="page-fab-desktop" onClick={openAdd}
            style={{ display: 'flex', alignItems: 'center', gap: 7, background: tab === 'income' ? 'var(--green)' : '#e53935', color: '#fff', border: 'none', borderRadius: 20, padding: '8px 18px', fontSize: 13, fontFamily: "'Google Sans', sans-serif", fontWeight: 500, cursor: 'pointer', minHeight: 36 }}>
            <PlusCircle size={15} /> {tab === 'income' ? 'Add Income' : 'Add Expense'}
          </button>
        )}
      </div>

      {/* Tab bar */}
      <div className="cf-tabs">
        <button className={`cf-tab${tab==='overview'?  ' active':''}`} onClick={() => setTab('overview')}><BarChart2 size={14} /> Overview</button>
        <button className={`cf-tab income${tab==='income'?   ' active':''}`} onClick={() => setTab('income')}>
          <ArrowUpCircle size={14} /> Income
          {incomeTotal > 0 && <span style={{ fontSize:10, background:'var(--green-bg)', color:'var(--green-text)', padding:'1px 6px', borderRadius:8, fontWeight:600 }}>{fmtAmt(incomeTotal)}</span>}
        </button>
        <button className={`cf-tab expense${tab==='expenses'? ' active':''}`} onClick={() => setTab('expenses')}>
          <ArrowDownCircle size={14} /> Expenses
          {expenseTotal > 0 && <span style={{ fontSize:10, background:'var(--red-bg)', color:'var(--red-text)', padding:'1px 6px', borderRadius:8, fontWeight:600 }}>{fmtAmt(expenseTotal)}</span>}
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={filterMon} onChange={e => handleMonthChange(e.target.value)} style={{ ...selInpStyle, width: 'auto' }}>
          {availMonths.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        {tab === 'expenses' && (
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {['all', ...EXPENSE_KEYS.filter(k => expSummary?.by_category[k] != null)].map(k => (
              <button key={k} onClick={() => setFilterCat(k)} style={{ fontSize:11, fontWeight:600, padding:'5px 11px', borderRadius:20, cursor:'pointer', fontFamily:"'Google Sans', sans-serif", border:'none', minHeight:30, background: filterCat===k?(k==='all'?'var(--blue)':EXPENSE_CATS[k]?.color??'var(--blue)'):'var(--bg-hover)', color: filterCat===k?'#fff':'var(--text-2)' }}>
                {k === 'all' ? 'All' : k.charAt(0).toUpperCase()+k.slice(1)}
              </button>
            ))}
          </div>
        )}
        {tab === 'income' && (
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {['all', ...INCOME_TYPE_KEYS.filter(k => incSummary?.by_type[k] != null)].map(k => (
              <button key={k} onClick={() => setFilterType(k)} style={{ fontSize:11, fontWeight:600, padding:'5px 11px', borderRadius:20, cursor:'pointer', fontFamily:"'Google Sans', sans-serif", border:'none', minHeight:30, background: filterType===k?(k==='all'?'var(--blue)':INCOME_TYPES[k]?.color??'var(--blue)'):'var(--bg-hover)', color: filterType===k?'#fff':'var(--text-2)' }}>
                {k === 'all' ? 'All' : INCOME_TYPES[k]?.label ?? k}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'overview' && (
        <OverviewTab filterMon={filterMon} incomeTotal={incomeTotal} expenseTotal={expenseTotal} incomeSummary={incSummary} expenseSummary={expSummary} fmtAmt={fmtAmt} />
      )}

      {/* Expenses list */}
      {tab === 'expenses' && (
        <div className="card" style={{ padding: '16px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Receipt size={14} style={{ color: 'var(--text-2)' }} />
              <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', fontFamily: "'Google Sans', sans-serif" }}>
                Transactions {expenses.length > 0 && <span style={{ fontSize: 12, color: 'var(--text-2)', fontWeight: 400 }}>({expenses.length})</span>}
              </span>
            </div>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtAmt(expenseTotal)}</span>
          </div>
          {expLoading && [1,2,3,4].map(i => <div key={i} style={{ height:52, background:'var(--bg-hover)', borderRadius:8, marginBottom:8, opacity:1-i*0.2 }} />)}
          {!expLoading && expenses.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-2)', fontSize: 13 }}>
              <Receipt size={32} style={{ opacity:.3, display:'block', margin:'0 auto 12px' }} />
              <p style={{ margin: 0 }}>No expenses for {monthLabel(filterMon)}.</p>
            </div>
          )}
          {!expLoading && expenses.map((exp, idx) => {
            const cfg = EXPENSE_CATS[exp.category] ?? EXPENSE_CATS.other;
            const showDate = idx === 0 || expenses[idx-1].date !== exp.date;
            return (
              <React.Fragment key={exp.id}>
                {showDate && (
                  <div style={{ fontSize:11, fontWeight:600, color:'var(--text-2)', letterSpacing:'.06em', textTransform:'uppercase', padding:'10px 0 4px', borderTop:idx>0?'1px solid var(--border)':'none', marginTop:idx>0?4:0 }}>
                    {new Date(exp.date+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short'})}
                  </div>
                )}
                <div className="cf-row">
                  <CatIcon cat={exp.category} />
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:13, fontWeight:500, color:'var(--text-1)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{exp.title}</div>
                    <div style={{ display:'flex', gap:6, alignItems:'center', marginTop:2 }}>
                      <span style={{ fontSize:10, fontWeight:600, padding:'1px 7px', borderRadius:8, background:cfg.bg, color:cfg.color, textTransform:'capitalize' }}>{exp.category}</span>
                      {exp.notes && <span className="cf-row-note" style={{ fontSize:11, color:'var(--text-2)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:120 }}>{exp.notes}</span>}
                    </div>
                  </div>
                  <div style={{ fontSize:14, fontWeight:600, color:'var(--red-text)', fontFamily:"'Google Sans Mono', monospace", flexShrink:0 }}>-{fmtAmt(exp.amount)}</div>
                  <div style={{ display:'flex', gap:2, flexShrink:0 }}>
                    <button className="cf-row-btn edit" onClick={() => { setSelExp(exp); setExpModal('edit'); }}><Edit2 size={13}/></button>
                    {/* ✨ TRASH ICON OPENS EXPENSE MODAL */}
                    <button className="cf-row-btn del"  onClick={() => { setDeletingId(exp.id); setDeletingType('expense'); }}><Trash2 size={13}/></button>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Income list */}
      {tab === 'income' && (
        <div className="card" style={{ padding: '16px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrendingUp size={14} style={{ color: 'var(--text-2)' }} />
              <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', fontFamily: "'Google Sans', sans-serif" }}>
                Income {incomes.length > 0 && <span style={{ fontSize: 12, color: 'var(--text-2)', fontWeight: 400 }}>({incomes.length})</span>}
              </span>
            </div>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--green-text)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtAmt(incomeTotal)}</span>
          </div>
          {incLoading && [1,2,3].map(i => <div key={i} style={{ height:52, background:'var(--bg-hover)', borderRadius:8, marginBottom:8, opacity:1-i*0.2 }} />)}
          {!incLoading && incomes.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-2)', fontSize: 13 }}>
              <Wallet size={32} style={{ opacity:.3, display:'block', margin:'0 auto 12px' }} />
              <p style={{ margin: 0 }}>No income recorded for {monthLabel(filterMon)}.</p>
            </div>
          )}
          {!incLoading && incomes.map((inc, idx) => {
            const cfg = INCOME_TYPES[inc.source_type] ?? INCOME_TYPES.other;
            const { Icon } = cfg;
            const showDate = idx === 0 || incomes[idx-1].date !== inc.date;
            return (
              <React.Fragment key={inc.id}>
                {showDate && (
                  <div style={{ fontSize:11, fontWeight:600, color:'var(--text-2)', letterSpacing:'.06em', textTransform:'uppercase', padding:'10px 0 4px', borderTop:idx>0?'1px solid var(--border)':'none', marginTop:idx>0?4:0 }}>
                    {new Date(inc.date+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short'})}
                  </div>
                )}
                <div className="cf-row">
                  <div style={{ width:38, height:38, borderRadius:10, background:cfg.bg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    <Icon size={17} color={cfg.color} strokeWidth={1.8} />
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:13, fontWeight:500, color:'var(--text-1)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{inc.name}</div>
                    <div style={{ display:'flex', gap:6, alignItems:'center', marginTop:2 }}>
                      <span style={{ fontSize:10, fontWeight:600, padding:'1px 7px', borderRadius:8, background:cfg.bg, color:cfg.color }}>{cfg.label}</span>
                      <span style={{ fontSize:10, color:'var(--text-2)' }}>{FREQ_LABELS[inc.frequency]}</span>
                    </div>
                  </div>
                  <div style={{ fontSize:14, fontWeight:600, color:'var(--green-text)', fontFamily:"'Google Sans Mono', monospace", flexShrink:0 }}>+{fmtAmt(inc.amount)}</div>
                  <div style={{ display:'flex', gap:2, flexShrink:0 }}>
                    <button className="cf-row-btn edit" onClick={() => { setSelInc(inc); setIncModal('edit'); }}><Edit2 size={13}/></button>
                    {/* ✨ TRASH ICON OPENS INCOME MODAL */}
                    <button className="cf-row-btn del"  onClick={() => { setDeletingId(inc.id); setDeletingType('income'); }}><Trash2 size={13}/></button>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {tab !== 'overview' && (
        <button className="page-fab" onClick={openAdd}
          style={{ background: tab === 'income' ? 'var(--green)' : '#e53935', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: "'Google Sans', sans-serif" }}>
          <PlusCircle size={18} /> {tab === 'income' ? 'Add Income' : 'Add Expense'}
        </button>
      )}

      {(expModal === 'add' || expModal === 'edit') && (
        <ExpenseModal initial={expModal==='edit'?selExp:null} onClose={() => setExpModal(null)} onSave={handleExpSave}
          defaultDate={filterMon===thisMonth()?todayStr():filterMon+'-01'} />
      )}
      {(incModal === 'add' || incModal === 'edit') && (
        <IncomeModal initial={incModal==='edit'?selInc:null} onClose={() => setIncModal(null)} onSave={handleIncSave}
          defaultMonth={filterMon} fmtAmt={fmtAmt} />
      )}
      
      {/* ✨ RENDER THE DELETE CONFIRMATION MODAL */}
      {deletingId !== null && deletingType !== null && (
        <ConfirmDeleteModal
          itemName={deletingType === 'expense' 
            ? (expenses.find(e => e.id === deletingId)?.title || "this expense") 
            : (incomes.find(i => i.id === deletingId)?.name || "this income")
          }
          onConfirm={confirmDelete}
          onCancel={() => { setDeletingId(null); setDeletingType(null); }}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
}
