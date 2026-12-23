import { Fragment, type ReactNode } from 'react';

/** What a tool is about to do, in one sentence: `text` with {names}, and what stands in the place of each name. */
export function Sentence({ text, parts }: { text: string; parts: Record<string, ReactNode> }) {
  return (
    <h2 className="big say">
      {text.split(/(\{\w+\})/).map((piece, index) => <Fragment key={index}>{/^\{\w+\}$/.test(piece) ? parts[piece.slice(1, -1)] : piece}</Fragment>)}
    </h2>
  );
}
