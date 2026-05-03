/* Liability List — dashboard card (last 10 + View All trigger) */
import { useEffect } from 'react';
import { Trash2, PlusCircle, Edit2, ArrowRight } from 'lucide-react';
import type { FinanceItem } from '../../types';

interface Props {
  liabilities:  FinanceItem[];
  onDelete:     (id: number) => void;
  onAdd:        () => void;
  onEdit:       (item: FinanceItem) => void;
  onViewAll:    () => void;          // ← new: navigates to liabilities page
  loading?:     boolean;
  formatAmount: (n: number) => string;
}

const catColor: Record<string, string> = {
  mortgage: '#e53935', loan: '#ef5350',
  'credit card': '#ef9a9a', other: '#ff8a65',
};

const CSS = `
  .ll-icon-btn {
    background: none; border: none; color: var(--text-2); cursor: pointer;
    padding: 4px; border-radius: 4px; display: flex; align-items: center;
    flex-shrink: 0; transition: color 0.15s;
    min-width: 28px; min-height: 28px; justify-content: center;
    -webkit-tap-highlight-color: transparent;
  }
  .ll-icon-btn.edit:hover, .ll-icon-btn.edit:active { color: var(--blue-text); }
  .ll-icon-btn.del:hover,  .ll-icon-btn.del:active  { color: var(--red-text);  }
  @media (max-width: 480px) { .ll-bar-col { display: none; } }
`;

export default function LiabilityList({ liabilities, onDelete, onAdd, onEdit, onViewAll, loading, formatAmount }: Props) {
  useEffect(() => {
    const id = 'll-styles';
    if (!document.getElementById(id)) {
      const s = document.createElement('style'); s.id = id; s.textContent = CSS;
      document.head.appendChild(s);
    }
  }, []);

  const visible = liabilities.slice(0, 10);
  const max     = Math.max(...liabilities.map(l => l.value ?? 0), 1);

  return (
    <div className="card" style={{ padding: '16px 18px' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-3)', fontFamily: "'Google Sans', sans-serif" }}>
            Liabilities
          </span>
          {liabilities.length > 0 && (
            <span style={{ fontSize: 11, color: 'var(--text-2)', marginLeft: 6 }}>
              {liabilities.length} total
            </span>
          )}
        </div>
        <button className="add-btn-red" onClick={onAdd}>
          <PlusCircle size={13} /> Add
        </button>
      </div>

      {/* Skeletons */}
      {loading && [1, 2, 3].map(i => (
        <div key={i} style={{ height: 38, background: 'var(--bg-hover)', borderRadius: 6, marginBottom: 8, opacity: 1 - i * 0.2 }} />
      ))}

      {/* Empty */}
      {!loading && liabilities.length === 0 && (
        <p style={{ textAlign: 'center', color: 'var(--text-2)', fontSize: 13, padding: '28px 0' }}>
          No liabilities recorded.
        </p>
      )}

      {/* Rows — last 10 */}
      {visible.map(item => {
        const v   = item.value ?? 0;
        const pct = Math.round((v / max) * 100);
        const col = catColor[item.category?.toLowerCase()] ?? '#e53935';

        return (
          <div key={item.id} className="list-row">
            <div style={{ width: 3, height: 34, borderRadius: 2, background: col, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {item.name}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-2)', marginTop: 3, textTransform: 'capitalize' }}>
                {item.category}
              </div>
            </div>
            <div className="ll-bar-col" style={{ width: 72, flexShrink: 0 }}>
              <div style={{ height: 3, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${pct}%`, background: col, borderRadius: 2, transition: 'width 0.4s' }} />
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--red-text)', fontFamily: "'Google Sans Mono', monospace" }}>
                {formatAmount(v)}
              </div>
            </div>
            <button className="ll-icon-btn edit" onClick={() => onEdit(item)} title="Edit"><Edit2 size={13} /></button>
            <button className="ll-icon-btn del"  onClick={() => onDelete(item.id)} title="Delete"><Trash2 size={14} /></button>
          </div>
        );
      })}

      {/* View All footer */}
      {liabilities.length > 0 && (
        <button
          onClick={onViewAll}
          style={{
            width: '100%', marginTop: 10, padding: '8px 0',
            background: 'var(--bg-hover)', border: '1px solid var(--border)',
            borderRadius: 8, cursor: 'pointer', color: 'var(--text-2)',
            fontSize: 12, fontFamily: "'Google Sans', sans-serif", fontWeight: 500,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
            transition: 'color .15s, border-color .15s',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--red-text)';  (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--red)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-2)';    (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border)'; }}
        >
          View all {liabilities.length} liabilities <ArrowRight size={12} />
        </button>
      )}
    </div>
  );
}