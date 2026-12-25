import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keep the element mounted long enough to play its exit animation. */
function usePresence(open, ms = 220) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return undefined;
    }
    if (!mounted) return undefined;
    setClosing(true);
    const t = setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return { mounted, closing };
}

/** Open dialogs, newest last. Escape closes only the newest. */
const openStack = [];

/**
 * Accessible dialog. variant="dialog" (centered) or "drawer" (side drawer on
 * desktop, bottom sheet on mobile). Traps focus, closes on Escape / backdrop.
 */
export default function Modal({ open, onClose, title, children, footer, variant = 'dialog', className = '', initialFocus }) {
  const { mounted, closing } = usePresence(open);
  const panelRef = useRef(null);
  const lastFocus = useRef(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Escape is heard on the whole document, so it still works when focus has
  // dropped out of the dialog (e.g. the focused button became disabled).
  useEffect(() => {
    if (!open) return undefined;
    const me = {};
    openStack.push(me);
    const onKey = (e) => {
      if (e.key !== 'Escape' || openStack.at(-1) !== me) return;
      e.stopPropagation();
      closeRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      openStack.splice(openStack.indexOf(me), 1);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    lastFocus.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const target = (initialFocus && panel.querySelector(initialFocus)) || panel.querySelector(FOCUSABLE) || panel;
      target.focus();
    }, 30);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      lastFocus.current?.focus?.();
    };
  }, [open, initialFocus]);

  if (!mounted) return null;

  const onKeyDown = (e) => {
    if (e.key !== 'Tab') return;
    const nodes = [...panelRef.current.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className={`modal-root modal-root--${variant} ${closing ? 'is-closing' : 'is-open'}`} onKeyDown={onKeyDown}>
      <div className="modal-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={`modal-panel modal-panel--${variant} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
      >
        {variant === 'drawer' && <div className="sheet-handle" aria-hidden="true" />}
        {title && (
          <div className="modal-head">
            <h2 id={titleId} className="modal-title">
              {title}
            </h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

/** Styled replacement for window.confirm */
export function ConfirmModal({ open, onCancel, onConfirm, title, children, confirmLabel = 'Confirm', danger = false }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      initialFocus=".btn-secondary"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
