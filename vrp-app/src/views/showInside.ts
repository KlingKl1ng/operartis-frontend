/** Brings an element into view inside its scrolling panel only; the page around it stays where it is. */
export function showInside(box: HTMLElement, element: Element, sticky = '[data-sticky], .list-bar, .day-axis') {
  if (box.scrollHeight <= box.clientHeight + 1 && box.scrollWidth <= box.clientWidth + 1) return;
  const around = box.getBoundingClientRect();
  const own = element.getBoundingClientRect();
  const top = around.top + (box.querySelector(sticky)?.getBoundingClientRect().height ?? 0) + 6;
  const side = around.left + (box.querySelector('.day-name')?.getBoundingClientRect().width ?? 0) + 6;
  const up = own.top < top ? own.top - top : own.bottom > around.bottom - 6 ? Math.min(own.top - top, own.bottom - around.bottom + 26) : 0;
  const along = own.left < side ? own.left - side - 30 : own.right > around.right - 6 ? Math.min(own.left - side, own.right - around.right + 60) : 0;
  if (up || along) box.scrollBy({ top: up, left: along, behavior: 'smooth' });
}
