/**
 * Goals.tsx
 * ──────────
 * Changes from original:
 * 1. useSettings() for formatAmount — all ₹ hardcodes replaced
 * 2. Removed getToken() + authHeaders() (HttpOnly Cookie Migration)
 * 3. Added fetchOpts() helper + /api/v1 URL fix
 * 4. ✨ INTEGRATED: Custom ConfirmDeleteModal for safe deletions
 * 5. All existing logic, layout, mobile sheet, desktop modal — unchanged
 */
import React, { useEffect, useState } from 'react';
import { PlusCircle, Trash2, Plus, Minus, Target, CheckCircle2, Edit2 } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import ConfirmDeleteModal from '../components/ui/ConfirmDeleteModal';
import { API, fetchOpts } from '../lib/api';
import './Goals.css';

interface Goal {
  id: number; name: string; category: string;
  target_amount: number; current_amount: number;
  progress_pct: number; remaining: number;
  target_date: string | null; days_left: number | null;
  is_complete: boolean; notes: string | null; created_at: string;
}

// Props — formatAmount optional (falls back to hook if not passed)
interface Props {
  formatAmount?: (n: number) => string;
}

const CAT_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
  emergency:  { color: '#f9a825', bg: 'rgba(249,168,37,.12)',  label: 'Emergency Fund' },
  investment: { color: '#34a853', bg: 'rgba(52,168,83,.12)',   label: 'Investment'     },
  purchase:   { color: '#4285f4', bg: 'rgba(66,133,244,.12)',  label: 'Purchase'       },
  travel:     { color: '#00acc1', bg: 'rgba(0,172,193,.12)',   label: 'Travel'         },
  education:  { color: '#9c27b0', bg: 'rgba(156,39,176,.12)', label: 'Education'      },
  retirement: { color: '#e53935', bg: 'rgba(229,57,53,.12)',   label: 'Retirement'     },
  other:      { color: '#9e9e9e', bg: 'rgba(158,158,158,.12)', label: 'Other'          },
};
const CATEGORIES = Object.keys(CAT_CONFIG);

function daysLabel(d: number | null): string {
  if (d === null) return '';
  if (d < 0)   return `${Math.abs(d)}d overdue`;
  if (d === 0) return 'Due today';
  if (d < 30)  return `${d}d left`;
  if (d < 365) return `${Math.round(d / 30)}mo left`;
  return `${(d / 365).toFixed(1)}y left`;
}

function ProgressBar({ pct, color, complete }: { pct: number; color: string; complete: boolean }) {
  return (
    <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden', margin: '8px 0' }}>
      <div style={{ height: '100%', borderRadius: 3, width: `${pct}%`, background: complete ? '#34a853' : color, transition: 'width .5s ease' }} />
    </div>
  );
}

// ── Add / Edit Modal ───────────────────────────────────────────────────
function GoalModal({ initial, onClose, onSave, fmt: _fmt }: {
  initial?: Goal | null; onClose: () => void;
  onSave: (g: Goal) => void; fmt: (n: number) => string;
}) {
  const [name,    setName]    = useState(initial?.name           ?? '');
  const [cat,     setCat]     = useState(initial?.category       ?? 'emergency');
  const [target,  setTarget]  = useState(initial?.target_amount?.toString()  ?? '');
  const [current, setCurrent] = useState(initial?.current_amount?.toString() ?? '0');
  const [date,    setDate]    = useState(initial?.target_date    ?? '');
  const [notes,   setNotes]   = useState(initial?.notes          ?? '');
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState('');
  const editing = !!initial;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const lbl: React.CSSProperties = {
    display: 'block', fontSize: 12, color: 'var(--text-2)',
    fontWeight: 500, marginBottom: 5,
  };

  const save = async () => {
    setError('');
    if (!name.trim()) { setError('Name is required'); return; }
    const t = parseFloat(target), c = parseFloat(current);
    if (isNaN(t) || t <= 0) { setError('Enter a valid target amount'); return; }
    if (isNaN(c) || c < 0)  { setError('Enter a valid current amount'); return; }
    setSaving(true);
    try {
      const url = editing ? `${API}/goals/${initial!.id}` : `${API}/goals`;
      const res = await fetch(url, fetchOpts({
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: name.trim(), category: cat,
          target_amount: t, current_amount: c,
          target_date: date || null, notes: notes || null,
        }),
      }));
      if (!res.ok) throw new Error(await res.text());
      onSave(await res.json());
    } catch (e: any) { setError(e.message ?? 'Save failed'); setSaving(false); }
  };

  return (
    <div className="gm-overlay" onClick={onClose}>
      <div className="gm-card" onClick={e => e.stopPropagation()}>
        <div className="gm-handle" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <h2 style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>
            {editing ? 'Edit Goal' : 'New Goal'}
          </h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: 20, padding: 4 }}>✕</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={lbl}>Goal name</label>
            <input className="gm-inp" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Emergency Fund" autoFocus />
          </div>
          <div>
            <label style={lbl}>Category</label>
            <select className="gm-inp" value={cat} onChange={e => setCat(e.target.value)}>
              {CATEGORIES.map(c => <option key={c} value={c}>{CAT_CONFIG[c].label}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Target date</label>
            <input className="gm-inp" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <label style={lbl}>Target amount</label>
            <input className="gm-inp" type="number" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} placeholder="500000" min="0" />
          </div>
          <div>
            <label style={lbl}>Current amount</label>
            <input className="gm-inp" type="number" inputMode="decimal" value={current} onChange={e => setCurrent(e.target.value)} placeholder="0" min="0" />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={lbl}>Notes (optional)</label>
            <input className="gm-inp" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any notes…" />
          </div>
        </div>

        {target && current && !isNaN(parseFloat(target)) && (
          <div style={{ background: 'var(--bg-hover)', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-2)', marginBottom: 6 }}>
              <span>Progress preview</span>
              <span style={{ fontWeight: 500, color: 'var(--text-1)' }}>
                {Math.min(Math.round((parseFloat(current) / parseFloat(target)) * 100), 100)}%
              </span>
            </div>
            <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: 3, width: `${Math.min((parseFloat(current) / parseFloat(target)) * 100, 100)}%`, background: CAT_CONFIG[cat]?.color ?? '#4285f4', transition: 'width .3s' }} />
            </div>
          </div>
        )}

        {error && (
          <div style={{ background: 'var(--red-bg)', border: '1px solid rgba(229,57,53,.25)', borderRadius: 8, padding: '8px 12px', marginBottom: 12, color: 'var(--red-text)', fontSize: 12 }}>
            {error}
          </div>
        )}

        <div className="gm-actions">
          <button onClick={onClose} style={{ background: 'none', border: '1px solid var(--border-md)', borderRadius: 20, padding: '8px 18px', color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer' }}>
            Cancel
          </button>
          <button onClick={save} disabled={saving} style={{ background: 'var(--blue)', border: 'none', borderRadius: 20, padding: '8px 20px', color: '#fff', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer', fontWeight: 500, opacity: saving ? .7 : 1 }}>
            {saving ? 'Saving…' : editing ? 'Update' : 'Create Goal'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Contribute Modal ───────────────────────────────────────────────────
function ContributeModal({ goal, onClose, onDone, fmt }: {
  goal: Goal; onClose: () => void;
  onDone: (g: Goal) => void; fmt: (n: number) => string;
}) {
  const [amount, setAmount] = useState('');
  const [mode,   setMode]   = useState<'add' | 'sub'>('add');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const cat        = CAT_CONFIG[goal.category] ?? CAT_CONFIG.other;
  const newCurrent = goal.current_amount + (mode === 'add' ? 1 : -1) * (parseFloat(amount) || 0);
  const newPct     = Math.min((newCurrent / goal.target_amount) * 100, 100);

  const submit = async () => {
    const n = parseFloat(amount);
    if (isNaN(n) || n <= 0) { setError('Enter a valid amount'); return; }
    setSaving(true);
    const signed = mode === 'sub' ? -n : n;
    try {
      const res = await fetch(`${API}/goals/${goal.id}/contribute?amount=${signed}`, fetchOpts({
        method: 'PATCH',
      }));
      if (!res.ok) throw new Error();
      onDone(await res.json());
    } catch { setError('Failed to update'); setSaving(false); }
  };

  return (
    <div className="gm-overlay" onClick={onClose}>
      <div className="gm-card" style={{ maxWidth: 380 }} onClick={e => e.stopPropagation()}>
        <div className="gm-handle" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 style={{ fontSize: 17, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>
            Update "{goal.name}"
          </h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: 20, padding: 4 }}>✕</button>
        </div>

        <div style={{ background: 'var(--bg-hover)', borderRadius: 10, padding: '12px 14px', marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-2)', marginBottom: 8 }}>
            <span>{fmt(goal.current_amount)} saved</span>
            <span>{fmt(goal.target_amount)} target</span>
          </div>
          <ProgressBar pct={goal.progress_pct} color={cat.color} complete={goal.is_complete} />
          <div style={{ textAlign: 'center', fontSize: 20, fontWeight: 500, color: cat.color, fontFamily: "'Google Sans Mono', monospace", marginTop: 6 }}>
            {goal.progress_pct}%
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          {(['add', 'sub'] as const).map(m => (
            <button key={m} onClick={() => setMode(m)} style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              border: '1px solid', borderRadius: 8, padding: '9px 0', cursor: 'pointer', fontSize: 13,
              fontFamily: "'Google Sans', sans-serif", fontWeight: 500,
              borderColor: mode === m ? (m === 'add' ? 'var(--green)' : 'var(--red)') : 'var(--border-md)',
              background: mode === m ? (m === 'add' ? 'var(--green-bg)' : 'var(--red-bg)') : 'transparent',
              color: mode === m ? (m === 'add' ? 'var(--green-text)' : 'var(--red-text)') : 'var(--text-2)',
              minHeight: 42,
            }}>
              {m === 'add' ? <Plus size={14} /> : <Minus size={14} />}
              {m === 'add' ? 'Add funds' : 'Withdraw'}
            </button>
          ))}
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 500, marginBottom: 5 }}>Amount</label>
          <input
            className="gm-inp"
            type="number" inputMode="decimal" value={amount}
            onChange={e => setAmount(e.target.value)} placeholder="0.00" min="0" autoFocus
          />
        </div>

        {amount && !isNaN(parseFloat(amount)) && (
          <div style={{ background: 'var(--bg-hover)', borderRadius: 8, padding: '8px 14px', marginBottom: 14, fontSize: 12, color: 'var(--text-2)' }}>
            After: <span style={{ color: 'var(--text-1)', fontWeight: 500 }}>{fmt(Math.max(newCurrent, 0))}</span> saved
            {' · '}<span style={{ color: cat.color, fontWeight: 600 }}>{Math.max(Math.round(newPct), 0)}%</span>
            {newCurrent >= goal.target_amount && (
              <span style={{ color: 'var(--green-text)', marginLeft: 6, fontWeight: 600 }}>🎉 Goal reached!</span>
            )}
          </div>
        )}

        {error && (
          <div style={{ background: 'var(--red-bg)', borderRadius: 8, padding: '8px 12px', marginBottom: 12, color: 'var(--red-text)', fontSize: 12 }}>
            {error}
          </div>
        )}

        <div className="gm-actions">
          <button onClick={onClose} style={{ background: 'none', border: '1px solid var(--border-md)', borderRadius: 20, padding: '8px 18px', color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer' }}>
            Cancel
          </button>
          <button onClick={submit} disabled={saving} style={{ background: 'var(--blue)', border: 'none', borderRadius: 20, padding: '8px 20px', color: '#fff', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer', fontWeight: 500, opacity: saving ? .7 : 1 }}>
            {saving ? 'Saving…' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Goal Card ──────────────────────────────────────────────────────────
function GoalCard({ goal, onEdit, onDelete, onContribute, fmt }: {
  goal: Goal; onEdit: () => void; onDelete: () => void;
  onContribute: () => void; fmt: (n: number) => string;
}) {
  const cat     = CAT_CONFIG[goal.category] ?? CAT_CONFIG.other;
  const overdue = goal.days_left !== null && goal.days_left < 0 && !goal.is_complete;
  const urgent  = goal.days_left !== null && goal.days_left >= 0 && goal.days_left <= 30 && !goal.is_complete;

  return (
    <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            {goal.is_complete
              ? <CheckCircle2 size={16} style={{ color: '#34a853', flexShrink: 0 }} />
              : <Target size={16} style={{ color: cat.color, flexShrink: 0 }} />}
            <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {goal.name}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: cat.bg, color: cat.color }}>
              {cat.label}
            </span>
            {goal.target_date && (
              <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: overdue ? 'var(--red-bg)' : urgent ? 'rgba(249,168,37,.12)' : 'var(--bg-hover)', color: overdue ? 'var(--red-text)' : urgent ? '#f9a825' : 'var(--text-2)' }}>
                {overdue ? '⚠ ' : ''}{daysLabel(goal.days_left)}
              </span>
            )}
            {goal.is_complete && (
              <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: 'var(--green-bg)', color: 'var(--green-text)' }}>
                ✓ Complete
              </span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 4, marginLeft: 8 }}>
          <button onClick={onEdit} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', padding: 4, borderRadius: 4, display: 'flex', alignItems: 'center', minWidth: 28, minHeight: 28, justifyContent: 'center' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--blue-text)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-2)')}
          ><Edit2 size={14} /></button>
          <button onClick={onDelete} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', padding: 4, borderRadius: 4, display: 'flex', alignItems: 'center', minWidth: 28, minHeight: 28, justifyContent: 'center' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--red-text)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-2)')}
          ><Trash2 size={14} /></button>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 }}>
        <span style={{ fontSize: 22, fontWeight: 500, color: goal.is_complete ? 'var(--green-text)' : 'var(--text-1)', fontFamily: "'Google Sans Mono', monospace" }}>
          {fmt(goal.current_amount)}
        </span>
        <span style={{ fontSize: 12, color: 'var(--text-2)' }}>of {fmt(goal.target_amount)}</span>
      </div>

      <ProgressBar pct={goal.progress_pct} color={cat.color} complete={goal.is_complete} />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
        <div style={{ fontSize: 12 }}>
          <span style={{ color: cat.color, fontWeight: 600 }}>{goal.progress_pct}%</span>
          {!goal.is_complete && (
            <span style={{ color: 'var(--text-2)', marginLeft: 6 }}>{fmt(goal.remaining)} remaining</span>
          )}
        </div>
        {!goal.is_complete && (
          <button onClick={onContribute} style={{ display: 'flex', alignItems: 'center', gap: 5, background: cat.bg, color: cat.color, border: `1px solid ${cat.color}30`, borderRadius: 20, padding: '5px 12px', fontSize: 12, fontFamily: "'Google Sans', sans-serif", fontWeight: 500, cursor: 'pointer', minHeight: 30 }}>
            <Plus size={12} /> Add funds
          </button>
        )}
      </div>

      {goal.notes && (
        <p style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 10, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
          {goal.notes}
        </p>
      )}
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────
export default function Goals({ formatAmount: fmtProp }: Props) {
  const { formatAmount: fmtFromHook } = useSettings();
  const fmt = fmtProp ?? fmtFromHook;

  const [goals,     setGoals]     = useState<Goal[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [modal,     setModal]     = useState<'add' | 'edit' | 'contribute' | null>(null);
  const [selected,  setSelected]  = useState<Goal | null>(null);
  const [filterCat, setFilterCat] = useState('all');

  // ✨ NEW STATE FOR DELETE MODAL
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = async () => {
    try {
      const res = await fetch(`${API}/goals`, fetchOpts());
      if (!res.ok) throw new Error();
      setGoals(await res.json());
    } catch { setError('Failed to load goals'); }
    finally { setLoading(false); }
  };
  
  useEffect(() => { load(); }, []);

  const handleSave = (g: Goal) => {
    setGoals(prev => {
      const idx = prev.findIndex(x => x.id === g.id);
      if (idx >= 0) { const n = [...prev]; n[idx] = g; return n; }
      return [...prev, g];
    });
    setModal(null);
  };

  // ✨ UPDATED: New confirmDelete function triggered by the modal
  const confirmDelete = async () => {
    if (!deletingId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`${API}/goals/${deletingId}`, fetchOpts({ method: 'DELETE' }));
      if (!res.ok) throw new Error();
      setGoals(prev => prev.filter(g => g.id !== deletingId));
    } catch {
      setError('Failed to delete goal');
    } finally {
      setIsDeleting(false);
      setDeletingId(null);
    }
  };

  const filtered    = filterCat === 'all' ? goals : goals.filter(g => g.category === filterCat);
  const totalTarget = goals.reduce((s, g) => s + g.target_amount, 0);
  const totalSaved  = goals.reduce((s, g) => s + g.current_amount, 0);
  const completed   = goals.filter(g => g.is_complete).length;
  const overallPct  = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

  const openAdd = () => { setSelected(null); setModal('add'); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>
            Financial Goals
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>Track your savings targets and milestones</p>
        </div>
        <button
          className="page-fab-desktop"
          onClick={openAdd}
          style={{ display: 'flex', alignItems: 'center', gap: 7, background: 'var(--blue)', color: '#fff', border: 'none', borderRadius: 20, padding: '8px 18px', fontSize: 13, fontFamily: "'Google Sans', sans-serif", fontWeight: 500, cursor: 'pointer', minHeight: 36 }}
        >
          <PlusCircle size={15} /> New Goal
        </button>
      </div>

      {error && (
        <div style={{ background: 'var(--red-bg)', borderRadius: 8, padding: '8px 14px', fontSize: 12, color: 'var(--red-text)' }}>
          {error}
        </div>
      )}

      {goals.length > 0 && (
        <div className="card" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 12, marginBottom: 14 }}>
            {[
              { label: 'Total goals',  value: goals.length.toString(),          color: 'var(--text-1)'     },
              { label: 'Total target', value: fmt(totalTarget),                 color: 'var(--blue-text)'  },
              { label: 'Total saved',  value: fmt(totalSaved),                  color: 'var(--green-text)' },
              { label: 'Completed',    value: `${completed} / ${goals.length}`, color: completed === goals.length ? 'var(--green-text)' : 'var(--text-1)' },
            ].map(s => (
              <div key={s.label}>
                <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--text-2)', marginBottom: 5 }}>{s.label}</div>
                <div style={{ fontSize: 17, fontWeight: 500, color: s.color, fontFamily: "'Google Sans Mono', monospace", overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', marginBottom: 4 }}>
            Overall — <span style={{ color: 'var(--green-text)', fontWeight: 600 }}>{overallPct}%</span> saved
          </div>
          <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: 3, width: `${overallPct}%`, background: 'var(--blue)', transition: 'width .5s' }} />
          </div>
        </div>
      )}

      {goals.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {['all', ...CATEGORIES.filter(c => goals.some(g => g.category === c))].map(c => (
            <button key={c} onClick={() => setFilterCat(c)} style={{
              fontSize: 11, fontWeight: 600, padding: '5px 12px', borderRadius: 20, cursor: 'pointer',
              fontFamily: "'Google Sans', sans-serif", border: 'none', minHeight: 30,
              background: filterCat === c ? 'var(--blue)' : 'var(--bg-hover)',
              color: filterCat === c ? '#fff' : 'var(--text-2)',
            }}>
              {c === 'all' ? 'All' : CAT_CONFIG[c]?.label ?? c}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
          {[1, 2, 3].map(i => <div key={i} className="card" style={{ height: 180, opacity: 1 - i * 0.25 }} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: '56px 24px', textAlign: 'center' }}>
          <Target size={36} style={{ color: 'var(--text-2)', opacity: .4, marginBottom: 12 }} />
          <p style={{ color: 'var(--text-2)', fontSize: 14, margin: 0 }}>
            {goals.length === 0 ? 'No goals yet — tap + to create your first goal.' : 'No goals in this category.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
          {filtered.map(g => (
            <GoalCard
              key={g.id} goal={g} fmt={fmt}
              onEdit={() => { setSelected(g); setModal('edit'); }}
              onDelete={() => setDeletingId(g.id)} // ✨ TRASH ICON OPENS MODAL
              onContribute={() => { setSelected(g); setModal('contribute'); }}
            />
          ))}
        </div>
      )}

      <button
        className="page-fab"
        onClick={openAdd}
        style={{ background: 'var(--blue)', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: "'Google Sans', sans-serif" }}
      >
        <PlusCircle size={18} /> New Goal
      </button>

      {(modal === 'add' || modal === 'edit') && (
        <GoalModal
          initial={modal === 'edit' ? selected : null}
          onClose={() => setModal(null)}
          onSave={handleSave}
          fmt={fmt}
        />
      )}
      {modal === 'contribute' && selected && (
        <ContributeModal
          goal={selected}
          onClose={() => setModal(null)}
          onDone={g => handleSave(g)}
          fmt={fmt}
        />
      )}
      
      {/* ✨ RENDER THE DELETE CONFIRMATION MODAL */}
      {deletingId !== null && (
        <ConfirmDeleteModal
          itemName={goals.find(g => g.id === deletingId)?.name || "this goal"}
          onConfirm={confirmDelete}
          onCancel={() => setDeletingId(null)}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
}
