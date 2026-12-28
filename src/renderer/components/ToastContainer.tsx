import React from 'react';
import { X } from 'lucide-react';
import { useApp } from '../store/useAppStore';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.level}`}>
          <span>{t.text}</span>
          <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 2 }} onClick={() => dismissToast(t.id)}>
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
