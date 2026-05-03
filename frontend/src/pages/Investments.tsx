/**
 * Investments.tsx
 * ───────────────
 * Changes from original:
 * 1. Removed getToken() + authHeaders() (HttpOnly Cookie Migration)
 * 2. Added fetchOpts() helper + /api/v1 URL fix
 * 3. ✨ INTEGRATED: Custom ConfirmDeleteModal for safe deletions
 * 4. All charts, smart ticker parsing, and table layouts — UNTOUCHED
 */
import React, { useEffect, useState } from 'react';
import { PlusCircle, Trash2, RefreshCw, BarChart2, Edit2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useSettings } from '../contexts/SettingsContext';
import ConfirmDeleteModal from '../components/ui/ConfirmDeleteModal'; // ✨ NEW IMPORT
import { API, fetchOpts } from '../lib/api';
import './Investments.css';

interface Investment {
  id: number; name: string; ticker: string | null;
  asset_type: string; platform: string | null;
  quantity: number; buy_price: number; current_price: number;
  invested_value: number; current_value: number;
  gain_loss: number; gain_loss_pct: number; is_profit: boolean;
  risk_rating: string | null; notes: string | null; date_added: string;
}

interface Props {
  onPortfolioChange?: () => void;
  onUpdate?:          () => void;
  formatAmount?:      (n: number) => string;
}

const TYPE_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
  stock:       { color: '#4285f4', bg: 'rgba(66,133,244,.12)',  label: 'Stock'       },
  crypto:      { color: '#fbbc04', bg: 'rgba(251,188,4,.12)',   label: 'Crypto'      },
  mutual_fund: { color: '#34a853', bg: 'rgba(52,168,83,.12)',   label: 'Mutual Fund' },
  etf:         { color: '#00acc1', bg: 'rgba(0,172,193,.12)',   label: 'ETF'         },
  bond:        { color: '#9c27b0', bg: 'rgba(156,39,176,.12)',  label: 'Bond'        },
  other:       { color: '#9e9e9e', bg: 'rgba(158,158,158,.12)', label: 'Other'       },
};
const RISK_CONFIG: Record<string, { color: string; bg: string }> = {
  low:    { color: '#34a853', bg: 'rgba(52,168,83,.12)'  },
  medium: { color: '#fbbc04', bg: 'rgba(251,188,4,.12)'  },
  high:   { color: '#e53935', bg: 'rgba(229,57,53,.12)'  },
};
const ASSET_TYPES = Object.keys(TYPE_CONFIG);

function fmtQ(n: number) { return n % 1 === 0 ? n.toString() : n.toFixed(4); }
function fmtP(n: number) { return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

const inp: React.CSSProperties = {
  width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-md)',
  borderRadius: 8, padding: '9px 12px', color: 'var(--text-1)',
  fontFamily: "'Google Sans Text', sans-serif", fontSize: 14,
  outline: 'none', boxSizing: 'border-box',
};
const lbl: React.CSSProperties = { display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 500, marginBottom: 5 };



function InvestmentModal({ initial, onClose, onSave, fmtAmt }: {
  initial?: Investment | null; onClose: () => void;
  onSave: (inv: Investment) => void; fmtAmt: (n: number) => string;
}) {
  const editing = !!initial;
  const [name,   setName]   = useState(initial?.name           ?? '');
  const [ticker, setTicker] = useState(initial?.ticker         ?? '');
  const [type,   setType]   = useState(initial?.asset_type     ?? 'stock');
  const [plat,   setPlat]   = useState(initial?.platform       ?? '');
  const [qty,    setQty]    = useState(initial?.quantity?.toString()      ?? '');
  const [buyP,   setBuyP]   = useState(initial?.buy_price?.toString()     ?? '');
  const [curP,   setCurP]   = useState(initial?.current_price?.toString() ?? '');
  const [risk,   setRisk]   = useState(initial?.risk_rating    ?? 'medium');
  const [notes,  setNotes]  = useState(initial?.notes          ?? '');
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const q = parseFloat(qty), b = parseFloat(buyP), c = parseFloat(curP);
  const invested = !isNaN(q) && !isNaN(b) ? q * b : null;
  const current  = !isNaN(q) && !isNaN(c) ? q * c : null;
  const gl       = invested !== null && current !== null ? current - invested : null;
  const glPct    = gl !== null && invested ? ((gl / invested) * 100).toFixed(2) : null;

  const save = async () => {
    setError('');
    if (!name.trim())       { setError('Name is required'); return; }
    if (isNaN(q) || q <= 0) { setError('Enter a valid quantity'); return; }
    
    let finalTicker = ticker.trim().toUpperCase();
    if (finalTicker && !finalTicker.includes('.') && !finalTicker.includes('-')) {
        finalTicker += '.NS';
    }

    if (!finalTicker && (isNaN(b) || b <= 0)) { 
      setError('Enter a buy price, or provide a Ticker to auto-fetch'); 
      return; 
    }
    if (!finalTicker && (isNaN(c) || c <= 0)) { 
      setError('Enter a current price, or provide a Ticker to auto-fetch'); 
      return; 
    }

    setSaving(true);
    try {
      const url    = editing ? `${API}/investments/${initial!.id}` : `${API}/investments`;
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, fetchOpts({
        method,
        body: JSON.stringify({
          name: name.trim(), 
          ticker: finalTicker || null, 
          asset_type: type,
          platform: plat.trim() || null, 
          quantity: q, 
          buy_price: (!isNaN(b) && b > 0) ? b : null,
          current_price: (!isNaN(c) && c > 0) ? c : null, 
          risk_rating: risk, 
          notes: notes.trim() || null,
        }),
      }));
      if (!res.ok) throw new Error(await res.text());
      onSave(await res.json());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Save failed');
      setSaving(false);
    }
  };

  return (
    <div className="inv-overlay" onClick={onClose}>
      <div className="inv-modal" onClick={e => e.stopPropagation()}>
        <div className="inv-handle" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <h2 style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>
            {editing ? 'Edit Investment' : 'Add Investment'}
          </h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: 20, padding: 4 }}>✕</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ gridColumn: '1 / -1' }}><label style={lbl}>Name *</label><input className="inv-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Infosys Ltd" autoFocus /></div>
          <div><label style={lbl}>Ticker / Symbol</label><input className="inv-input" value={ticker} onChange={e => setTicker(e.target.value.toUpperCase())} placeholder="e.g. INFY" /></div>
          <div><label style={lbl}>Asset type *</label><select className="inv-input" value={type} onChange={e => setType(e.target.value)}>{ASSET_TYPES.map(t => <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>)}</select></div>
          <div><label style={lbl}>Platform</label><input className="inv-input" value={plat} onChange={e => setPlat(e.target.value)} placeholder="Zerodha, Groww…" /></div>
          <div><label style={lbl}>Risk rating</label><select className="inv-input" value={risk} onChange={e => setRisk(e.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div>
          <div><label style={lbl}>Quantity *</label><input className="inv-input" type="number" inputMode="decimal" value={qty} onChange={e => setQty(e.target.value)} placeholder="10" min="0" step="any" /></div>
          
          <div>
            <label style={lbl}>Buy price / unit {!ticker.trim() && '*'}</label>
            <input 
              className="inv-input" type="number" inputMode="decimal" value={buyP} onChange={e => setBuyP(e.target.value)} 
              placeholder={ticker.trim() ? "Leave empty for today's price" : "1500.00"} min="0" step="any" 
            />
            {ticker.trim() && (!buyP || parseFloat(buyP) <= 0) && (
              <div style={{ fontSize: 11, color: 'var(--blue-text)', marginTop: 4, lineHeight: 1.3 }}>
                Today's live price for <b>{name || 'this asset'}</b> will be entered as your Buy Price.
              </div>
            )}
          </div>
          
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={lbl}>Current price / unit {!ticker.trim() && '*'}</label>
            <input className="inv-input" type="number" inputMode="decimal" value={curP} onChange={e => setCurP(e.target.value)} placeholder={ticker.trim() ? "Leave empty to auto-fetch live price" : "1800.00"} min="0" step="any" />
          </div>
          
          <div style={{ gridColumn: '1 / -1' }}><label style={lbl}>Notes</label><input className="inv-input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes…" /></div>
        </div>
        
        {gl !== null && invested !== null && (
          <div style={{ background: gl >= 0 ? 'var(--green-bg)' : 'var(--red-bg)', borderRadius: 10, padding: '12px 16px', marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center' }}>
            {[
              { label: 'Invested',   value: fmtAmt(invested),      color: 'var(--text-1)' },
              { label: 'Current',    value: fmtAmt(current!),       color: gl >= 0 ? 'var(--green-text)' : 'var(--red-text)' },
              { label: 'Gain / Loss', value: `${gl >= 0 ? '+' : ''}${fmtAmt(gl)} (${glPct}%)`, color: gl >= 0 ? 'var(--green-text)' : 'var(--red-text)' },
            ].map(s => (
              <div key={s.label}>
                <div style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 600, letterSpacing: '.05em', textTransform: 'uppercase', marginBottom: 3 }}>{s.label}</div>
                <div style={{ fontSize: 13, fontWeight: 500, color: s.color, fontFamily: "'Google Sans Mono', monospace" }}>{s.value}</div>
              </div>
            ))}
          </div>
        )}
        
        {error && <div style={{ background: 'var(--red-bg)', border: '1px solid rgba(229,57,53,.25)', borderRadius: 8, padding: '8px 12px', marginTop: 14, color: 'var(--red-text)', fontSize: 12 }}>{error}</div>}
        <div className="inv-actions">
          <button onClick={onClose} style={{ background: 'none', border: '1px solid var(--border-md)', borderRadius: 20, padding: '8px 18px', color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          <button onClick={save} disabled={saving} style={{ background: 'var(--blue)', border: 'none', borderRadius: 20, padding: '8px 20px', color: '#fff', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer', fontWeight: 500, opacity: saving ? .7 : 1 }}>
            {saving ? 'Saving…' : editing ? 'Update' : 'Add Investment'}
          </button>
        </div>
      </div>
    </div>
  );
}

function UpdatePriceModal({ inv, onClose, onDone, fmtAmt }: {
  inv: Investment; onClose: () => void;
  onDone: (i: Investment) => void; fmtAmt: (n: number) => string;
}) {
  const [price,  setPrice]  = useState(inv.current_price.toString());
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const newVal     = parseFloat(price);
  const newCurrent = !isNaN(newVal) ? inv.quantity * newVal : null;
  const newGL      = newCurrent !== null ? newCurrent - inv.invested_value : null;
  const newGLPct   = newGL !== null && inv.invested_value ? ((newGL / inv.invested_value) * 100).toFixed(2) : null;

  const submit = async () => {
    if (isNaN(newVal) || newVal <= 0) { setError('Enter a valid price'); return; }
    setSaving(true);
    try {
      const res = await fetch(`${API}/investments/${inv.id}/price?current_price=${newVal}`, fetchOpts({
        method: 'PATCH',
      }));
      if (!res.ok) throw new Error();
      onDone(await res.json());
    } catch { setError('Update failed'); setSaving(false); }
  };

  return (
    <div className="inv-overlay" onClick={onClose}>
      <div className="inv-modal inv-modal-sm" onClick={e => e.stopPropagation()}>
        <div className="inv-handle" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ fontSize: 16, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>
            Update price — {inv.name}
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: 18, padding: 4 }}>✕</button>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 12 }}>
          Previous: <span style={{ color: 'var(--text-1)', fontWeight: 500 }}>{fmtP(inv.current_price)}</span>
        </div>
        <label style={lbl}>New current price / unit</label>
        <input className="inv-input" type="number" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} style={{ marginBottom: 12 }} autoFocus min="0" step="any" />
        {newGL !== null && (
          <div style={{ background: newGL >= 0 ? 'var(--green-bg)' : 'var(--red-bg)', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 12, display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-2)' }}>New P&L</span>
            <span style={{ color: newGL >= 0 ? 'var(--green-text)' : 'var(--red-text)', fontWeight: 600 }}>
              {newGL >= 0 ? '+' : ''}{fmtAmt(newGL)} ({newGLPct}%)
            </span>
          </div>
        )}
        {error && <div style={{ background: 'var(--red-bg)', borderRadius: 8, padding: '8px 12px', marginBottom: 12, color: 'var(--red-text)', fontSize: 12 }}>{error}</div>}
        <div className="inv-actions">
          <button onClick={onClose} style={{ background: 'none', border: '1px solid var(--border-md)', borderRadius: 20, padding: '7px 16px', color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          <button onClick={submit} disabled={saving} style={{ background: 'var(--blue)', border: 'none', borderRadius: 20, padding: '7px 18px', color: '#fff', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer', fontWeight: 500, opacity: saving ? .7 : 1 }}>
            {saving ? 'Saving…' : 'Update'}
          </button>
        </div>
      </div>
    </div>
  );
}

function InvRow({ inv, onEdit, onDelete, onUpdatePrice, fmtAmt }: {
  inv: Investment; onEdit: () => void; onDelete: () => void;
  onUpdatePrice: () => void; fmtAmt: (n: number) => string;
}) {
  const tc = TYPE_CONFIG[inv.asset_type] ?? TYPE_CONFIG.other;
  const rc = RISK_CONFIG[inv.risk_rating ?? 'medium'] ?? RISK_CONFIG.medium;
  return (
    <tr style={{ borderBottom: '1px solid var(--border)' }}>
      <td style={{ padding: '11px 10px' }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{inv.name}</div>
        <div style={{ display: 'flex', gap: 5, marginTop: 3, flexWrap: 'wrap' }}>
          {inv.ticker && <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 6px', borderRadius: 6, background: 'var(--bg-hover)', color: 'var(--text-2)', fontFamily: "'Google Sans Mono', monospace" }}>{inv.ticker}</span>}
          <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 7px', borderRadius: 8, background: tc.bg, color: tc.color }}>{tc.label}</span>
          {inv.risk_rating && <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 7px', borderRadius: 8, background: rc.bg, color: rc.color }}>{inv.risk_rating} risk</span>}
        </div>
      </td>
      <td style={{ padding: '11px 10px', textAlign: 'right', fontSize: 13, color: 'var(--text-3)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtQ(inv.quantity)}</td>
      <td style={{ padding: '11px 10px', textAlign: 'right', fontSize: 13, color: 'var(--text-2)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtP(inv.buy_price)}</td>
      <td style={{ padding: '11px 10px', textAlign: 'right' }}>
        <button onClick={onUpdatePrice} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto', minHeight: 28 }} title="Update price">
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtP(inv.current_price)}</span>
          <RefreshCw size={11} style={{ color: 'var(--text-2)', flexShrink: 0 }} />
        </button>
      </td>
      <td style={{ padding: '11px 10px', textAlign: 'right', fontSize: 13, color: 'var(--text-2)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtAmt(inv.invested_value)}</td>
      <td style={{ padding: '11px 10px', textAlign: 'right', fontSize: 13, fontWeight: 500, color: inv.is_profit ? 'var(--green-text)' : 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtAmt(inv.current_value)}</td>
      <td style={{ padding: '11px 10px', textAlign: 'right' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: inv.is_profit ? 'var(--green-text)' : 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace" }}>
            {inv.is_profit ? '+' : ''}{fmtAmt(inv.gain_loss)}
          </span>
          <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 7px', borderRadius: 8, background: inv.is_profit ? 'var(--green-bg)' : 'var(--red-bg)', color: inv.is_profit ? 'var(--green-text)' : 'var(--red-text)' }}>
            {inv.is_profit ? '▲ +' : '▼ '}{inv.gain_loss_pct}%
          </span>
        </div>
      </td>
      <td style={{ padding: '11px 10px', textAlign: 'center', fontSize: 12, color: 'var(--text-2)' }}>{inv.platform ?? '—'}</td>
      <td style={{ padding: '11px 8px', textAlign: 'center' }}>
        <div style={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
          <button className="inv-row-btn edit" onClick={onEdit}><Edit2 size={13} /></button>
          <button className="inv-row-btn del"  onClick={onDelete}><Trash2 size={13} /></button>
        </div>
      </td>
    </tr>
  );
}

export default function Investments({ onPortfolioChange, onUpdate, formatAmount: fmtProp }: Props) {
  const { formatAmount: fmtFromHook } = useSettings();
  const fmtAmt = fmtProp ?? fmtFromHook;

  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [modal,       setModal]       = useState<'add' | 'edit' | 'price' | null>(null);
  const [selected,    setSelected]    = useState<Investment | null>(null);
  const [filterType,  setFilterType]  = useState('all');
  const [sortBy,      setSortBy]      = useState<'gain_loss' | 'current_value' | 'name'>('current_value');

  // ✨ NEW STATE FOR DELETE MODAL
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);


  const load = async () => {
    try {
      const res = await fetch(`${API}/investments`, fetchOpts());
      setInvestments(await res.json());
    } catch { setError('Failed to load investments'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const handleSave = (inv: Investment) => {
    setInvestments(prev => {
      const idx = prev.findIndex(x => x.id === inv.id);
      if (idx >= 0) { const n = [...prev]; n[idx] = inv; return n; }
      return [...prev, inv];
    });
    setModal(null);
    onPortfolioChange?.();
    onUpdate?.();
  };

  // ✨ UPDATED: Centralized delete confirmation logic
  const confirmDelete = async () => {
    if (!deletingId) return;
    setIsDeleting(true);
    try {
      await fetch(`${API}/investments/${deletingId}`, fetchOpts({ method: 'DELETE' }));
      setInvestments(prev => prev.filter(i => i.id !== deletingId));
      onPortfolioChange?.();
      onUpdate?.();
    } catch {
      // handle error if needed
    } finally {
      setIsDeleting(false);
      setDeletingId(null);
    }
  };

  const totalInvested = investments.reduce((s, i) => s + i.invested_value, 0);
  const totalCurrent  = investments.reduce((s, i) => s + i.current_value,  0);
  const totalGL       = totalCurrent - totalInvested;
  const totalGLPct    = totalInvested ? (totalGL / totalInvested * 100).toFixed(2) : '0.00';
  const winners       = investments.filter(i => i.is_profit).length;
  const losers        = investments.length - winners;

  const filtered = (filterType === 'all' ? investments : investments.filter(i => i.asset_type === filterType))
    .slice().sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name) : b[sortBy] - a[sortBy]);

  const byType: Record<string, number> = {};
  investments.forEach(i => { byType[i.asset_type] = (byType[i.asset_type] ?? 0) + i.current_value; });
  const chartData = Object.entries(byType).map(([type, value]) => ({
    type: TYPE_CONFIG[type]?.label ?? type,
    value: Math.round(value),
    color: TYPE_CONFIG[type]?.color ?? '#9e9e9e',
  })).sort((a, b) => b.value - a.value);

  const th: React.CSSProperties = {
    padding: '8px 10px', textAlign: 'right' as const, color: 'var(--text-2)',
    fontWeight: 500, fontSize: 11, letterSpacing: '.05em',
    textTransform: 'uppercase' as const, whiteSpace: 'nowrap' as const, cursor: 'pointer',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>Investments</h2>
          <p style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>Stocks, crypto, mutual funds and more</p>
        </div>
        <button className="page-fab-desktop" onClick={() => { setSelected(null); setModal('add'); }}
          style={{ display: 'flex', alignItems: 'center', gap: 7, background: 'var(--blue)', color: '#fff', border: 'none', borderRadius: 20, padding: '8px 18px', fontSize: 13, fontFamily: "'Google Sans', sans-serif", fontWeight: 500, cursor: 'pointer', minHeight: 36 }}>
          <PlusCircle size={15} /> Add Investment
        </button>
      </div>

      {error && <div style={{ background: 'var(--red-bg)', borderRadius: 8, padding: '8px 14px', fontSize: 12, color: 'var(--red-text)' }}>{error}</div>}

      {investments.length > 0 && (
        <div className="inv-summary-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
          {[
            { label: 'Total invested',   value: fmtAmt(totalInvested), color: 'var(--text-1)' },
            { label: 'Current value',    value: fmtAmt(totalCurrent),  color: totalGL >= 0 ? 'var(--green-text)' : 'var(--red-text)' },
            { label: 'Total gain/loss',  value: `${totalGL >= 0 ? '+' : ''}${fmtAmt(totalGL)}`, color: totalGL >= 0 ? 'var(--green-text)' : 'var(--red-text)' },
            { label: 'Return',           value: `${totalGL >= 0 ? '+' : ''}${totalGLPct}%`, color: totalGL >= 0 ? 'var(--green-text)' : 'var(--red-text)' },
            { label: 'Winners / Losers', value: `${winners} ▲  ${losers} ▼`, color: 'var(--text-1)' },
          ].map(s => (
            <div key={s.label} className="card" style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--text-2)', marginBottom: 6 }}>{s.label}</div>
              <div style={{ fontSize: 18, fontWeight: 500, color: s.color, fontFamily: "'Google Sans Mono', monospace", overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {investments.length > 0 && (
        <div className="inv-ctrl-row" style={{ display: 'grid', gridTemplateColumns: chartData.length > 1 ? '1fr 280px' : '1fr', gap: 12 }}>
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {['all', ...ASSET_TYPES.filter(t => investments.some(i => i.asset_type === t))].map(t => (
                  <button key={t} onClick={() => setFilterType(t)} style={{ fontSize: 11, fontWeight: 600, padding: '4px 12px', borderRadius: 20, cursor: 'pointer', fontFamily: "'Google Sans', sans-serif", border: 'none', minHeight: 30, background: filterType === t ? 'var(--blue)' : 'var(--bg-hover)', color: filterType === t ? '#fff' : 'var(--text-2)' }}>
                    {t === 'all' ? 'All' : TYPE_CONFIG[t]?.label ?? t}
                  </button>
                ))}
              </div>
              <select value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)} style={{ ...inp, width: 'auto', fontSize: 12, padding: '5px 10px', WebkitAppearance: 'none' }}>
                <option value="current_value">Sort: Current value</option>
                <option value="gain_loss">Sort: Gain / Loss</option>
                <option value="name">Sort: Name</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text-2)', marginBottom: 6 }}>
              <span>Invested: <b style={{ color: 'var(--text-1)' }}>{fmtAmt(totalInvested)}</b></span>
              <span>Current: <b style={{ color: totalGL >= 0 ? 'var(--green-text)' : 'var(--red-text)' }}>{fmtAmt(totalCurrent)}</b></span>
            </div>
            <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: 3, width: `${Math.min((totalCurrent / (totalInvested || 1)) * 100, 200)}%`, background: totalGL >= 0 ? 'var(--green)' : 'var(--red)', transition: 'width .5s' }} />
            </div>
          </div>
          {chartData.length > 1 && (
            <div className="card" style={{ padding: '14px 18px' }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-3)', marginBottom: 8, fontFamily: "'Google Sans', sans-serif" }}>By asset type</div>
              <ResponsiveContainer width="100%" height={100}>
                <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="type" fontSize={10} tickLine={false} axisLine={false} stroke="var(--text-2)" />
                  <YAxis fontSize={10} tickLine={false} axisLine={false} stroke="var(--text-2)"
                    tickFormatter={v => v >= 100000 ? `₹${Math.round(v/100000)}L` : `₹${Math.round(v/1000)}K`} />
                  <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)', borderRadius: 8, fontSize: 11 }}
                    formatter={(v: unknown) => [fmtAmt(v as number)]} />
                  <Bar dataKey="value" radius={[4,4,0,0]}>{chartData.map((d, i) => <Cell key={i} fill={d.color} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      <div className="card" style={{ padding: '16px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <BarChart2 size={15} style={{ color: 'var(--text-2)' }} />
          <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', fontFamily: "'Google Sans', sans-serif" }}>
            Holdings {filtered.length > 0 && <span style={{ fontSize: 12, color: 'var(--text-2)', fontWeight: 400 }}>({filtered.length})</span>}
          </span>
        </div>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[1,2,3].map(i => <div key={i} style={{ height: 44, background: 'var(--bg-hover)', borderRadius: 6, opacity: 1 - i * 0.25 }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-2)', fontSize: 13 }}>
            {investments.length === 0 ? 'No investments yet — click "Add Investment" to get started.' : 'No investments in this category.'}
          </div>
        ) : (
          <div className="inv-table-wrap">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 700 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th style={{ ...th, textAlign: 'left' }}>Name</th>
                  <th style={th}>Qty</th>
                  <th style={th}>Buy price</th>
                  <th style={th}>Cur. price</th>
                  <th style={th} onClick={() => setSortBy('current_value')}>Invested</th>
                  <th style={{ ...th, color: 'var(--text-1)' }} onClick={() => setSortBy('current_value')}>Current</th>
                  <th style={th} onClick={() => setSortBy('gain_loss')}>Gain / Loss</th>
                  <th style={{ ...th, textAlign: 'center' }}>Platform</th>
                  <th style={{ ...th, textAlign: 'center' }}></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(inv => (
                  <InvRow key={inv.id} inv={inv} fmtAmt={fmtAmt}
                    onEdit={() => { setSelected(inv); setModal('edit'); }}
                    onDelete={() => setDeletingId(inv.id)} // ✨ TRASH ICON OPENS MODAL
                    onUpdatePrice={() => { setSelected(inv); setModal('price'); }}
                  />
                ))}
              </tbody>
              {filtered.length > 1 && (
                <tfoot>
                  <tr style={{ borderTop: '2px solid var(--border-md)' }}>
                    <td colSpan={4} style={{ padding: '10px 10px', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '.05em' }}>Total</td>
                    <td style={{ padding: '10px 10px', textAlign: 'right', fontSize: 13, fontWeight: 500, color: 'var(--text-2)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtAmt(filtered.reduce((s, i) => s + i.invested_value, 0))}</td>
                    <td style={{ padding: '10px 10px', textAlign: 'right', fontSize: 13, fontWeight: 600, color: totalGL >= 0 ? 'var(--green-text)' : 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace" }}>{fmtAmt(filtered.reduce((s, i) => s + i.current_value, 0))}</td>
                    <td style={{ padding: '10px 10px', textAlign: 'right' }}><span style={{ fontSize: 13, fontWeight: 600, color: totalGL >= 0 ? 'var(--green-text)' : 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace" }}>{totalGL >= 0 ? '+' : ''}{fmtAmt(filtered.reduce((s, i) => s + i.gain_loss, 0))}</span></td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      <button className="page-fab" onClick={() => { setSelected(null); setModal('add'); }}
        style={{ background: 'var(--blue)', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: "'Google Sans', sans-serif" }}>
        <PlusCircle size={18} /> Add Investment
      </button>

      {(modal === 'add' || modal === 'edit') && (
        <InvestmentModal initial={modal === 'edit' ? selected : null} onClose={() => setModal(null)} onSave={handleSave} fmtAmt={fmtAmt} />
      )}
      {modal === 'price' && selected && (
        <UpdatePriceModal inv={selected} onClose={() => setModal(null)} onDone={handleSave} fmtAmt={fmtAmt} />
      )}
      
      {/* ✨ RENDER THE DELETE CONFIRMATION MODAL */}
      {deletingId !== null && (
        <ConfirmDeleteModal
          itemName={investments.find(i => i.id === deletingId)?.name || "this investment"}
          onConfirm={confirmDelete}
          onCancel={() => setDeletingId(null)}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
}
