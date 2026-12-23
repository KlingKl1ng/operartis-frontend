// Geometry of the lines: ticks, paths, the area between forecast and actual, and the part of the history shown.

export type Value = number | null | undefined;
export interface Window { start: number; end: number }

const finite = (value: Value): value is number => typeof value === 'number' && Number.isFinite(value);

/** Round tick values that cover [low, high]. */
export function niceTicks(low: number, high: number, count = 5): number[] {
  if (!Number.isFinite(low) || !Number.isFinite(high)) return [0];
  if (high <= low) return [low];
  const rough = (high - low) / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough) ?? 10 * power;
  const ticks: number[] = [];
  for (let index = Math.ceil(low / step - 1e-9); index <= Math.floor(high / step + 1e-9); index++) ticks.push(Number((index * step).toPrecision(12)));
  return ticks;
}

/** The value range of several lines. Starts at zero when nothing is negative and the lines come near it. */
export function valueRange(lists: ReadonlyArray<ReadonlyArray<Value>>, fromZero = false): [number, number] {
  let low = Infinity;
  let high = -Infinity;
  for (const list of lists) for (const value of list) if (finite(value)) { low = Math.min(low, value); high = Math.max(high, value); }
  if (low > high) return [0, 1];
  if (low >= 0 && (fromZero || low < high * 0.35)) low = 0;
  if (low === high) return low === 0 ? [0, 1] : [Math.min(0, low), Math.max(0, high) || 1];
  const room = (high - low) * 0.06;
  return [low === 0 ? 0 : low - room, high + room];
}

const round = (value: number) => Math.round(value * 100) / 100;

/** A line through the points that have a value; a gap breaks it. */
export function linePath(values: ReadonlyArray<Value>, x: (index: number) => number, y: (value: number) => number): string {
  let path = '';
  let open = false;
  values.forEach((value, index) => {
    if (!finite(value)) { open = false; return; }
    path += `${open ? 'L' : 'M'}${round(x(index))} ${round(y(value))}`;
    open = true;
  });
  return path;
}

/** Points without a neighbour: a line cannot show them, a dot does. */
export function lonePoints(values: ReadonlyArray<Value>): number[] {
  return values.flatMap((value, index) => (finite(value) && !finite(values[index - 1]) && !finite(values[index + 1]) ? [index] : []));
}

/** The area between two lines wherever both have a value. */
export function areaBetween(first: ReadonlyArray<Value>, second: ReadonlyArray<Value>, x: (index: number) => number, y: (value: number) => number): string {
  let path = '';
  let from = -1;
  const close = (until: number) => {
    if (from < 0) return;
    const indices = Array.from({ length: until - from }, (_, offset) => from + offset);
    if (indices.length > 1) {
      const there = indices.map((index) => `${round(x(index))} ${round(y(first[index] as number))}`);
      const back = [...indices].reverse().map((index) => `${round(x(index))} ${round(y(second[index] as number))}`);
      path += `M${there.join('L')}L${back.join('L')}Z`;
    }
    from = -1;
  };
  for (let index = 0; index < first.length; index++) {
    if (finite(first[index]) && finite(second[index])) { if (from < 0) from = index; } else close(index);
  }
  close(first.length);
  return path;
}

/** Fewer points for a small drawing: of every group only its lowest and highest value stay, in their order. */
export function thinOut(values: ReadonlyArray<Value>, most: number): Array<{ index: number; value: Value }> {
  if (values.length <= most) return values.map((value, index) => ({ index, value }));
  const size = Math.ceil(values.length / (most / 2));
  const kept: Array<{ index: number; value: Value }> = [];
  for (let start = 0; start < values.length; start += size) {
    let lowest = -1;
    let highest = -1;
    for (let index = start; index < Math.min(values.length, start + size); index++) {
      const value = values[index];
      if (!finite(value)) continue;
      if (lowest < 0 || value < (values[lowest] as number)) lowest = index;
      if (highest < 0 || value > (values[highest] as number)) highest = index;
    }
    if (lowest < 0) { kept.push({ index: start, value: null }); continue; }
    for (const index of lowest === highest ? [lowest] : [lowest, highest].sort((a, b) => a - b)) kept.push({ index, value: values[index] });
  }
  return kept;
}

/** The smallest part of a chart that can be shown. */
export const leastRange = (length: number) => Math.min(Math.max(0, length - 1), Math.max(5, Math.floor(length * 0.05)));

const fitted = (start: number, end: number, length: number): Window => {
  const last = Math.max(0, length - 1);
  const range = Math.min(last, Math.max(leastRange(length), Math.round(end - start)));
  const from = Math.max(0, Math.min(last - range, Math.round(start)));
  return { start: from, end: from + range };
};

/** Show less (factor < 1) or more (factor > 1) of the history, around a point between 0 (left) and 1 (right). */
export function zoomed(shown: Window, factor: number, around: number, length: number): Window {
  const range = shown.end - shown.start;
  let next = range * factor;
  if (Math.round(next) === range) next = factor < 1 ? range - 1 : range + 1;
  const focus = shown.start + range * around;
  return fitted(focus - next * around, focus + next * (1 - around), length);
}

export const moved = (shown: Window, by: number, length: number): Window => fitted(shown.start + by, shown.end + by, length);

/** Drag one end of the part shown; the other end stays. */
export function resized(shown: Window, side: 'start' | 'end', to: number, length: number): Window {
  const least = leastRange(length);
  if (side === 'start') return { start: Math.max(0, Math.min(shown.end - least, Math.round(to))), end: shown.end };
  return { start: shown.start, end: Math.min(Math.max(0, length - 1), Math.max(shown.start + least, Math.round(to))) };
}

export const whole = (length: number): Window => ({ start: 0, end: Math.max(0, length - 1) });
