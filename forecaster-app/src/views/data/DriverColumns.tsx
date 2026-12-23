import { forecastDriverDefaultType, MAX_FORECAST_DRIVERS } from '../../domain/source';
import type { DriverCandidate, DriverDirection, DriverScale, DriverType, ForecastSource, PreviewReview, SourceDriver, SourceDrivers } from '../../domain/types';
import type { Translator } from '../../i18n';

/** Which columns move the demand, and how. */
export function DriverColumns({ t, source, candidates, read, change }: { t: Translator; source: ForecastSource; candidates: DriverCandidate[]; read: PreviewReview['drivers'] | null; change: (drivers: SourceDrivers) => void }) {
  const say = t.dialog;
  const drivers = source.drivers || { columns: [], scale: 'units' as const };
  const used = new Map(drivers.columns.map((item) => [item.header, item]));
  const seen = new Map((read?.columns || []).map((column) => [column.name, column]));
  const full = candidates.filter((candidate) => used.has(candidate.header)).length >= MAX_FORECAST_DRIVERS;
  const set = (header: string, patch: Partial<SourceDriver>) => change({ ...drivers, columns: drivers.columns.map((item) => (item.header === header ? { ...item, ...patch } : item)) });
  const toggle = (candidate: DriverCandidate) => change({
    ...drivers,
    columns: used.has(candidate.header) ? drivers.columns.filter((item) => item.header !== candidate.header) : [...drivers.columns, { header: candidate.header, type: forecastDriverDefaultType(candidate) }],
  });
  return (
    <section aria-label={say('Drivers')}>
      <p>{say('A driver is a column that moves demand and that you can plan: a promotion, a price, an event. The forecast learns its effect from the history and applies your plan.')}</p>
      <ul className="driver-list">
        {candidates.map((candidate) => {
          const item = used.get(candidate.header);
          const column = seen.get(candidate.header);
          return (
            <li key={candidate.header} className={item ? 'is-used' : undefined}>
              <label className="confirm"><input type="checkbox" className="tickbox" checked={!!item} disabled={!item && full} onChange={() => toggle(candidate)} /><strong>{candidate.header}</strong></label>
              {item && (
                <div className="fields">
                  <label className="field"><span>{say('Type')}</span><select aria-label={`${say('Type')} · ${candidate.header}`} value={item.type} onChange={(event) => set(candidate.header, { type: event.target.value as DriverType })}>
                    <option value="event" disabled={!candidate.binary}>{say('Event (0 or 1)')}</option><option value="amount" disabled={!candidate.amount}>{say('Amount (0 = none)')}</option><option value="level">{say('Level (a number)')}</option>
                  </select></label>
                  <label className="field"><span>{say('Direction')}</span><select aria-label={`${say('Direction')} · ${candidate.header}`} value={item.direction || ''} onChange={(event) => set(candidate.header, { direction: (event.target.value || undefined) as DriverDirection | undefined })}>
                    <option value="">{say('Learned from the data')}</option><option value="raises">{say('Raises demand')}</option><option value="lowers">{say('Lowers demand')}</option>
                  </select></label>
                  <p className="note">{say('Plan')}: {!column ? '…' : say(column.planned ? 'In the file' : item.type === 'event' ? 'None: no event assumed' : item.type === 'amount' ? 'None: 0 assumed' : 'None: last level kept')}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {full && <p className="note is-gold" role="status">{say('At most 8 drivers can be used.')}</p>}
      <label className="field"><span>{say('Effects as')}</span><select value={drivers.scale === 'percent' ? 'percent' : 'units'} disabled={!used.size} onChange={(event) => change({ ...drivers, scale: event.target.value as DriverScale })}><option value="units">{say('Units')}</option><option value="percent">{say('Percent')}</option></select></label>
      <details className="more"><summary>{say('How handling works')}</summary>
        <p>{say('To give the plan, add rows after the last sale of each item: the date and the driver values, with the quantity left empty. Where there is no plan, the forecast takes events and amounts as 0 and keeps the last level.')}</p>
        <p>{say('Use Amount for a number where 0 means none, such as promotion spend or a discount. Use Level for a value that is always there, such as a price: as an amount it would drop to 0 after the plan.')}</p>
        <p>{say('Percent suits prices and items of very different size. A direction is used by LightGBM only: it then never lets demand move the other way.')}</p>
      </details>
    </section>
  );
}
