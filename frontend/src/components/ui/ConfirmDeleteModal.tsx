import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  itemName: string;        // e.g., "this expense", "Emergency Fund"
  onConfirm: () => void;   // What happens when they click Delete
  onCancel: () => void;    // What happens when they click Cancel
  isDeleting?: boolean;    // To show a loading state
}

const CSS = `
  .cdm-overlay {
    position: fixed; inset: 0; background: rgba(0,0,0,.55);
    z-index: 999; display: flex; align-items: center;
    justify-content: center; padding: 16px;
    animation: fadeIn 0.2s ease;
  }
  .cdm-card {
    background: var(--bg-card); border: 1px solid var(--border-md);
    border-radius: 16px; padding: 24px; width: 100%; max-width: 360px;
    box-shadow: 0 10px 40px rgba(0,0,0,0.2);
    animation: slideUp 0.2s ease;
  }
  .cdm-actions { display: flex; gap: 10px; margin-top: 24px; }
  .cdm-actions button {
    flex: 1; padding: 10px 0; border-radius: 12px; font-size: 14px;
    font-family: 'Google Sans', sans-serif; font-weight: 500; cursor: pointer;
  }
  .cdm-cancel {
    background: var(--bg-input); border: 1px solid var(--border-md);
    color: var(--text-2); transition: all 0.15s;
  }
  .cdm-cancel:hover { background: var(--bg-hover); color: var(--text-1); }
  .cdm-confirm {
    background: var(--red); border: none; color: #fff;
    transition: opacity 0.15s;
  }
  .cdm-confirm:hover { opacity: 0.9; }
  .cdm-confirm:disabled { opacity: 0.5; cursor: not-allowed; }
  
  @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes slideUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
`;

export default function ConfirmDeleteModal({ itemName, onConfirm, onCancel, isDeleting }: Props) {
  // Lock background scrolling when modal is open
  useEffect(() => {
    const id = 'cdm-styles';
    if (!document.getElementById(id)) {
      const s = document.createElement('style'); s.id = id; s.textContent = CSS;
      document.head.appendChild(s);
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  return (
    <div className="cdm-overlay" onClick={onCancel}>
      <div className="cdm-card" onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <div style={{ 
            width: 48, height: 48, borderRadius: '50%', background: 'var(--red-bg)', 
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 
          }}>
            <AlertTriangle size={24} color="var(--red-text)" />
          </div>
          <h3 style={{ margin: '0 0 8px 0', fontSize: 18, color: 'var(--text-1)', fontFamily: "'Google Sans', sans-serif", fontWeight: 500 }}>
            Delete Item
          </h3>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)', lineHeight: 1.5 }}>
            Are you sure you want to delete <b>{itemName}</b>? This action cannot be undone.
          </p>
        </div>
        
        <div className="cdm-actions">
          <button className="cdm-cancel" onClick={onCancel} disabled={isDeleting}>
            Cancel
          </button>
          <button className="cdm-confirm" onClick={onConfirm} disabled={isDeleting}>
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}