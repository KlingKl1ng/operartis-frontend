import { useEffect, useState, type RefObject } from 'react';

let watcher: IntersectionObserver | null = null;
const waiting = new Map<Element, () => void>();
const watch = (element: Element, seen: () => void) => {
  if (typeof IntersectionObserver === 'undefined') { seen(); return () => undefined; }
  watcher ??= new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    waiting.get(entry.target)?.();
    waiting.delete(entry.target);
    watcher!.unobserve(entry.target);
  }), { rootMargin: '300px' });
  waiting.set(element, seen);
  watcher.observe(element);
  return () => { waiting.delete(element); watcher?.unobserve(element); };
};

/** True from the moment the element comes near the screen, so a list with thousands of drawings opens at once. */
export function useNear(ref: RefObject<Element | null>): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => (near || !ref.current ? undefined : watch(ref.current, () => setNear(true))), [near, ref]);
  return near;
}
