import { useEffect, useRef } from 'react';

let openLayers = 0;

/** While a drawer or dialog is open: Escape closes it, and on phones the page behind it does not scroll. */
export function useDismiss(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    openLayers += 1;
    // Where the scrollbar takes up width, hiding it would make the page jump sideways
    if (window.innerWidth === root.clientWidth) root.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      openLayers -= 1;
      if (openLayers === 0) root.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
}
