/**
 * AuthPage.tsx
 * ─────────────
 * Full-screen split layout:
 * Left  — dark branded panel with animated grid + feature list
 * Right — clean form with tab switching between login / register
 * Respects existing CSS variables (dark/light theme).
 * Mobile: stacks vertically, left panel collapses to a header strip.
 */
import { useState, useEffect, useRef } from 'react';
import { Eye, EyeOff, ArrowRight, ShieldCheck, TrendingUp, PieChart, Wallet } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { loginUser, registerUser } from '../lib/api';
import type { AuthUser } from '../types';
import { normaliseAuthUser } from '../types';  // adjust path
import type { AuthUserRaw } from '../types';
import './AuthPage.css';

interface Props {
  onAuth: (user: AuthUser) => void;
}

const FEATURES = [
  {
    Icon: TrendingUp,
    color: '#4285f4',
    label: 'Portfolio tracking',
    sub:   'Assets, liabilities & net worth in one view',
  },
  {
    Icon: PieChart,
    color: '#34a853',
    label: 'Smart analytics',
    sub:   'Cash flow, expenses and investment returns',
  },
  {
    Icon: Wallet,
    color: '#fbbc04',
    label: 'Goal planning',
    sub:   'Set targets and track your savings progress',
  },
  {
    Icon: ShieldCheck,
    color: '#ea4335',
    label: 'Private & secure',
    sub:   'Your data stays yours — JWT protected',
  },
];

export default function AuthPage({ onAuth }: Props) {
  const { theme, toggle } = useTheme();
  const [mode,     setMode]     = useState<'login' | 'register'>('login');
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const firstRef = useRef<HTMLInputElement>(null);

  // Auto-focus first field on mode switch
  useEffect(() => {
    setTimeout(() => firstRef.current?.focus(), 50);
  }, [mode]);

  const switchMode = (m: 'login' | 'register') => {
    setMode(m);
    setError('');
    setName(''); setEmail(''); setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'register' && !name.trim()) {
      setError('Please enter your name.');
      return;
    }
    setLoading(true);
    try {
      const resp = mode === 'login'
        ? await loginUser(email.trim(), password)
        : await registerUser(name.trim(), email.trim(), password);
      onAuth(normaliseAuthUser(resp as AuthUserRaw));
    } catch (err: unknown) {
      try {
        const parsed = JSON.parse((err as Error).message) as { detail?: string };
        setError(parsed.detail ?? (err as Error).message);
      } catch {
        setError(err instanceof Error ? err.message : 'Something went wrong');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-root">

      {/* ── Left branding panel ── */}
      <section aria-label="Product Features" className="auth-left">
        <div className="auth-grid" />
        <div className="auth-orb-1" />
        <div className="auth-orb-2" />

        <div className="auth-left-content">
          {/* Brand */}
          <div className="auth-brand">
            <div className="auth-brand-icon">F</div>
            <span className="auth-brand-name">Finance Vault</span>
          </div>

          {/* Headline */}
          <h1 className="auth-headline">
            Your finances,<br />
            <span className="auth-headline-accent">crystal clear.</span>
          </h1>
          <p className="auth-subtext">
            Track every asset, liability and goal in one
            beautifully organised dashboard.
          </p>

          {/* Features */}
          <div className="auth-features">
            {FEATURES.map(({ Icon, color, label, sub }) => (
              <div key={label} className="auth-feature">
                <div className="auth-feature-icon">
                  <Icon size={17} color={color} strokeWidth={1.8} />
                </div>
                <div className="auth-feature-text">
                  <div className="auth-feature-label">{label}</div>
                  <div className="auth-feature-sub">{sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="auth-left-footer">
          Finance Vault v1.0 · All data encrypted in transit
        </div>
      </section>

      {/* ── Right form panel ── */}
      <section aria-label="Authentication" className="auth-right">
        <div className="auth-form-wrap">

          {/* Tab switcher */}
          <div className="auth-tabs" role="tablist">
            {(['login', 'register'] as const).map(m => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                className={`auth-tab ${mode === m ? 'auth-tab-active' : 'auth-tab-inactive'}`}
                onClick={() => switchMode(m)}
              >
                {m === 'login' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          {/* Heading */}
          <h2 className="auth-form-title">
            {mode === 'login' ? 'Welcome back' : 'Get started'}
          </h2>
          <p className="auth-form-sub">
            {mode === 'login'
              ? 'Enter your credentials to access your vault.'
              : 'Create your account — takes less than a minute.'}
          </p>

          {/* Error */}
          {error && (
            <div className="auth-error" role="alert">{error}</div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate>

            {/* Name — register only */}
            {mode === 'register' && (
              <div className="auth-field">
                <label className="auth-label" htmlFor="auth-name">Full name</label>
                <input
                  ref={firstRef}
                  id="auth-name"
                  className="auth-input"
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            )}

            {/* Email */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-email">Email address</label>
              <input
                ref={mode === 'login' ? firstRef : undefined}
                id="auth-email"
                className="auth-input"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            {/* Password */}
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-password">Password</label>
              <div className="auth-input-wrap">
                <input
                  id="auth-password"
                  className="auth-input auth-input-pr"
                  type={showPwd ? 'text' : 'password'}
                  placeholder={mode === 'register' ? 'Min. 6 characters' : 'Your password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="auth-eye"
                  onClick={() => setShowPwd(v => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? (
                mode === 'login' ? 'Signing in…' : 'Creating account…'
              ) : (
                <>
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {/* Switch mode */}
          <p className="auth-switch">
            {mode === 'login'
              ? "Don't have an account? "
              : 'Already have an account? '}
            <button
              type="button"
              className="auth-switch-btn"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
            >
              {mode === 'login' ? 'Create one' : 'Sign in'}
            </button>
          </p>

          {/* Theme toggle */}
          <div style={{ textAlign: 'center', marginTop: 28 }}>
            <button
              type="button"
              onClick={toggle}
              style={{
                background: 'none', border: 'none',
                color: 'var(--text-2)', cursor: 'pointer',
                fontSize: 12, fontFamily: "'Google Sans Text', sans-serif",
                opacity: 0.6, transition: 'opacity .15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
              onMouseLeave={e => (e.currentTarget.style.opacity = '0.6')}
            >
              Switch to {theme === 'dark' ? '☀️ light' : '🌙 dark'} mode
            </button>
          </div>

        </div>
      </section>
    </main>
  );
}
