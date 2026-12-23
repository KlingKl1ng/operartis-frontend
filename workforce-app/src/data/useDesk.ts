// What is looked at: which people and wards the roster shows, which day is open under it, and which person is marked.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { planningDates } from '../domain/roster';
import type { Scenario } from '../domain/types';

export type Section = 'open' | 'fairness' | 'rotation' | 'rules';

export function useDesk(scenario: Scenario | null, shown: number) {
  /** Which people the roster shows; an empty text shows all. */
  const [ward, pickWard] = useState('');
  const [skill, setSkill] = useState('');
  const [words, setWords] = useState('');
  /** The day under the roster: its date, its ward and role. `asked` counts the times the roster asked to go there. */
  const [day, setDay] = useState({ open: false, date: '', ward: '', skill: '', asked: 0 });
  /** The marked person; `at` counts the times a list asked the roster to go there. */
  const [person, setPerson] = useState<{ id: string | null; at: number }>({ id: null, at: 0 });
  const [section, setSection] = useState<Section>('open');

  useEffect(() => {
    pickWard('');
    setSkill('');
    setWords('');
    setDay({ open: false, date: '', ward: '', skill: '', asked: 0 });
    setPerson({ id: null, at: 0 });
    setSection('open');
  }, [shown]);

  const wards = scenario?.wards;
  const dates = useMemo(() => (scenario ? planningDates(scenario) : []), [scenario?.start_date, scenario?.days]); // eslint-disable-line react-hooks/exhaustive-deps
  const known = (id: string) => wards?.some((item) => item.id === id) ?? false;

  /** The roster goes to a ward, and the day under it with it. */
  const setWard = useCallback((id: string) => { pickWard(id); if (id) setDay((now) => ({ ...now, ward: id })); }, []);
  const showDay = useCallback((date: string, of?: { ward: string; skill: string }) => setDay((now) => ({ ...now, ...of, open: true, date, asked: now.asked + 1 })), []);
  const changeDay = useCallback((part: Partial<{ open: boolean; date: string; ward: string; skill: string }>) => setDay((now) => ({ ...now, ...part })), []);
  /** Marks a person in the roster and brings them into view; whoever is filtered out comes back. */
  const showPerson = useCallback((id: string) => { pickWard(''); setSkill(''); setWords(''); setPerson((now) => ({ id, at: now.at + 1 })); }, []);
  const markPerson = useCallback((id: string | null) => setPerson((now) => ({ ...now, id })), []);

  return {
    // A ward or a day that is no longer planned falls back to what is there.
    ward: known(ward) ? ward : '', skill, words, dates, person, section,
    day: { ...day, date: dates.includes(day.date) ? day.date : dates[0] ?? '', ward: known(day.ward) ? day.ward : wards?.[0]?.id ?? '' },
    setWard, setSkill, setWords, setSection, showDay, changeDay, showPerson, markPerson,
  };
}

export type DeskState = ReturnType<typeof useDesk>;
