import React from 'react';
import { useCart } from '../context/CartContext';
import { CheckCircle2, Info, X } from 'lucide-react';

export const Toast = () => {
  const { toastMessage, closeToast } = useCart();

  if (!toastMessage) return null;

  const isSuccess = toastMessage.type === 'success';

  return (
    <div
      className="toast-container"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        background: 'var(--bg-card)',
        backdropFilter: 'blur(16px)',
        border: `1px solid ${isSuccess ? 'rgba(52, 211, 153, 0.45)' : 'var(--border-accent)'}`,
        boxShadow: 'var(--shadow-elevated)',
        padding: '12px 16px',
        borderRadius: '14px',
        color: 'var(--text-primary)',
        fontSize: '13px',
        fontWeight: '500',
        animation: 'fadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
        {isSuccess ? (
          <CheckCircle2 size={18} color="#34D399" style={{ flexShrink: 0 }} />
        ) : (
          <Info size={18} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
        )}
        <span style={{ wordBreak: 'break-word' }}>{toastMessage.message}</span>
      </div>
      <button
        onClick={closeToast}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--text-muted)',
          cursor: 'pointer',
          padding: '2px',
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
};
