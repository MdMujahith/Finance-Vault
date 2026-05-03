import React, { useEffect, useState } from 'react';
import type { FinanceItem, ModalType } from '../../types';
import { API, fetchOpts } from '../../lib/api'; // ✨ Centralized secure fetch
import './AddModal.css';

interface SavePayload {
  name: string; category: string; value: number;
  purchase_value?: number; type: 'assets' | 'liabilities';
}
interface Props {
  type:     ModalType;
  initial?: FinanceItem | null;
  onClose:  () => void;
  onSave:   (d: SavePayload) => void;
}

const assetCats = ['Equity','Crypto','Real Estate','Bonds','Cash','Gold','Other'];
const liabCats  = ['Mortgage','Loan','Credit Card','Other'];

export default function AddModal({ type, initial, onClose, onSave }: Props) {
  const editing = !!initial;
  const isAsset = type === 'assets';

  const [name,        setName]        = useState(initial?.name ?? '');
  const [category,    setCategory]    = useState(
    initial?.category ?? (isAsset ? 'Equity' : 'Loan')
  );
  const [purchaseVal, setPurchaseVal] = useState(
    initial?.purchase_value?.toString() ?? ''
  );
  const [currentVal,  setCurrentVal]  = useState(
    isAsset
      ? (initial?.current_value?.toString() ?? '')
      : (initial?.value?.toString() ?? '')
  );
  const [error,  setError]  = useState('');
  const [saving, setSaving] = useState(false);

  // Lock body scroll (CSS injection removed)
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  if (!type) return null;

  const gain    = isAsset && purchaseVal && currentVal
    ? parseFloat(currentVal) - parseFloat(purchaseVal) : null;
  const gainPct = gain !== null && parseFloat(purchaseVal) > 0
    ? ((gain / parseFloat(purchaseVal)) * 100).toFixed(1) : null;

  const handleSave = async () => {
    setError('');
    if (!name.trim()) { setError('Name is required'); return; }
    const cur = parseFloat(currentVal);
    if (!currentVal || isNaN(cur) || cur < 0) { setError('Enter a valid current / owed value'); return; }
    if (isAsset) {
      const pur = parseFloat(purchaseVal);
      if (!purchaseVal || isNaN(pur) || pur < 0) { setError('Enter a valid purchase value'); return; }
    }
    setSaving(true);
    try {
      if (editing && initial) {
        const endpoint = isAsset ? `/assets/${initial.id}` : `/liabilities/${initial.id}`;
        const body = isAsset
          ? { name: name.trim(), category, purchase_value: parseFloat(purchaseVal), current_value: cur }
          : { name: name.trim(), category, value: cur };
          
        // ✨ Secure fetch integrated
        const res = await fetch(`${API}${endpoint}`, fetchOpts({
          method: 'PUT',
          body: JSON.stringify(body),
        }));
        
        if (!res.ok) throw new Error(await res.text());
        onSave({ name: name.trim(), category, value: cur, purchase_value: isAsset ? parseFloat(purchaseVal) : undefined, type: type as 'assets' | 'liabilities' });
      } else {
        await onSave({ name: name.trim(), category, value: cur, purchase_value: isAsset ? parseFloat(purchaseVal) : undefined, type: type as 'assets' | 'liabilities' });
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Save failed — check console');
      setSaving(false);
    }
  };

  const lbl: React.CSSProperties = {
    display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 500, marginBottom: 6,
  };

  return (
    <div className="am-overlay" onClick={onClose}>
      <div 
        className="am-card" 
        onClick={e => e.stopPropagation()}
        role="dialog"             // ✨ ACCESSIBILITY FIX
        aria-modal="true"         // ✨ ACCESSIBILITY FIX
        aria-labelledby="am-title" // ✨ ACCESSIBILITY FIX
      >

        {/* Drag handle — only visible on mobile via CSS */}
        <div className="am-handle" />

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
          <h2 id="am-title" style={{ fontSize: 18, fontWeight: 500, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", margin: 0 }}>
            {editing ? 'Edit' : 'Add'} {isAsset ? 'Asset' : 'Liability'}
          </h2>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-2)', cursor: 'pointer', fontSize: 20, lineHeight: 1, padding: 4 }}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Name */}
        <div style={{ marginBottom: 14 }}>
          <label style={lbl}>Name</label>
          <input
            className="am-input"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder={isAsset ? 'e.g. HDFC Mutual Fund' : 'e.g. Home Loan'}
            autoFocus
          />
        </div>

        {/* Category */}
        <div style={{ marginBottom: 14 }}>
          <label style={lbl}>Category</label>
          <select className="am-input" value={category} onChange={e => setCategory(e.target.value)}>
            {(isAsset ? assetCats : liabCats).map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Purchase value — assets only */}
        {isAsset && (
          <div style={{ marginBottom: 14 }}>
            <label style={lbl}>Purchase Value (₹)</label>
            <input
              className="am-input"
              type="number"
              inputMode="decimal"
              value={purchaseVal}
              onChange={e => setPurchaseVal(e.target.value)}
              placeholder="Amount paid"
              min="0"
            />
          </div>
        )}

        {/* Current / owed value */}
        <div style={{ marginBottom: 14 }}>
          <label style={lbl}>{isAsset ? 'Current Value (₹)' : 'Amount Owed (₹)'}</label>
          <input
            className="am-input"
            type="number"
            inputMode="decimal"
            value={currentVal}
            onChange={e => setCurrentVal(e.target.value)}
            placeholder="Current market value"
            min="0"
          />
        </div>

        {/* P&L preview */}
        {gain !== null && gainPct !== null && (
          <div style={{ background: gain >= 0 ? 'var(--green-bg)' : 'var(--red-bg)', borderRadius: 8, padding: '8px 12px', marginBottom: 14, fontSize: 12, color: gain >= 0 ? 'var(--green-text)' : 'var(--red-text)', fontWeight: 500 }}>
            {gain >= 0 ? '▲' : '▼'} {gain >= 0 ? '+' : ''}₹{Math.abs(Math.round(gain)).toLocaleString('en-IN')} ({gainPct}%) unrealised {gain >= 0 ? 'gain' : 'loss'}
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{ background: 'var(--red-bg)', border: '1px solid rgba(229,57,53,0.25)', borderRadius: 8, padding: '8px 12px', marginBottom: 14, color: 'var(--red-text)', fontSize: 12 }}>
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="am-actions" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
          <button
            className="am-btn"
            onClick={onClose}
            style={{ background: 'none', border: '1px solid var(--border-md)', borderRadius: 20, padding: '8px 18px', color: 'var(--text-2)', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            className="am-btn"
            onClick={handleSave}
            disabled={saving}
            style={{ background: isAsset ? 'var(--blue)' : 'var(--red)', border: 'none', borderRadius: 20, padding: '8px 20px', color: '#fff', fontFamily: "'Google Sans', sans-serif", fontSize: 13, cursor: 'pointer', fontWeight: 500, opacity: saving ? 0.7 : 1 }}
          >
            {saving ? 'Saving…' : editing ? 'Update' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
