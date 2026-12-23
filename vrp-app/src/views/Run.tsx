import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownToLine, X } from 'lucide-react';
import { Sentence } from '../../../app-shared/look/Sentence';
import { Word } from '../../../app-shared/look/Word';
import { Drawer, useWindow } from '../../../app-shared/look/ui';
import type { ExportFormat } from '../api/routing';
import type { Notice, Routing } from '../data/useRouting';
import type { Issue } from '../domain/issues';
import type { DataKind } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** The tables open at a kind of row, or at one row. */
export type OpenTables = (kind: DataKind, row?: string) => void;

/** The plan in one sentence. The name opens the data, every number the table behind it. */
export function RunSentence({ t, f, onData, onTables }: { t: Translator; f: Routing; onData: () => void; onTables: OpenTables }) {
  if (!f.scenario) return null;
  const word = (kind: DataKind, text: string) => <Word title={t('page.change_table', { table: t(`tables.${kind}` as TextKey) })} disabled={f.busy} onClick={() => onTables(kind)}>{text}</Word>;
  const customers = f.planned.length;
  const parts: Record<string, ReactNode> = {
    name: <Word file title={`${t('page.change_data')}: ${f.filename ?? ''}`} disabled={f.busy} onClick={onData}>{f.saved?.name ?? f.scenario.name}</Word>,
    vehicles: word('vehicles', t.count('vehicle', f.vehicles.length)),
    depots: word('depots', t.count('depot', f.depots.length)),
    customers: word('customers', customers === 1 ? t('page.to_customer') : t.count('customer', customers)),
  };
  return <Sentence text={t('page.say')} parts={parts} />;
}

/** The scenario in one line: its day, and whether it is saved. */
export const facts = (t: Translator, f: Routing) => [
  f.scenario ? t.date(f.scenario.planning_date) : '',
  !f.saved ? t('page.not_saved') : t(f.dirty ? 'page.saved_changed' : 'page.saved', { number: t.number(f.saved.versionNumber) }),
].filter(Boolean).join(' · ');

const errorsOf = (f: Pick<Routing, 'check'>) => (f.check && !f.check.valid ? f.check.errors.length : 0);

/** What the line beside the button says: a run at work first, then what keeps one from starting, then the plan. */
export function runLine(t: Translator, f: Pick<Routing, 'work' | 'check' | 'solution' | 'solvedAt' | 'outdated' | 'cancelled'>): { text: string; tone: 'work' | 'wrong' | 'plain' } {
  if (f.work) return { text: t(`run.${f.work.stage}` as TextKey), tone: 'work' };
  const errors = errorsOf(f);
  if (errors) return { text: errors === 1 ? t('run.fix_first_one') : t('run.fix_first_many', { count: t.number(errors) }), tone: 'wrong' };
  if (f.solution) return f.solution.verification.passed ? { text: f.solvedAt ? t('run.planned', { time: t.dateTime(f.solvedAt) }) : '', tone: 'plain' } : { text: t('run.not_verified'), tone: 'wrong' };
  if (f.cancelled) return { text: t('run.cancelled'), tone: 'plain' };
  return { text: t(f.outdated ? 'run.changed' : 'run.ready'), tone: 'plain' };
}

/** The button, how the run stands, and what else can be done with the scenario. */
export function RunRow({ t, f, onTables, onSaveAs, onExport, onStartOver }: { t: Translator; f: Routing; onTables: OpenTables; onSaveAs: () => void; onExport: () => void; onStartOver: () => void }) {
  const line = runLine(t, f);
  const off = f.busy || f.saving || f.opening;
  const percent = f.work?.percent ?? 0;
  return (
    <div className="run">
      <button type="button" className="btn dark" disabled={off} onClick={() => { void f.run(); }}>{t(f.solution || f.outdated ? 'page.run_again' : 'page.run')}</button>
      {f.busy && <button type="button" className="btn line" disabled={f.work?.stage === 'cancelling'} onClick={() => { void f.cancelRun(); }}>{t('page.cancel_run')}</button>}
      <p role="status" className={`is-${line.tone}`}>{line.text}</p>
      <span className="run-more">
        <button type="button" className="plain" disabled={off} onClick={() => onTables('customers')}>{t('page.input_data')}</button>
        <button type="button" className="plain" disabled={off || (f.saved !== null && !f.dirty)} aria-busy={f.saving} onClick={() => { if (f.saved) void f.save(null); else onSaveAs(); }}>{t(f.saving ? 'page.saving' : 'page.save')}</button>
        {f.saved && <button type="button" className="plain" disabled={off} onClick={onSaveAs}>{t('page.save_as')}</button>}
        {f.solution && f.planJob && <button type="button" className="plain" disabled={off} onClick={onExport}>{t('page.export')}</button>}
        <button type="button" className="plain" disabled={f.saving || f.opening} onClick={onStartOver}>{t('page.start_over')}</button>
      </span>
      {f.work && <div className={`run-line ${f.work.stage === 'queued' ? 'is-waiting' : ''}`} role="progressbar" aria-label={line.text} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ width: `${percent}%` }} /></div>}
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
function Lines<T>({ t, items, draw }: { t: Translator; items: T[]; draw: (item: T, index: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="found">{(all ? items : items.slice(0, FEW)).map(draw)}</ul>
      {items.length > FEW && <button type="button" className="plain" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('callout.fewer') : t('callout.more', { count: t.number(items.length) })}</button>}
    </>
  );
}

/** What stands between the data and a plan one can use: errors, a plan that failed its check, customers on no route. */
export function Callouts({ t, f, onTables, onCustomer }: { t: Translator; f: Routing; onTables: OpenTables; onCustomer: (customer: string) => void }) {
  if (f.busy || !f.scenario) return null;
  const { scenario } = f;
  const errors = f.issues.filter((issue) => issue.tone === 'error');
  const warnings = f.issues.filter((issue) => issue.tone === 'warning');
  const unserved = f.solution?.unserved ?? [];
  const reason = (code: string) => { const key = `reason.${code}` as TextKey; const text = t(key); return text === key ? t('reason.unknown') : text; };
  const line = (issue: Issue) => (
    <li key={issue.id}><span>{t.message(issue.message)}</span>{issue.kind && issue.entity && <button type="button" className="plain" onClick={() => onTables(issue.kind!, issue.entity!)}>{t('callout.correct')}</button>}</li>
  );
  return (
    <>
      {errors.length > 0 && <div className="callout is-wrong" role="alert"><p><strong>{t(f.check?.valid === false ? 'callout.errors' : 'callout.failed')}</strong></p><Lines t={t} items={errors} draw={line} /></div>}
      {unserved.length > 0 && (
        <div className="callout is-wrong">
          <p><strong>{unserved.length === 1 ? t('callout.unserved_one') : t('callout.unserved_many', { count: t.number(unserved.length) })}</strong></p>
          <Lines t={t} items={unserved} draw={(item) => (
            <li key={item.customer_id}>
              <span><b>{scenario.customers.find((customer) => customer.id === item.customer_id)?.name ?? item.customer_id}</b> {reason(item.reason_code)}</span>
              <button type="button" className="plain" onClick={() => onCustomer(item.customer_id)}>{t('callout.show')}</button>
              <button type="button" className="plain" onClick={() => onTables('customers', item.customer_id)}>{t('list.in_table')}</button>
            </li>
          )} />
        </div>
      )}
      {warnings.length > 0 && <div className="callout"><p><strong>{t('callout.warnings')}</strong></p><Lines t={t} items={warnings} draw={line} /></div>}
    </>
  );
}

/** Asks for the name a scenario is saved under. */
export function SaveWindow({ t, f, onClose }: { t: Translator; f: Routing; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  const [name, setName] = useState(() => (f.saved ? t('page.copy_name', { name: f.saved.name }) : f.scenario?.name ?? '').slice(0, 120));
  return createPortal(
    <div className="layer is-middle">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className="ask-box" role="dialog" aria-modal="true" aria-label={t('page.save_title')}>
        <h2 className="big">{t('page.save_title')}</h2>
        <form onSubmit={async (event) => { event.preventDefault(); if (name.trim() && !f.saving && await f.save(name.trim())) onClose(); }}>
          <p>{t('page.save_hint')}</p>
          <label className="field"><span>{t('page.save_name')}</span><input data-first value={name} maxLength={120} disabled={f.saving} onFocus={(event) => event.target.select()} onChange={(event) => setName(event.target.value)} /></label>
          <div className="acts save-acts"><button type="submit" className="btn dark" disabled={f.saving || !name.trim()}>{t(f.saving ? 'page.saving' : 'page.save')}</button><button type="button" className="btn line" disabled={f.saving} onClick={onClose}>{t('page.cancel')}</button></div>
        </form>
      </section>
    </div>, document.body);
}

const FORMATS: ExportFormat[] = ['xlsx', 'json', 'geojson'];
/** The plan as a file. */
export function ExportWindow({ t, f, onClose }: { t: Translator; f: Routing; onClose: () => void }) {
  return (
    <Drawer title={t('export.title')} closeLabel={t('page.close')} onClose={onClose}>
      <p className="note">{t('export.text')}</p>
      <ul className="ways">
        {FORMATS.map((format) => (
          <li key={format}>
            <button type="button" disabled={f.exporting !== null} aria-busy={f.exporting === format} onClick={async () => { if (await f.exportPlan(format)) onClose(); }}>
              <span><strong>{t(`export.${format}` as TextKey)}</strong><small>{f.exporting === format ? t('export.working') : t(`export.${format}_hint` as TextKey)}</small></span><ArrowDownToLine size={20} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
