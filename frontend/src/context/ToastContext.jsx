import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success', duration = 3800) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => removeToast(id), duration);
    },
    [removeToast]
  );

  const iconMap = {
    success: <CheckCircle2 size={18} color="#15803d" />,
    error: <XCircle size={18} color="#c53030" />,
    warning: <AlertTriangle size={18} color="#b45309" />,
    info: <Info size={18} color="#0369a1" />,
  };

  const bgMap = {
    success: '#f0fdf4',
    error: '#fff1f0',
    warning: '#fffbeb',
    info: '#f0f9ff',
  };

  const borderMap = {
    success: '#bbf7d0',
    error: '#fecaca',
    warning: '#fde68a',
    info: '#bae6fd',
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        style={{
          position: 'fixed',
          bottom: 22,
          right: 22,
          zIndex: 200,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          maxWidth: 380,
          width: 'calc(100vw - 32px)',
        }}
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-in"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 12,
              background: bgMap[t.type] || bgMap.info,
              border: `1px solid ${borderMap[t.type] || borderMap.info}`,
              boxShadow: '0 10px 25px rgba(16,42,31,0.12)',
              color: '#15241c',
              fontSize: '0.88rem',
              fontWeight: 500,
            }}
          >
            <span style={{ flexShrink: 0, display: 'flex' }}>{iconMap[t.type] || iconMap.info}</span>
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              onClick={() => removeToast(t.id)}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#6b7280',
                padding: 2,
                display: 'flex',
              }}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
