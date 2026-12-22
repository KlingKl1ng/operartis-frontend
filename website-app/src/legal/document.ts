// The shape of a legal text.

/** A paragraph, or the points of a list. */
export type Block = string | string[];
export interface LegalText {
  title: string;
  updated: string;
  lead: string;
  /** Heading of the list of sections. */
  contents: string;
  sections: { id: string; title: string; blocks: Block[] }[];
}

/** A question visitors come with, and the words of the text that answer it. The build stops if they are not in the text. */
export interface Question { ask: string; answer: string }

/** The paragraphs and points of a section, one after the other. */
export const linesOf = (blocks: Block[]) => blocks.flat();

/** The number of the section that has these words, counted from 0. */
export function sectionWith(text: LegalText, words: string) {
  const found = text.sections.flatMap(({ blocks }, index) => linesOf(blocks).filter((line) => line.includes(words)).map(() => index));
  if (found.length !== 1) throw new Error(`${text.title}: "${words}" is there ${found.length} times instead of once`);
  return found[0];
}
