/**
 * Sidebar.tsx
 * ────────────
 * Navigation sidebar with portfolio summary and market watchlist.
 * All watchlist functionality preserved: add, remove, refresh, localStorage.
 */
import { useEffect, useState } from 'react';
import {
  LayoutDashboard, TrendingUp, TrendingDown, ArrowDown, ArrowUp, Target, Briefcase,
  ReceiptText, Plus, X, RefreshCw,
} from 'lucide-react';
import type { Page } from '../../types';
import './Sidebar.css';

interface Props {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  investmentsTotal?: number;
  isOpen: boolean;
  onClose: () => void;
  onPageChange: (p: Page) => void;
  currentPage: Page;
  formatAmount: (n: number) => string;
}

const nav = [
  { label: 'Dashboard',        page: 'dashboard'   as Page, icon: LayoutDashboard },
  { label: 'Net Worth History', page: 'history'     as Page, icon: TrendingUp },
  { label: 'Assets',           page: 'assets'       as Page, icon: Briefcase },
  { label: 'Liabilities',      page: 'liabilities'  as Page, icon: ReceiptText },
  { label: 'Goals',            page: 'goals'        as Page, icon: Target },
  { label: 'Investments',      page: 'investments'  as Page, icon: TrendingUp },
  { label: 'Cash Flow',        page: 'cashflow'     as Page, icon: ReceiptText },
];

interface WatchItem {
  sym: string;
  name: string;
  price: string;
  chg: string;
  up: boolean;
  loading: boolean;
}

const DEFAULT_WATCHLIST = [
  { sym: 'GOLDBEES', name: 'Nippon India ETF' },
  { sym: 'INFY',     name: 'Infosys Ltd' },
  { sym: 'TCS',      name: 'Tata Consultancy' },
  { sym: 'WIPRO',    name: 'Wipro Ltd' },
  { sym: 'NATCOPHARM', name: 'Natco Pharma' },
];

const API_SB = import.meta.env.PROD ? '/api/v1' : 'http://localhost:8000/api/v1';

async function fetchStock(
  sym: string,
): Promise<{ price: string; chg: string; up: boolean }> {
  const symbol = sym.includes('.') ? sym : sym + '.NS';
  const encoded = encodeURIComponent(symbol);
  const res = await fetch(`${API_SB}/market/quote/${encoded}`);
  const json = await res.json();
  if (json.error || json.price == null)
    throw new Error(json.error ?? 'no data');
  const price = json.price as number;
  const prev = json.prev_close as number;
  const chgPct = prev ? ((price - prev) / prev) * 100 : 0;
  return {
    price:
      '₹' +
      price.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    chg: `${chgPct >= 0 ? '+' : ''}${chgPct.toFixed(2)}%`,
    up: chgPct >= 0,
  };
}

const STORAGE_KEY = 'fv_watchlist_syms';
function loadSaved(): { sym: string; name: string }[] {
  try {
    const r = localStorage.getItem(STORAGE_KEY);
    if (r) return JSON.parse(r) as { sym: string; name: string }[];
  } catch {
    /* storage unavailable — use defaults */
  }
  return DEFAULT_WATCHLIST;
}
function saveSaved(items: { sym: string; name: string }[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage quota exceeded */
  }
}

export default function Sidebar({
  totalAssets,
  totalLiabilities,
  netWorth,
  isOpen,
  onClose,
  onPageChange,
  currentPage,
  formatAmount,
}: Props) {
  const [watchlist,   setWatchlist]   = useState<WatchItem[]>([]);
  const [refreshing,  setRefreshing]  = useState(false);
  const [showAdd,     setShowAdd]     = useState(false);
  const [addSym,      setAddSym]      = useState('');
  const [addName,     setAddName]     = useState('');
  const [addError,    setAddError]    = useState('');
  const [adding,      setAdding]      = useState(false);

  const fetchAll = async (syms: { sym: string; name: string }[]) => {
    const results = await Promise.allSettled(
      syms.map((s) => fetchStock(s.sym)),
    );
    return syms.map((s, i) => {
      const r = results[i];
      return r.status === 'fulfilled'
        ? { ...s, ...r.value, loading: false }
        : { ...s, price: '—', chg: '—', up: true, loading: false };
    });
  };

  useEffect(() => {
    const syms = loadSaved();
    setWatchlist(
      syms.map((s) => ({
        ...s,
        price: '—',
        chg: '—',
        up: true,
        loading: true,
      })),
    );
    fetchAll(syms).then(setWatchlist);
    const id = setInterval(async () => {
      const updated = await fetchAll(loadSaved());
      setWatchlist(updated);
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    const updated = await fetchAll(loadSaved());
    setWatchlist(updated);
    setRefreshing(false);
  };

  const addItem = async () => {
    const sym = addSym.trim().toUpperCase();
    const name = addName.trim() || sym;
    if (!sym) {
      setAddError('Enter a symbol');
      return;
    }
    if (watchlist.some((w) => w.sym === sym)) {
      setAddError('Already added');
      return;
    }
    setAdding(true);
    setAddError('');
    try {
      const data = await fetchStock(sym);
      const newItem: WatchItem = { sym, name, ...data, loading: false };
      const newList = [...watchlist, newItem];
      setWatchlist(newList);
      saveSaved(newList.map((w) => ({ sym: w.sym, name: w.name })));
      setAddSym('');
      setAddName('');
      setShowAdd(false);
    } catch {
      setAddError(`"${sym}" not found on NSE`);
    } finally {
      setAdding(false);
    }
  };

  const removeItem = (sym: string) => {
    const updated = watchlist.filter((w) => w.sym !== sym);
    setWatchlist(updated);
    saveSaved(updated.map((w) => ({ sym: w.sym, name: w.name })));
  };

  return (
    <aside
      className={`sidebar${isOpen ? ' open' : ''}`}
      style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom))' }}
    >
      <div className="sb-handle" />

      {/* ── Navigation — mobile only via CSS ── */}
      <div className="sb-nav-section">
        <div className="sidebar-section-label">Navigation</div>
        {nav.map((n) => {
          const Icon = n.icon;
          const isActive = currentPage === n.page;
          return (
            <div
              key={n.page}
              className={`sidebar-item sb-nav-item${isActive ? ' active' : ''}`}
              onClick={() => { onPageChange(n.page); onClose(); }}
            >
              <span style={{ display: 'flex', alignItems: 'center', color: isActive ? 'var(--accent-text)' : 'var(--text-2)' }}>
                <Icon size={18} strokeWidth={2} />
              </span>
              <span style={{
                fontSize: 'var(--text-base)', fontWeight: 'var(--weight-medium)' as any, flex: 1,
                color: isActive ? 'var(--accent-text)' : 'var(--text-1)',
              }}>
                {n.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* ── Portfolio Summary ── */}
      <div className="sidebar-section-label" style={{ marginTop: 12 }}>Portfolio</div>

      <div className="sidebar-item sb-port-summary">
        <div>
          <div className="sb-port-label">Net Worth</div>
          <div className="sb-port-sub">Overall health</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="sb-port-value" style={{ color: netWorth >= 0 ? 'var(--positive-text)' : 'var(--negative-text)' }}>
            {formatAmount(netWorth)}
          </div>
        </div>
      </div>

      <div
        className="sidebar-item sb-port-row"
        onClick={() => { onPageChange('assets'); onClose(); }}
      >
        <div>
          <div className="sb-port-label">Assets</div>
          <div className="sb-port-sub">Holdings</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <div className="sb-port-value" style={{ color: 'var(--positive-text)', fontSize: 'var(--text-base)' }}>
            {formatAmount(totalAssets)}
          </div>
          {totalAssets >= 0
            ? <ArrowUp size={11} style={{ color: 'var(--positive-text)', flexShrink: 0 }} />
            : <ArrowDown size={11} style={{ color: 'var(--negative-text)', flexShrink: 0 }} />
          }
        </div>
      </div>

      <div
        className="sidebar-item sb-port-row"
        onClick={() => { onPageChange('liabilities'); onClose(); }}
      >
        <div>
          <div className="sb-port-label">Liabilities</div>
          <div className="sb-port-sub">Obligations</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <div className="sb-port-value" style={{ color: 'var(--negative-text)', fontSize: 'var(--text-base)' }}>
            {formatAmount(totalLiabilities)}
          </div>
          <ArrowDown size={11} style={{ color: 'var(--negative-text)', flexShrink: 0 }} />
        </div>
      </div>

      {/* ── Watchlist ── */}
      <div
        className="sidebar-section-label"
        style={{
          marginTop: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingRight: 12,
        }}
      >
        <span>Watchlist</span>
        <div style={{ display: 'flex', gap: 2 }}>
          <button className="sb-icon-btn" onClick={refresh} title="Refresh">
            <RefreshCw size={12} className={refreshing ? 'spinning' : ''} />
          </button>
          <button
            className="sb-icon-btn"
            onClick={() => { setShowAdd((f) => !f); setAddError(''); }}
            title="Add symbol"
            style={{
              color: showAdd ? 'var(--accent-text)' : undefined,
              opacity: showAdd ? 1 : undefined,
            }}
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="sb-add-panel">
          <div className="sb-add-label">NSE Symbol</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input
              className="sb-inp"
              value={addSym}
              onChange={(e) => setAddSym(e.target.value.toUpperCase())}
              placeholder="e.g. RELIANCE"
              maxLength={20}
              onKeyDown={(e) => e.key === 'Enter' && addItem()}
            />
            <input
              className="sb-inp"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder="Display name (optional)"
              onKeyDown={(e) => e.key === 'Enter' && addItem()}
            />
            {addError && (
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--negative-text)' }}>
                {addError}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={addItem} disabled={adding} className="sb-add-btn" style={{ opacity: adding ? 0.7 : 1 }}>
                {adding ? 'Checking…' : <><Plus size={13} /> Add</>}
              </button>
              <button
                className="sb-cancel-btn"
                onClick={() => { setShowAdd(false); setAddError(''); setAddSym(''); setAddName(''); }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {watchlist.map((w) => (
        <div key={w.sym} className="sidebar-item sb-watch-row">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="sb-watch-sym">{w.sym}</div>
            <div className="sb-watch-name">{w.name}</div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            {w.loading ? (
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-2)' }}>—</div>
            ) : (
              <>
                <div className="sb-watch-price">{w.price}</div>
                <div className="sb-watch-chg" style={{ color: w.up ? 'var(--positive-text)' : 'var(--negative-text)' }}>
                  {w.up ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                  {w.chg}
                </div>
              </>
            )}
          </div>

          <button
            className="sb-x"
            onClick={() => removeItem(w.sym)}
            title={`Remove ${w.sym}`}
            style={{
              position: 'absolute',
              right: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              backgroundColor: 'var(--bg-hover)',
              boxShadow: '-4px 0 8px var(--bg-hover)',
            }}
          >
            <X size={12} />
          </button>
        </div>
      ))}

      {watchlist.length === 0 && !showAdd && (
        <div style={{ padding: 'var(--space-4)', fontSize: 'var(--text-sm)', color: 'var(--text-2)', textAlign: 'center' }}>
          No items — tap + to add
        </div>
      )}
    </aside>
  );
}