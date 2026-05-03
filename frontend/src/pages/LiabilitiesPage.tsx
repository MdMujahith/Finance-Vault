import { useState, useMemo } from 'react';
import {
  TrendingDown, PlusCircle, Trash2, Edit2,
  ArrowLeft, Filter, ArrowUpDown, AlertTriangle, ShieldCheck,
} from 'lucide-react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
} from 'recharts';
import type { FinanceItem } from '../types';
import './LiabilitiesPage.css';

interface Props {
  liabilities:  FinanceItem[];
  totalAssets:  number;
  onDelete:     (id: number) => void;
  onAdd:        () => void;
  onEdit:       (item: FinanceItem) => void;
  onBack:       () => void;
  loading?:     boolean;
  formatAmount: (n: number) => string;
}

const CAT_COLOR: Record<string, string> = {
  mortgage: '#e53935', loan: '#ef5350',
  'credit card': '#ff7043', other: '#ff8a65',
};
const FALLBACK_COLORS = ['#e53935','#ef5350','#ff7043','#ff8a65','#ffb74d'];

function catColor(cat: string, i = 0) {
  return CAT_COLOR[(cat ?? 'other').toLowerCase()] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length];
}

type SortKey = 'value' | 'name';
type SortDir = 'asc' | 'desc';

// ── Tooltip ───────────────────────────────────────────────────────────
function TooltipPie({ active, payload }: {
  active?:  boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload?: readonly any[];
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)',
      borderRadius: 8, padding: '8px 12px', fontSize: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%',
          background: d.payload?.fill ?? '' }} />
        <span style={{ color: 'var(--text-2)', fontWeight: 500,
          textTransform: 'capitalize' }}>
          {String(d.name ?? '')}
        </span>
      </div>
      <div style={{ color: 'var(--text-1)', fontFamily: "'Google Sans Mono', monospace",
        fontWeight: 600 }}>
        {Math.round(Number(d.value ?? 0)).toLocaleString('en-IN')}
      </div>
    </div>
  );
}
export default function LiabilitiesPage({
  liabilities, totalAssets, onDelete, onAdd, onEdit, onBack, loading, formatAmount,
}: Props) {
  const [filterCat, setFilterCat] = useState('all');
  const [sortKey,   setSortKey]   = useState<SortKey>('value');
  const [sortDir,   setSortDir]   = useState<SortDir>('desc');

  const stats = useMemo(() => {
    if (!liabilities.length) return null;
    const total   = liabilities.reduce((s, l) => s + (l.value ?? 0), 0);
    const ratio   = totalAssets > 0 ? (total / totalAssets) * 100 : 0;
    const largest = liabilities.reduce((a, b) => (b.value ?? 0) > (a.value ?? 0) ? b : a);
    const byCategory: Record<string, number> = {};
    liabilities.forEach(l => {
      const k = (l.category ?? 'other').toLowerCase();
      byCategory[k] = (byCategory[k] ?? 0) + (l.value ?? 0);
    });
    const pieData = Object.entries(byCategory)
      .map(([name, value], i) => ({ name, value, fill: catColor(name, i) }))
      .sort((a, b) => b.value - a.value);
    const barData = [...liabilities]
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
      .slice(0, 6)
      .map((l, i) => ({
        name:  l.name.length > 12 ? l.name.slice(0, 11) + '…' : l.name,
        value: l.value ?? 0,
        fill:  catColor(l.category, i),
      }));
    return { total, ratio, largest, byCategory, pieData, barData };
  }, [liabilities, totalAssets]);

  const categories = useMemo(() =>
    [...new Set(liabilities.map(l => (l.category ?? 'other').toLowerCase()))].sort()
  , [liabilities]);

  const filtered = useMemo(() => {
    const list = filterCat === 'all' ? liabilities : liabilities.filter(l => (l.category ?? '').toLowerCase() === filterCat);
    return [...list].sort((a, b) => {
      if (sortKey === 'name') return sortDir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      const va = a.value ?? 0; const vb = b.value ?? 0;
      return sortDir === 'asc' ? va - vb : vb - va;
    });
  }, [liabilities, filterCat, sortKey, sortDir]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(k); setSortDir('desc'); }
  };

  const maxVal = Math.max(...liabilities.map(l => l.value ?? 0), 1);

  return (
    <div className="main-inner" style={{ maxWidth: 1000 }}>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <button onClick={onBack} className="lp-back-btn" style={{
          gap: 6, padding: '7px 12px',
          background: 'var(--bg-card)', border: '1px solid var(--border-md)',
          borderRadius: 10, cursor: 'pointer', color: 'var(--text-2)', fontSize: 12,
          fontFamily: "'Google Sans', sans-serif", fontWeight: 500, transition: 'all .15s',
        }}>
          <ArrowLeft size={14} /> Dashboard
        </button>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", letterSpacing: '-0.4px' }}>
            Liabilities
          </h1>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-2)' }}>
            {liabilities.length} {liabilities.length === 1 ? 'liability' : 'liabilities'} · {categories.length} categories
          </p>
        </div>
        <button className="add-btn-red page-fab-desktop" onClick={onAdd} style={{ padding: '8px 16px', borderRadius: 10, fontSize: 13 }}>
  <PlusCircle size={14} /> Add Liability
</button>
      </div>

      {/* ── Hero stat strip ── */}
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 20 }}>
          {[
            { label: 'Total Debt',       value: formatAmount(stats.total),              sub: `${liabilities.length} liabilities`, color: 'var(--red-text)',   icon: <TrendingDown size={16} /> },
            { label: 'Debt-to-Asset',    value: `${stats.ratio.toFixed(1)}%`,           sub: stats.ratio <= 30 ? 'Healthy range' : stats.ratio <= 50 ? 'Moderate' : 'High — reduce debt', color: stats.ratio <= 30 ? 'var(--green-text)' : stats.ratio <= 50 ? '#fbbc04' : 'var(--red-text)', icon: stats.ratio <= 30 ? <ShieldCheck size={16} /> : <AlertTriangle size={16} /> },
            { label: 'Largest Liability',value: stats.largest.name.length > 14 ? stats.largest.name.slice(0,13)+'…' : stats.largest.name, sub: formatAmount(stats.largest.value ?? 0), color: 'var(--red-text)', icon: null },
            { label: 'Net After Debt',   value: formatAmount(totalAssets - stats.total),sub: 'assets minus all debt', color: (totalAssets - stats.total) >= 0 ? 'var(--green-text)' : 'var(--red-text)', icon: null },
          ].map((s, i) => (
            <div key={i} className="card" style={{ padding: '14px 16px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: s.color, borderRadius: '12px 12px 0 0' }} />
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-2)', marginBottom: 8, fontFamily: "'Google Sans', sans-serif" }}>{s.label}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ fontSize: 18, fontWeight: 700, color: s.color, fontFamily: "'Google Sans Mono', monospace", lineHeight: 1 }}>{s.value}</div>
                {s.icon && <span style={{ color: s.color }}>{s.icon}</span>}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 5 }}>{s.sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* ── Gauge + Donut (2-column) ── */}
      {stats && (
        <div className="lp-charts-row">

      {/* Left — Gauge */}
<div className="card" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column' }}>
  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-3)', fontFamily: "'Google Sans', sans-serif" }}>
    Debt-to-Asset Health
  </div>
  <div style={{ fontSize: 11, color: 'var(--text-2)', marginBottom: 10 }}>Lower is healthier</div>

  {totalAssets > 0 ? (() => {
    const clamped = Math.min(Math.max(stats.ratio, 0), 100);
    const r       = 50;
    const circ    = Math.PI * r;
    const offset  = circ - (circ * clamped) / 100;
    const col     = clamped <= 30 ? '#34a853' : clamped <= 50 ? '#fbbc04' : '#e53935';
    const lbl     = clamped <= 30 ? 'Healthy' : clamped <= 50 ? 'Moderate' : 'High Risk';
    return (
      <div style={{ width: '100%', maxWidth: 220, margin: '0 auto' }}>
        <svg viewBox="0 0 120 70" style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
          {/* Track */}
          <path d="M 10 60 A 50 50 0 0 1 110 60"
            fill="none" stroke="var(--border-md)" strokeWidth={12} strokeLinecap="round" />
          {/* Progress */}
          <path d="M 10 60 A 50 50 0 0 1 110 60"
            fill="none" stroke={col} strokeWidth={12} strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset .7s cubic-bezier(.4,0,.2,1), stroke .3s' }}
          />
          <text x="60" y="46" textAnchor="middle"
            style={{ fontSize: 16, fontWeight: 700, fontFamily: "'Google Sans Mono', monospace", fill: col }}>
            {stats.ratio.toFixed(1)}%
          </text>
          <text x="60" y="61" textAnchor="middle"
            style={{ fontSize: 9, fontWeight: 600, fontFamily: "'Google Sans', sans-serif", fill: 'var(--text-2)', letterSpacing: '.08em' }}>
            {lbl}
          </text>
        </svg>

        {/* Pill legend */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 8 }}>
          {([['<30%','#34a853'],['30–50%','#fbbc04'],['>50%','#e53935']] as [string,string][]).map(([range, c]) => (
            <div key={range} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: c, flexShrink: 0 }} />
              <span style={{ fontSize: 11, color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontWeight: 500 }}>{range}</span>
            </div>
          ))}
        </div>

        {/* Callout */}
<p style={{
  marginTop: 10, fontSize: 12, color: 'var(--text-2)',
  lineHeight: 1.6, fontFamily: "'Google Sans Text', sans-serif",
}}>
  Your debt-to-asset ratio is <strong style={{ color: col }}>{stats.ratio.toFixed(1)}%</strong>.{' '}
  {clamped <= 30 ? "You're in great shape — keep building assets." : clamped <= 50 ? 'Moderate debt load — aim to pay down high-interest liabilities first.' : 'High debt load — a structured debt reduction plan should be a priority.'}
</p>
      </div>
    );
  })() : (
    <div style={{ padding: '28px 0', color: 'var(--text-2)', fontSize: 12, textAlign: 'center' }}>
      Add assets to see ratio
    </div>
  )}
</div>

          {/* Right — Category donut */}
<div className="card" style={{ padding: '16px 18px' }}>
  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-3)', fontFamily: "'Google Sans', sans-serif" }}>Debt by Category</div>
  <div style={{ fontSize: 11, color: 'var(--text-2)', marginBottom: 12 }}>Share of total liabilities</div>

  {/* Chart — full width */}
  <ResponsiveContainer width="100%" height={160}>
    <PieChart>
      <Pie data={stats.pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={2} dataKey="value" strokeWidth={0}>
        {stats.pieData.map((d, i) => <Cell key={i} fill={d.fill} />)}
      </Pie>
      <Tooltip content={(props) => <TooltipPie {...props} />} />
    </PieChart>
  </ResponsiveContainer>

  {/* Legend below chart */}
  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 12 }}>
    {stats.pieData.map((d, i) => {
      const pct = Math.round((d.value / stats.total) * 100);
      return (
        <div key={i}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)', textTransform: 'capitalize' }}>
              <span style={{ width: 7, height: 7, borderRadius: 2, background: d.fill, flexShrink: 0 }} />{d.name}
            </span>
            <span style={{ fontSize: 11, fontWeight: 600, fontFamily: "'Google Sans Mono', monospace" }}>{pct}%</span>
          </div>
          <div style={{ height: 3, background: 'var(--border)', borderRadius: 2 }}>
            <div style={{ height: '100%', width: `${pct}%`, background: d.fill, borderRadius: 2, transition: 'width .4s' }} />
          </div>
        </div>
      );
    })}
  </div>

  <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 10, display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
    <span style={{ color: 'var(--text-2)' }}>Total debt</span>
    <span style={{ color: 'var(--red-text)', fontWeight: 700, fontFamily: "'Google Sans Mono', monospace" }}>{formatAmount(stats.total)}</span>
  </div>
</div>

        </div>
      )}

      {/* ── Filter + Sort ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        <Filter size={12} style={{ color: 'var(--text-2)', flexShrink: 0 }} />
        {['all', ...categories].map(cat => (
          <button key={cat} className={`lp-filter-btn${filterCat === cat ? ' active' : ''}`} onClick={() => setFilterCat(cat)}>
            {cat === 'all' ? 'All' : cat}
          </button>
        ))}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 5 }}>
          <ArrowUpDown size={12} style={{ color: 'var(--text-2)' }} />
          {(['value','name'] as SortKey[]).map(k => (
            <button key={k} className={`lp-sort-btn${sortKey === k ? ' active' : ''}`} onClick={() => toggleSort(k)}>
              {k} {sortKey === k ? (sortDir === 'desc' ? '↓' : '↑') : ''}
            </button>
          ))}
        </div>
      </div>

      {/* ── Table ── */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="lp-table-head">
          <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>#</span>
          <span />
          <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Liability</span>
          <span className="lp-col-bar" style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'center' }}>Share</span>
          <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'right' }}>Amount</span>
          <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'center' }}>Actions</span>
        </div>

        {loading && [1,2,3,4].map(i => (
          <div key={i} style={{ height: 52, margin: '4px 16px', background: 'var(--bg-hover)', borderRadius: 8, opacity: 1 - i * 0.2 }} />
        ))}

        {!loading && filtered.length === 0 && (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-2)', fontSize: 13 }}>
            {liabilities.length === 0 ? 'No liabilities. Great financial health!' : 'No liabilities in this category.'}
          </div>
        )}

        {filtered.map((item, idx) => {
          const v        = item.value ?? 0;
          const barPct   = Math.round((v / maxVal) * 100);
          const sharePct = stats ? Math.round((v / stats.total) * 100) : 0;
          const col      = catColor(item.category ?? 'other', idx);

          return (
            <div key={item.id} className="lp-table-row lp-row" style={{ animationDelay: `${idx * 30}ms` }}>
              <span style={{ fontSize: 11, color: 'var(--text-2)', fontFamily: "'Google Sans Mono', monospace", textAlign: 'right' }}>{idx + 1}</span>
              <div style={{ width: 4, height: 36, borderRadius: 2, background: col, flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: "'Google Sans', sans-serif" }}>
                  {item.name}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                  <span style={{ fontSize: 10, color: col, background: `${col}18`, padding: '1px 7px', borderRadius: 4, textTransform: 'capitalize', fontWeight: 600 }}>
                    {item.category}
                  </span>
                  <span className="lp-col-share" style={{ fontSize: 10, color: 'var(--text-2)' }}>
                    {sharePct}% of total debt
                  </span>
                </div>
              </div>
              <div className="lp-col-bar" style={{ flexDirection: 'column', gap: 3, alignItems: 'center', display: 'flex' }}>
                <div style={{ width: '100%', height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${barPct}%`, background: col, borderRadius: 2, transition: 'width .5s' }} />
                </div>
                <span style={{ fontSize: 9, color: 'var(--text-2)', fontFamily: "'Google Sans Mono', monospace" }}>{barPct}%</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace" }}>
                  {formatAmount(v)}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 2 }}>
                <button className="lp-icon-btn edit" onClick={() => onEdit(item)} title="Edit"><Edit2 size={13} /></button>
                <button className="lp-icon-btn del"  onClick={() => onDelete(item.id)} title="Delete"><Trash2 size={13} /></button>
              </div>
            </div>
          );
        })}
      </div>
    <button
        className="page-fab"
        onClick={onAdd}
        style={{ background: 'var(--red)', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: "'Google Sans', sans-serif" }}
      >
        <PlusCircle size={18} /> Add Liability
      </button>
    </div>
  );
}
