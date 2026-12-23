// Everything the dashboard shows, and when it is asked for again.
import { useCallback, useEffect, useRef, useState } from 'react';
import { requests } from '../api/client';
import type { AdminOverview, AdminPerson, ApiKey, Artifact, AuditEvent, Invite, Notices, Overview, Person, Run, Statistics } from '../api/types';
import { isPrivileged } from '../domain/people';
import { deviceZone } from '../domain/time';
import { TOOLS, type Tool } from '../domain/tools';

export interface Data {
  me: Person;
  overview: Overview;
  runs: Run[];
  artifacts: Artifact[];
  notices: Notices;
  keys: ApiKey[];
  statistics: Statistics;
  adminOverview: AdminOverview;
  people: AdminPerson[];
  invites: Invite[];
  allRuns: Run[];
  audit: AuditEvent[];
}
export type Part = keyof Data;

const LOAD: { [Name in Part]: () => Promise<Data[Name]> } = {
  me: requests.me,
  overview: () => requests.overview(deviceZone()),
  runs: requests.runs,
  artifacts: requests.artifacts,
  notices: requests.notices,
  keys: requests.keys,
  statistics: requests.statistics,
  adminOverview: requests.admin.overview,
  people: requests.admin.people,
  invites: requests.admin.invites,
  allRuns: requests.admin.runs,
  audit: requests.admin.audit,
};
const OWN: Part[] = ['me', 'overview', 'runs', 'artifacts', 'notices', 'keys', 'statistics'];
const ADMIN: Part[] = ['adminOverview', 'people', 'invites', 'allRuns', 'audit'];
const partsFor = (role: string | undefined) => (isPrivileged(role) ? [...OWN, ...ADMIN] : OWN);

const CHANGED = 'operartis_dashboard_data_changed';
const signedIn = () => (window as unknown as { OperartisAuth?: { getUser: () => Person | null } }).OperartisAuth?.getUser() ?? null;

export interface Account {
  data: Partial<Data>;
  /** Parts that could not be loaded and have nothing to show. */
  failed: Partial<Record<Part, true>>;
  /** The tools that are switched on. */
  tools: Tool[];
  busy: boolean;
  /** Asks for parts again. What is on the page stays until all have come. Gives back the first error. */
  reload: (parts?: Part[]) => Promise<unknown>;
  put: <Name extends Part>(part: Name, value: Data[Name]) => void;
}

/** `onError` hears once when something could not be loaded the first time. */
export function useAccount(onError: (error: unknown) => void): Account {
  const [data, setData] = useState<Partial<Data>>({});
  const [failed, setFailed] = useState<Account['failed']>({});
  const [tools, setTools] = useState<Tool[]>(() => TOOLS.filter((tool) => !tool.health));
  const [busy, setBusy] = useState(false);
  /** Whose data this is; an answer that comes after somebody else signed in is thrown away. */
  const whose = useRef<string | null>(null);
  const role = useRef<string | undefined>(undefined);
  const tell = useRef(onError);
  tell.current = onError;

  const put = useCallback(<Name extends Part>(part: Name, value: Data[Name]) => setData((before) => ({ ...before, [part]: value })), []);

  const reload = useCallback(async (parts: Part[] = partsFor(role.current)) => {
    const person = whose.current;
    const answers = await Promise.allSettled(parts.map((part) => LOAD[part]() as Promise<unknown>));
    if (whose.current !== person) return null;
    const came = parts.flatMap((part, index) => { const answer = answers[index]; return answer.status === 'fulfilled' ? [[part, answer.value] as const] : []; });
    setData((before) => ({ ...before, ...Object.fromEntries(came) }));
    setFailed((before) => { const left = { ...before }; for (const [part] of came) delete left[part]; return left; });
    return answers.find((answer): answer is PromiseRejectedResult => answer.status === 'rejected')?.reason ?? null;
  }, []);

  /** The first time every part appears as soon as it is there. */
  const begin = useCallback((parts: Part[]) => {
    const person = whose.current;
    let told = false;
    const jobs = parts.map((part) => (LOAD[part]() as Promise<Data[Part]>).then(
      (value) => { if (whose.current === person) put(part, value); },
      (error) => {
        if (whose.current !== person) return;
        setFailed((before) => ({ ...before, [part]: true }));
        if (!told) { told = true; tell.current(error); }
      },
    ));
    setBusy(true);
    void Promise.all(jobs).then(() => { if (whose.current === person) setBusy(false); });
  }, [put]);

  useEffect(() => {
    const start = (person: Person | null | undefined) => {
      if (!person?.email) { stop(); return; }
      if (whose.current === person.email) return;
      whose.current = person.email;
      role.current = person.role;
      setData({ me: person });
      setFailed({});
      begin(partsFor(person.role));
      for (const tool of TOOLS) if (tool.health) void requests.isOpen(tool.health).then((open) => { if (open) setTools((now) => TOOLS.filter((one) => one === tool || now.includes(one))); });
    };
    const stop = () => { whose.current = null; role.current = undefined; setData({}); setFailed({}); setBusy(false); };
    const onUser = (event: Event) => start((event as CustomEvent<{ user?: Person | null }>).detail?.user);

    let later = 0;
    const soon = () => { window.clearTimeout(later); later = window.setTimeout(() => { if (whose.current) void reload(); }, 1500); };
    const onStorage = (event: StorageEvent) => { if (event.key === CHANGED) soon(); };
    const poll = window.setInterval(() => { if (whose.current) void reload(['notices']); }, 60_000);

    const events: Array<[string, (event: Event) => void]> = [
      ['operartis:authenticated', onUser], ['operartis:auth-state', onUser], ['operartis:logged-out', stop], ['operartis:dashboard-data-changed', soon],
    ];
    for (const [name, listener] of events) window.addEventListener(name, listener);
    window.addEventListener('storage', onStorage);
    const person = signedIn();
    if (person) start(person);
    return () => {
      for (const [name, listener] of events) window.removeEventListener(name, listener);
      window.removeEventListener('storage', onStorage);
      window.clearTimeout(later);
      window.clearInterval(poll);
    };
  }, [begin, reload]);

  // Somebody was made an admin, or no longer is one, while the page was open.
  const now = data.me?.role;
  useEffect(() => {
    if (!now || now === role.current) return;
    const before = isPrivileged(role.current);
    role.current = now;
    if (isPrivileged(now) && !before) begin(ADMIN);
  }, [now, begin]);

  return { data, failed, tools, busy, reload, put };
}
