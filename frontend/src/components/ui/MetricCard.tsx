import { useEffect } from 'react';
import type { Sentiment } from '../../types';

interface Props {
  label:        string;
  value:        number;
  sentiment:    Sentiment;
  loading?:     boolean;
  formatAmount: (n: number) => string;   // ← from SettingsContext via App.tsx
}

// Injected once — desktop unchanged, mobile shrinks font + padding
const CSS = `
  .mc-value {
    font-size: 26px;
    font-weight: 500;
    font-family: 'Google Sans Mono', monospace;
    letter-spacing: -0.5px;
    margin: 0 0 10px;
    line-height: 1.1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mc-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    padding: 3px 10px;
    border-radius: 12px;
    font-family: 'Google Sans', sans-serif;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
  }
  @media (max-width: 400px) {
    .mc-value { font-size: 20px; }
    .mc-pad   { padding: 14px 14px !important; }
  }
`;

export default function MetricCard({ label, value, sentiment, loading, formatAmount }: Props) {
  useEffect(() => {
    const id = 'mc-styles';
    if (!document.getElementById(id)) {
      const s = document.createElement('style');
      s.id = id; s.textContent = CSS;
      document.head.appendChild(s);
    }
  }, []);

  const isPos = sentiment === 'pos';
  const isNeg = sentiment === 'neg';

  return (
    <div className="card mc-pad" style={{ padding: '18px 20px' }}>

      {/* Label — unchanged */}
      <p style={{
        fontSize: 11, fontWeight: 600, letterSpacing: '0.07em',
        color: 'var(--text-2)', textTransform: 'uppercase',
        marginBottom: 10, fontFamily: "'Google Sans', sans-serif",
      }}>
        {label}
      </p>

      {/* Value — skeleton or formatted number via settings */}
      {loading ? (
        <div style={{ height: 28, width: '60%', background: 'var(--bg-hover)', borderRadius: 6, marginBottom: 10 }} />
      ) : (
        <p
          className="mc-value"
          style={{ color: isPos ? 'var(--green-text)' : isNeg ? 'var(--red-text)' : 'var(--text-1)' }}
        >
          {/* negative prefix handled by formatAmount itself */}
          {formatAmount(value)}
        </p>
      )}

      {/* Badge — unchanged */}
      <div
        className="mc-badge"
        style={{
          background: isPos ? 'var(--green-bg)' : isNeg ? 'var(--red-bg)' : 'var(--bg-hover)',
          color:      isPos ? 'var(--green-text)' : isNeg ? 'var(--red-text)' : 'var(--text-2)',
        }}
      >
        {isPos ? '▲' : isNeg ? '▼' : '●'} {label}
      </div>
    </div>
  );
}