/**
 * TopBar.tsx
 * ──────────
 * Clean header: brand, nav, market ticker, user actions.
 */
import { useEffect, useState } from 'react';
import { Settings, RefreshCw, TrendingUp, TrendingDown, LogOut } from 'lucide-react';
import './TopBar.css';

const API_URL = import.meta.env.PROD ? '/api/v1' : 'http://localhost:8000/api/v1';

interface Props {
  onMenuClick:    () => void;
  onSettingsOpen: () => void;
  onLogout?:      () => void;
  userName?:      string;
}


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
  const encodedSym = encodeURIComponent(sym);
  const url = `${API_URL}/market/quote/${encodedSym}`;
  
  const res = await fetch(url);
  const json = await res.json();
  
  if (json.error || json.price == null) {
    throw new Error(json.error ?? 'no data');
  }
  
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

export default function TopBar({
  onMenuClick, onSettingsOpen,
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
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, []);

  const isStale = !lastRefresh || (Date.now() - lastRefresh.getTime() > 90_000);

  const initial  = userName ? userName.charAt(0).toUpperCase() : 'U';
  const avatarBg = `var(--accent)`;

  return (
    <header className="tb-bar">

      {/* Hamburger (mobile) */}
      <button className="tb-hamburger hamburger" onClick={onMenuClick} aria-label="Toggle menu">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <rect x="1" y="3.5"  width="16" height="1.5" rx=".75" fill="currentColor"/>
          <rect x="1" y="8.25" width="16" height="1.5" rx=".75" fill="currentColor"/>
          <rect x="1" y="13"   width="16" height="1.5" rx=".75" fill="currentColor"/>
        </svg>
      </button>

      {/* Brand */}
      <div className="tb-brand">
        <div className="tb-logo">F</div>
        <span className="tb-name">Finance Vault</span>
      </div>

      <div className="tb-spacer" />

      {/* Ticker strip */}
      <div className="tb-ticker-strip">
        {loading
          ? INDEX_SYMBOLS.map(i => (
              <div key={i.name} className="tb-ticker-item skeleton">
                <span className="tb-ticker-name">{i.name}</span>
                <div className="tb-skel-line" />
              </div>
            ))
          : tickers.map(t => (
              <div key={t.name} className={`tb-ticker-item ${t.val === '—' ? '' : t.up ? 'up' : 'down'}`}>
                <span className="tb-ticker-name">{t.name}</span>
                {t.val !== '—' && (
                  <div className="tb-ticker-data">
                    <span className="tb-ticker-price">{t.val}</span>
                    <span className="tb-ticker-chg">
                      {t.up ? <TrendingUp size={10} strokeWidth={2.5} /> : <TrendingDown size={10} strokeWidth={2.5} />}
                      {t.chg}
                    </span>
                  </div>
                )}
              </div>
            ))
        }

        <div className="tb-ticker-actions">
          <div
            className={`tb-live-dot ${isStale ? 'stale' : 'active'}`}
            title={lastRefresh ? `Updated ${lastRefresh.toLocaleTimeString('en-IN')}` : 'Loading…'}
          />
          <button className="tb-refresh-btn" onClick={load} aria-label="Refresh" title="Refresh market data">
            <RefreshCw size={13} className={refreshing ? 'spinning' : ''} />
          </button>
        </div>
      </div>
      
      {/* Actions */}
      <div className="tb-actions">

        {userName && (
          <div
            className="tb-avatar"
            style={{ background: avatarBg }}
            title={userName}
          >
            {initial}
          </div>
        )}

        <button
          className="tb-btn tb-btn-settings"
          onClick={onSettingsOpen}
          aria-label="Settings"
          title="Settings"
        >
          <Settings size={15} />
        </button>

        {onLogout && (
          <button
            className="tb-btn tb-btn-logout"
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