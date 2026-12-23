import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Overview } from '../api/types';
import { restOf, topOf } from '../domain/chart';
import type { Translator } from '../i18n';

const PARTS = ['completed', 'failed', 'other'] as const;

/** How many runs there were each day, and how they ended. */
export function RunsChart({ t, overview }: { t: Translator; overview: Overview }) {
  const [on, setOn] = useState<number | null>(null);
  const days = overview.activity;
  const most = Math.max(0, ...days.map((day) => day.total));
  if (!most) return <p className="none">{t('overview.chart_none', { days: t.number(overview.period_days || 30) })}</p>;
  const counts = days.map((day) => ({ completed: day.completed, failed: day.failed, other: restOf(day) }));
  const kinds = PARTS.filter((part) => part === 'completed' || counts.some((day) => day[part] > 0));
  const top = topOf(most);
  const at = on === null ? null : days[on];
  const name = (index: number) => (index === days.length - 1 ? t('overview.today') : t.day(days[index].date, true));

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    setOn(Math.max(0, Math.min(days.length - 1, Math.floor(((event.clientX - left) / width) * days.length))));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const last = days.length - 1;
    const now = on ?? last + 1;
    const to = { ArrowLeft: now - 1, ArrowRight: on === null ? 0 : now + 1, Home: 0, End: last }[event.key];
    if (event.key === 'Escape' && on !== null) { event.preventDefault(); setOn(null); }
    if (to === undefined) return;
    event.preventDefault();
    setOn(Math.max(0, Math.min(last, to)));
  };
  return (
    <figure className="runs-chart">
      {kinds.length > 1 && <ul className="keys">{kinds.map((kind) => <li key={kind}><i className={`key is-${kind}`} />{t(`overview.${kind}`)}</li>)}</ul>}
      <div className="runs-frame" role="group" aria-label={`${t('overview.chart')}. ${t('overview.chart_use')}`} tabIndex={0} onKeyDown={onKeyDown} onBlur={() => setOn(null)}>
        <div className="runs-scale" aria-hidden="true">{[top, top / 2, 0].map((value) => <span key={value} style={{ bottom: `${(100 * value) / top}%` }}>{t.number(value)}</span>)}</div>
        <div className="runs-plot" aria-hidden="true" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setOn(null)}>
          {[top, top / 2, 0].map((value) => <hr key={value} style={{ bottom: `${(100 * value) / top}%` }} />)}
          {days.map((day, index) => (
            <div key={day.date} className={on === index ? 'is-on' : ''}>
              {PARTS.map((part) => counts[index][part] > 0 && <i key={part} className={`is-${part}`} style={{ height: `${(100 * counts[index][part]) / top}%` }} />)}
            </div>
          ))}
          {at && (
            <div className={`plot-tip ${on! >= days.length / 2 ? 'is-left' : ''}`} style={{ left: `${(100 * (on! + 0.5)) / days.length}%` }}>
              <strong>{name(on!)}: {t.count('run', at.total)}</strong>
              {at.total > 0 && <ul>{PARTS.filter((part) => counts[on!][part] > 0).map((part) => <li key={part}><i className={`key is-${part}`} /><span>{t(`overview.${part}`)}</span><b>{t.number(counts[on!][part])}</b></li>)}</ul>}
            </div>
          )}
        </div>
        <div className="runs-days" aria-hidden="true"><span>{t.day(days[0].date)}</span><span>{t.day(days[Math.floor((days.length - 1) / 2)].date)}</span><span>{t('overview.today')}</span></div>
        <p className="sr" role="status">{at && `${name(on!)}: ${t.count('run', at.total)}. ${PARTS.filter((part) => counts[on!][part] > 0).map((part) => `${t(`overview.${part}`)}: ${counts[on!][part]}`).join(', ')}`}</p>
      </div>
      <div className="sr">
        <table>
          <caption>{t('overview.chart')}</caption>
          <thead><tr><th scope="col">{t('overview.day')}</th><th scope="col">{t('stats.total')}</th>{PARTS.map((part) => <th key={part} scope="col">{t(`overview.${part}`)}</th>)}</tr></thead>
          <tbody>{days.map((day, index) => <tr key={day.date}><th scope="row">{t.day(day.date)}</th><td>{day.total}</td>{PARTS.map((part) => <td key={part}>{counts[index][part]}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </figure>
  );
}
