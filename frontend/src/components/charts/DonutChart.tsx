import { useEffect, useRef, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import type { FinanceItem } from '../../types';

interface InvItem { asset_type: string; current_value: number; }

interface Props {
  assets:       FinanceItem[];
  investments?: InvItem[];
  formatAmount: (n: number) => string;   // ← from SettingsContext via App.tsx
}

const CAT_COLORS: Record<string, string> = {
  equity:        '#34a853',
  crypto:        '#fbbc04',
  'real estate': '#4285f4',
  bonds:         '#00acc1',
  cash:          '#43a047',
  gold:          '#ff8f00',
  stock:         '#1565c0',
  mutual_fund:   '#2e7d32',
  etf:           '#006064',
  bond:          '#7b1fa2',
  other:         '#9e9e9e',
};
const FALLBACK = ['#4285f4','#34a853','#fbbc04','#e53935','#9c27b0','#ff6d00','#00acc1','#795548'];

function colorFor(name: string, i: number) {
  return CAT_COLORS[name] ?? FALLBACK[i % FALLBACK.length];
}
function labelFor(name?: string) {
  return (name ?? '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// ── Tooltip — uses formatAmount so currency changes instantly ──────────
function CustomTooltip({ active, payload, formatAmount }: {
  active?:      boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload?:     readonly any[];
  formatAmount: (n: number) => string;
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-md)',
      borderRadius: 8, padding: '8px 12px', fontSize: 12 }}>
      <div style={{ color: 'var(--text-2)', marginBottom: 4, textTransform: 'capitalize' }}>
        {String(d.name ?? '')}
      </div>
      <div style={{ color: 'var(--text-1)', fontFamily: "'Google Sans Mono', monospace",
        fontWeight: 600 }}>
        {formatAmount(Number(d.value ?? 0))}
      </div>
    </div>
  );
}
export default function DonutChart({ assets, investments = [], formatAmount }: Props) {
  const cardRef  = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(true);

  useEffect(() => {
    const obs = new ResizeObserver(entries => {
      setWide((entries[0]?.contentRect.width ?? 400) >= 300);
    });
    if (cardRef.current) obs.observe(cardRef.current);
    return () => obs.disconnect();
  }, []);

  // Build data — identical logic to original
  const catMap: Record<string, number> = {};
  assets.forEach(a => {
    const key = (a.category ?? 'other').toLowerCase();
    catMap[key] = (catMap[key] ?? 0) + (a.current_value ?? 0);
  });
  investments.forEach(inv => {
    const key = (inv.asset_type ?? 'other').toLowerCase();
    catMap[key] = (catMap[key] ?? 0) + (inv.current_value ?? 0);
  });

  const data = Object.entries(catMap)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const total = data.reduce((s, d) => s + d.value, 0);

  const chartH      = wide ? 150 : 140;
  const innerRadius = wide ? 42  : 38;
  const outerRadius = wide ? 65  : 58;

  return (
    <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column' }} ref={cardRef}>

      {/* Title — unchanged */}
      <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', marginBottom: 4, fontFamily: "'Google Sans', sans-serif" }}>
        Asset Allocation
      </span>
      <span style={{ fontSize: 11, color: 'var(--text-2)', marginBottom: 8 }}>
        Assets + Investments
      </span>

      {data.length === 0 ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', fontSize: 13, padding: '32px 0' }}>
          No assets or investments yet
        </div>
      ) : (
        <>
          {/* Donut + legend layout — unchanged */}
          <div style={{
            display: 'flex',
            flexDirection: wide ? 'row' : 'column',
            alignItems: wide ? 'center' : 'stretch',
            gap: wide ? 12 : 0,
          }}>
            {/* Donut */}
            <div style={{ flexShrink: 0, width: wide ? 140 : '100%' }}>
              <ResponsiveContainer width="100%" height={chartH}>
                <PieChart>
                  <Pie
                    data={data} cx="50%" cy="50%"
                    innerRadius={innerRadius} outerRadius={outerRadius}
                    paddingAngle={2} dataKey="value" strokeWidth={0}
                  >
                    {data.map((d, i) => <Cell key={d.name} fill={colorFor(d.name, i)} />)}
                  </Pie>
                  {/* Pass formatAmount into custom tooltip */}
                  <Tooltip content={(props) => (
                    <CustomTooltip {...props} formatAmount={formatAmount} />
                  )} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Legend — values use formatAmount */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: wide ? 0 : 4, flex: 1, minWidth: 0 }}>
              {data.map((d, i) => (
                <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: colorFor(d.name, i), flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: 'var(--text-3)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {labelFor(d.name)}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
                    {formatAmount(d.value)}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-2)', fontWeight: 500, minWidth: 30, textAlign: 'right' }}>
                    {Math.round(d.value / total * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Total row — uses formatAmount */}
          <div style={{ borderTop: '1px solid var(--border)', marginTop: 10, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span style={{ color: 'var(--text-2)' }}>Total</span>
            <span style={{ color: 'var(--text-1)', fontWeight: 500, fontFamily: "'Google Sans Mono', monospace" }}>
              {formatAmount(total)}
            </span>
          </div>
        </>
      )}
    </div>
  );
}