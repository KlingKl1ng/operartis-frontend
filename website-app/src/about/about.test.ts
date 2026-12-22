import { describe, expect, it } from 'vitest';
import { createBoard } from './boards';
import { placeLabels } from './labels';
import { land } from './land';
import { ALL, CITIES, LINKS, START, findWay, kilometres, type City } from './network';
import { aboutText } from './text';

/** All shortest distances by another method (Floyd and Warshall), to compare with. */
function allDistances() {
  const table = Object.fromEntries(ALL.map((a) => [a, Object.fromEntries(ALL.map((b) => [b, a === b ? 0 : Infinity]))])) as Record<City, Record<City, number>>;
  for (const [a, b] of LINKS) table[a][b] = table[b][a] = kilometres(a, b);
  for (const via of ALL) for (const a of ALL) for (const b of ALL) table[a][b] = Math.min(table[a][b], table[a][via] + table[via][b]);
  return table;
}

describe('the network on the map', () => {
  it('has every link once, between two of its cities', () => {
    for (const [a, b] of LINKS) expect(ALL).toEqual(expect.arrayContaining([a, b]));
    expect(new Set(LINKS.map((pair) => [...pair].sort().join())).size).toBe(LINKS.length);
  });

  it('measures real distances', () => {
    // Paris to Madrid is about 1,050 km, Beijing to Shanghai about 1,070 km, Cairo to Baghdad about 1,290 km.
    for (const [a, b, real] of [['par', 'mad', 1050], ['pek', 'sha', 1070], ['cai', 'bgw', 1290]] as const) expect(Math.abs(kilometres(a, b) / real - 1)).toBeLessThan(0.05);
  });

  it('finds the shortest way to every city', () => {
    const table = allDistances();
    for (const city of ALL.filter((each) => each !== START)) {
      const { total, way, reached, tried } = findWay(city);
      expect(total).toBeCloseTo(table[START][city], 6);
      expect([way[0], way[way.length - 1]]).toEqual([START, city]);
      expect(way.slice(1).reduce((sum, each, i) => sum + kilometres(way[i], each), 0)).toBeCloseTo(total, 6);
      for (const [each, distance] of reached) expect(distance).toBeCloseTo(table[START][each], 6);
      // The search never runs further than the way it finds.
      for (const { start, length, covered } of tried) expect(start + length * covered).toBeLessThanOrEqual(total + 1e-6);
    }
  });

  it('has a name for every city in every language, and dots inside the map', () => {
    for (const { cities } of Object.values(aboutText)) expect(Object.keys(cities).sort()).toEqual([...ALL].sort());
    for (const [, x, y] of land.matchAll(/M([\d.]+) ([\d.]+)h0/g)) {
      expect(Number(x)).toBeLessThanOrEqual(1560);
      expect(Number(y)).toBeLessThanOrEqual(560);
    }
  });
});

describe('the names on the map', () => {
  const spots = (city: City) => ({ x: CITIES[city][0], y: CITIES[city][1] });
  it('stay on the map and do not cover each other on any way', () => {
    for (const city of ALL.filter((each) => each !== START)) {
      const { way } = findWay(city);
      const widths = way.map((each) => aboutText.de.cities[each].length * 9.6);
      const labels = placeLabels(way.map(spots), widths, way.map(spots), 1560);
      const boxes = labels.map(({ x, y, anchor }, i) => ({ left: anchor === 'start' ? x : anchor === 'end' ? x - widths[i] : x - widths[i] / 2, y, width: widths[i] }));
      for (const box of boxes) {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.left + box.width).toBeLessThanOrEqual(1560);
      }
      boxes.forEach((box, i) => boxes.slice(i + 1).forEach((other) => {
        const apart = box.left + box.width <= other.left || other.left + other.width <= box.left || Math.abs(box.y - other.y) >= 18;
        expect(apart, way.join(' ')).toBe(true);
      }));
    }
  });
});

describe('the boards', () => {
  it.each([2, 5, 12])('with %i rows end earlier when planned, and never overlap', (rows) => {
    const { blocks, before, after } = createBoard(rows, 3 + [2, 5, 12].indexOf(rows));
    expect(after).toBeLessThan(before);
    for (const state of ['before', 'after'] as const) {
      for (let row = 0; row < rows; row++) {
        const line = blocks.filter((block) => block[state].row === row).sort((a, b) => a[state].start - b[state].start);
        expect(line.length).toBeGreaterThan(0);
        line.slice(1).forEach((block, i) => expect(block[state].start).toBeGreaterThanOrEqual(line[i][state].start + line[i].length));
      }
    }
  });
});
