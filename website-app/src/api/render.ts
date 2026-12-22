// The run and the list of APIs as HTML. The build writes them in English, the page itself in the other languages.
import { dateText, shortMonth, type Changelog } from '../changelog/releases';
import type { Lang } from '../site/language';
import { lastChange, type Catalog } from './catalog';
import { FIRST_YEAR, ITEMS, RUNS, STAGES, type Item, type Stage } from './run';
import { apiText } from './text';

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const monthOf = (index: number) => `${FIRST_YEAR + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;

export const renderItems = (lang: Lang, chosen: Item) =>
  ITEMS.map((item) => `<button type="button" data-item="${item}" aria-pressed="${item === chosen}">${apiText[lang].items[item]}</button>`).join('');

export const renderStages = (lang: Lang, chosen: Stage) =>
  STAGES.map((stage) => `<li><button type="button" data-stage="${stage}" aria-pressed="${stage === chosen}"><b>${apiText[lang].stages[stage].name}</b><span>${apiText[lang].stages[stage].what}</span></button></li>`).join('');

/** One column per month: what was sold, what the test said, and the months to come. */
export function renderChart(item: Item, lang: Lang) {
  const text = apiText[lang];
  const { sold, tested, next } = RUNS[item];
  const top = Math.max(...sold, ...tested, ...next);
  const high = (units: number) => `${((units / top) * 100).toFixed(1)}%`;
  const label = (index: number, lines: string[]) => `<span class="${index > (sold.length + next.length) / 2 ? 'right' : 'left'}">${dateText(monthOf(index), lang, { month: 'long', year: 'numeric' })}<br>${lines.join('<br>')}</span>`;
  const past = sold.map((units, index) => {
    const test = tested[index - (sold.length - tested.length)];
    const lines = [`${text.sold}: ${units}`, ...(test ? [`${text.testForecast}: ${test}`] : [])];
    return `<div class="${test ? 'late' : ''}" style="--at:${index}"><i class="sold" style="height:${high(units)}"></i>${test ? `<i class="tested" style="bottom:${high(test)}"></i>` : ''}${label(index, lines)}</div>`;
  });
  const future = next.map((units, index) => `<div class="next" style="--at:${index}"><i class="plan" style="height:${high(units)}"></i>${label(sold.length + index, [`${text.planned}: ${units}`])}</div>`);
  const years = Array.from({ length: Math.ceil((sold.length + next.length) / 12) }, (_, year) => `<b style="grid-column:${year * 12 + 1}/span ${Math.min(12, sold.length + next.length - year * 12)}">${FIRST_YEAR + year}</b>`);
  return `<div class="months" style="--n:${sold.length + next.length}" aria-hidden="true">${[...past, ...future].join('')}${years.join('')}</div>`;
}

/** What this stage brought, in words; the last one with the forecast as a table to read. */
export function renderOutcome(item: Item, stage: Stage, lang: Lang) {
  const text = apiText[lang];
  const { sold, off, next } = RUNS[item];
  if (stage === 'send') return `<p>${text.sent(text.items[item])}</p>`;
  if (stage === 'test') return `<p>${text.tested(off.toLocaleString(lang))}</p>`;
  const months = next.map((units, index) => `<div><dt>${shortMonth(monthOf(sold.length + index), lang)}</dt><dd>${units}</dd></div>`);
  return `<p>${text.forecast(text.items[item])}</p><dl>${months.join('')}</dl>`;
}

export const renderRequest = ({ apis: [api] }: Catalog) => `<pre tabindex="0"><code>${escape(api.example)}</code></pre>`;

/** One entry per API. `signedIn` decides what the button to its guide says. */
export function renderApis({ host, apis }: Catalog, log: Changelog, lang: Lang, signedIn = false) {
  const text = apiText[lang];
  return apis.map((api) => {
    const changed = lastChange(log, api);
    return `<article><div><h3>${escape(api.name[lang])}</h3><p>${escape(api.summary[lang])}</p><a class="btn dark" href="./dashboard#api?module=${encodeURIComponent(api.id)}">${signedIn ? text.guide : text.signIn}</a></div><div><ul>${api.features[lang].map((feature) => `<li>${escape(feature)}</li>`).join('')}</ul><dl><div><dt>${text.base}</dt><dd><code>${host}<wbr>${api.basePath}</code></dd></div><div><dt>${text.version}</dt><dd>${api.version}</dd></div>${changed ? `<div><dt>${text.lastChange}</dt><dd><time datetime="${changed}">${dateText(changed, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</time> <a href="./changelog#api">${text.changes}</a></dd></div>` : ''}</dl></div></article>`;
  }).join('\n');
}
