import { useEffect, useState, useCallback, lazy, Suspense } from 'react';

// Contexts
import { ThemeProvider } from './contexts/ThemeContext';
import { SettingsProvider, useSettings } from './contexts/SettingsContext';

// UI & Layout
import TopBar      from './components/layout/TopBar';
import Sidebar     from './components/layout/Sidebar';
import SettingsPanel from './components/layout/SettingsPanel';
import LogoutConfirmModal from './components/ui/LogoutConfirmModal';
import FloatingMascot     from './components/ui/FloatingMascot';
import { PageErrorBoundary } from './components/ui/Errorboundary';

// Auth & Icons
import AuthPage from './pages/AuthPage';
import {
  LayoutDashboard, TrendingUp, Target, Briefcase, ReceiptText,
} from 'lucide-react';

// API & Types
import {
  fetchTotalAssets, fetchTotalLiabilities, fetchInvestmentsSummary, logoutUser,
} from './lib/api';
import type { AuthUser, Page } from './types';

// Pages
import DashboardContainer from './pages/DashboardContainer';
const NetWorthHistory = lazy(() => import('./pages/NetWorthHistory'));
const Goals           = lazy(() => import('./pages/Goals'));
const Investments     = lazy(() => import('./pages/Investments'));
const CashFlow        = lazy(() => import('./pages/CashFlow'));

// ── Bottom nav tabs ───────────────────────────────────────────────────
const BOTTOM_TABS: { page: Page; label: string; Icon: React.ElementType }[] = [
  { page: 'dashboard',   label: 'Home',      Icon: LayoutDashboard },
  { page: 'history',     label: 'History',   Icon: TrendingUp      },
  { page: 'goals',       label: 'Goals',     Icon: Target          },
  { page: 'investments', label: 'Invest',    Icon: Briefcase       },
  { page: 'cashflow',    label: 'Cash Flow', Icon: ReceiptText     },
];

function BottomNav({ currentPage, onPageChange }: { currentPage: Page; onPageChange: (p: Page) => void; }) {
  return (
    <nav className="bottom-nav">
      {BOTTOM_TABS.map(({ page, label, Icon }) => {
        const isActive = currentPage === page;
        return (
          <button
            key={page}
            className={`bottom-nav-btn${isActive ? ' active' : ''}`}
            onClick={() => onPageChange(page)}
            aria-label={label}
          >
            <span className="bottom-nav-icon"><Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} /></span>
            <span className="bottom-nav-label">{label}</span>
            {isActive && <span className="bottom-nav-dot" />}
          </button>
        );
      })}
    </nav>
  );
}

// ══════════════════════════════════════════════════════════════════════
// Dashboard Shell
// ══════════════════════════════════════════════════════════════════════
function Dashboard({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const { formatAmount } = useSettings();

  const [page,         setPage]         = useState<Page>('dashboard');
  const [sidebarOpen,  setSidebarOpen]  = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Lightweight totals state solely for the Sidebar
  const [totals, setTotals] = useState({
    totalAssets: 0,
    totalLiabilities: 0,
    netWorth: 0,
    investmentsTotal: 0
  });

  const loadTotals = useCallback(async () => {
    try {
      const [aRes, lRes, iRes] = await Promise.all([
        fetchTotalAssets().catch(() => ({ total_assets: 0 })),
        fetchTotalLiabilities().catch(() => ({ total_liabilities: 0 })),
        fetchInvestmentsSummary().catch(() => ({ total_current: 0 }))
      ]);
      const a = aRes.total_assets || 0;
      const l = lRes.total_liabilities || 0;
      const inv = iRes.total_current || 0;
      
      setTotals({
        totalAssets: a + inv,
        totalLiabilities: l,
        netWorth: (a + inv) - l,
        investmentsTotal: inv
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error('Error loading totals:', err);
    }
  }, []);

  // Inside Dashboard component, fix the health ping:
useEffect(() => {
  const ping = () => fetch(
    import.meta.env.PROD ? '/api/health' : 'http://localhost:8000/health'
  ).catch(() => {});
  ping();
  const id = setInterval(ping, 14 * 60 * 1000);
  return () => clearInterval(id);
}, []);

  // Update Sidebar totals whenever the page changes
  useEffect(() => { loadTotals(); }, [page, loadTotals]);

  return (
    <div className="app-shell">
      <TopBar
        onMenuClick={() => setSidebarOpen(o => !o)}
        onPageChange={setPage}
        currentPage={page}
        onSettingsOpen={() => setSettingsOpen(true)}
        onLogout={onLogout}
        userName={user.name}
      />

      <div className="app-body">
        <div
          className={`sidebar-overlay${sidebarOpen ? ' open' : ''}`}
          onClick={() => setSidebarOpen(false)}
        />
        <Sidebar
          totalAssets={totals.totalAssets}
          totalLiabilities={totals.totalLiabilities}
          netWorth={totals.netWorth}
          investmentsTotal={totals.investmentsTotal}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onPageChange={setPage}
          currentPage={page}
          formatAmount={formatAmount}
        />

        <main className="main-scroll">
          <div className="main-inner">
            {(page === 'dashboard' || page === 'assets' || page === 'liabilities') && (
              <DashboardContainer page={page} setPage={setPage} formatAmount={formatAmount} onDataChange={loadTotals} />
            )}
            
            <FloatingMascot />
            
            {page === 'history' && (
              <PageErrorBoundary>
                <Suspense fallback={<div className="card skeleton" style={{ height: 300, margin: 24 }} />}>
                  <NetWorthHistory formatAmount={formatAmount} />
                </Suspense>
              </PageErrorBoundary>
            )}
            {page === 'goals' && (
              <PageErrorBoundary>
                <Suspense fallback={<div className="card skeleton" style={{ height: 300, margin: 24 }} />}>
                  <Goals formatAmount={formatAmount} />
                </Suspense>
              </PageErrorBoundary>
            )}
            {page === 'investments' && (
              <PageErrorBoundary>
                <Suspense fallback={<div className="card skeleton" style={{ height: 300, margin: 24 }} />}>
                  <Investments onPortfolioChange={loadTotals} onUpdate={loadTotals} formatAmount={formatAmount} />
                </Suspense>
              </PageErrorBoundary>
            )}
            {page === 'cashflow' && (
              <PageErrorBoundary>
                <Suspense fallback={<div className="card skeleton" style={{ height: 300, margin: 24 }} />}>
                  <CashFlow formatAmount={formatAmount} />
                </Suspense>
              </PageErrorBoundary>
            )}
          </div>
        </main>
      </div>

      <BottomNav
        currentPage={page}
        onPageChange={p => { setPage(p); setSidebarOpen(false); }}
      />

      <SettingsPanel isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} user={user} />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// Root App
// ══════════════════════════════════════════════════════════════════════
function AppInner() {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const stored = sessionStorage.getItem('fv_user');
      if (!stored) return null;
      const raw = JSON.parse(stored);
      return raw.id != null ? raw as AuthUser : {
        id: raw.user_id, name: raw.user_name, email: raw.user_email,
      };
    } catch { return null; }
  });

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    const handleExpired = () => {
      sessionStorage.removeItem('fv_user');
      setUser(null);
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, []);

  const handleAuth = (u: AuthUser) => {
    sessionStorage.setItem('fv_user', JSON.stringify(u));
    setUser(u);
  };

  const handleLogout = () => setShowLogoutModal(true);

  const confirmLogout = async () => {
    await logoutUser();
    sessionStorage.removeItem('fv_user');
    setShowLogoutModal(false);
    setUser(null);
  };

  if (!user) return <AuthPage onAuth={handleAuth} />;
  return (
    <>
      <Dashboard user={user} onLogout={handleLogout} />
      {showLogoutModal && (
        <LogoutConfirmModal
          userName={user.name}
          onConfirm={confirmLogout}
          onCancel={() => setShowLogoutModal(false)}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <SettingsProvider>
        <PageErrorBoundary>
          <AppInner />
        </PageErrorBoundary>
      </SettingsProvider>
    </ThemeProvider>
  );
}
