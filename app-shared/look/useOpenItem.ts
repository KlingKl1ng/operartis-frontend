import { useEffect, useRef, useState } from 'react';

/** The open item of a board is a step in the browser's history, so "back" leads to the board. `key` names it in there. */
export function useOpenItem(key: string) {
  const [sku, setSku] = useState<string | null>(null);
  const pushed = useRef(false);
  useEffect(() => {
    if (window.history.state?.[key]) window.history.replaceState(null, '');
    // Back closes the item, forward opens it again.
    const onMove = (event: PopStateEvent) => { const next = event.state?.[key] ?? null; pushed.current = next != null; setSku(next); };
    window.addEventListener('popstate', onMove);
    return () => window.removeEventListener('popstate', onMove);
  }, [key]);
  const open = (next: string) => {
    if (pushed.current) window.history.replaceState({ [key]: next }, '');
    else { window.history.pushState({ [key]: next }, ''); pushed.current = true; }
    setSku(next);
  };
  const close = () => { if (pushed.current) window.history.back(); else setSku(null); };
  return { sku, open, close };
}

/** The board keeps its place while an item is open; the keyboard goes to the item (#item-title) and back to its row. */
export function useItemPlace(open: string | null) {
  const scroll = useRef(0);
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (open && last.current == null) { window.scrollTo(0, 0); document.getElementById('item-title')?.focus({ preventScroll: true }); }
    else if (open && open !== last.current) window.scrollTo(0, 0);
    if (!open && last.current != null) {
      window.scrollTo(0, scroll.current);
      document.querySelector<HTMLElement>(`.item[data-sku="${CSS.escape(last.current)}"] .open`)?.focus({ preventScroll: true });
    }
    last.current = open;
  }, [open]);
  /** Call before an item is opened from the board. */
  return () => { if (!last.current) scroll.current = window.scrollY; };
}
