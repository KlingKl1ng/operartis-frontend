/** The element with this id; a page without it is a mistake, so it fails loudly. */
export function byId<T extends Element = HTMLElement>(id: string): T {
  const element = document.querySelector<T>(`#${id}`);
  if (!element) throw new Error(`#${id} is missing on this page`);
  return element;
}

/** The nearest `selector` around the target of an event, for one listener on a whole group. */
export const closest = <T extends Element = HTMLElement>(event: Event, selector: string) =>
  (event.target instanceof Element ? event.target.closest<T>(selector) : null);
