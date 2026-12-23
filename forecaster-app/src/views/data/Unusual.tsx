import { Figures } from '../../../../app-shared/look/Figures';
import { Choice } from '../../../../app-shared/look/ui';
import { fmtNumber, formatForecastDate } from '../../domain/format';
import type { Preparation, PreparationRecord, PreviewReview } from '../../domain/types';
import type { Translator } from '../../i18n';

/** Values far from the level of their neighbours. Each stays in the forecast until it is set aside. */
export function Unusual({ t, review, update }: { t: Translator; review: PreviewReview; update: (patch: Partial<Preparation>) => void }) {
  const say = t.dialog;
  const number = (value: number | null | undefined) => (value == null ? '—' : fmtNumber(value, 0, Math.abs(value) < 10 ? 1 : 0, t.numberLocale));
  const choices = review.policy.outlier_resolutions || {};
  const aside = (row: PreparationRecord) => choices[row.unique_id]?.[row.ds] === 'exclude';
  const rows = review.records.filter((row) => row.unusual || row.set_aside);
  const groups = new Map<string, PreparationRecord[]>();
  for (const row of rows) groups.set(row.unique_id, [...(groups.get(row.unique_id) || []), row]);
  const choose = (chosen: PreparationRecord[], choice: 'keep' | 'exclude') => {
    const next = { ...choices };
    for (const row of chosen) next[row.unique_id] = { ...next[row.unique_id], [row.ds]: choice };
    update({ outlier_resolutions: next });
  };
  const all = (chosen: PreparationRecord[], label: string) => (
    <span className="acts" role="group" aria-label={label}>
      <button type="button" className="plain" disabled={chosen.every(aside)} onClick={() => choose(chosen, 'exclude')}>{say('Set aside all')}</button>
      <button type="button" className="plain" disabled={!chosen.some(aside)} onClick={() => choose(chosen, 'keep')}>{say('Keep all')}</button>
    </span>
  );
  return (
    <section aria-label={say('Unusual values')}>
      <p>{say('These values are far from the level of the periods around them. Keep a value that was real demand. Set aside one that was not, such as a stock-out, a data error or a one-off order.')}</p>
      <p className="note">{say('For a value set aside, the forecast uses the usual level of that period and does not score it. Your file is not changed.')}</p>
      {groups.size > 1 && all(rows, say('Unusual values'))}
      {[...groups].map(([id, items]) => (
        <div key={id} className="unusual">
          <h4>{id} <small>{say(`${items.length} unusual`)}</small>{items.length > 1 && all(items, id)}</h4>
          <Figures label={`${say('Unusual values')} · ${id}`}>
            <thead><tr><th scope="col">{say('Date')}</th><th scope="col" className="num">{say('Recorded')}</th><th scope="col" className="num">{say('Usual level')}</th><th scope="col">{say('Decision')}</th></tr></thead>
            <tbody>{items.map((row) => (
              <tr key={row.ds} data-aside={aside(row) || undefined}>
                <th scope="row">{formatForecastDate(row.ds, t.numberLocale)}</th>
                <td className="num is-recorded">{number(row.original)}</td>
                <td className="num">{number(row.usual_level)}</td>
                <td><Choice label={`${say('Decision')} · ${id} · ${formatForecastDate(row.ds, t.numberLocale)}`} value={aside(row) ? 'exclude' : 'keep'} options={[{ value: 'keep', label: say('Keep') }, { value: 'exclude', label: say('Set aside') }]} onChange={(choice: 'keep' | 'exclude') => choose([row], choice)} /></td>
              </tr>
            ))}</tbody>
          </Figures>
        </div>
      ))}
    </section>
  );
}
