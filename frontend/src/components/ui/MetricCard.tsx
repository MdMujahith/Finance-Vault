import type { Sentiment } from '../../types';
import './MetricCard.css';

interface Props {
  label:        string;
  value:        number;
  sentiment:    Sentiment;
  loading?:     boolean;
  formatAmount: (n: number) => string;
}

export default function MetricCard({ label, value, sentiment, loading, formatAmount }: Props) {
  const isPos = sentiment === 'pos';
  const isNeg = sentiment === 'neg';

  return (
    <div className="card mc-card">
      <p className="mc-label">{label}</p>

      {loading ? (
        <div className="mc-skeleton-value" />
      ) : (
        <p
          className="mc-value"
          style={{ color: isPos ? 'var(--positive-text)' : isNeg ? 'var(--negative-text)' : 'var(--text-1)' }}
        >
          {formatAmount(value)}
        </p>
      )}

      <div
        className="mc-indicator"
        style={{
          background: isPos ? 'var(--positive-bg)' : isNeg ? 'var(--negative-bg)' : 'var(--bg-hover)',
          color:      isPos ? 'var(--positive-text)' : isNeg ? 'var(--negative-text)' : 'var(--text-2)',
        }}
      >
        {isPos ? '▲' : isNeg ? '▼' : '●'} {label}
      </div>
    </div>
  );
}