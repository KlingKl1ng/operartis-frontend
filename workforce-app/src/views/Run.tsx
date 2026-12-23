import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useWindow } from '../../../app-shared/look/ui';
import type { Section } from '../data/useDesk';
import type { Notice, RosterState } from '../data/useRoster';
import { addDays } from '../domain/roster';
import type { Issue } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** The input in one line: its period, its shifts, and whether it is saved. */
export function facts(t: Translator, f: Pick<RosterState, 'effective' | 'saved' | 'dirty'>): string {
  const { effective, saved } = f;
  if (!effective) return '';
  return [
    t('page.period', { from: t.day(effective.start_date), to: t.day(addDays(effective.start_date, effective.days - 1)) }),
    t.count('shift', effective.shifts.length),
    saved ? t(f.dirty ? 'page.saved_changed' : 'page.saved', { number: t.number(saved.versionNumber) }) : t('page.not_saved'),
  ].join(' · ');
}

/** What the line beside the button says: work under way first, then what keeps one from starting, then the roster. */
export function runLine(t: Translator, f: Pick<RosterState, 'run' | 'checking' | 'check' | 'roster' | 'outdated' | 'stopped'>): { text: string; tone: 'work' | 'wrong' | 'plain' } {
  if (f.run) {
    const { job, repair, stopping } = f.run;
    if (stopping) return { text: t('run.stopping'), tone: 'work' };
    if (!job || job.status === 'queued') {
      // The server counts the run itself: 1 is the next to start.
      const ahead = (job?.position ?? 0) - 1;
      return { text: ahead > 0 ? t(ahead === 1 ? 'run.ahead_one' : 'run.ahead_many', { count: t.number(ahead) }) : t('run.waiting'), tone: 'work' };
    }
    return { text: t(repair ? 'run.repairing' : 'run.planning', { share: t.percent(job.progress) }), tone: 'work' };
  }
  if (f.checking) return { text: t('run.checking_roster'), tone: 'work' };
  if (!f.check) return { text: t('run.checking'), tone: 'work' };
  if (!f.check.valid) return { text: f.check.errors.length === 1 ? t('run.fix_one') : t('run.fix_many', { count: t.number(f.check.errors.length) }), tone: 'wrong' };
  if (f.stopped) return { text: t('run.stopped'), tone: 'plain' };
  if (f.outdated) return { text: t('run.changed'), tone: 'plain' };
  if (!f.roster) return { text: t('run.ready'), tone: 'plain' };
  const { verification, assignments } = f.roster.result;
  const missing = verification.missing_staff;
  const broken = verification.breaches.length;
  return {
    text: [
      !missing ? t('run.done') : missing === 1 ? t('run.done_short_one') : t('run.done_short_many', { count: t.number(missing) }),
      broken ? t(broken === 1 ? 'run.broken_one' : 'run.broken_many', { count: t.number(broken) }) : t('run.legal', { shifts: t.count('shift', assignments.length) }),
    ].join(' '),
    tone: broken ? 'wrong' : 'plain',
  };
}

/** The button, how the run stands, and what else can be done with the input and its roster. */
export function RunRow({ t, f, onSaveAs, onStartOver }: { t: Translator; f: RosterState; onSaveAs: () => void; onStartOver: () => void }) {
  const line = runLine(t, f);
  const off = f.busy || f.saving || f.opening;
  const percent = f.run?.job && f.run.job.status !== 'queued' ? f.run.job.progress : null;
  const nothingNew = f.saved !== null && !f.dirty && !f.rosterUnsaved;
  return (
    <div className="run">
      <button type="button" className="btn dark" disabled={off || !f.check?.valid} onClick={() => { void f.start(); }}>{t(f.roster || f.outdated ? 'page.run_again' : 'page.run')}</button>
      {f.busy && <button type="button" className="btn line" disabled={!f.run?.jobId || f.run.stopping} onClick={f.stop}>{t('page.stop')}</button>}
      <p role="status" className={`is-${line.tone}`}>{line.text}</p>
      <span className="run-more">
        <button type="button" className="plain" disabled={off || nothingNew} aria-busy={f.saving} onClick={() => { if (f.saved) void f.save(null); else onSaveAs(); }}>{t(f.saving ? 'page.saving' : f.saved && !f.dirty && f.rosterUnsaved ? 'page.save_roster' : 'page.save')}</button>
        {f.saved && <button type="button" className="plain" disabled={off} onClick={onSaveAs}>{t('page.save_as')}</button>}
        {f.roster && (['xlsx', 'json'] as const).map((format) => (
          <button key={format} type="button" className="plain" disabled={off || f.checking || f.exporting !== null} aria-busy={f.exporting === format} onClick={() => { void f.exportRoster(format); }}>{t(`page.export_${format}` as TextKey)}</button>
        ))}
        <button type="button" className="plain" disabled={f.saving || f.opening} onClick={onStartOver}>{t('page.start_over')}</button>
      </span>
      {f.run && <div className={`run-line ${percent === null ? 'is-waiting' : ''}`} role="progressbar" aria-label={line.text} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined}><i style={{ width: `${percent ?? 0}%` }} /></div>}
    </div>
  );
}

/** Something the page has to say without stopping the user. */
export function Told({ t, notice, onClose }: { t: Translator; notice: Notice; onClose: () => void }) {
  return (
    <div className={`callout told ${notice.wrong ? 'is-wrong' : ''}`} role="status">
      <div><p><strong>{notice.title}</strong></p>{notice.text && <p>{notice.text}</p>}</div>
      <button type="button" className="square" aria-label={t('page.close')} title={t('page.close')} onClick={onClose}><X size={18} /></button>
    </div>
  );
}

const FEW = 4;
/** A list that begins with its first few lines. */
export function Lines<T>({ t, items, few = FEW, draw }: { t: Translator; items: T[]; few?: number; draw: (item: T, index: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="found">{(all ? items : items.slice(0, few)).map(draw)}</ul>
      {items.length > few && <button type="button" className="plain" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('callout.fewer') : t('callout.more', { count: t.number(items.length) })}</button>}
    </>
  );
}

/** What stands between the input and a roster one can use: errors, notes, rules broken by hand. */
export function Callouts({ t, f, onSection }: { t: Translator; f: Pick<RosterState, 'check' | 'roster' | 'busy' | 'checking'>; onSection: (section: Section) => void }) {
  const errors = f.check?.errors ?? [];
  const warnings = f.check?.warnings ?? [];
  const broken = f.roster?.result.verification.breaches.length ?? 0;
  const line = (issue: Issue, index: number) => {
    const name = t.maybe(`issue.${issue.code}`, '');
    return <li key={`${issue.code}-${index}`}><span>{name && <><b>{name}.</b> </>}{t.issue(issue)}</span></li>;
  };
  return (
    <>
      {errors.length > 0 && <div className="callout is-wrong" role="alert"><p><strong>{t(errors.length === 1 ? 'callout.error_one' : 'callout.error_many', { count: t.number(errors.length) })}</strong></p><Lines t={t} items={errors} draw={line} /></div>}
      {broken > 0 && !f.busy && !f.checking && (
        <div className="callout is-wrong">
          <p><strong>{t(broken === 1 ? 'callout.broken_one' : 'callout.broken_many', { count: t.number(broken) })}</strong></p>
          <p><button type="button" className="plain" onClick={() => onSection('rules')}>{t('callout.see_rules')}</button></p>
        </div>
      )}
      {warnings.length > 0 && <div className="callout"><p><strong>{t(warnings.length === 1 ? 'callout.note_one' : 'callout.note_many', { count: t.number(warnings.length) })}</strong></p><Lines t={t} items={warnings} few={2} draw={line} /></div>}
    </>
  );
}

/** Asks for the name an input is saved under. */
export function SaveWindow({ t, f, onClose }: { t: Translator; f: RosterState; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  const [name, setName] = useState(() => (f.saved ? t('page.copy_name', { name: f.saved.name }) : f.scenario?.name ?? '').slice(0, 120));
  return createPortal(
    <div className="layer is-middle">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className="ask-box" role="dialog" aria-modal="true" aria-label={t('page.save_title')}>
        <h2 className="big">{t('page.save_title')}</h2>
        <form onSubmit={async (event) => { event.preventDefault(); if (name.trim() && !f.saving && await f.save(name.trim())) onClose(); }}>
          <p>{t('page.save_hint')} {t(f.roster ? 'page.save_with_roster' : 'page.save_without_roster')}</p>
          <label className="field"><span>{t('page.save_name')}</span><input data-first value={name} maxLength={120} disabled={f.saving} onFocus={(event) => event.target.select()} onChange={(event) => setName(event.target.value)} /></label>
          <div className="acts save-acts"><button type="submit" className="btn dark" disabled={f.saving || !name.trim()}>{t(f.saving ? 'page.saving' : 'page.save')}</button><button type="button" className="btn line" disabled={f.saving} onClick={onClose}>{t('page.cancel')}</button></div>
        </form>
      </section>
    </div>, document.body);
}
