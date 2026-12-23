import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Move, Pause, Play, TriangleAlert, X } from 'lucide-react';
import { Choice, Tabs } from '../../../app-shared/look/ui';
import type { Loading } from '../data/useLoading';
import { usePlayback } from '../data/usePlayback';
import type { ColorMode, LegendEntry } from '../domain/colors';
import type { Item, Placement } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { BaysView, Miniature, PlanView } from './FlatViews';
import { LoadPanel, weightTrouble } from './LoadPanel';
import { MovePanel } from './MovePanel';

const Scene3D = lazy(() => import('../scene/Scene3D'));

type View = '3d' | 'side' | 'top' | 'plan' | 'bays';
const VIEWS: Array<{ value: View; label: TextKey }> = [{ value: '3d', label: 'desk.view_3d' }, { value: 'side', label: 'desk.view_side' }, { value: 'top', label: 'desk.view_top' }, { value: 'plan', label: 'desk.view_plan' }, { value: 'bays', label: 'desk.view_bays' }];
const NOTHING: Placement[] = [];

/** An item in two lines, for the picture. */
export const describeItem = (t: Translator, item: Item) => ({
  title: [item.sku, item.name].filter(Boolean).join(' · '),
  detail: [`${t.sides(item)} cm`, `${t.number(item.weight_kg, 0, 1)} kg`, t('desk.stop', { number: t.number(item.stop) }), item.customer].filter(Boolean).join(' · '),
});

/** What the colours mean. */
export const legendText = (t: Translator, entry: LegendEntry) => (entry.stop ? t('desk.stop', { number: t.number(entry.stop) }) : entry.sku ?? t('desk.others'));

/** Every load, the picture of the open one, and its figures, on one screen. */
export function Desk({ t, f, dark }: { t: Translator; f: Loading; dark: boolean }) {
  const { container, moving, here, items, colors, selected, select, setBay } = f;
  const [chosen, setView] = useState<View>('3d');
  // Boxes are moved in a picture where they can be picked.
  const view: View = moving.on && (chosen === 'plan' || chosen === 'bays') ? '3d' : chosen;
  const boxes = here?.boxes ?? NOTHING;
  const play = usePlayback(boxes);
  // An item picked in the list has to be seen: where the replay has not loaded it yet, the whole load is shown.
  useEffect(() => {
    if (selected && !boxes.slice(0, play.shown).some((box) => box.item_id === selected) && boxes.some((box) => box.item_id === selected)) play.go(play.steps.length);
  }, [selected, boxes]); // eslint-disable-line react-hooks/exhaustive-deps
  const describe = useCallback((id: string) => { const item = items.get(id); return item ? describeItem(t, item) : { title: id, detail: '' }; }, [items, t]);
  if (!container) return null;

  const empty = !f.drawn.length && !moving.on;
  const step = play.steps[play.at - 1];
  const shownItem = selected && !moving.on ? items.get(selected) : undefined;
  const change = (next: View) => { setView(next); if (next !== 'bays') setBay(null); };
  return (
    <section className={`desk ${empty ? 'is-empty' : ''}`} aria-label={t('desk.title')}>
      <div className="desk-main">
        {(f.drawn.length > 1 || moving.on) && <Loads t={t} f={f} />}
        <div className="desk-bar">
          <Tabs<View> label={t('desk.view')} prefix="view" value={view} onChange={change} options={VIEWS.filter((one) => !moving.on || (one.value !== 'plan' && one.value !== 'bays')).map((one) => ({ value: one.value, label: t(one.label) }))} />
          {!empty && !moving.on && <button type="button" className="btn line small" disabled={f.busy || f.outdated} title={t('desk.move_hint')} onClick={() => { moving.start(); select(null); setBay(null); }}><Move size={17} aria-hidden="true" />{t('desk.move')}</button>}
        </div>
        <div className={`desk-picture is-${view === 'plan' || view === 'bays' ? 'flat' : '3d'}`} role="tabpanel" id={`view-panel-${view}`} aria-labelledby={`view-tab-${view}`}>
          {view === 'plan' ? <PlanView t={t} container={container} load={here?.load ?? null} boxes={boxes} shown={play.shown} steps={play.steps} items={items} palette={colors} selected={selected} onSelect={select} />
            : view === 'bays' ? <BaysView t={t} container={container} bays={f.inBays} chosen={f.bay} palette={colors} onBay={setBay} />
              : (
                <Suspense fallback={<p className="scene-word" role="status">{t('desk.loading')}</p>}>
                  <Scene3D t={t} container={container} boxes={boxes} shown={play.shown} colorOf={colors.of} selected={selected} onSelect={select} onPick={moving.on ? moving.pick : undefined} picked={moving.picked} describe={describe} view={view} dark={dark} />
                </Suspense>
              )}
          {empty && !f.solved && <p className="desk-word">{t('desk.empty')}</p>}
          {shownItem && (
            <p className="desk-chosen"><i className="mark" style={{ background: colors.of(shownItem.id) }} /><span><strong>{shownItem.sku}</strong>{shownItem.name && ` · ${shownItem.name}`}</span><button type="button" className="square" aria-label={t('goods.show_all')} title={t('goods.show_all')} onClick={() => select(shownItem.id)}><X size={18} /></button></p>
          )}
        </div>
        {!empty && (
          <footer className="desk-foot">
            {view !== 'bays' && !moving.on && play.steps.length > 0 && (
              <div className="replay-bar">
                <button type="button" className="btn dark small" aria-label={t(play.playing ? 'desk.pause' : 'desk.play')} title={t(play.playing ? 'desk.pause' : 'desk.play')} onClick={play.toggle}>{play.playing ? <Pause size={18} /> : <Play size={18} />}</button>
                <input type="range" min={0} max={play.steps.length} step={1} value={play.at} aria-label={t('desk.step')} aria-valuetext={stepText(t, play.at, play.steps.length)} onChange={(event) => play.go(Number(event.target.value))} style={{ '--at': `${(100 * play.at) / play.steps.length}%` } as CSSProperties} />
                <p><strong>{stepText(t, play.at, play.steps.length)}</strong>{step && <small>{t('desk.in_step', { count: t.number(step.to - step.from), name: items.get(step.item_id)?.sku ?? '' })}</small>}</p>
              </div>
            )}
            <div className="desk-colors">
              <span>{t('desk.color')}</span>
              <Choice<ColorMode> label={t('desk.color')} value={f.mode} options={[{ value: 'stop', label: t('desk.by_stop') }, { value: 'item', label: t('desk.by_item') }]} onChange={f.setMode} />
              <ul className="keys">{colors.legend.map((entry) => <li key={entry.key}><i className="mark" style={{ background: entry.color }} />{legendText(t, entry)}</li>)}</ul>
            </div>
          </footer>
        )}
      </div>
      {!empty && (moving.on ? <MovePanel t={t} f={f} /> : <LoadPanel t={t} f={f} />)}
    </section>
  );
}

const stepText = (t: Translator, at: number, count: number) => (at ? t('desk.step_of', { number: t.number(at), count: t.number(count) }) : t('desk.step_none'));

/** Every load as a small drawing from the side; one is open. */
function Loads({ t, f }: { t: Translator; f: Loading }) {
  const list = useRef<HTMLUListElement>(null);
  const { container, drawn, number, solved } = f;
  useEffect(() => {
    // Only the row itself is scrolled, not the page.
    const row = list.current;
    const open = row?.children[number - 1] as HTMLElement | undefined;
    if (row && open) row.scrollTo({ left: open.offsetLeft - (row.clientWidth - open.offsetWidth) / 2, behavior: 'smooth' });
  }, [number]);
  if (!container) return null;
  return (
    <ul ref={list} className="loads" aria-label={t('desk.all')}>
      {drawn.map((one) => {
        const trouble = solved && weightTrouble(t, one.load, solved.plan.settings);
        return (
          <li key={one.number}>
            <button type="button" aria-pressed={one.number === number} onClick={() => f.show(one.number)}>
              <span><strong>{t.box(container, one.number)}{trouble && <i title={trouble}><TriangleAlert size={16} aria-hidden="true" /><span className="sr">{trouble}</span></i>}</strong><small>{one.load ? `${t('desk.fill', { share: t.percent(one.load.volume_pct) })} · ${t.count('unit', one.boxes.length)}` : t.count('unit', one.boxes.length)}</small></span>
              <Miniature container={container} boxes={one.boxes} palette={f.colors} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
