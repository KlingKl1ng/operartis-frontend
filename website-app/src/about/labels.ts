// Finds a free place for the names on the map.
export interface Spot { x: number; y: number }
export interface Label { x: number; y: number; anchor: 'start' | 'middle' | 'end' }

const GAP = 12;
const HEIGHT = 18;
const EDGE = 8;

/** A place beside each spot, away from the line, the other names and, if possible, the edges.
    @param widths the width of each name */
export function placeLabels(spots: Spot[], widths: number[], line: Spot[], width: number): Label[] {
  const taken: { left: number; right: number; top: number; bottom: number }[] = [];
  const along = line.slice(1).flatMap((end, i) => Array.from({ length: 41 }, (_, step) => ({ x: line[i].x + ((end.x - line[i].x) * step) / 40, y: line[i].y + ((end.y - line[i].y) * step) / 40 })));
  return spots.map(({ x, y }, index) => {
    const w = widths[index];
    const centre = Math.min(Math.max(x, w / 2 + EDGE), width - w / 2 - EDGE); // above or below, a name moves in from the edge
    const places = [
      { x: centre, y: y - GAP, anchor: 'middle' as const, left: centre - w / 2 },
      { x: centre, y: y + GAP + HEIGHT * 0.72, anchor: 'middle' as const, left: centre - w / 2 },
      { x: x + GAP, y: y + 5, anchor: 'start' as const, left: x + GAP },
      { x: x - GAP, y: y + 5, anchor: 'end' as const, left: x - GAP - w },
    ].map((place) => ({ ...place, right: place.left + w, top: place.y - HEIGHT * 0.8, bottom: place.y + HEIGHT * 0.2 }));
    const cost = (box: (typeof places)[number]) =>
      along.filter((point) => point.x > box.left - 4 && point.x < box.right + 4 && point.y > box.top - 3 && point.y < box.bottom + 3).length
      + 60 * taken.filter((other) => box.left < other.right + 6 && box.right > other.left - 6 && box.top < other.bottom && box.bottom > other.top).length
      + (box.left < EDGE - 1 || box.right > width - EDGE + 1 ? 200 : 0) + (box.top < 2 ? 200 : 0);
    const best = places.reduce((least, place) => (cost(place) < cost(least) ? place : least));
    taken.push(best);
    return { x: best.x, y: best.y, anchor: best.anchor };
  });
}
