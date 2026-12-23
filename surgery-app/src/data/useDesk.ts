// What is looked at: which cases the plan brings out, and which list is open below it.
import { useCallback, useEffect, useState } from 'react';
import type { Scenario } from '../domain/types';

export type Section = 'waiting' | 'changes' | 'beds' | 'surgeons' | 'rules';

export function useDesk(scenario: Scenario | null, shown: number) {
  /** Which cases the plan brings out; an empty text brings out all. */
  const [words, setWords] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [surgeon, setSurgeon] = useState('');
  const [section, setSection] = useState<Section>('waiting');
  /** The case a list asked the plan to show; `at` counts the times. */
  const [asked, setAsked] = useState<{ id: string | null; at: number }>({ id: null, at: 0 });

  useEffect(() => {
    setWords('');
    setSpecialty('');
    setSurgeon('');
    setSection('waiting');
    setAsked({ id: null, at: 0 });
  }, [shown]);

  const showCase = useCallback((id: string) => setAsked((now) => ({ id, at: now.at + 1 })), []);
  return {
    words, asked, section,
    // A specialty or a surgeon that is no longer in the input falls back to all.
    specialty: scenario?.specialties.some((item) => item.id === specialty) ? specialty : '',
    surgeon: scenario?.surgeons.some((item) => item.id === surgeon) ? surgeon : '',
    setWords, setSpecialty, setSurgeon, setSection, showCase,
  };
}

export type DeskState = ReturnType<typeof useDesk>;
