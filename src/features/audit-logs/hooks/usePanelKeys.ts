import { useEffect, useRef } from 'react';

// Spec 0045: while a row is open, the up and down arrows move between rows and Escape closes the
// panel. Focus moves to the panel's heading on open and back to the row on close.

interface PanelKeys {
  openId: string | null;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
}

const FIELD = 'input, textarea, select, [contenteditable="true"], [role="listbox"], [role="menu"]';

export function usePanelKeys({ openId, onPrevious, onNext, onClose }: PanelKeys) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lastId = useRef<string | null>(null);

  useEffect(() => {
    const was = lastId.current;
    lastId.current = openId;
    if (openId && !was) {
      // A sheet mounts its content a frame later
      const frame = requestAnimationFrame(() => headingRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
    if (!openId && was) document.querySelector<HTMLElement>(`[data-row="${CSS.escape(was)}"]`)?.focus();
    if (openId) document.querySelector(`[data-row="${CSS.escape(openId)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [openId]);

  useEffect(() => {
    if (!openId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      // Not while a menu is open or a field has focus
      if (document.querySelector('[data-radix-popper-content-wrapper]')) return;
      if (event.target instanceof Element && event.target.closest(FIELD)) return;
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowUp' && onPrevious) {
        event.preventDefault();
        onPrevious();
      } else if (event.key === 'ArrowDown' && onNext) {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, onPrevious, onNext, onClose]);

  return headingRef;
}
