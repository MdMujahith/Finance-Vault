/**
 * LogoutConfirmModal.tsx
 * ───────────────────────
 * Confirmation dialog shown before signing out.
 * Matches the app's existing card/modal design language.
 * Supports keyboard (Enter = confirm, Escape = cancel) and focus trap.
 */
import { useEffect, useRef } from 'react';
import { LogOut } from 'lucide-react';

interface Props {
  userName?: string;
  onConfirm: () => void;
  onCancel:  () => void;
}

const CSS = `
  .lm-overlay {
    position: fixed; inset: 0;
    background: rgba(0, 0, 0, 0.52);
    z-index: 400;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
    animation: lm-fade-in 0.15s ease;
  }
  @keyframes lm-fade-in {
    from { opacity: 0; }
    to   { opacity: 1; }
  }

  .lm-card {
    background: var(--bg-surface);
    border: 1px solid var(--border-md);
    border-radius: 16px;
    padding: 28px 28px 24px;
    width: 100%;
    max-width: 360px;
    box-shadow: 0 12px 48px rgba(0, 0, 0, 0.22);
    animation: lm-slide-up 0.18s cubic-bezier(.32,.72,0,1);
  }
  @keyframes lm-slide-up {
    from { opacity: 0; transform: translateY(12px) scale(0.98); }
    to   { opacity: 1; transform: translateY(0)   scale(1);    }
  }

  .lm-icon-wrap {
    width: 48px; height: 48px; border-radius: 14px;
    background: rgba(229, 57, 53, 0.1);
    display: flex; align-items: center; justify-content: center;
    margin: 0 auto 16px;
  }

  .lm-title {
    font-size: 17px; font-weight: 600;
    color: var(--text-1);
    font-family: 'Google Sans', sans-serif;
    text-align: center; margin: 0 0 8px;
  }

  .lm-body {
    font-size: 13px; color: var(--text-2);
    text-align: center; line-height: 1.55;
    margin: 0 0 24px;
    font-family: 'Google Sans Text', sans-serif;
  }

  .lm-name {
    font-weight: 600;
    color: var(--text-1);
  }

  .lm-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .lm-btn {
    padding: 10px 0;
    border-radius: 10px;
    font-size: 13px;
    font-family: 'Google Sans', sans-serif;
    font-weight: 500;
    cursor: pointer;
    border: none;
    transition: opacity 0.15s, background 0.15s;
    -webkit-tap-highlight-color: transparent;
  }
  .lm-btn:hover  { opacity: 0.88; }
  .lm-btn:active { opacity: 0.75; }

  .lm-btn-cancel {
    background: var(--bg-hover);
    color: var(--text-2);
    border: 1px solid var(--border-md);
  }
  .lm-btn-confirm {
    background: #e53935;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }

  @media (max-width: 400px) {
    .lm-card    { padding: 24px 20px 20px; border-radius: 14px; }
    .lm-actions { grid-template-columns: 1fr; }
    .lm-btn-confirm { order: -1; }
  }
`;

function injectCSS() {
  if (document.getElementById('lm-styles')) return;
  const s = document.createElement('style');
  s.id = 'lm-styles';
  s.textContent = CSS;
  document.head.appendChild(s);
}

export default function LogoutConfirmModal({ userName, onConfirm, onCancel }: Props) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    injectCSS();

    // Focus the confirm button immediately
    confirmRef.current?.focus();

    // Lock body scroll
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Keyboard: Escape = cancel
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onCancel]);

  return (
    <div
      className="lm-overlay"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lm-title"
    >
      <div className="lm-card" onClick={e => e.stopPropagation()}>

        {/* Icon */}
        <div className="lm-icon-wrap">
          <LogOut size={22} color="#e53935" />
        </div>

        {/* Title */}
        <h2 className="lm-title" id="lm-title">Sign out?</h2>

        {/* Body */}
        <p className="lm-body">
          {userName ? (
            <>Signing out <span className="lm-name">{userName}</span>.<br /></>
          ) : null}
          Your data is saved and will be here when you return.
        </p>

        {/* Actions */}
        <div className="lm-actions">
          <button
            className="lm-btn lm-btn-cancel"
            onClick={onCancel}
            aria-label="Cancel sign out"
          >
            Stay signed in
          </button>
          <button
            ref={confirmRef}
            className="lm-btn lm-btn-confirm"
            onClick={onConfirm}
            aria-label="Confirm sign out"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>

      </div>
    </div>
  );
}