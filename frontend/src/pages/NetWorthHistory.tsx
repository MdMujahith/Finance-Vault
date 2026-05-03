/**
 * NetWorthHistory.tsx
 * ───────────────────
 * Changes from original:
 * 1. Removed getToken() + authHeaders() (HttpOnly Cookie Migration)
 * 2. Added fetchOpts() helper + /api/v1 URL fix
 * 3. formatAmount prop (optional, falls back to useSettings hook)
 * 4. fmt(n) on displayed money values → fmtAmt(n)
 * 5. ✨ INTEGRATED: Custom ConfirmDeleteModal for safe deletions
 * 6. All chart logic, table, responsive CSS — UNTOUCHED
 */
import { useEffect, useState, useRef } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { Camera, Trash2, TrendingUp, TrendingDown } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import ConfirmDeleteModal from '../components/ui/ConfirmDeleteModal'; // ✨ NEW IMPORT
import { API, fetchOpts } from '../lib/api';
import './NetWorthHistory.css';

interface Snapshot {
  id: number; month: string;
  total_assets: number; total_liabilities: number;
  net_worth: number; growth_pct: number | null;
  notes?: string; created_at: string;
}

interface Props {
  formatAmount?: (n: number) => string;
}

// Compact Y-axis formatter — keeps chart readable regardless of currency
function fmtY(v: number) {
  const a = Math.abs(v);
  if (a >= 10000000) return '₹' + Math.round(a / 10000000) + 'Cr';
  if (a >= 100000)   return '₹' + Math.round(a / 100000)   + 'L';
  return '₹' + Math.round(a / 1000) + 'K';
}

function monthLabel(m: string) {
  const [y, mo] = m.split('-');
  return new Date(+y, +mo - 1).toLocaleString('en-IN', { month: 'short', year: '2-digit' });
}

interface NWEntry {
  name: string;
  value: number;
  color: string;
}
function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: NWEntry[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)', borderRadius: 10, padding: '10px 14px', fontSize: 12, minWidth: 160 }}>
      <p style={{ color: 'var(--text-2)', marginBottom: 6, fontWeight: 500 }}>{label}</p>
      {payload.map((p: NWEntry) => (
        <div key={p.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 2 }}>
          <span style={{ color: p.color }}>{p.name}</span>
          <span style={{ color: 'var(--text-1)', fontFamily: "'Google Sans Mono', monospace", fontWeight: 500 }}>
            ₹{Math.round(p.value).toLocaleString('en-IN')}
          </span>
        </div>
      ))}
    </div>
  );
}



export default function NetWorthHistory({ formatAmount: fmtProp }: Props) {
  const { formatAmount: fmtFromHook } = useSettings();
  const fmtAmt = fmtProp ?? fmtFromHook;

  const [history,  setHistory]  = useState<Snapshot[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [snapping, setSnapping] = useState(false);
  const [error,    setError]    = useState('');
  const cardRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
useEffect(() => {
    const obs = new ResizeObserver(entries => {
      setNarrow((entries[0]?.contentRect.width ?? 600) < 480);
    });
    if (cardRef.current) obs.observe(cardRef.current);
    return () => obs.disconnect();
  }, []);

  // ✨ NEW STATE FOR DELETE MODAL
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = async () => {
    try {
      const res = await fetch(`${API}/net-worth-history`, fetchOpts());
      setHistory(await res.json());
    } catch { setError('Failed to load history'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const saveSnapshot = async () => {
    setSnapping(true); setError('');
    try {
      const res = await fetch(`${API}/net-worth-history/snapshot-now`, fetchOpts({
        method: 'POST',
      }));
      if (!res.ok) throw new Error();
      await load();
    } catch { setError('Snapshot failed'); }
    finally { setSnapping(false); }
  };

  // ✨ UPDATED: Centralized delete confirmation logic
  const confirmDelete = async () => {
    if (!deletingId) return;
    setIsDeleting(true);
    try {
      await fetch(`${API}/net-worth-history/${deletingId}`, fetchOpts({ method: 'DELETE' }));
      setHistory(prev => prev.filter(h => h.id !== deletingId));
    } catch {
      // handle error if needed
    } finally {
      setIsDeleting(false);
      setDeletingId(null);
    }
  };

  const chartData = history.map(h => ({
    month:       monthLabel(h.month),
    Assets:      h.total_assets,
    Liabilities: h.total_liabilities,
    'Net Worth': h.net_worth,
  }));

  const latest    = history[history.length - 1];
  const previous  = history[history.length - 2];
  const monthDelta = latest && previous ? latest.net_worth - previous.net_worth : null;
  const xInterval  = narrow ? Math.ceil(chartData.length / 4) - 1 : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* Header — unchanged */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>
            Net Worth History
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>Monthly snapshots of your financial position</p>
        </div>
        <button onClick={saveSnapshot} disabled={snapping}
          style={{ display: 'flex', alignItems: 'center', gap: 7, background: 'var(--blue)', color: '#fff', border: 'none', borderRadius: 20, padding: '8px 18px', fontSize: 13, fontFamily: "'Google Sans', sans-serif", fontWeight: 500, cursor: 'pointer', opacity: snapping ? 0.7 : 1, minHeight: 36 }}>
          <Camera size={15} />{snapping ? 'Saving…' : 'Save Snapshot'}
        </button>
      </div>

      {error && (
        <div style={{ background: 'var(--red-bg)', border: '1px solid rgba(229,57,53,.25)', borderRadius: 8, padding: '8px 14px', fontSize: 12, color: 'var(--red-text)' }}>{error}</div>
      )}

      {/* Stat cards */}
      {latest && (
        <div className="nwh-stats">
          {[
            { label: 'Latest net worth',  value: latest.net_worth,         sentiment: latest.net_worth >= 0 ? 'pos' : 'neg' },
            { label: 'Total assets',      value: latest.total_assets,      sentiment: 'pos' },
            { label: 'Total liabilities', value: latest.total_liabilities, sentiment: 'neg' },
          ].map(c => (
            <div key={c.label} className="card" style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '.06em', color: 'var(--text-2)', textTransform: 'uppercase', marginBottom: 6 }}>{c.label}</div>
              <div className="nwh-stat-val" style={{ color: c.sentiment === 'pos' ? 'var(--green-text)' : c.sentiment === 'neg' ? 'var(--red-text)' : 'var(--text-1)' }}>
                {fmtAmt(c.value)}
              </div>
              {monthDelta !== null && c.label === 'Latest net worth' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 5, fontSize: 11, color: monthDelta >= 0 ? 'var(--green-text)' : 'var(--red-text)' }}>
                  {monthDelta >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  {monthDelta >= 0 ? '+' : ''}{fmtAmt(monthDelta)} vs last month
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Chart */}
      <div className="card" style={{ padding: '18px 20px' }} ref={cardRef}>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', marginBottom: 16, fontFamily: "'Google Sans', sans-serif" }}>Net worth over time</div>
        {loading ? (
          <div style={{ height: 220, background: 'var(--bg-hover)', borderRadius: 8 }} />
        ) : history.length < 2 ? (
          <div style={{ height: narrow ? 160 : 220, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8, color: 'var(--text-2)', fontSize: 13, textAlign: 'center' }}>
            <Camera size={28} style={{ opacity: 0.4 }} />
            <span>Save at least 2 snapshots to see the chart</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={narrow ? 185 : 220}>
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: narrow ? -16 : -8, bottom: 0 }}>
              <defs>
                <linearGradient id="hgA" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#34a853" stopOpacity={0.2} /><stop offset="100%" stopColor="#34a853" stopOpacity={0.01} /></linearGradient>
                <linearGradient id="hgL" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e53935" stopOpacity={0.15} /><stop offset="100%" stopColor="#e53935" stopOpacity={0.01} /></linearGradient>
                <linearGradient id="hgN" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4285f4" stopOpacity={0.2} /><stop offset="100%" stopColor="#4285f4" stopOpacity={0.01} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" stroke="var(--text-2)" fontSize={narrow ? 10 : 11} tickLine={false} axisLine={false} interval={xInterval} />
              <YAxis stroke="var(--text-2)" fontSize={narrow ? 10 : 11} tickLine={false} axisLine={false} width={narrow ? 42 : 58} tickFormatter={fmtY} />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={0} stroke="var(--border-md)" strokeDasharray="4 4" />
              <Area type="monotone" dataKey="Assets"      stroke="#34a853" strokeWidth={2}   fill="url(#hgA)" dot={false} activeDot={{ r: 4 }} />
              <Area type="monotone" dataKey="Liabilities" stroke="#e53935" strokeWidth={2}   fill="url(#hgL)" dot={false} activeDot={{ r: 4 }} />
              <Area type="monotone" dataKey="Net Worth"   stroke="#4285f4" strokeWidth={2.5} fill="url(#hgN)" dot={false} activeDot={{ r: 4 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Snapshot table */}
      <div className="card" style={{ padding: '16px 18px' }}>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', marginBottom: 12, fontFamily: "'Google Sans', sans-serif" }}>Snapshot log</div>
        {history.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-2)', fontSize: 13, padding: '28px 0' }}>
            No snapshots yet — click "Save Snapshot" to record this month.
          </p>
        ) : (
          <div className="nwh-table-wrap">
            <table className="nwh-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Month', 'Assets', 'Liabilities', 'Net Worth', 'Growth', ''].map(h => (
                    <th key={h} style={{ padding: '6px 10px', textAlign: h === 'Month' ? 'left' : h === '' ? 'center' : 'right', color: 'var(--text-2)', fontWeight: 500, fontSize: 11, letterSpacing: '.05em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map(row => {
                  const isPos = row.net_worth >= 0;
                  const gPos  = row.growth_pct !== null && row.growth_pct >= 0;
                  return (
                    <tr key={row.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px 10px', color: 'var(--text-1)', fontWeight: 500, whiteSpace: 'nowrap' }}>{monthLabel(row.month)}</td>
                      <td style={{ padding: '10px 10px', textAlign: 'right', color: 'var(--green-text)', fontFamily: "'Google Sans Mono', monospace", whiteSpace: 'nowrap' }}>{fmtAmt(row.total_assets)}</td>
                      <td style={{ padding: '10px 10px', textAlign: 'right', color: 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace", whiteSpace: 'nowrap' }}>{fmtAmt(row.total_liabilities)}</td>
                      <td style={{ padding: '10px 10px', textAlign: 'right', color: isPos ? 'var(--green-text)' : 'var(--red-text)', fontWeight: 500, fontFamily: "'Google Sans Mono', monospace", whiteSpace: 'nowrap' }}>
                        {isPos ? '' : '-'}{fmtAmt(row.net_worth)}
                      </td>
                      <td style={{ padding: '10px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {row.growth_pct !== null ? (
                          <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: gPos ? 'var(--green-bg)' : 'var(--red-bg)', color: gPos ? 'var(--green-text)' : 'var(--red-text)' }}>
                            {gPos ? '▲ +' : '▼ '}{row.growth_pct}%
                          </span>
                        ) : <span style={{ color: 'var(--text-2)', fontSize: 11 }}>—</span>}
                      </td>
                      <td style={{ padding: '10px 8px', textAlign: 'center' }}>
                        {/* ✨ TRASH ICON OPENS MODAL */}
                        <button className="nwh-del-btn" onClick={() => setDeletingId(row.id)}><Trash2 size={14} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      
      {/* ✨ RENDER THE DELETE CONFIRMATION MODAL */}
      {deletingId !== null && (
        <ConfirmDeleteModal
          itemName={`the snapshot for ${monthLabel(history.find(h => h.id === deletingId)?.month || '')}`}
          onConfirm={confirmDelete}
          onCancel={() => setDeletingId(null)}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
}
