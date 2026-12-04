import { describe, expect, it } from 'vitest';
import { HELP, HELP_TOPICS } from './help';

const shape = (lang: keyof typeof HELP) => HELP_TOPICS.map((topic) => HELP[lang].entries[topic].blocks.map((block) => [Boolean(block.heading), Boolean(block.text), Boolean(block.example)]));

describe('the settings explained', () => {
  it('has every topic with the same blocks in every language', () => {
    expect(Object.keys(HELP.en.entries).sort()).toEqual([...HELP_TOPICS].sort());
    expect(shape('vi')).toEqual(shape('en'));
    expect(shape('de')).toEqual(shape('en'));
  });

  it('gives every topic an example', () => {
    for (const lang of ['en', 'vi', 'de'] as const) {
      for (const topic of HELP_TOPICS) {
        expect(HELP[lang].entries[topic].blocks.some((block) => block.example), `${lang} ${topic}`).toBe(true);
      }
    }
  });

  it('names the setting in the label of the "i"', () => {
    for (const lang of ['en', 'vi', 'de'] as const) expect(HELP[lang].open).toContain('{0}');
  });
});
