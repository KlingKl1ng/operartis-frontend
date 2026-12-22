import { describe, expect, it } from 'vitest';
import { sharedData } from '../../shared-data';
import { lastChange } from './catalog';
import { renderApis, renderChart, renderItems, renderOutcome, renderRequest, renderStages } from './render';
import { ITEMS, RUNS, STAGES } from './run';

const { OPERARTIS_API_CATALOG: catalog, OPERARTIS_CHANGELOG: log } = sharedData();
const LANGS = ['en', 'vi', 'de'] as const;

describe('the recorded run', () => {
  it.each(ITEMS)('is complete for %s', (item) => {
    const { sold, tested, off, next } = RUNS[item];
    expect([sold.length, tested.length, next.length]).toEqual([48, 12, 6]);
    expect(off).toBeGreaterThan(0);
    // The error comes from more tests than the twelve shown, but both must tell the same story.
    const late = sold.slice(-12);
    const shown = (late.reduce((sum, units, index) => sum + Math.abs(units - tested[index]), 0) / late.reduce((sum, units) => sum + units)) * 100;
    expect(Math.abs(shown - off)).toBeLessThan(2.5);
  });

  it.each(LANGS)('is written in %s, one column per month', (lang) => {
    for (const item of ITEMS) {
      expect(renderChart(item, lang).match(/class="(sold|plan)"/g)).toHaveLength(54);
      for (const stage of STAGES) expect(renderOutcome(item, stage, lang)).not.toMatch(/undefined|NaN/);
      expect(renderOutcome(item, 'read', lang).match(/<dd>/g)).toHaveLength(6);
    }
    expect(renderItems(lang, 'coffee').match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(renderStages(lang, 'test').match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it('writes per cent as each language does', () => {
    expect(renderOutcome('jackets', 'test', 'en')).toContain('5.1% off');
    expect(renderOutcome('jackets', 'test', 'de')).toContain('5,1 %');
  });
});

describe('the list of APIs', () => {
  it.each(LANGS)('has each API with its address, last change and guide in %s', (lang) => {
    const list = renderApis(catalog, log, lang);
    for (const api of catalog.apis) {
      for (const part of [api.name[lang], api.basePath, `./dashboard#api?module=${api.id}`, lastChange(log, api)!]) expect(list).toContain(part);
    }
  });

  it('asks visitors to sign in for the guide', () => {
    expect(renderApis(catalog, log, 'en')).toContain('Sign in to read the guides');
    expect(renderApis(catalog, log, 'en', true)).toContain('Open the guide');
  });

  it('shows the request as the catalog has it', () => {
    expect(renderRequest(catalog)).toContain('-d @sample_input.json');
  });
});
