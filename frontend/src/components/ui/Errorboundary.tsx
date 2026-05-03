/**
 * ErrorBoundary.tsx
 * ──────────────────
 * Uses named React imports (modern best practice for React 17+).
 * ErrorInfo was the missing import that caused the original parse failure.
 */
import { Component } from 'react';
  import type { ReactNode, ErrorInfo } from 'react'

// ── CSS ────────────────────────────────────────────────────────────────
const CSS = `
  .eb-page {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; min-height: 60vh; padding: 32px 16px;
    text-align: center; gap: 16px;
  }
  .eb-icon  { font-size: 48px; line-height: 1; }
  .eb-title {
    font-size: 20px; font-weight: 500; color: var(--text-1);
    font-family: 'Google Sans', sans-serif; margin: 0;
  }
  .eb-msg {
    font-size: 13px; color: var(--text-2); max-width: 400px;
    margin: 0; line-height: 1.6;
  }
  .eb-detail {
    font-size: 11px; color: var(--red-text); background: var(--red-bg);
    border: 1px solid rgba(229,57,53,.2); border-radius: 8px;
    padding: 8px 14px; max-width: 480px; word-break: break-word;
    font-family: 'Google Sans Mono', monospace; text-align: left;
  }
  .eb-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
  .eb-btn {
    padding: 9px 20px; border-radius: 20px; font-size: 13px;
    font-family: 'Google Sans', sans-serif; font-weight: 500;
    cursor: pointer; border: none; transition: opacity .15s;
  }
  .eb-btn:hover    { opacity: 0.85; }
  .eb-btn-primary  { background: var(--blue); color: #fff; }
  .eb-btn-ghost    {
    background: var(--bg-hover); color: var(--text-2);
    border: 1px solid var(--border-md);
  }
  .eb-section {
    display: flex; align-items: center; gap: 14px;
    padding: 16px 20px; border-radius: 12px;
    background: var(--red-bg); border: 1px solid rgba(229,57,53,.2);
  }
  .eb-section-icon  { font-size: 22px; flex-shrink: 0; }
  .eb-section-text  { flex: 1; min-width: 0; }
  .eb-section-title {
    font-size: 13px; font-weight: 600; color: var(--red-text);
    font-family: 'Google Sans', sans-serif; margin: 0 0 3px;
  }
  .eb-section-msg   { font-size: 12px; color: var(--text-2); margin: 0; }
  .eb-section-retry {
    background: none; border: 1px solid rgba(229,57,53,.35);
    border-radius: 8px; color: var(--red-text); cursor: pointer;
    font-size: 12px; font-family: 'Google Sans', sans-serif;
    font-weight: 500; padding: 6px 14px; flex-shrink: 0;
    transition: background .15s;
  }
  .eb-section-retry:hover { background: rgba(229,57,53,.08); }
`;

function injectCSS() {
  if (document.getElementById('eb-styles')) return;
  const s = document.createElement('style');
  s.id = 'eb-styles';
  s.textContent = CSS;
  document.head.appendChild(s);
}

// ── Types ──────────────────────────────────────────────────────────────
interface EBProps {
  children:  ReactNode;
  fallback?: ReactNode;
  variant?:  'page' | 'section';
  label?:    string;
}

interface EBState {
  hasError: boolean;
  error:    Error | null;
}

// ── Core ErrorBoundary class ───────────────────────────────────────────
// Must be a class component — React does not support error boundaries
// as function components (no hook equivalent for componentDidCatch).
class ErrorBoundary extends Component<EBProps, EBState> {
  constructor(props: EBProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): EBState {
    return { hasError: true, error };
  }

  componentDidMount(): void {
    injectCSS();
  }

  // ErrorInfo is now correctly imported from 'react'
  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info.componentStack);
    }
  }

  reset = (): void => this.setState({ hasError: false, error: null });

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback)  return this.props.fallback;

    const { variant = 'page', label } = this.props;
    const msg = this.state.error?.message ?? 'Something went wrong';

    // ── Section (inline card) fallback ────────────────────────────────
    if (variant === 'section') {
      return (
        <div className="eb-section">
          <span className="eb-section-icon">⚠️</span>
          <div className="eb-section-text">
            <p className="eb-section-title">
              {label ? `${label} failed to load` : 'This section failed to load'}
            </p>
            <p className="eb-section-msg">
              {import.meta.env.DEV ? msg : 'Try refreshing or come back later.'}
            </p>
          </div>
          <button className="eb-section-retry" onClick={this.reset}>
            Retry
          </button>
        </div>
      );
    }

    // ── Page (full screen) fallback ───────────────────────────────────
    return (
      <div className="eb-page">
        <span className="eb-icon">💥</span>
        <h2 className="eb-title">Something went wrong</h2>
        <p className="eb-msg">
          This page encountered an unexpected error. Your data is safe —
          this is a display issue only.
        </p>
        {import.meta.env.DEV && (
          <div className="eb-detail">{msg}</div>
        )}
        <div className="eb-actions">
          <button className="eb-btn eb-btn-primary" onClick={this.reset}>
            Try again
          </button>
          <button
            className="eb-btn eb-btn-ghost"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }
}

// ── Named exports ──────────────────────────────────────────────────────
export function PageErrorBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary variant="page">{children}</ErrorBoundary>;
}

export function SectionErrorBoundary({
  children,
  label,
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <ErrorBoundary variant="section" label={label}>
      {children}
    </ErrorBoundary>
  );
}

export default ErrorBoundary;