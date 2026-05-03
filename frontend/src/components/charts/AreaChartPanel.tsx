/**
 * AreaChartPanel.tsx — Redesign + Calculation Fix
 */
import { useState, useEffect, useRef, useMemo } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { TrendingUp, TrendingDown } from 'lucide-react';
import type { FinanceItem } from '../../types';

interface HistoryPoint {
  month:             string;
  total_assets:      number;
  total_liabilities: number;
  net_worth:         number;
}

interface InvItem { current_value: number; }

interface Props {
  assets:       FinanceItem[];
  liabilities:  FinanceItem[];
  history?:     HistoryPoint[];
  investments?: InvItem[];
  formatAmount: (n: number) => string;
}

const PERIODS = ['3M', '6M', '1Y', 'ALL'] as const;
type Period = typeof PERIODS[number];
type View   = 'all' | 'networth';

function buildMockData(
  assets:      FinanceItem[],
  liabilities: FinanceItem[],
  investments: InvItem[] = [],
) {
  const ta = assets.reduce((s, a) => s + (a.current_value ?? 0), 0)
           + investments.reduce((s, i) => s + (i.current_value ?? 0), 0);
  const tl = liabilities.reduce((s, l) => s + (l.value ?? 0), 0);
  const months = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
  return months.map((m, i) => {
    const assetFactor = 0.78 + (i / 7) * 0.22;
    const liabFactor  = 0.92 + i * 0.01;
    const assetsVal   = Math.round(ta * assetFactor);
    const liabVal     = Math.round(tl * liabFactor);
    return { month: m, Assets: assetsVal, Liabilities: liabVal, 'Net Worth': assetsVal - liabVal };
  });
}

function monthLabel(m: string) {
  const [y, mo] = m.split('-');
  return new Date(+y, +mo - 1).toLocaleString('en-IN', { month: 'short', year: '2-digit' });
}

function fmtY(v: number) {
  const a = Math.abs(v); const sign = v < 0 ? '-' : '';
  if (a >= 10_000_000) return sign + '₹' + (a / 10_000_000).toFixed(1) + 'Cr';
  if (a >= 100_000)    return sign + '₹' + Math.round(a / 100_000) + 'L';
  if (a >= 1_000)      return sign + '₹' + Math.round(a / 1_000)   + 'K';
  return sign + '₹' + a;
}

// Plain interface — NO TooltipProps import — props passed individually at call site
interface CustomTooltipProps {
  active?:      boolean;
  payload?:     readonly any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  label?:       string;
  formatAmount: (n: number) => string;
}

function CustomTooltip({ active, payload, label, formatAmount }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-md)',
      borderRadius: 10, padding: '10px 14px', fontSize: 12, minWidth: 170,
      boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
    }}>
      <p style={{ color: 'var(--text-2)', marginBottom: 8, fontWeight: 600,
        fontSize: 11, letterSpacing: '.04em', textTransform: 'uppercase' }}>
        {label}
      </p>
      {payload.map((p: { name?: string; value?: number; color?: string }, i: number) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', gap: 20, marginBottom: 4 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%',
              background: p.color, flexShrink: 0 }} />
            <span style={{ color: 'var(--text-2)', fontSize: 11 }}>{p.name}</span>
          </span>
          <span style={{ color: 'var(--text-1)', fontFamily: "'Google Sans Mono', monospace",
            fontWeight: 600, fontSize: 12 }}>
            {formatAmount(Math.round(Number(p.value ?? 0)))}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function AreaChartPanel({
  assets, liabilities, history, investments = [], formatAmount,
}: Props) {
  const [period, setPeriod] = useState<Period>('ALL');
  const [view,   setView]   = useState<View>('all');
  const cardRef             = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const obs = new ResizeObserver(entries => {
      setNarrow((entries[0]?.contentRect.width ?? 600) < 500);
    });
    if (cardRef.current) obs.observe(cardRef.current);
    return () => obs.disconnect();
  }, []);

  const usingReal = !!(history && history.length >= 2);

  const allData = useMemo(() => {
    if (usingReal) {
      return history!.map(h => ({
        month: monthLabel(h.month),
        Assets: h.total_assets,
        Liabilities: h.total_liabilities,
        'Net Worth': h.net_worth,
      }));
    }
    return buildMockData(assets, liabilities, investments);
  }, [usingReal, history, assets, liabilities, investments]);

  const periodCount: Record<Period, number> = { '3M': 3, '6M': 6, '1Y': 12, 'ALL': 999 };
  const chartData = allData.slice(-periodCount[period]);
  const xInterval = narrow ? Math.ceil(chartData.length / 4) - 1 : 0;

  const latest   = chartData[chartData.length - 1];
  const first    = chartData[0];
  const nwChange = latest && first ? latest['Net Worth'] - first['Net Worth'] : 0;
  const nwIsUp   = nwChange >= 0;

  const currentAssets = assets.reduce((s, a) => s + (a.current_value ?? 0), 0)
    + investments.reduce((s, i) => s + (i.current_value ?? 0), 0);
  const currentLiab = liabilities.reduce((s, l) => s + (l.value ?? 0), 0);
  const currentNW   = currentAssets - currentLiab;

  return (
    <div className="card" style={{ padding: '18px 20px' }} ref={cardRef}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)',
              fontFamily: "'Google Sans', sans-serif" }}>
              Portfolio Performance
            </span>
            {!usingReal && (
              <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 6,
                background: 'rgba(251,188,4,.12)', color: '#f9a825', letterSpacing: '.07em',
                textTransform: 'uppercase', border: '1px solid rgba(251,188,4,.2)' }}>
                Preview
              </span>
            )}
          </div>
          {!usingReal && (
            <p style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>
              Add monthly snapshots on the History page to see real data.
            </p>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          {/* View toggle */}
          <div style={{ display: 'flex', background: 'var(--bg-hover)', borderRadius: 8,
            padding: 2, border: '1px solid var(--border)' }}>
            {([['all', 'All'], ['networth', 'Net Worth']] as [View, string][]).map(([v, lbl]) => (
              <button key={v} onClick={() => setView(v)} style={{
                padding: '3px 10px', borderRadius: 6, border: 'none', cursor: 'pointer',
                fontSize: 11, fontFamily: "'Google Sans', sans-serif", fontWeight: 500,
                background: view === v ? 'var(--bg-surface)' : 'transparent',
                color:      view === v ? 'var(--text-1)'     : 'var(--text-2)',
                boxShadow:  view === v ? '0 1px 3px rgba(0,0,0,.15)' : 'none',
                transition: 'all .15s',
              }}>
                {lbl}
              </button>
            ))}
          </div>

          {/* Period selector */}
          <div style={{ display: 'flex', gap: 3 }}>
            {PERIODS.map(p => (
              <button key={p} onClick={() => setPeriod(p)} style={{
                fontSize: 11, padding: '3px 9px', borderRadius: 12, cursor: 'pointer',
                fontFamily: "'Google Sans', sans-serif", fontWeight: 500,
                border: 'none', minHeight: 26,
                background: period === p ? 'var(--blue)' : 'transparent',
                color:      period === p ? '#fff'        : 'var(--text-2)',
                transition: 'background .15s, color .15s',
              }}>
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8,
        marginBottom: 14, padding: '10px 12px', background: 'var(--bg-hover)',
        borderRadius: 10, border: '1px solid var(--border)' }}>
        {[
          { label: 'Assets',      value: formatAmount(currentAssets), color: '#34a853' },
          { label: 'Liabilities', value: formatAmount(currentLiab),   color: '#e53935' },
          {
            label: 'Net Worth',
            value: formatAmount(currentNW),
            color: currentNW >= 0 ? '#4285f4' : '#e53935',
            sub:  chartData.length >= 2 ? `${nwIsUp ? '+' : ''}${formatAmount(nwChange)} this period` : null,
            icon: chartData.length >= 2 ? (nwIsUp ? <TrendingUp size={11} /> : <TrendingDown size={11} />) : null,
          },
        ].map(s => (
          <div key={s.label} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.08em',
              textTransform: 'uppercase', color: 'var(--text-2)', marginBottom: 4,
              fontFamily: "'Google Sans', sans-serif" }}>
              {s.label}
            </div>
            <div style={{ fontSize: narrow ? 12 : 14, fontWeight: 700,
              color: s.color, fontFamily: "'Google Sans Mono', monospace", lineHeight: 1 }}>
              {s.value}
            </div>
            {s.sub && (
              <div style={{ fontSize: 10, color: nwIsUp ? 'var(--green-text)' : 'var(--red-text)',
                marginTop: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                {s.icon}{s.sub}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={narrow ? 175 : 210}>
        <AreaChart data={chartData}
          margin={{ top: 4, right: 4, left: narrow ? -20 : -8, bottom: 0 }}>
          <defs>
            <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#34a853" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#34a853" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="gL" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#e53935" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#e53935" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="gN" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%"   stopColor="#4285f4" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#4285f4" stopOpacity={0.01} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="month" stroke="var(--text-2)" fontSize={narrow ? 10 : 11}
            tickLine={false} axisLine={false} interval={xInterval} />
          <YAxis stroke="var(--text-2)" fontSize={narrow ? 10 : 11}
            tickLine={false} axisLine={false} tickFormatter={fmtY} width={narrow ? 40 : 52} />

          {/* Pass props individually — never spread — to keep our plain interface intact */}
          <Tooltip content={(props) => (
            <CustomTooltip
              active={props.active}
              payload={props.payload as readonly any[]} // eslint-disable-line @typescript-eslint/no-explicit-any
              label={props.label as string | undefined}
              formatAmount={formatAmount}
            />
          )} />

          <Legend iconType="circle" iconSize={7}
            wrapperStyle={{ fontSize: narrow ? 10 : 11, color: 'var(--text-2)', paddingTop: 10 }} />

          <Area type="monotone" dataKey="Assets" stroke="#34a853"
            strokeWidth={view === 'all' ? 2 : 0}
            fill={view === 'all' ? 'url(#gA)' : 'transparent'}
            dot={false} activeDot={view === 'all' ? { r: 4 } : false}
            hide={view === 'networth'} />

          <Area type="monotone" dataKey="Liabilities" stroke="#e53935"
            strokeWidth={view === 'all' ? 2 : 0}
            fill={view === 'all' ? 'url(#gL)' : 'transparent'}
            dot={false} activeDot={view === 'all' ? { r: 4 } : false}
            hide={view === 'networth'} />

          <Area type="monotone" dataKey="Net Worth" stroke="#4285f4"
            strokeWidth={view === 'networth' ? 2.5 : 2}
            fill="url(#gN)" dot={false} activeDot={{ r: 4 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}