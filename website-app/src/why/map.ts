import type { Place } from './tour';

const path = (tour: number[], places: Place[]) => `M${tour.map((place) => `${places[place].x.toFixed(1)} ${places[place].y.toFixed(1)}`).join('L')}Z`;

/** The places with a tour through them, and behind it, if given, the tour nobody planned. */
export function drawMap(svg: SVGSVGElement, places: Place[], tour: number[], unplanned?: number[]) {
  const [depot, ...orders] = places;
  svg.innerHTML = [
    unplanned ? `<path class="mess" d="${path(unplanned, places)}"/>` : '',
    `<path class="way" d="${path(tour, places)}"/>`,
    ...orders.map(({ x, y }) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6"/>`),
    `<rect x="${depot.x - 10}" y="${depot.y - 10}" width="20" height="20"/>`,
  ].join('');
}
