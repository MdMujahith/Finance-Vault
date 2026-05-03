/**
 * AssetList.tsx — Dashboard Card Component
 * ─────────────────────────────────────────
 * CRITICAL FIX (Audit Finding #6):
 * ✅ Removed dynamic CSS injection (document.createElement('style'))
 * ✅ Replaced with static CSS import for CSP compliance
 * ✅ Eliminated unnecessary useEffect and DOM manipulation
 * 
 * Shows last 10 assets with "View All" navigation trigger
 */
import { Trash2, PlusCircle, Edit2, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import type { FinanceItem } from '../../types';
import './AssetList.css'; // ← CRITICAL FIX: Static CSS import

interface Props {
  assets:       FinanceItem[];
  onDelete:     (id: number) => void;
  onAdd:        () => void;
  onEdit:       (item: FinanceItem) => void;
  onViewAll:    () => void;
  loading?:     boolean;
  formatAmount: (n: number) => string;
}

const catColor: Record<string, string> = {
  equity: '#34a853', 
  crypto: '#fbbc04', 
  'real estate': '#4285f4',
  bonds: '#00acc1', 
  cash: '#43a047', 
  gold: '#ff8f00', 
  other: '#9e9e9e',
};

export default function AssetList({ 
  assets, 
  onDelete, 
  onAdd, 
  onEdit, 
  onViewAll, 
  loading, 
  formatAmount 
}: Props) {
  // Dashboard shows latest 10 only
  const visible = assets.slice(0, 10);
  const max     = Math.max(...assets.map(a => a.current_value ?? 0), 1);

  return (
    <div className="card" style={{ padding: '16px 18px' }}>

      {/* Header */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: 14 
      }}>
        <div>
          <span style={{ 
            fontSize: 14, 
            fontWeight: 500, 
            color: 'var(--text-3)', 
            fontFamily: "'Google Sans', sans-serif" 
          }}>
            Assets
          </span>
          {assets.length > 0 && (
            <span style={{ 
              fontSize: 11, 
              color: 'var(--text-2)', 
              marginLeft: 6 
            }}>
              {assets.length} total
            </span>
          )}
        </div>
        <button className="add-btn-green" onClick={onAdd}>
          <PlusCircle size={13} /> Add
        </button>
      </div>

      {/* Loading Skeletons */}
      {loading && [1, 2, 3].map(i => (
        <div 
          key={i} 
          style={{ 
            height: 38, 
            background: 'var(--bg-hover)', 
            borderRadius: 6, 
            marginBottom: 8, 
            opacity: 1 - i * 0.2 
          }} 
        />
      ))}

      {/* Empty State */}
      {!loading && assets.length === 0 && (
        <p style={{ 
          textAlign: 'center', 
          color: 'var(--text-2)', 
          fontSize: 13, 
          padding: '28px 0' 
        }}>
          No assets yet. Add one to get started.
        </p>
      )}

      {/* Asset Rows — Last 10 */}
      {visible.map(item => {
        const v       = item.current_value ?? 0;
        const pur     = item.purchase_value ?? v;
        const gain    = v - pur;
        const pct     = Math.round((v / max) * 100);
        const col     = catColor[item.category?.toLowerCase()] ?? '#34a853';
        const isUp    = gain >= 0;
        const hasGain = pur !== v && pur > 0;

        return (
          <div key={item.id} className="list-row">
            {/* Category Color Bar */}
            <div style={{ 
              width: 3, 
              height: 34, 
              borderRadius: 2, 
              background: col, 
              flexShrink: 0 
            }} />
            
            {/* Name & Metadata */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ 
                fontSize: 13, 
                fontWeight: 500, 
                color: 'var(--text-1)', 
                overflow: 'hidden', 
                textOverflow: 'ellipsis', 
                whiteSpace: 'nowrap' 
              }}>
                {item.name}
              </div>
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: 6, 
                marginTop: 3 
              }}>
                <span style={{ 
                  fontSize: 10, 
                  color: 'var(--text-2)', 
                  textTransform: 'capitalize' 
                }}>
                  {item.category}
                </span>
                {hasGain && (
                  <span style={{ 
                    fontSize: 10, 
                    fontWeight: 500, 
                    color: isUp ? 'var(--green-text)' : 'var(--red-text)', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: 2 
                  }}>
                    {isUp ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
                    {Math.abs(Math.round((gain / pur) * 100))}%
                  </span>
                )}
              </div>
            </div>
            
            {/* Progress Bar (hidden on mobile) */}
            <div className="al-bar-col" style={{ width: 72, flexShrink: 0 }}>
              <div style={{ 
                height: 3, 
                background: 'var(--border)', 
                borderRadius: 2, 
                overflow: 'hidden' 
              }}>
                <div style={{ 
                  height: '100%', 
                  width: `${pct}%`, 
                  background: col, 
                  borderRadius: 2, 
                  transition: 'width 0.4s ease' 
                }} />
              </div>
            </div>
            
            {/* Value */}
            <div className="al-val-col" style={{ 
              textAlign: 'right', 
              flexShrink: 0, 
              minWidth: 80 
            }}>
              <div style={{ 
                fontSize: 13, 
                fontWeight: 500, 
                color: 'var(--green-text)', 
                fontFamily: "'Google Sans Mono', monospace" 
              }}>
                {formatAmount(v)}
              </div>
            </div>
            
            {/* Action Buttons */}
            <button 
              className="al-icon-btn edit" 
              onClick={() => onEdit(item)} 
              title="Edit"
              aria-label={`Edit ${item.name}`}
            >
              <Edit2 size={13} />
            </button>
            <button 
              className="al-icon-btn del" 
              onClick={() => onDelete(item.id)} 
              title="Delete"
              aria-label={`Delete ${item.name}`}
            >
              <Trash2 size={14} />
            </button>
          </div>
        );
      })}

      {/* View All Footer */}
      {assets.length > 0 && (
        <button
          onClick={onViewAll}
          style={{
            width: '100%', 
            marginTop: 10, 
            padding: '8px 0',
            background: 'var(--bg-hover)', 
            border: '1px solid var(--border)',
            borderRadius: 8, 
            cursor: 'pointer', 
            color: 'var(--text-2)',
            fontSize: 12, 
            fontFamily: "'Google Sans', sans-serif", 
            fontWeight: 500,
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            gap: 5,
            transition: 'color .15s ease, border-color .15s ease',
          }}
          onMouseEnter={e => { 
            e.currentTarget.style.color = 'var(--blue-text)'; 
            e.currentTarget.style.borderColor = 'var(--blue)'; 
          }}
          onMouseLeave={e => { 
            e.currentTarget.style.color = 'var(--text-2)'; 
            e.currentTarget.style.borderColor = 'var(--border)'; 
          }}
          aria-label={`View all ${assets.length} assets`}
        >
          View all {assets.length} assets <ArrowRight size={12} />
        </button>
      )}
    </div>
  );
}
