import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Drawer, useWindow } from '../../../app-shared/look/ui';
import type { Notice, Optimizer } from '../data/useOptimizer';
import type { Translator } from '../i18n';
import { Runs } from './data/Runs';

/** What the line beside the button says: a run at work first, then what keeps one from starting, then how the last one ended. */
export function runLine(t: Translator, f: Pick<Optimizer, 'busy' | 'batch' | 'runningSkus' | 'chosen' | 'runTargets' | 'ended' | 'products' | 'product'>): { text: string; tone: 'work' | 'wrong' | 'plain' } {
  if (f.busy) {
    const { batch } = f;
    if (!batch) return { text: t('page.starting'), tone: 'work' };
    if (batch.status === 'cancel_requested') return { text: t('page.cancelling'), tone: 'work' };
    if (batch.status === 'queued') return { text: batch.position > 0 ? t('page.queued', { position: t.number(batch.position) }) : t('page.starting'), tone: 'work' };
    const total = batch.total || f.runningSkus.length;
    return { text: total > 1 ? t('page.at_work', { done: t.number(batch.completed), total: t.number(total) }) : t('page.searching'), tone: 'work' };
  }
  if (!f.chosen.length) return { text: t('page.select_first'), tone: 'wrong' };
  if (!f.runTargets.length) return { text: t('page.stock_first'), tone: 'wrong' };
  if (f.ended?.how === 'cancelled') return { text: t('page.cancelled'), tone: 'plain' };
  if (f.ended?.how === 'failed') return { text: t('page.run_failed', { failed: t.number(f.ended.failed), total: t.number(f.ended.total) }), tone: 'wrong' };
  const done = f.products.filter((product) => product.row).length;
  if (f.product ? f.products.some((product) => product.sku === f.product && product.row) : done) return f.product && f.products.length > 1 ? { text: '', tone: 'plain' } : { text: t('page.optimized', { done: t.number(done), total: t.number(f.products.length) }), tone: 'plain' };
  return { text: t('page.ready'), tone: 'plain' };
}

/** The button, how the run stands, and what else can be done with the input. */
export function RunRow({ t, f, whole, onParameters, onSaveAs, onUpdate, onStartOver }: {
  t: Translator; f: Optimizer;
  /** Beside the board, the actions for the whole input stand here as well; on a product's page only the closest ones. */
  whole: boolean;
  onParameters: () => void; onSaveAs: () => void; onUpdate: () => void; onStartOver: () => void;
}) {
  const line = runLine(t, f);
  const total = f.batch?.total || f.runningSkus.length || 1;
  const done = f.batch?.completed ?? 0;
  const share = f.busy ? Math.min(1, done / total) : 0;
  const ran = f.product ? f.products.some((product) => product.sku === f.product && product.row) : false;
  const name = f.product ? t(ran ? 'page.run_again' : 'page.run_product') : f.chosen.length ? t('page.run', { products: t.products(f.runTargets.length || f.chosen.length) }) : t('page.run_none');
  const hasResults = f.products.some((product) => product.row);
  const off = f.busy || f.saving || f.opening;
  return (
    <div className="run">
      <button type="button" className="btn dark" disabled={f.busy || !f.runTargets.length} onClick={() => { void f.run(); }}>{name}</button>
      {f.busy && <button type="button" className="btn line" disabled={!f.batch || f.batch.status === 'cancel_requested'} onClick={() => { void f.cancelRun(); }}>{t('page.cancel_run')}</button>}
      <p role="status" className={`is-${line.tone}`}>{line.text}</p>
      <span className="run-more">
        <button type="button" className="plain" disabled={f.busy} onClick={onParameters}>{t('page.input_data')}</button>
        <button type="button" className="plain" disabled={off || (f.saved !== null && !f.dirty)} aria-busy={f.saving} onClick={() => { if (f.saved) void f.saveInput(null); else onSaveAs(); }}>{t(f.saving ? 'page.saving' : 'page.save')}</button>
        {whole && f.saved && <button type="button" className="plain" disabled={off} onClick={onSaveAs}>{t('page.save_as')}</button>}
        {whole && f.saved && <button type="button" className="plain" disabled={off} onClick={onUpdate}>{t('page.update_forecast')}</button>}
        {whole && hasResults && <button type="button" className="plain" disabled={off || f.exporting} aria-busy={f.exporting} onClick={() => { void f.report(); }}>{t('page.report')}</button>}
        {whole && <button type="button" className="plain" disabled={off} onClick={onStartOver}>{t('page.start_over')}</button>}
      </span>
      {f.busy && <div className={`run-line ${share ? '' : 'is-waiting'}`} role="progressbar" aria-label={line.text} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ width: `${share * 100}%` }} /></div>}
    </div>
  );
}

/** Something the page has to say without stopping the user. */
export function Told({ t, notice, onClose }: { t: Translator; notice: Notice; onClose: () => void }) {
  return (
    <div className="callout told" role="status">
      <div><p><strong>{notice.title}</strong></p>{notice.text && <p>{notice.text}</p>}</div>
      <button type="button" className="square" aria-label={t('page.close')} title={t('page.close')} onClick={onClose}><X size={18} /></button>
    </div>
  );
}

/** What stands between the input and a result one can use: no stock, results that no longer fit, a newer forecast. */
export function Callouts({ t, f, onParameters }: { t: Translator; f: Optimizer; onParameters: () => void }) {
  if (f.busy) return null;
  const missing = f.product ? (f.paramsFor(f.product).initialStock == null ? 1 : 0) : f.missingStock;
  const outdated = f.outdated.length;
  return (
    <>
      {missing > 0 && (
        <div className="callout is-wrong">
          <p><strong>{missing === 1 ? t('page.no_stock_one') : t('page.no_stock_many', { count: t.number(missing) })}</strong> {t('page.no_stock_text')}</p>
          <div className="acts"><button type="button" className="btn line small" onClick={onParameters}>{t('page.enter_stock')}</button></div>
        </div>
      )}
      {outdated > 0 && (
        <div className="callout">
          <p><strong>{f.product ? t('page.outdated_product') : outdated === 1 ? t('page.outdated_one') : t('page.outdated_many', { count: t.number(outdated) })}</strong></p>
          {!f.product && <div className="acts"><button type="button" className="btn line small" onClick={() => { void f.run(f.outdated); }}>{t('page.run_again')}</button></div>}
        </div>
      )}
      {f.newerForecast && (
        <div className="callout told">
          <div>
            <p>{t('page.newer', { file: f.newerForecast.input_filename ?? '', time: f.newerForecast.completed_at ? t.dateTime(f.newerForecast.completed_at) : '' })}</p>
            <div className="acts"><button type="button" className="btn line small" disabled={f.opening} aria-busy={f.opening} onClick={() => { void f.updateToNewer(); }}>{t('page.update_forecast')}</button></div>
          </div>
          <button type="button" className="square" aria-label={t('page.close')} title={t('page.close')} onClick={f.dismissNewer}><X size={18} /></button>
        </div>
      )}
    </>
  );
}

/** Asks for the name an input is saved under. */
export function SaveWindow({ t, f, onClose }: { t: Translator; f: Optimizer; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  const [name, setName] = useState(f.suggestedName);
  return createPortal(
    <div className="layer is-middle">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className="ask-box" role="dialog" aria-modal="true" aria-label={t('page.save_title')}>
        <h2 className="big">{t('page.save_title')}</h2>
        <form onSubmit={async (event) => { event.preventDefault(); if (name.trim() && !f.saving && await f.saveInput(name.trim())) onClose(); }}>
          <p>{t('page.save_hint')}</p>
          <label className="field"><span>{t('page.save_name')}</span><input data-first value={name} maxLength={120} disabled={f.saving} onFocus={(event) => event.target.select()} onChange={(event) => setName(event.target.value)} /></label>
          <div className="acts save-acts"><button type="submit" className="btn dark" disabled={f.saving || !name.trim()}>{t(f.saving ? 'page.saving' : 'page.save')}</button><button type="button" className="btn line" disabled={f.saving} onClick={onClose}>{t('page.cancel')}</button></div>
        </form>
      </section>
    </div>, document.body);
}

/** The forecast of another run for the open saved input; everything else about its products stays. */
export function UpdateWindow({ t, f, onClose }: { t: Translator; f: Optimizer; onClose: () => void }) {
  return (
    <Drawer title={t('runs.update_title')} closeLabel={t('page.close')} onClose={onClose} wide>
      <p className="note">{t('runs.update_text')}</p>
      <Runs t={t} inUse={f.runInUse} explain={f.explain} onUse={async (runId) => { await f.updateForecast(runId); onClose(); }} />
    </Drawer>
  );
}
