// Plays the loading of one container, a step at a time.
import { useEffect, useMemo, useState } from 'react';
import { steps } from '../domain/load';
import type { Placement } from '../domain/types';

const WHOLE_MS = 14000;
const LEAST_MS = 160;
const MOST_MS = 600;

interface State { boxes: Placement[]; shown: number; playing: boolean }

export function usePlayback(boxes: Placement[]) {
  const list = useMemo(() => steps({ placements: boxes }), [boxes]);
  // The state belongs to these boxes: with others, everything is loaded again.
  const [state, setState] = useState<State | null>(null);
  const own = state?.boxes === boxes ? state : null;
  const shown = own?.shown ?? boxes.length;
  const playing = own?.playing ?? false;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setState((now) => {
      if (now?.boxes !== boxes) return now;
      const next = list.find((step) => step.to > now.shown)?.to ?? boxes.length;
      return { boxes, shown: next, playing: next < boxes.length };
    }), Math.max(LEAST_MS, Math.min(MOST_MS, WHOLE_MS / Math.max(1, list.length))));
    return () => window.clearInterval(timer);
  }, [playing, boxes, list]);

  return {
    steps: list, shown, playing,
    /** The step the loading stands at; 0 is the empty container. */
    at: shown ? list.findIndex((step) => step.to >= shown) + 1 : 0,
    go: (step: number) => setState({ boxes, shown: list[step - 1]?.to ?? 0, playing: false }),
    toggle: () => setState({ boxes, shown: !playing && shown >= boxes.length ? 0 : shown, playing: !playing }),
  };
}
