import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useWindow } from '../../../app-shared/look/ui';
import type { Loading, Notice } from '../data/useLoading';
import { isProven } from '../domain/load';
import type { TextKey, Translator } from '../i18n';

/** The goods in one line, and whether the plan is saved. */
export const facts = (t: Translator, f: Pick<Loading, 'ticked' | 'saved' | 'dirty'>) => [
  t.count('item', f.ticked.lines), t.count('stop', f.ticked.stops), `${t.number(f.ticked.kg, 0, f.ticked.kg < 100 ? 1 : 0)} kg`, `${t.number(f.ticked.m3, 0, 1)} m³`,
  !f.saved ? t('page.not_saved') : t(f.dirty ? 'page.saved_changed' : 'page.saved', { number: t.number(f.saved.versionNumber) }),
].join(' · ');

/** What the line beside the button says: a run at work first, then what keeps one from starting, then the load. */
export function runLine(t: Translator, f: Pick<Loading, 'work' | 'ticked' | 'solved' | 'outdated' | 'stopped' | 'plan'>): { text: string; tone: 'work' | 'wrong' | 'plain' } {
  if (f.work) return { text: f.work.stage === 'optimizing' ? t('run.optimizing', { share: t.percent(f.work.percent) }) : t(f.work.stage === 'waiting' ? 'run.waiting' : 'run.stopping'), tone: 'work' };
  if (!f.ticked.lines) return { text: t('run.no_goods'), tone: 'wrong' };
  if (f.stopped) return { text: t('run.stopped'), tone: 'plain' };
  if (f.outdated) return { text: t('run.changed'), tone: 'plain' };
  if (f.solved?.result.edited) return { text: t('run.by_hand'), tone: 'plain' };
  if (f.solved) return { text: t('run.tried', { count: t.number(f.solved.result.search.loads_tried), seconds: t.number(f.solved.result.search.seconds, 0, 1) }), tone: 'plain' };
  return { text: t('run.ready', { seconds: t.number(f.plan!.settings.time_limit_seconds) }), tone: 'plain' };
}

/** The button, how the run stands, and what else can be done with the plan. */
export function RunRow({ t, f, onGoods, onSaveAs, onStartOver }: { t: Translator; f: Loading; onGoods: () => void; onSaveAs: () => void; onStartOver: () => void }) {
  const line = runLine(t, f);
  const off = f.busy || f.saving || f.opening;
  const percent = f.work?.percent ?? 0;
  return (
    <div className="run">
      <button type="button" className="btn dark" disabled={off || !f.ticked.lines} onClick={() => { void f.run(); }}>{t(f.solved ? 'page.run_again' : 'page.run')}</button>
      {f.busy && <button type="button" className="btn line" disabled={f.work?.stage === 'stopping'} onClick={() => { void f.cancelRun(); }}>{t('page.cancel_run')}</button>}
      <p role="status" className={`is-${line.tone}`}>{line.text}</p>
      <span className="run-more">
        <button type="button" className="plain" disabled={off} onClick={onGoods}>{t('page.edit_goods')}</button>
        <button type="button" className="plain" disabled={off || (f.saved !== null && !f.dirty)} aria-busy={f.saving} onClick={() => { if (f.saved) void f.save(null); else onSaveAs(); }}>{t(f.saving ? 'page.saving' : 'page.save')}</button>
        {f.saved && <button type="button" className="plain" disabled={off} onClick={onSaveAs}>{t('page.save_as')}</button>}
        {f.canExport && <button type="button" className="plain" disabled={off || f.exporting} aria-busy={f.exporting} onClick={() => { void f.exportPlan(); }}>{t(f.exporting ? 'page.exporting' : 'page.export')}</button>}
        <button type="button" className="plain" disabled={f.saving || f.opening} onClick={onStartOver}>{t('page.start_over')}</button>
      </span>
      {f.work && <div className={`run-line ${f.work.stage === 'waiting' ? 'is-waiting' : ''}`} role="progressbar" aria-label={line.text} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}><i style={{ width: `${percent}%` }} /></div>}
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
/** What stays behind, and why. Where one container was to be filled, that is as it should be. */
export function LeftOver({ t, f, onShow }: { t: Translator; f: Loading; onShow: () => void }) {
  const [all, setAll] = useState(false);
  if (!f.solved || f.busy || f.outdated || f.moving.on || !f.solved.result.left_over.length) return null;
  const { result, plan } = f.solved;
  const units = result.left_over.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <div className={`callout ${plan.settings.goal === 'fewest' ? 'is-wrong' : ''}`}>
      <p><strong>{units === 1 ? t('left.one') : t('left.many', { count: t.number(units) })}</strong></p>
      <ul className="found">
        {(all ? result.left_over : result.left_over.slice(0, FEW)).map((line) => {
          const item = f.items.get(line.item_id);
          return <li key={line.item_id}><span><b>{item?.sku ?? line.item_id}</b> {item?.name} · {t.count('unit', line.quantity)} · {t(`left.${line.reason}` as TextKey)}</span></li>;
        })}
      </ul>
      <p className="acts">
        {result.left_over.length > FEW && <button type="button" className="plain" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('left.fewer') : t('left.more', { count: t.number(result.left_over.length) })}</button>}
        <button type="button" className="plain" onClick={onShow}>{t('left.show')}</button>
      </p>
    </div>
  );
}

/** The whole plan in large figures. */
export function Totals({ t, f }: { t: Translator; f: Loading }) {
  if (!f.result || !f.solved) return null;
  const { summary } = f.result;
  const { container } = f.solved.plan;
  const missed = summary.units_loaded < summary.units_total;
  return (
    <dl className="totals" aria-label={t('total.title')}>
      <div><dt>{t(container.kind === 'container' ? 'total.containers' : 'total.vehicles')}</dt><dd>{t.number(summary.containers)}<small>{isProven(f.result) ? t('total.fewest') : t('total.at_least', { count: t.number(summary.fewest_possible) })}</small></dd></div>
      <div><dt>{t('total.units')}</dt><dd className={missed && f.solved.plan.settings.goal === 'fewest' ? 'is-wrong' : undefined}>{t.number(summary.units_loaded)}<small>{t('total.of', { total: t.number(summary.units_total) })}</small></dd></div>
      <div><dt>{t('total.volume')}</dt><dd>{t.percent(summary.volume_pct, 1)}<small>{t.number(summary.volume_m3, 1, 1)} m³</small></dd></div>
      <div><dt>{t('total.payload')}</dt><dd>{t.percent(summary.weight_pct, 1)}<small>{t.number(summary.weight_kg)} kg</small></dd></div>
    </dl>
  );
}

/** Asks for the name a plan is saved under. */
export function SaveWindow({ t, f, onClose }: { t: Translator; f: Loading; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  const [name, setName] = useState(() => (f.saved ? t('page.copy_name', { name: f.saved.name }) : f.plan?.name ?? '').slice(0, 120));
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
