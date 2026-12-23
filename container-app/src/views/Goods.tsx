import { Fragment, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Tabs, Tick } from '../../../app-shared/look/ui';
import type { Loading } from '../data/useLoading';
import { matches } from '../domain/goods';
import type { Item } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

export type GoodsTab = 'all' | 'here' | 'left';
const CUSTOMERS_SHOWN = 3;

export interface ItemState { text: string; hint?: string; tone: '' | 'is-wrong' | 'is-mute' }
/** How an item stands against the load on the page. Where one container was to be filled, staying behind is nothing wrong. */
export function itemState(t: Translator, item: Item, f: Pick<Loading, 'result' | 'outdated' | 'solved'>): ItemState {
  if (!item.enabled) return { text: t('goods.off'), tone: 'is-mute' };
  if (!f.result || f.outdated) return { text: t('goods.ready'), tone: '' };
  const left = f.result.left_over.find((line) => line.item_id === item.id);
  if (!left) return { text: t('goods.loaded'), tone: '' };
  return { text: left.quantity === item.quantity ? t('goods.none_loaded') : t('goods.partly', { count: t.number(left.quantity) }), hint: t(`left.${left.reason}` as TextKey), tone: f.solved?.plan.settings.goal === 'single' ? '' : 'is-wrong' };
}

/** All goods, stop by stop: what goes along, where it was loaded, and what stays behind. */
export function Goods({ t, f, tab: wanted, onTab, onJump }: { t: Translator; f: Loading; tab: GoodsTab; onTab: (tab: GoodsTab) => void; onJump: (item: string, number: number) => void }) {
  const [query, setQuery] = useState('');
  const { plan, result, number, where, bay, selected } = f;
  const all = plan?.items ?? [];
  const hasLoads = Boolean(result?.containers.length);
  const tab = result ? wanted : 'all';
  const left = useMemo(() => new Set(result?.left_over.map((line) => line.item_id)), [result]);
  const inBay = useMemo(() => (bay ? new Set(f.inBays[bay - 1]?.lines.map((line) => line.item.id)) : null), [bay, f.inBays]);
  const isIn = (item: Item, which: GoodsTab) => which === 'all' || (which === 'here' ? Boolean(where.get(item.id)?.get(number)) : left.has(item.id));
  const shown = all.filter((item) => isIn(item, tab) && matches(item, query) && (!inBay || inBay.has(item.id)));
  const stops = [...new Set(shown.map((item) => item.stop))].sort((a, b) => a - b);
  const count = (which: GoodsTab) => all.filter((item) => isIn(item, which)).length;
  const tabs: Array<{ value: GoodsTab; label: string }> = [{ value: 'all', label: t('goods.all') }];
  if (hasLoads && f.container) tabs.push({ value: 'here', label: t('goods.here', { name: t.box(f.container, number) }) });
  if (result) tabs.push({ value: 'left', label: t('goods.left') });
  const ticked = shown.filter((item) => item.enabled).length;
  const chosen = selected ? f.items.get(selected) : undefined;
  const columns = 7 + (hasLoads ? 1 : 0);
  return (
    <section className="board goods" id="goods" aria-labelledby="goods-title">
      <div className="board-bar">
        <h2 className="big" id="goods-title">{t('goods.title')}</h2>
        <Tabs<GoodsTab> label={t('goods.title')} prefix="goods" value={tab} onChange={onTab} options={tabs} extra={(value) => <small className="tab-count">{t.number(count(value))}</small>} />
        <label className="find"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('goods.find')} aria-label={t('goods.find')} />{query && <button type="button" aria-label={t('goods.clear')} title={t('goods.clear')} onClick={() => setQuery('')}><X size={17} /></button>}</label>
      </div>
      {(bay || chosen) && (
        <p className="goods-only">
          <strong>{[bay && t('goods.in_bay', { number: t.number(bay) }), chosen?.sku].filter(Boolean).join(' · ')}</strong>
          <button type="button" className="plain" onClick={() => { f.setBay(null); if (selected) f.select(selected); }}>{t('goods.show_all')}</button>
        </p>
      )}
      <div role="tabpanel" id={`goods-panel-${tab}`} aria-labelledby={`goods-tab-${tab}`}>
        <table className={hasLoads ? 'has-loads' : undefined}>
          <caption className="sr">{t('goods.title')}</caption>
          <thead>
            <tr>
              <th scope="col" className="pick"><Tick on={ticked > 0 && ticked === shown.length} some={ticked > 0} disabled={f.busy || !shown.length} label={t('goods.tick_all')} onChange={() => f.tick(new Set(shown.map((item) => item.id)), ticked < shown.length)} /></th>
              <th scope="col" className="is-item">{t('goods.item')}</th>
              <th scope="col" className="num is-size">{t('goods.size')}</th>
              <th scope="col" className="num is-kg">{t('goods.weight')}</th>
              <th scope="col" className="num is-count">{t('goods.quantity')}</th>
              <th scope="col" className="is-order">{t('goods.order')}</th>
              {hasLoads && <th scope="col" className="is-where">{t('goods.where')}</th>}
              <th scope="col" className="is-state">{t('goods.state')}</th>
            </tr>
          </thead>
          {stops.map((stop) => {
            const rows = shown.filter((item) => item.stop === stop);
            const customers = [...new Set(rows.map((item) => item.customer).filter(Boolean))].slice(0, CUSTOMERS_SHOWN);
            return (
              <tbody key={stop}>
                <tr className="goods-stop"><th colSpan={columns} scope="rowgroup"><i className="mark" style={{ background: f.colors.ofStop(stop) }} />{t('desk.stop', { number: t.number(stop) })}{customers.length > 0 && <small>{customers.join(', ')}</small>}</th></tr>
                {rows.map((item) => <Row key={item.id} t={t} f={f} item={item} hasLoads={hasLoads} onJump={onJump} />)}
              </tbody>
            );
          })}
        </table>
        {!shown.length && <p className="none">{t('goods.none')}</p>}
      </div>
      <p className="goods-sum">{t('goods.sum', { units: t.count('unit', f.ticked.units), kg: t.number(f.ticked.kg), m3: t.number(f.ticked.m3, 0, 1) })}</p>
    </section>
  );
}

function Row({ t, f, item, hasLoads, onJump }: { t: Translator; f: Loading; item: Item; hasLoads: boolean; onJump: (item: string, number: number) => void }) {
  const open = f.selected === item.id;
  const state = itemState(t, item, f);
  const places = f.where.get(item.id);
  const size = t.sides(item);
  const weight = t.number(item.weight_kg, 0, 1);
  const tags = [
    item.priority && { text: t('goods.priority'), kind: 'is-first', title: undefined },
    item.temperature && item.temperature !== 'ambient' && { text: t(`table.temp_${item.temperature}` as TextKey), kind: '', title: undefined },
    item.dg_class && { text: [item.dg_class, item.un_number].filter(Boolean).join(' · '), kind: 'is-hazard', title: [t('goods.hazard', { hazard: item.dg_class }), item.un_number].filter(Boolean).join(' · ') },
  ].filter((tag) => typeof tag === 'object');
  return (
    <tr className={`item is-ready ${open ? 'is-open' : ''} ${item.enabled ? '' : 'is-off'}`}>
      <td className="pick"><Tick on={item.enabled} disabled={f.busy} label={t('goods.tick', { name: item.sku })} onChange={() => f.tick(new Set([item.id]), !item.enabled)} /></td>
      <th scope="row" className="is-item">
        <button type="button" className="open" aria-pressed={open} onClick={() => f.select(item.id)}><b>{item.name || item.sku}</b></button>
        <small>{item.name && item.sku}{tags.map((tag) => <Fragment key={tag.text}> <span className={`tag ${tag.kind}`} title={tag.title}>{tag.text}</span></Fragment>)}</small>
        <small className="is-narrow">{size} cm · {weight} kg</small>
      </th>
      <td className="num is-size">{size}</td>
      <td className="num is-kg">{weight}</td>
      <td className="num is-count" data-label={t('goods.quantity')}>{t.number(item.quantity)}</td>
      <td className="is-order" data-label={t('goods.order')}>{item.order}</td>
      {hasLoads && (
        <td className="is-where" data-label={t('goods.where')}>
          {places && [...places].map(([number, count]) => (
            <button key={number} type="button" aria-pressed={number === f.number} title={t('goods.jump', { name: t.box(f.container!, number), count: t.count('unit', count) })} aria-label={t('goods.jump', { name: t.box(f.container!, number), count: t.count('unit', count) })} onClick={() => onJump(item.id, number)}><b>{t.number(number)}</b>{t.number(count)}</button>
          ))}
        </td>
      )}
      <td className={`is-state ${state.tone}`} data-label={t('goods.state')}>{state.text}{state.hint && <small>{state.hint}</small>}</td>
    </tr>
  );
}
