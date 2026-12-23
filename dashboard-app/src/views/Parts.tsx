import { useId, useState, type ReactNode } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import type { Account, Data, Part } from '../data/useAccount';
import { countStates, stateOf } from '../domain/runs';
import { toolOf, TOOLS } from '../domain/tools';
import type { Counts } from '../api/types';
import type { Translator } from '../i18n';

/** The head of a section. The keyboard goes here when the section is opened. */
export function Head({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return <header className="head"><h2 className="big" data-title tabIndex={-1}>{title}</h2>{children && <p>{children}</p>}</header>;
}

/** Shows a part of the data once it is there, or says why it is not. */
export function Loaded<Name extends Part>({ t, account, part, children }: { t: Translator; account: Account; part: Name; children: (value: Data[Name]) => ReactNode }) {
  const [trying, setTrying] = useState(false);
  const value = account.data[part];
  if (value !== undefined) return <>{children(value as Data[Name])}</>;
  if (!account.failed[part]) return <p className="none is-loading">{t('page.loading')}</p>;
  const again = async () => { setTrying(true); await account.reload([part]); setTrying(false); };
  return <p className="none">{t('page.not_loaded')} <button type="button" className="plain" disabled={trying} onClick={again}>{t('page.retry')}</button></p>;
}

export const stateName = (t: Translator, status: string | null | undefined) => t.maybe(`state.${stateOf(status)}`, status || t('page.nothing'));
export const roleName = (t: Translator, role: string | null | undefined) => t.maybe(`role.${role}`, role || t('page.nothing'));

/** A state as a mark and a word: red only for what went wrong, gold for what is still under way. */
export const State = ({ t, status }: { t: Translator; status: string | null | undefined }) => <span className={`state is-${stateOf(status)}`}><i aria-hidden="true" />{stateName(t, status)}</span>;

/** An instant as "3 hours ago"; the exact time on hover and for whoever asks the page. */
export const When = ({ t, at }: { t: Translator; at: string | null | undefined }) => <time dateTime={at ?? undefined} title={t.dateTime(at)}>{t.ago(at)}</time>;

/** An instant with its date and time, for lists in which the exact time counts; how long ago on hover. */
export const Exactly = ({ t, at }: { t: Translator; at: string | null | undefined }) => <time dateTime={at ?? undefined} title={t.ago(at)}>{t.dateTime(at)}</time>;

/** The name of a tool, leading to it. */
export function ToolLink({ t, module }: { t: Translator; module: string }) {
  const tool = TOOLS.find((one) => one.id === toolOf(module));
  return tool ? <a className="quiet" href={tool.href}>{t.tool(module)}</a> : <>{t.tool(module)}</>;
}

/** Counts of states as one bar and its figures. */
export function States({ t, counts, none }: { t: Translator; counts: Counts; none: string }) {
  const states = countStates(counts).filter(([, count]) => count > 0);
  const total = states.reduce((sum, [, count]) => sum + count, 0);
  if (!total) return <p className="none">{none}</p>;
  return (
    <div className="states">
      <div className="states-bar" aria-hidden="true">{states.map(([state, count]) => <i key={state} className={`is-${state}`} style={{ flexGrow: count }} />)}</div>
      <dl>{states.map(([state, count]) => <div key={state}><dt><State t={t} status={state} /></dt><dd>{t.number(count)}</dd></div>)}</dl>
    </div>
  );
}

/** A list of facts: what it is, and what it says. */
export function Facts({ rows }: { rows: Array<[label: string, value: ReactNode]> }) {
  return <dl className="facts">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

/** Copies a text and says so on the button for a moment. */
export function CopyButton({ text, label, done, onFail, className = 'btn dark' }: { text: string; label: string; done: string; onFail: () => void; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1600); } catch { onFail(); }
  };
  return <button type="button" className={className} onClick={copy}>{copied ? <Check size={18} /> : <Copy size={18} />}<span role="status">{copied ? done : label}</span></button>;
}

/** A password field whose text can be shown. */
export function Secret({ t, label, note, value, onChange, own, wrong }: { t: Translator; label: string; note?: string; value: string; onChange: (value: string) => void; own: 'current-password' | 'new-password'; wrong?: string }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  const name = t(shown ? 'security.hide' : 'security.show');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="secret">
        <input id={id} type={shown ? 'text' : 'password'} autoComplete={own} minLength={8} required value={value} aria-invalid={!!wrong || undefined} aria-describedby={note || wrong ? `${id}-note` : undefined} onChange={(event) => onChange(event.target.value)} />
        <button type="button" className="square" aria-label={name} title={name} onClick={() => setShown(!shown)}>{shown ? <EyeOff size={19} /> : <Eye size={19} />}</button>
      </span>
      {(wrong || note) && <small id={`${id}-note`} className={`note ${wrong ? 'is-wrong' : ''}`}>{wrong || note}</small>}
    </div>
  );
}
