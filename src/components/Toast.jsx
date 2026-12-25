import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Starburst from './decor/Starburst.jsx';

const ToastContext = createContext(() => {});

/** How long a toast stays up. One with a button needs time to reach it. */
const durationFor = (tone, action) => (action ? 8000 : tone === 'error' ? 7000 : 2600);

function ToastItem({ toast, onDismiss }) {
  const timer = useRef(null);
  const start = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onDismiss(toast.id), toast.duration);
  }, [onDismiss, toast.id, toast.duration]);
  const pause = () => clearTimeout(timer.current);

  useEffect(() => {
    start();
    return () => clearTimeout(timer.current);
  }, [start]);

  return (
    <div
      className={`toast toast--${toast.tone} ${toast.leaving ? 'is-leaving' : ''}`}
      // Hovering or focusing the toast holds it open, so Undo can be reached.
      onMouseEnter={pause}
      onMouseLeave={start}
      onFocus={pause}
      onBlur={start}
    >
      <Starburst size={22} points={8} color="currentColor" className="toast__icon" />
      <span>{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          className="toast__action"
          onClick={() => {
            onDismiss(toast.id);
            toast.action.onClick();
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" className="toast__close" onClick={() => onDismiss(toast.id)} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}

/**
 * toast(message, { tone, duration, action: { label, onClick } })
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 260);
  }, []);

  const show = useCallback((message, { tone = 'success', action = null, duration } = {}) => {
    const id = nextId.current++;
    setToasts((list) => [...list, { id, message, tone, action, duration: duration ?? durationFor(tone, action) }]);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
