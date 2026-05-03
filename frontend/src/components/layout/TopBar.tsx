/**
 * TopBar.tsx — Pro Redesign
 * ──────────────────────────
 * Design: Bloomberg-inspired fintech terminal bar.
 * - Frosted glass surface with subtle noise texture
 * - Gradient brand mark with animated shimmer
 * - Pill nav — active item gets filled background, not just underline
 * - Ticker cards: tinted green/red bg, compact monospace values
 * - User avatar circle (initial) replaces logout text
 * - Thin bottom accent line in blue
 * All fetch logic, auto-refresh, interval — completely unchanged.
 */
import { useEffect, useState, Fragment } from 'react';
import { Settings, RefreshCw, TrendingUp, TrendingDown, LogOut } from 'lucide-react';

import type { Page } from '../../types';

const API_URL = import.meta.env.PROD ? '/api/v1' : 'http://localhost:8000/api/v1';

interface Props {
  onMenuClick:    () => void;
  onPageChange:   (p: Page) => void;
  currentPage:    Page;
  onSettingsOpen: () => void;
  onLogout?:      () => void;
  userName?:      string;
}

const navItems: { label: string; page: Page }[] = [
  { label: 'Dashboard',   page: 'dashboard'   },
  { label: 'History',     page: 'history'     },
  { label: 'Goals',       page: 'goals'       },
  { label: 'Investments', page: 'investments' },
  { label: 'Cash Flow',   page: 'cashflow'    },
];

const INDEX_SYMBOLS = [
  { name: 'NIFTY 50',   sym: '^NSEI'    },
  { name: 'SENSEX',     sym: '^BSESN'   },
  { name: 'BANK NIFTY', sym: '^NSEBANK' },
];

interface TickerData { name: string; val: string; chg: string; chgAbs: string; up: boolean; }

const FALLBACK: TickerData[] = INDEX_SYMBOLS.map(i => ({
  name: i.name, val: '—', chg: '—', chgAbs: '—', up: true,
}));

async function fetchIndex(sym: string, name: string): Promise<TickerData> {
  // 1. Encode the symbol (crucial for indices like ^NSEI which become %5ENSEI)
  const encodedSym = encodeURIComponent(sym);
  const url = `${API_URL}/market/quote/${encodedSym}`;
  
  const res = await fetch(url);
  const json = await res.json();
  
  // 2. Check for the error structure returned by our FastAPI proxy
  if (json.error || json.price == null) {
    throw new Error(json.error ?? 'no data');
  }
  
  // 3. Extract the simplified data from your backend
  const price = json.price as number;
  const prev  = json.prev_close as number;
  
  const diff   = price - prev;
  const chgPct = prev ? (diff / prev) * 100 : 0;
  
  return {
    name,
    val:    price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    chgAbs: `${diff >= 0 ? '+' : ''}${diff.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    chg:    `${chgPct >= 0 ? '+' : ''}${chgPct.toFixed(2)}%`,
    up:     chgPct >= 0,
  };
}

const CSS = `
  /* ═══════════════════════════════════════════════════
     TOPBAR SHELL
  ═══════════════════════════════════════════════════ */
  .tb2 {
    position: sticky; top: 0; z-index: 30;
    height: 56px;
    display: flex; align-items: center;
    padding: 0 16px; gap: 0;

    /* Frosted glass — rich depth */
    background: var(--bg-surface);
    backdrop-filter: blur(20px) saturate(1.6);
    -webkit-backdrop-filter: blur(20px) saturate(1.6);

    /* Subtle bottom border + blue accent line */
    border-bottom: 1px solid var(--border);
    box-shadow: 0 1px 0 0 var(--border),
                inset 0 -2px 0 0 var(--blue);
    transition: background 0.2s;
  }

  /* ═══════════════════════════════════════════════════
     BRAND
  ═══════════════════════════════════════════════════ */
  .tb2-brand {
    display: flex; align-items: center; gap: 10px;
    padding-right: 20px; margin-right: 4px;
    flex-shrink: 0; text-decoration: none;
    position: relative;
  }
  /* Vertical separator */
  .tb2-brand::after {
    content: ''; position: absolute; right: 0; top: 50%;
    transform: translateY(-50%);
    width: 1px; height: 22px; background: var(--border-md);
  }

  .tb2-logo {
    width: 32px; height: 32px; border-radius: 9px; flex-shrink: 0;
    background: linear-gradient(135deg, var(--blue) 0%, #34a853 100%);
    display: flex; align-items: center; justify-content: center;
    font-size: 14px; font-weight: 700; color: #fff;
    font-family: 'Google Sans', sans-serif;
    box-shadow: 0 2px 8px rgba(66,133,244,0.35);
    position: relative; overflow: hidden;
  }
  /* Shimmer sweep on logo */
  .tb2-logo::after {
    content: '';
    position: absolute; top: -100%; left: -100%;
    width: 60%; height: 300%;
    background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.3) 50%, transparent 60%);
    animation: tb2-shimmer 4s ease-in-out infinite;
  }
  @keyframes tb2-shimmer {
    0%, 70%, 100% { transform: translateX(-100%) translateY(-100%) rotate(25deg); }
    40%            { transform: translateX(300%) translateY(50%) rotate(25deg); }
  }

  .tb2-wordmark {
    display: flex; flex-direction: column; gap: 0;
  }
  .tb2-name {
    font-size: 14px; font-weight: 700; color: var(--text-1);
    font-family: 'Google Sans', sans-serif; letter-spacing: -0.4px;
    line-height: 1;
  }
  .tb2-sub {
    font-size: 9px; font-weight: 600; letter-spacing: .12em;
    text-transform: uppercase; color: var(--blue-text);
    opacity: 0.7; line-height: 1; margin-top: 2px;
  }

  /* ═══════════════════════════════════════════════════
     NAV — pill style
  ═══════════════════════════════════════════════════ */
  .tb2-nav {
    display: flex; align-items: center; gap: 2px;
    padding: 0 16px; height: 100%;
  }
  .tb2-nav-btn {
    display: flex; align-items: center;
    padding: 5px 12px; border-radius: 20px;
    background: transparent; border: none; cursor: pointer;
    font-size: 12px; font-weight: 500;
    font-family: 'Google Sans', sans-serif;
    color: var(--text-2);
    transition: background 0.15s, color 0.15s;
    white-space: nowrap;
    -webkit-tap-highlight-color: transparent;
    letter-spacing: 0.01em;
  }
  .tb2-nav-btn:hover {
    background: var(--bg-hover); color: var(--text-1);
  }
  .tb2-nav-btn.active {
    background: rgba(66,133,244,0.12);
    color: var(--blue-text); font-weight: 600;
    border: 1px solid rgba(66,133,244,0.2);
  }
  /* Separate class for active to avoid border shifting layout */
  .tb2-nav-btn:not(.active) { border: 1px solid transparent; }

  .tb2-nav-sep {
    width: 1px; height: 20px; background: var(--border);
    margin: 0 4px; flex-shrink: 0;
  }

  /* ═══════════════════════════════════════════════════
     SPACER
  ═══════════════════════════════════════════════════ */
  .tb2-spacer { flex: 1; }

  /* ═══════════════════════════════════════════════════
     TICKER STRIP — Premium Trading Terminal Theme (COMPACT)
  ═══════════════════════════════════════════════════ */
  .tb2-ticker-strip {
    display: flex;
    align-items: center;
    background-color: var(--bg-surface);
    border: 1px solid var(--border-md);
    border-radius: 6px;
    padding: 0 6px; 
    height: 28px;
    margin-right: 10px;
  }
  .tb2-ticker-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 10px;
    border-right: 1px solid var(--border);
    height: 16px;
  }
  .tb2-ticker-item:last-of-type { border-right: none; }
  .tb2-ticker-name {
    font-size: 10px;
    font-weight: 600;
    color: var(--text-2);
    letter-spacing: 0.3px;
    white-space: nowrap;
  }
  .tb2-ticker-data {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .tb2-ticker-price {
    font-family: 'Google Sans Mono', monospace;
    font-size: 11px;
    font-weight: 500;
    color: var(--text-1);
    white-space: nowrap;
  }
  .tb2-ticker-chg {
    display: flex;
    align-items: center;
    gap: 2px;
    font-family: 'Google Sans Mono', monospace;
    font-size: 10px;
    font-weight: 500;
    white-space: nowrap;
  }
  .tb2-ticker-item.up .tb2-ticker-chg { color: var(--green-text); }
  .tb2-ticker-item.down .tb2-ticker-chg { color: var(--red-text); }
  
  /* Skeletons */
  .tb2-ticker-item.skeleton .tb2-skel-line {
    height: 10px;
    width: 45px;
    background: var(--bg-hover);
    border-radius: 3px;
    animation: pulse 1.5s infinite;
  }
  
  /* Actions (Dot & Refresh) */
  .tb2-ticker-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-left: 8px;
    padding-right: 2px;
    border-left: 1px solid var(--border);
  }
  .tb2-live-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    transition: all 0.3s;
  }
  .tb2-live-dot.active {
    background-color: var(--green);
    box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.2);
  }
  .tb2-live-dot.stale { background-color: var(--text-2); }
  .tb2-refresh-btn {
    background: none;
    border: none;
    color: var(--text-2);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    transition: color 0.2s;
  }
  .tb2-refresh-btn:hover { color: var(--text-1); }

  /* ═══════════════════════════════════════════════════
     RIGHT ACTIONS
  ═══════════════════════════════════════════════════ */
  .tb2-actions {
    display: flex; align-items: center; gap: 6px;
    padding-left: 10px; border-left: 1px solid var(--border);
  }

  .tb2-btn {
    width: 32px; height: 32px; border-radius: 8px;
    border: 1px solid var(--border-md);
    background: var(--bg-hover); cursor: pointer;
    color: var(--text-2); display: flex; align-items: center;
    justify-content: center; flex-shrink: 0;
    transition: background .15s, color .15s, border-color .15s, transform .12s;
    -webkit-tap-highlight-color: transparent;
  }
  .tb2-btn:hover { background: var(--border-md); color: var(--text-1); }
  .tb2-btn:active { transform: scale(0.93); }

  /* Settings gets a subtle blue tint on hover */
  .tb2-btn-settings:hover {
    background: rgba(66,133,244,.12);
    color: var(--blue-text);
    border-color: rgba(66,133,244,.25);
  }

  /* Logout red tint on hover */
  .tb2-btn-logout:hover {
    background: rgba(229,57,53,.1);
    color: var(--red-text);
    border-color: rgba(229,57,53,.3);
  }

  /* Avatar circle — shows user initial */
  .tb2-avatar {
    width: 32px; height: 32px; border-radius: 10px;
    display: flex; align-items: center; justify-content: center;
    font-size: 13px; font-weight: 700; color: #fff;
    font-family: 'Google Sans', sans-serif; flex-shrink: 0;
    cursor: default; letter-spacing: .3px;
    box-shadow: 0 1px 4px rgba(0,0,0,0.2);
  }

  /* ═══════════════════════════════════════════════════
     HAMBURGER (mobile)
  ═══════════════════════════════════════════════════ */
  .tb2-hamburger {
    display: none; background: none; border: none;
    color: var(--text-2); cursor: pointer; padding: 6px;
    border-radius: 7px; align-items: center; justify-content: center;
    margin-right: 6px; transition: background .15s;
    -webkit-tap-highlight-color: transparent;
  }
  .tb2-hamburger:hover { background: var(--bg-hover); color: var(--text-1); }

  @keyframes spin { to { transform: rotate(360deg); } }
  .spinning { animation: spin .8s linear infinite; }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }

  /* ═══════════════════════════════════════════════════
     RESPONSIVE
  ═══════════════════════════════════════════════════ */

  /* Hide chg% on medium screens */
  @media (max-width: 1280px) { .tb2-ticker-chg { display: none; } }

  /* Hide BANK NIFTY on medium */
  @media (max-width: 1100px) { .tb2-ticker-item:nth-child(3) { display: none; } }

  /* Hide nav, show hamburger */
  @media (max-width: 860px) {
    .tb2-nav     { display: none !important; }
    .tb2-nav-sep { display: none !important; }
    .tb2-hamburger { display: flex !important; }
  }

  /* Hide all tickers on tablet */
  @media (max-width: 760px) { .tb2-ticker-strip { display: none !important; } }

  /* Hide wordmark on very small */
  @media (max-width: 420px) { .tb2-wordmark { display: none; } }
`;

export default function TopBar({
  onMenuClick, onPageChange, currentPage, onSettingsOpen,
  onLogout, userName,
}: Props) {
  const [tickers,     setTickers]     = useState<TickerData[]>(FALLBACK);
  const [loading,     setLoading]     = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [refreshing,  setRefreshing]  = useState(false);

  const load = async () => {
    setRefreshing(true);
    try {
      const results = await Promise.allSettled(
        INDEX_SYMBOLS.map(i => fetchIndex(i.sym, i.name))
      );
      setTickers(results.map((r, i) => r.status === 'fulfilled' ? r.value : FALLBACK[i]));
      setLastRefresh(new Date());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const id = 'tb2-styles';
    if (!document.getElementById(id)) {
      const s = document.createElement('style'); s.id = id; s.textContent = CSS;
      document.head.appendChild(s);
    }
    load();
    const id2 = setInterval(load, 60_000);
    return () => clearInterval(id2);
  }, []);

  const isStale = !lastRefresh || (Date.now() - lastRefresh.getTime() > 90_000);

  // User avatar initial + gradient
  const initial    = userName ? userName.charAt(0).toUpperCase() : 'U';
  const avatarBg   = `linear-gradient(135deg, var(--blue), #34a853)`;

  return (
    <header className="tb2">

      {/* ── Hamburger (mobile) ── */}
      <button className="tb2-hamburger hamburger" onClick={onMenuClick} aria-label="Toggle menu">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <rect x="1" y="3.5"  width="16" height="1.5" rx=".75" fill="currentColor"/>
          <rect x="1" y="8.25" width="16" height="1.5" rx=".75" fill="currentColor"/>
          <rect x="1" y="13"   width="16" height="1.5" rx=".75" fill="currentColor"/>
        </svg>
      </button>

      {/* ── Brand ── */}
      <div className="tb2-brand">
        <img 
          src="/ai-mascots/tim/mascot-1.png" 
          alt="Finance Vault Mascot" 
          className="tb2-mascot" 
          style={{ height: '68px', width: 'auto' }}
        />
        <div className="tb2-wordmark">
          <span className="tb2-name">Finance Vault</span>
          <span className="tb2-sub">Personal Finance</span>
        </div>
      </div>

      {/* ── Nav pills ── */}
      <nav className="tb2-nav" aria-label="Main navigation">
        {navItems.map((n, i) => (
          // FIX: Changed empty <> tag to <Fragment> to pass a unique key
          <Fragment key={n.page}>
            <button
              className={`tb2-nav-btn${currentPage === n.page ? ' active' : ''}`}
              onClick={() => onPageChange(n.page)}
            >
              {n.label}
            </button>
            {/* Separator between nav items — not after last */}
            {i < navItems.length - 1 && currentPage !== n.page && currentPage !== navItems[i + 1]?.page && (
              <div className="tb2-nav-sep" />
            )}
          </Fragment>
        ))}
      </nav>

      <div className="tb2-spacer" />

      {/* ── Professional Ticker Strip ── */}
      <div className="tb2-ticker-strip">
        {loading
          ? INDEX_SYMBOLS.map(i => (
              <div key={i.name} className="tb2-ticker-item skeleton">
                <span className="tb2-ticker-name">{i.name}</span>
                <div className="tb2-skel-line" />
              </div>
            ))
          : tickers.map(t => (
              <div key={t.name} className={`tb2-ticker-item ${t.val === '—' ? 'loading' : t.up ? 'up' : 'down'}`}>
                <span className="tb2-ticker-name">{t.name}</span>
                
                {t.val !== '—' && (
                  <div className="tb2-ticker-data">
                    <span className="tb2-ticker-price">{t.val}</span>
                    <span className="tb2-ticker-chg">
                      {t.up ? <TrendingUp size={10} strokeWidth={2.5} /> : <TrendingDown size={10} strokeWidth={2.5} />}
                      {t.chg}
                    </span>
                  </div>
                )}
              </div>
            ))
        }

        {/* Live dot + refresh */}
        <div className="tb2-ticker-actions">
          <div
            className={`tb2-live-dot ${isStale ? 'stale' : 'active'}`}
            title={lastRefresh ? `Updated ${lastRefresh.toLocaleTimeString('en-IN')}` : 'Loading…'}
          />
          <button className="tb2-refresh-btn" onClick={load} aria-label="Refresh" title="Refresh market data">
            <RefreshCw size={14} className={refreshing ? 'spinning' : ''} />
          </button>
        </div>
      </div>
      
      {/* ── Action buttons ── */}
      <div className="tb2-actions">

        {/* User avatar */}
        {userName && (
          <div
            className="tb2-avatar"
            style={{ background: avatarBg }}
            title={userName}
          >
            {initial}
          </div>
        )}

        {/* Settings */}
        <button
          className="tb2-btn tb2-btn-settings"
          onClick={onSettingsOpen}
          aria-label="Settings"
          title="Settings"
        >
          <Settings size={15} />
        </button>

        {/* Logout */}
        {onLogout && (
          <button
            className="tb2-btn tb2-btn-logout"
            onClick={onLogout}
            aria-label="Sign out"
            title={userName ? `Sign out (${userName})` : 'Sign out'}
          >
            <LogOut size={15} />
          </button>
        )}
      </div>

    </header>
  );
}