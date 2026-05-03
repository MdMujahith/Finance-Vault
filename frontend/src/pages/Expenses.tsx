import React, { useEffect, useState, useRef } from 'react';
import {
  PlusCircle, Trash2, Edit2, Receipt,
  UtensilsCrossed, Car, Zap, ShoppingBag,
  HeartPulse, Clapperboard, BookOpen, Home, PiggyBank, Package,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import './Expenses.css';


const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

interface Expense {
  id: number; title: string; category: string;
  amount: number; date: string; month: string;
  notes: string | null; created_at: string;
}
interface Summary {
  total: number;
  by_category: Record<string, number>;
  monthly: { month: string; total: number }[];
}

// ── Category config — Lucide icons, no emojis ──────────────────────────
const CATS: Record<string, { color: string; bg: string; Icon: LucideIcon }> = {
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
const CAT_KEYS = Object.keys(CATS);

function fmt(n: number) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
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

// ── Category icon cell ─────────────────────────────────────────────────
function CatIcon({ category }: { category: string }) {
  const cfg = CATS[category] ?? CATS.other;
  const { Icon } = cfg;
  return (
    <div style={{ width: 38, height: 38, borderRadius: 10, background: cfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Icon size={18} color={cfg.color} strokeWidth={1.8} />
    </div>
  );
}

// ── Add / Edit Modal ───────────────────────────────────────────────────
function ExpenseModal({ initial, onClose, onSave, defaultDate }: {
  initial?: Expense | null;
  onClose: () => void;
  onSave: (e: Expense) => void;
  defaultDate: string;
}) {
  const editing = !!initial;
  const [title,  setTitle]  = useState(initial?.title    ?? '');
  const [cat,    setCat]    = useState(initial?.category ?? 'food');
  const [amount, setAmount] = useState(initial?.amount?.toString() ?? '');
  const [date,   setDate]   = useState(initial?.date     ?? defaultDate);
  const [notes,  setNotes]  = useState(initial?.notes    ?? '');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const save = async () => {
    setError('');
    if (!title.trim())          { setError('Title is required'); return; }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { setError('Enter a valid amount'); return; }
    if (!date)                  { setError('Date is required'); return; }
    setSaving(true);
    try {
      const url    = editing ? `${API}/expenses/${initial!.id}` : `${API}/expenses`;
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), category: cat, amount: amt, date, notes: notes || null }),
      });
      if (!res.ok) throw new Error(await res.text());
      onSave(await res.json());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Save failed');
      setSaving(false);
    }
  };

  const catCfg = CATS[cat] ?? CATS.other;
  const { Icon: PreviewIcon } = catCfg;
  const lbl: React.CSSProperties = { display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 500, marginBottom: 5 };

  return (
    <div className="em-overlay" onClick={onClose}>
      <div className="em-card" onClick={e => e.stopPropagation()}>
        <div className="em-handle" />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <h2 style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>
            {editing ? 'Edit Expense' : 'Add Expense'}
          </h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: 20, padding: 4 }}>✕</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={lbl}>Title *</label>
            <input className="em-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Swiggy dinner" autoFocus />
          </div>
          <div>
            <label style={lbl}>Category *</label>
            <select className="em-input" value={cat} onChange={e => setCat(e.target.value)}>
              {CAT_KEYS.map(k => <option key={k} value={k}>{k.charAt(0).toUpperCase() + k.slice(1)}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Date *</label>
            <input className="em-input" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={lbl}>Amount (₹) *</label>
            <input className="em-input" type="number" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" min="0" step="any" />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={lbl}>Notes</label>
            <input className="em-input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes…" />
          </div>
        </div>

        {/* Live preview — uses Lucide icon */}
        {amount && !isNaN(parseFloat(amount)) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: catCfg.bg, border: `1px solid ${catCfg.color}30`, borderRadius: 10, padding: '10px 14px', marginTop: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: catCfg.bg, border: `1px solid ${catCfg.color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <PreviewIcon size={18} color={catCfg.color} strokeWidth={1.8} />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{title || 'Expense'}</div>
              <div style={{ fontSize: 18, fontWeight: 600, color: catCfg.color, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(parseFloat(amount))}</div>
            </div>
          </div>
        )}

        {error && (
          <div style={{ background: 'var(--red-bg)', border: '1px solid rgba(229,57,53,.25)', borderRadius: 8, padding: '8px 12px', marginTop: 14, color: 'var(--red-text)', fontSize: 12 }}>
            {error}
          </div>
        )}

        <div className="em-actions-row">
          <button onClick={onClose} style={{ background: 'none', border: '1px solid var(--border-md)', borderRadius: 20, padding: '8px 18px', color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          <button onClick={save} disabled={saving} style={{ background: '#e53935', border: 'none', borderRadius: 20, padding: '8px 20px', color: '#fff', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer', fontWeight: 500, opacity: saving ? .7 : 1 }}>
            {saving ? 'Saving…' : editing ? 'Update' : 'Add Expense'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────
export default function Expenses() {
  const [expenses,  setExpenses]  = useState<Expense[]>([]);
  const [summary,   setSummary]   = useState<Summary | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [modal,     setModal]     = useState<'add' | 'edit' | null>(null);
  const [selected,  setSelected]  = useState<Expense | null>(null);
  const [filterMon, setFilterMon] = useState(thisMonth());
  const [filterCat, setFilterCat] = useState('all');
  const [view,      setView]      = useState<'list' | 'analytics'>('list');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const signal = controller.signal;
    const run = async () => {
      setLoading(true); setError('');
      try {
        const catParam = filterCat !== 'all' ? `&category=${filterCat}` : '';
        const [eR, sR] = await Promise.all([
          fetch(`${API}/expenses?month=${filterMon}${catParam}`, { signal }),
          fetch(`${API}/expenses/summary?month=${filterMon}`, { signal }),
        ]);
        if (!signal.aborted) { setExpenses(await eR.json()); setSummary(await sR.json()); }
      } catch (e: unknown) {
        if (e instanceof Error && e.name !== 'AbortError') setError('Failed to load expenses');
      } finally { if (!signal.aborted) setLoading(false); }
    };
    run();
    return () => { controller.abort(); };
  }, [filterMon, filterCat]);

  const handleMonthChange = (mon: string) => { setFilterCat('all'); setFilterMon(mon); };

  const reloadSummary = () => {
    fetch(`${API}/expenses/summary?month=${filterMon}`)
      .then(r => r.json()).then(setSummary).catch(() => {});
  };

  const handleSave = (exp: Expense) => {
    setExpenses(prev => {
      const idx = prev.findIndex(x => x.id === exp.id);
      if (idx >= 0) { const n = [...prev]; n[idx] = exp; return n; }
      return [exp, ...prev];
    });
    setModal(null);
    reloadSummary();
  };

  const handleDelete = async (id: number) => {
    await fetch(`${API}/expenses/${id}`, { method: 'DELETE' });
    setExpenses(prev => prev.filter(e => e.id !== id));
    reloadSummary();
  };

  const monthTotal  = expenses.reduce((s, e) => s + e.amount, 0);
  const dailyAvg    = monthTotal > 0 ? monthTotal / new Date(filterMon + '-01').getDate() : 0;
  const topCat      = summary?.by_category ? Object.entries(summary.by_category)[0] : null;
  const catData     = summary ? Object.entries(summary.by_category).map(([name, value]) => ({ name, value, color: CATS[name]?.color ?? '#757575' })) : [];
  const monthlyData = summary?.monthly.map(m => ({ month: monthLabel(m.month), total: m.total })) ?? [];

  const availMonths: string[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    availMonths.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
  }

  const inp: React.CSSProperties = {
    width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-md)',
    borderRadius: 8, padding: '9px 12px', color: 'var(--text-1)',
    fontFamily: "'Google Sans Text', sans-serif", fontSize: 14,
    outline: 'none', boxSizing: 'border-box',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>Expenses</h2>
          <p style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>Track every rupee you spend</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', background: 'var(--bg-hover)', borderRadius: 20, padding: 3, gap: 2 }}>
            {(['list', 'analytics'] as const).map(v => (
              <button key={v} onClick={() => setView(v)} style={{
                fontSize: 12, fontWeight: 500, padding: '4px 14px', borderRadius: 16, border: 'none', cursor: 'pointer',
                fontFamily: "'Google Sans', sans-serif", transition: 'all .15s', minHeight: 30,
                background: view === v ? 'var(--blue)' : 'transparent',
                color: view === v ? '#fff' : 'var(--text-2)',
              }}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <button
            className="page-fab-desktop"
            onClick={() => { setSelected(null); setModal('add'); }}
            style={{ display: 'flex', alignItems: 'center', gap: 7, background: '#e53935', color: '#fff', border: 'none', borderRadius: 20, padding: '8px 18px', fontSize: 13, fontFamily: "'Google Sans', sans-serif", fontWeight: 500, cursor: 'pointer', minHeight: 36 }}>
            <PlusCircle size={15} /> Add Expense
          </button>
        </div>
      </div>

      {error && <div style={{ background: 'var(--red-bg)', borderRadius: 8, padding: '8px 14px', fontSize: 12, color: 'var(--red-text)' }}>{error}</div>}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={filterMon} onChange={e => handleMonthChange(e.target.value)}
          style={{ ...inp, width: 'auto', fontSize: 13, padding: '6px 12px', WebkitAppearance: 'none' }}>
          {availMonths.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {['all', ...CAT_KEYS.filter(k => summary?.by_category[k] != null)].map(k => (
            <button key={k} onClick={() => setFilterCat(k)} style={{
              fontSize: 11, fontWeight: 600, padding: '5px 12px', borderRadius: 20, cursor: 'pointer',
              fontFamily: "'Google Sans', sans-serif", border: 'none', minHeight: 30,
              background: filterCat === k ? (k === 'all' ? 'var(--blue)' : CATS[k]?.color ?? 'var(--blue)') : 'var(--bg-hover)',
              color: filterCat === k ? '#fff' : 'var(--text-2)',
            }}>
              {k === 'all' ? 'All' : k.charAt(0).toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
        {[
          { label: 'Month total',  value: fmt(monthTotal),            color: 'var(--red-text)' },
          { label: 'Daily avg',    value: fmt(dailyAvg),              color: 'var(--text-1)'   },
          { label: 'Transactions', value: expenses.length.toString(), color: 'var(--text-1)'   },
          { label: 'Top category',
            value: topCat ? topCat[0].charAt(0).toUpperCase() + topCat[0].slice(1) : '—',
            color: topCat ? (CATS[topCat[0]]?.color ?? 'var(--text-1)') : 'var(--text-2)' },
        ].map(s => (
          <div key={s.label} className="card" style={{ padding: '14px 16px' }}>
            <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--text-2)', marginBottom: 6 }}>{s.label}</div>
            <div style={{ fontSize: 18, fontWeight: 500, color: s.color, fontFamily: "'Google Sans Mono', monospace", textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Analytics view */}
      {view === 'analytics' && (
        <div className="exp-analytics">
          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', marginBottom: 14, fontFamily: "'Google Sans', sans-serif" }}>Monthly spending</div>
            {monthlyData.length < 2 ? (
              <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', fontSize: 13 }}>Need 2+ months of data</div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={monthlyData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} stroke="var(--text-2)" />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} stroke="var(--text-2)" tickFormatter={v => v >= 1000 ? `₹${Math.round(v/1000)}K` : `₹${v}`} />
                  <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)', borderRadius: 8, fontSize: 12 }} formatter={(v: unknown) => [fmt(v as number), 'Spent']} />
                  <Bar dataKey="total" radius={[5, 5, 0, 0]} fill="#e53935" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', marginBottom: 8, fontFamily: "'Google Sans', sans-serif" }}>
              By category — {monthLabel(filterMon)}
            </div>
            {catData.length === 0 ? (
              <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', fontSize: 13 }}>No expenses this month</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={130}>
                  <PieChart>
                    <Pie data={catData} cx="50%" cy="50%" innerRadius={36} outerRadius={58} paddingAngle={2} dataKey="value" strokeWidth={0}>
                      {catData.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)', borderRadius: 8, fontSize: 11 }} formatter={(v: unknown) => [fmt(v as number)]} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {catData.map(d => {
                    const { Icon } = CATS[d.name] ?? CATS.other;
                    return (
                      <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <Icon size={13} color={d.color} strokeWidth={1.8} />
                        <span style={{ fontSize: 12, color: 'var(--text-3)', flex: 1, textTransform: 'capitalize' }}>{d.name}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-2)' }}>{fmt(d.value)}</span>
                        <span style={{ fontSize: 11, fontWeight: 600, color: d.color }}>{Math.round(d.value / monthTotal * 100)}%</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="card exp-full" style={{ padding: '18px 20px' }}>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', marginBottom: 12, fontFamily: "'Google Sans', sans-serif" }}>
              Category breakdown — {monthLabel(filterMon)}
            </div>
            {catData.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--text-2)', fontSize: 13, padding: '20px 0' }}>No data</p>
            ) : catData.map(d => {
              const { Icon } = CATS[d.name] ?? CATS.other;
              return (
                <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <Icon size={16} color={d.color} strokeWidth={1.8} style={{ flexShrink: 0, width: 24 }} />
                  <span className="exp-bd-name">{d.name}</span>
                  <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 3, width: `${Math.round(d.value / (catData[0]?.value || 1) * 100)}%`, background: d.color, transition: 'width .5s' }} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans Mono', monospace", minWidth: 80, textAlign: 'right' }}>{fmt(d.value)}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-2)', minWidth: 36, textAlign: 'right' }}>{Math.round(d.value / monthTotal * 100)}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* List view */}
      {view === 'list' && (
        <div className="card" style={{ padding: '16px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Receipt size={15} style={{ color: 'var(--text-2)' }} />
              <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', fontFamily: "'Google Sans', sans-serif" }}>
                Transactions {expenses.length > 0 && <span style={{ fontSize: 12, color: 'var(--text-2)', fontWeight: 400 }}>({expenses.length})</span>}
              </span>
            </div>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace" }}>
              {fmt(monthTotal)}
            </span>
          </div>

          {loading && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[1,2,3,4].map(i => <div key={i} style={{ height: 52, background: 'var(--bg-hover)', borderRadius: 8, opacity: 1 - i * 0.2 }} />)}
            </div>
          )}

          {!loading && expenses.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-2)', fontSize: 13 }}>
              <Receipt size={32} style={{ opacity: .3, marginBottom: 10, display: 'block', margin: '0 auto 10px' }} />
              <p style={{ margin: 0 }}>No expenses for {monthLabel(filterMon)}.</p>
            </div>
          )}

          {!loading && expenses.map((exp, idx) => {
            const cfg      = CATS[exp.category] ?? CATS.other;
            const showDate = idx === 0 || expenses[idx - 1].date !== exp.date;
            return (
              <React.Fragment key={exp.id}>
                {showDate && (
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-2)', letterSpacing: '.06em', textTransform: 'uppercase', padding: '10px 0 4px', borderTop: idx > 0 ? '1px solid var(--border)' : 'none', marginTop: idx > 0 ? 4 : 0 }}>
                    {new Date(exp.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}
                  </div>
                )}
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 4px', borderRadius: 8, transition: 'background .12s' }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-hover)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  {/* Category icon using Lucide */}
                  <CatIcon category={exp.category} />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{exp.title}</div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 2 }}>
                      <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 7px', borderRadius: 8, background: cfg.bg, color: cfg.color, textTransform: 'capitalize' }}>{exp.category}</span>
                      {exp.notes && <span className="exp-row-note" style={{ fontSize: 11, color: 'var(--text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>{exp.notes}</span>}
                    </div>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace", flexShrink: 0 }}>
                    -{fmt(exp.amount)}
                  </div>
                  <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                    <button className="exp-row-btn edit" onClick={() => { setSelected(exp); setModal('edit'); }}><Edit2 size={13} /></button>
                    <button className="exp-row-btn del"  onClick={() => handleDelete(exp.id)}><Trash2 size={13} /></button>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Mobile FAB */}
      <button
        className="page-fab"
        onClick={() => { setSelected(null); setModal('add'); }}
        style={{ background: '#e53935', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: "'Google Sans', sans-serif" }}
      >
        <PlusCircle size={18} /> Add Expense
      </button>

      {(modal === 'add' || modal === 'edit') && (
        <ExpenseModal
          initial={modal === 'edit' ? selected : null}
          onClose={() => setModal(null)}
          onSave={handleSave}
          defaultDate={
            modal === 'edit'
              ? (selected?.date ?? todayStr())
              : filterMon === thisMonth() ? todayStr() : filterMon + '-01'
          }
        />
      )}
    </div>
  );
}
