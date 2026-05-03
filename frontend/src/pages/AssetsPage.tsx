/**
 * AssetsPage.tsx — Pro Redesign
 * ───────────────────────────────
 * Layout: hero stat bar → two-column charts → filter bar → animated table
 * Charts: Recharts PieChart (allocation) + horizontal BarChart (top assets)
 * Color identity: green
 */
import { useState, useMemo } from 'react';
import {
  TrendingUp, TrendingDown, PlusCircle, Trash2, Edit2,
  ArrowLeft, Filter, ArrowUpDown,
} from 'lucide-react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts';
import type { FinanceItem } from '../types';
import './AssetsPage.css';

interface Props {
  assets:       FinanceItem[];
  onDelete:     (id: number) => void;
  onAdd:        () => void;
  onEdit:       (item: FinanceItem) => void;
  onBack:       () => void;
  loading?:     boolean;
  formatAmount: (n: number) => string;
}

const CAT_COLOR: Record<string, string> = {
  equity: '#34a853', crypto: '#fbbc04', 'real estate': '#4285f4',
  bonds: '#00acc1', cash: '#43a047', gold: '#ff8f00', other: '#9e9e9e',
};
const FALLBACK_COLORS = ['#4285f4','#34a853','#fbbc04','#e53935','#9c27b0','#ff6d00','#00acc1'];

function catColor(cat: string, i = 0) {
  return CAT_COLOR[(cat ?? 'other').toLowerCase()] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length];
}

type SortKey = 'value' | 'gain' | 'name';
type SortDir = 'asc' | 'desc';

/**
 * AssetsPage.tsx — Pro Redesign
 * ───────────────────────────────
 * Layout: hero stat bar → two-column charts → filter bar → animated table
 * Charts: Recharts PieChart (allocation) + horizontal BarChart (top assets)
 * Color identity: green
 */
export default function AssetsPage({ assets, onDelete, onAdd, onEdit, onBack, loading, formatAmount }: Props) {
  const [filterCat, setFilterCat] = useState('all');
  const [sortKey,   setSortKey]   = useState<SortKey>('value');
  const [sortDir,   setSortDir]   = useState<SortDir>('desc');

  // ── Derived stats ─────────────────────────────────────────────────────
  const stats = useMemo(() => {
    if (!assets.length) return null;
    const total    = assets.reduce((s, a) => s + (a.current_value ?? 0), 0);
    const invested = assets.reduce((s, a) => s + (a.purchase_value ?? a.current_value ?? 0), 0);
    const gain     = total - invested;
    const gainPct  = invested > 0 ? (gain / invested) * 100 : 0;

    const withPurchase = assets.filter(a => (a.purchase_value ?? 0) > 0 && a.purchase_value !== a.current_value);
    const best  = withPurchase.length
      ? withPurchase.reduce((b, a) => ((a.current_value ?? 0) - (a.purchase_value ?? 0)) > ((b.current_value ?? 0) - (b.purchase_value ?? 0)) ? a : b)
      : null;
    const worst = withPurchase.length
      ? withPurchase.reduce((b, a) => ((a.current_value ?? 0) - (a.purchase_value ?? 0)) < ((b.current_value ?? 0) - (b.purchase_value ?? 0)) ? a : b)
      : null;

    // Category aggregation
    const byCategory: Record<string, number> = {};
    assets.forEach(a => {
      const k = (a.category ?? 'other').toLowerCase();
      byCategory[k] = (byCategory[k] ?? 0) + (a.current_value ?? 0);
    });

    const pieData = Object.entries(byCategory)
      .map(([name, value], i) => ({ name, value, fill: catColor(name, i) }))
      .sort((a, b) => b.value - a.value);

    // Top 6 assets for bar chart
    const barData = [...assets]
      .sort((a, b) => (b.current_value ?? 0) - (a.current_value ?? 0))
      .slice(0, 6)
      .map(a => ({
        name: a.name.length > 12 ? a.name.slice(0, 11) + '…' : a.name,
        value: a.current_value ?? 0,
        fill: catColor(a.category),
      }));

    return { total, invested, gain, gainPct, isUp: gain >= 0, best, worst, byCategory, pieData, barData };
  }, [assets]);

  const categories = useMemo(() =>
    [...new Set(assets.map(a => (a.category ?? 'other').toLowerCase()))].sort()
  , [assets]);

  const filtered = useMemo(() => {
    const list = filterCat === 'all' ? assets : assets.filter(a => (a.category ?? '').toLowerCase() === filterCat);
    return [...list].sort((a, b) => {
      if (sortKey === 'name') {
        return sortDir === 'asc' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      }
      const va = sortKey === 'gain'
        ? (a.current_value ?? 0) - (a.purchase_value ?? a.current_value ?? 0)
        : (a.current_value ?? 0);
      const vb = sortKey === 'gain'
        ? (b.current_value ?? 0) - (b.purchase_value ?? b.current_value ?? 0)
        : (b.current_value ?? 0);
      return sortDir === 'asc' ? va - vb : vb - va;
    });
  }, [assets, filterCat, sortKey, sortDir]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(k); setSortDir('desc'); }
  };

  const maxVal = Math.max(...assets.map(a => a.current_value ?? 0), 1);

  return (
    <div className="main-inner" style={{ maxWidth: 1000 }}>

      {/* ── Page header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <button onClick={onBack} className="ap-back-btn" style={{
          gap: 6, padding: '7px 12px',
          background: 'var(--bg-card)', border: '1px solid var(--border-md)',
          borderRadius: 10, cursor: 'pointer', color: 'var(--text-2)', fontSize: 12,
          fontFamily: "'Google Sans', sans-serif", fontWeight: 500, transition: 'all .15s',
        }}>
          <ArrowLeft size={14} /> Dashboard
        </button>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", letterSpacing: '-0.4px' }}>
            Assets
          </h1>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-2)' }}>
            {assets.length} assets · {categories.length} categories
          </p>
        </div>
        <button className="add-btn-green page-fab-desktop" onClick={onAdd} style={{ padding: '8px 16px', borderRadius: 10, fontSize: 13 }}>
  <PlusCircle size={14} /> Add Asset
</button>
      </div>

      {/* ── Hero stat strip ── */}
      {stats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 20 }}>
          {[
            {
              label: 'Total Value', value: formatAmount(stats.total),
              sub: `${assets.length} assets`, color: '#34a853', icon: <TrendingUp size={16} />,
            },
            {
              label: 'Total Gain / Loss',
              value: (stats.isUp ? '+' : '') + formatAmount(stats.gain),
              sub: `${stats.isUp ? '+' : ''}${stats.gainPct.toFixed(2)}% on cost`,
              color: stats.isUp ? 'var(--green-text)' : 'var(--red-text)',
              icon: stats.isUp ? <TrendingUp size={16} /> : <TrendingDown size={16} />,
            },
            {
              label: 'Amount Invested', value: formatAmount(stats.invested),
              sub: 'total cost basis', color: 'var(--blue-text)', icon: null,
            },
            ...(stats.best ? [{
              label: 'Best Performer',
              value: stats.best.name.length > 14 ? stats.best.name.slice(0, 13) + '…' : stats.best.name,
              sub: '+' + formatAmount((stats.best.current_value ?? 0) - (stats.best.purchase_value ?? 0)),
              color: 'var(--green-text)', icon: <TrendingUp size={14} />,
            }] : []),
          ].map((s, i) => (
            <div key={i} className="card" style={{ padding: '14px 16px', position: 'relative', overflow: 'hidden' }}>
              {/* Accent bar */}
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: s.color, borderRadius: '12px 12px 0 0' }} />
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-2)', marginBottom: 8, fontFamily: "'Google Sans', sans-serif" }}>
                {s.label}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ fontSize: 18, fontWeight: 700, color: s.color, fontFamily: "'Google Sans Mono', monospace", lineHeight: 1 }}>
                  {s.value}
                </div>
                {s.icon && <span style={{ color: s.color }}>{s.icon}</span>}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 5 }}>{s.sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* ── Charts row ── */}
      {stats && assets.length >= 2 && (
        <div className="ap-charts-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>

          {/* Donut — allocation */}
          <div className="card" style={{ padding: '16px 18px' }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-3)', marginBottom: 4, fontFamily: "'Google Sans', sans-serif" }}>
              Allocation by Category
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-2)', marginBottom: 12 }}>Share of total portfolio value</div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <ResponsiveContainer width={130} height={130}>
                <PieChart>
                  <Pie data={stats.pieData} cx="50%" cy="50%" innerRadius={36} outerRadius={58} paddingAngle={2} dataKey="value" strokeWidth={0}>
                    {stats.pieData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Pie>
                  <Tooltip
    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)', borderRadius: 8, fontSize: 12 }}
    formatter={(v: unknown) => [Math.round(v as number).toLocaleString('en-IN')]}
  />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {stats.pieData.slice(0, 5).map((d, i) => {
                  const pct = Math.round((d.value / stats.total) * 100);
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: d.fill, flexShrink: 0 }} />
                      <span style={{ fontSize: 11, color: 'var(--text-2)', flex: 1, textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-1)', fontWeight: 600, fontFamily: "'Google Sans Mono', monospace" }}>{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bar — top assets by value */}
          <div className="card" style={{ padding: '16px 18px' }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-3)', marginBottom: 4, fontFamily: "'Google Sans', sans-serif" }}>
              Top Assets by Value
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-2)', marginBottom: 8 }}>Current market value</div>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={stats.barData} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={80} tick={{ fontSize: 11, fill: 'var(--text-2)', fontFamily: 'Google Sans' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown) => [formatAmount(v as number), 'Value']}
                  contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)', borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: 'var(--text-2)' }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {stats.barData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Filter + Sort bar ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        <Filter size={12} style={{ color: 'var(--text-2)', flexShrink: 0 }} />
        {['all', ...categories].map(cat => (
          <button key={cat} className={`ap-filter-btn${filterCat === cat ? ' active' : ''}`} onClick={() => setFilterCat(cat)}>
            {cat === 'all' ? 'All' : cat}
          </button>
        ))}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 5 }}>
          <ArrowUpDown size={12} style={{ color: 'var(--text-2)' }} />
          {(['value','gain','name'] as SortKey[]).map(k => (
            <button key={k} className={`ap-sort-btn${sortKey === k ? ' active' : ''}`} onClick={() => toggleSort(k)}>
              {k} {sortKey === k ? (sortDir === 'desc' ? '↓' : '↑') : ''}
            </button>
          ))}
        </div>
      </div>

      {/* ── Table ── */}
      <div className="card" style={{ overflow: 'hidden' }}>

        {/* Table header */}
        <div className="ap-table-head">
          <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>#</span>
          <span />
          <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Asset</span>
          <span className="ap-col-bar" style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'center' }}>Share</span>
          <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'right' }}>Value</span>
          <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', textAlign: 'center' }}>Actions</span>
        </div>

        {/* Loading */}
        {loading && [1,2,3,4].map(i => (
          <div key={i} style={{ height: 52, margin: '4px 16px', background: 'var(--bg-hover)', borderRadius: 8, opacity: 1 - i * 0.2 }} />
        ))}

        {/* Empty */}
        {!loading && filtered.length === 0 && (
          <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-2)', fontSize: 13 }}>
            {assets.length === 0 ? 'No assets yet — add your first one.' : 'No assets in this category.'}
          </div>
        )}

        {/* Rows */}
        {filtered.map((item, idx) => {
          const v       = item.current_value ?? 0;
          const pur     = item.purchase_value ?? v;
          const gain    = v - pur;
          const isUp    = gain >= 0;
          const hasGain = pur > 0 && pur !== v;
          const gainPct = hasGain ? (gain / pur) * 100 : 0;
          const barPct  = Math.round((v / maxVal) * 100);
          const col     = catColor(item.category ?? 'other', idx);

          return (
            <div key={item.id} className="ap-table-row ap-row" style={{ animationDelay: `${idx * 30}ms` }}>

              {/* Rank */}
              <span style={{ fontSize: 11, color: 'var(--text-2)', fontFamily: "'Google Sans Mono', monospace", textAlign: 'right' }}>
                {idx + 1}
              </span>

              {/* Color bar */}
              <div style={{ width: 4, height: 36, borderRadius: 2, background: col, flexShrink: 0 }} />

              {/* Name + meta */}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: "'Google Sans', sans-serif" }}>
                  {item.name}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                  <span style={{ fontSize: 10, color: col, background: `${col}18`, padding: '1px 7px', borderRadius: 4, textTransform: 'capitalize', fontWeight: 600 }}>
                    {item.category}
                  </span>
                  {hasGain && (
                    <span style={{ fontSize: 10, fontWeight: 600, color: isUp ? 'var(--green-text)' : 'var(--red-text)', display: 'flex', alignItems: 'center', gap: 2 }}>
                      {isUp ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
                      {Math.abs(gainPct).toFixed(1)}%
                      <span style={{ opacity: .7 }}>({isUp ? '+' : ''}{formatAmount(gain)})</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Progress bar */}
              <div className="ap-col-bar" style={{ flexDirection: 'column', gap: 3, alignItems: 'center', display: 'flex' }}>
                <div style={{ width: '100%', height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${barPct}%`, background: col, borderRadius: 2, transition: 'width .5s' }} />
                </div>
                <span style={{ fontSize: 9, color: 'var(--text-2)', fontFamily: "'Google Sans Mono', monospace" }}>{barPct}%</span>
              </div>

              {/* Value */}
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--green-text)', fontFamily: "'Google Sans Mono', monospace" }}>
                  {formatAmount(v)}
                </div>
                {pur > 0 && pur !== v && (
                  <div style={{ fontSize: 10, color: 'var(--text-2)', marginTop: 1 }}>
                    cost {formatAmount(pur)}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 2 }}>
                <button className="ap-icon-btn edit" onClick={() => onEdit(item)} title="Edit"><Edit2 size={13} /></button>
                <button className="ap-icon-btn del"  onClick={() => onDelete(item.id)} title="Delete"><Trash2 size={13} /></button>
              </div>
            </div>
          );
        })}
      </div>
    <button
        className="page-fab"
        onClick={onAdd}
        style={{ background: 'var(--blue)', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: "'Google Sans', sans-serif" }}
      >
        <PlusCircle size={18} /> Add Asset
      </button>
    </div>
  );
}
