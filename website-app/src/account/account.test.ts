import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { verdict } from './ask';
import { DRAWINGS, drawingFile } from './drawings';

const root = new URL('../../../', import.meta.url);

describe('the answer of the server', () => {
  it('ends a link only when the server refuses it', () => {
    for (const status of [400, 404, 410, 422]) expect(verdict(status)).toBe('invalid');
    for (const status of [429, 500, 502, 503]) expect(verdict(status)).toBe('offline');
  });
});

describe.each(Object.keys(DRAWINGS))('the drawing "%s"', (name) => {
  const svg = DRAWINGS[name]();

  it('is the one in assets/, which the sign-in screens use', () => {
    expect(readFileSync(new URL(drawingFile(name), root), 'utf8')).toBe(svg);
    expect(readFileSync(new URL('operartis-access-shell.css', root), 'utf8')).toContain(`./${drawingFile(name)}`);
  });

  it('ends with something gold and stays inside its frame', () => {
    expect(svg).toMatch(/<(?:rect|path) class="g"/);
    for (const [, x, y, w, h] of svg.matchAll(/ x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
      expect(Math.min(+x, +y)).toBeGreaterThanOrEqual(0);
      expect(+x + +w).toBeLessThanOrEqual(600);
      expect(+y + +h).toBeLessThanOrEqual(440);
    }
  });

  it('has no text and loads nothing', () => expect(svg.replace('http://www.w3.org/2000/svg', '')).not.toMatch(/<text|http|href|url\(/));
});
