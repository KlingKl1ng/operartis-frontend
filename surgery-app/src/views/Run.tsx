import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useWindow } from '../../../app-shared/look/ui';
import type { Section } from '../data/useDesk';
import type { ExportFormat, Notice, PlanState } from '../data/usePlan';
import { addDays } from '../domain/plan';
import type { Issue } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** The input in one line: its period, the dates already given, the roster it follows, and whether it is saved. */
export function facts(t: Translator, f: Pick<PlanState, 'scenario' | 'saved' | 'dirty' | 'planUnsaved' | 'check'>): string {
  const { scenario, saved } = f;
  if (!scenario) return '';
  const given = scenario.cases.filter((item) => item.planned).length;
  const locked = scenario.cases.filter((item) => item.locked).length;
  return [
    t('page.period', { from: t.day(scenario.start_date), to: t.day(addDays(scenario.start_date, scenario.days - 1)) }),
    given > 0 && t(given === 1 ? 'page.given_one' : 'page.given_many', { count: t.number(given) }),
    locked > 0 && t('page.locked', { count: t.number(locked) }),
    scenario.roster && t('page.with_roster', { name: scenario.roster.name }),
    // A plan cannot be kept with an input that has errors, so the page does not ask for it then.
    saved ? t(f.dirty ? 'page.saved_changed' : f.planUnsaved && f.check?.valid !== false ? 'page.saved_plan' : 'page.saved', { number: t.number(saved.versionNumber) }) : t('page.not_saved'),
  ].filter(Boolean).join(' · ');
}

type RunState = Pick<PlanState, 'run' | 'publishing' | 'linking' | 'check' | 'checked' | 'settled' | 'planned' | 'outdated' | 'stopped' | 'seconds' | 'rows'>;
/** What the line beside the button says: work under way first, then what keeps one from starting, then the plan. */
export function runLine(t: Translator, f: RunState): { text: string; tone: 'work' | 'wrong' | 'plain' } {
  if (f.run) {
    const { job, stopping } = f.run;
    if (stopping) return { text: t('run.stopping'), tone: 'work' };
    if (!job || job.status === 'queued') {
      // The server counts the run itself: 1 is the next to start.
      const ahead = (job?.position ?? 0) - 1;
      return { text: ahead > 0 ? t(ahead === 1 ? 'run.ahead_one' : 'run.ahead_many', { count: t.number(ahead) }) : t('run.waiting'), tone: 'work' };
    }
    return { text: t('run.planning', { share: t.percent(job.progress) }), tone: 'work' };
  }
  if (f.publishing) return { text: t('run.marking'), tone: 'work' };
  if (f.linking) return { text: t('run.reading_roster'), tone: 'work' };
  if (!f.check) return { text: t('run.checking'), tone: 'work' };
  if (!f.check.valid) return { text: f.check.errors.length === 1 ? t('run.fix_one') : t('run.fix_many', { count: t.number(f.check.errors.length) }), tone: 'wrong' };
  if (f.stopped) return { text: t('run.stopped'), tone: 'plain' };
  if (!f.planned) return { text: !f.rows.length ? t('run.ready') : t(f.rows.length === 1 ? 'run.ready_given_one' : 'run.ready_given_many', { count: t.number(f.rows.length) }), tone: 'plain' };
  if (!f.checked) return { text: t('run.checking_plan'), tone: 'work' };
  const { findings, summary } = f.checked.verification;
  if (findings.length) return { text: t(findings.length === 1 ? 'run.broken_one' : 'run.broken_many', { count: t.number(findings.length) }), tone: 'wrong' };
  if (f.outdated) return { text: t('run.changed'), tone: 'plain' };
  return {
    text: [
      summary.waiting ? t('run.done_some', { count: t.number(summary.scheduled), all: t.number(summary.cases) }) : t('run.done_all'),
      t('run.legal'),
      f.seconds !== null && t('run.found', { seconds: t.number(f.seconds, 0, 1) }),
    ].filter(Boolean).join(' '),
    tone: 'plain',
  };
}

/** The button, how the run stands, and what else can be done with the input and its plan. */
export function RunRow({ t, f, onSaveAs, onStartOver, onDemand }: { t: Translator; f: PlanState; onSaveAs: () => void; onStartOver: () => void; onDemand: () => void }) {
  const line = runLine(t, f);
  const off = f.busy || f.saving || f.opening;
  const percent = f.run?.job && f.run.job.status !== 'queued' ? f.run.job.progress : null;
  // Without errors in the input, a plan that is not kept yet is worth saving too.
  const planToSave = f.planUnsaved && Boolean(f.check?.valid);
  const nothingNew = f.saved !== null && !f.dirty && !planToSave;
  const blocked = demandBlock(f);
  const files: Array<[ExportFormat, boolean]> = [['xlsx', f.settled], ['json', f.settled], ['input', Boolean(f.check?.valid)]];
  return (
    <div className="run">
      <button type="button" className="btn dark" disabled={off || !f.check?.valid} onClick={() => { void f.start(); }}>{t(f.planned ? 'page.run_again' : 'page.run')}</button>
      {f.run && <button type="button" className="btn line" disabled={!f.run.jobId || f.run.stopping} onClick={f.stop}>{t('page.stop')}</button>}
      <p role="status" className={`is-${line.tone}`}>{line.text}</p>
      <span className="run-more">
        <button type="button" className="plain" disabled={off || nothingNew} aria-busy={f.saving} onClick={() => { if (f.saved) void f.save(null); else onSaveAs(); }}>{t(f.saving ? 'page.saving' : f.saved && !f.dirty && planToSave ? 'page.save_plan' : 'page.save')}</button>
        {f.saved && <button type="button" className="plain" disabled={off} onClick={onSaveAs}>{t('page.save_as')}</button>}
        {files.map(([format, ready]) => (
          <button key={format} type="button" className="plain" disabled={off || !ready || f.exporting !== null} aria-busy={f.exporting === format} onClick={() => { void f.exportAs(format); }}>{t(`page.export_${format}` as TextKey)}</button>
        ))}
        {f.scenario?.roster && <button type="button" className="plain" disabled={off || blocked !== null} title={blocked ? t(blocked) : undefined} onClick={onDemand}>{t('page.demand')}</button>}
        <button type="button" className="plain" disabled={f.saving || f.opening || f.publishing || f.linking} onClick={onStartOver}>{t('page.start_over')}</button>
      </span>
      {f.run && <div className={`run-line ${percent === null ? 'is-waiting' : ''}`} role="progressbar" aria-label={line.text} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined}><i style={{ width: `${percent ?? 0}%` }} /></div>}
    </div>
  );
}

/** What keeps the demand for theatre staff from being worked out: it needs the team of one room and a plan for the input as it is. */
export function demandBlock(f: Pick<PlanState, 'scenario' | 'planned' | 'settled' | 'outdated'>): TextKey | null {
  if (!f.scenario?.roster?.team.length) return 'demand.needs_team';
  return !f.planned || !f.settled || f.outdated ? 'demand.needs_plan' : null;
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

/** What stands between the input and a plan one can use: errors, broken rules, dates patients have to be told, a newer roster, notes. */
export function Callouts({ t, f, onSection }: { t: Translator; f: Pick<PlanState, 'check' | 'checked' | 'planned' | 'settled' | 'busy' | 'newer' | 'useNewer' | 'publish'>; onSection: (section: Section) => void }) {
  const errors = f.check?.errors ?? [];
  const warnings = f.check?.warnings ?? [];
  const checked = f.planned ? f.checked : null;
  const broken = checked?.verification.findings.length ?? 0;
  const changed = checked?.changes.filter((item) => item.kind !== 'new').length ?? 0;
  const first = (checked?.changes.length ?? 0) - changed;
  const line = (issue: Issue, index: number) => {
    const name = t.maybe(`issue.${issue.code}`, '');
    return <li key={`${issue.code}-${index}`}><span>{name && <><b>{name}.</b> </>}{t.issue(issue)}</span></li>;
  };
  return (
    <>
      {errors.length > 0 && <div className="callout is-wrong" role="alert"><p><strong>{t(errors.length === 1 ? 'callout.error_one' : 'callout.error_many', { count: t.number(errors.length) })}</strong></p><Lines t={t} items={errors} draw={line} /></div>}
      {broken > 0 && !f.busy && (
        <div className="callout is-wrong">
          <p><strong>{t(broken === 1 ? 'callout.broken_one' : 'callout.broken_many', { count: t.number(broken) })}</strong></p>
          <p>{t('callout.broken_text')} <button type="button" className="plain" onClick={() => onSection('rules')}>{t('callout.see_rules')}</button></p>
        </div>
      )}
      {f.newer && !f.busy && (
        <div className="callout">
          <p>{t('callout.newer', { number: t.number(f.newer.version_number), date: t.dateTime(f.newer.saved_at) })}</p>
          <p><button type="button" className="plain" onClick={f.useNewer}>{t('callout.use_newer')}</button></p>
        </div>
      )}
      {changed + first > 0 && !f.busy && (
        <div className="callout is-gold">
          <p><strong>{[changed > 0 && t(changed === 1 ? 'callout.changed_one' : 'callout.changed_many', { count: t.number(changed) }), first > 0 && t(first === 1 ? 'callout.first_one' : 'callout.first_many', { count: t.number(first) })].filter(Boolean).join(' ')}</strong></p>
          <p>{t('callout.publish_hint')}</p>
          <p className="acts"><button type="button" className="btn line small" disabled={!f.settled} onClick={() => { void f.publish(); }}>{t('callout.publish')}</button><button type="button" className="plain" onClick={() => onSection('changes')}>{t('callout.see_changes')}</button></p>
        </div>
      )}
      {warnings.length > 0 && <div className="callout"><p><strong>{t(warnings.length === 1 ? 'callout.note_one' : 'callout.note_many', { count: t.number(warnings.length) })}</strong></p><Lines t={t} items={warnings} few={2} draw={line} /></div>}
    </>
  );
}

/** Asks for the name an input is saved under. */
export function SaveWindow({ t, f, onClose }: { t: Translator; f: PlanState; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  const [name, setName] = useState(() => (f.saved ? t('page.copy_name', { name: f.saved.name }) : f.scenario?.name ?? '').slice(0, 120));
  return createPortal(
    <div className="layer is-middle">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className="ask-box" role="dialog" aria-modal="true" aria-label={t('page.save_title')}>
        <h2 className="big">{t('page.save_title')}</h2>
        <form onSubmit={async (event) => { event.preventDefault(); if (name.trim() && !f.saving && await f.save(name.trim())) onClose(); }}>
          <p>{t('page.save_hint')} {t(f.planned && f.check?.valid ? 'page.save_with_plan' : 'page.save_without_plan')}</p>
          <label className="field"><span>{t('page.save_name')}</span><input data-first value={name} maxLength={120} disabled={f.saving} onFocus={(event) => event.target.select()} onChange={(event) => setName(event.target.value)} /></label>
          <div className="acts save-acts"><button type="submit" className="btn dark" disabled={f.saving || !name.trim()}>{t(f.saving ? 'page.saving' : 'page.save')}</button><button type="button" className="btn line" disabled={f.saving} onClick={onClose}>{t('page.cancel')}</button></div>
        </form>
      </section>
    </div>, document.body);
}
