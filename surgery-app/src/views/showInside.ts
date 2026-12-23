/** Brings an element into view inside its scrolling box only; the page around it stays where it is. */
export function showInside(box: HTMLElement, element: Element, covered: { top?: string; left?: string }) {
  if (box.scrollHeight <= box.clientHeight + 1 && box.scrollWidth <= box.clientWidth + 1) return;
  const around = box.getBoundingClientRect();
  const own = element.getBoundingClientRect();
  // What stays in place at the top and on the left covers what scrolls under it.
  const hidden = (selector: string | undefined, side: 'width' | 'height') => (selector ?? '').split(',').reduce((sum, one) => sum + (one ? box.querySelector(one)?.getBoundingClientRect()[side] ?? 0 : 0), 0);
  const top = around.top + hidden(covered.top, 'height') + 4;
  const left = around.left + hidden(covered.left, 'width') + 4;
  const up = own.top < top ? own.top - top : own.bottom > around.bottom - 16 ? own.bottom - around.bottom + 16 : 0;
  const along = own.left < left ? own.left - left : own.right > around.right - 16 ? own.right - around.right + 16 : 0;
  if (up || along) box.scrollBy({ top: up, left: along });
}
