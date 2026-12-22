// The board and the list as HTML. The build writes them in English, the page itself in the other languages.
import type { Lang } from '../site/language';
import { API, allReleases, boardDays, boardRows, count, countToCheck, dateText, dayText, isApi, isShown, nameOf, needsCheck, rowOf, shortMonth, type ApiRelease, type ChangeType, type Changelog, type Choice, type ProductRelease } from './releases';
import { changelogText } from './text';

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
/** `code` in a text becomes inline code. */
const withCode = (text: string) => escape(text).replace(/`([^`]+)`/g, '<code>$1</code>');
const signOf = (release: ProductRelease | ApiRelease) => (isApi(release) ? (needsCheck(release) ? 'check' : 'new') : release.kind);

/** One row per module and one column per release day, with a line to pull to the visitor's last visit. */
export function renderBoard(log: Changelog, lang: Lang) {
  const text = changelogText[lang];
  const days = boardDays(log);
  const rows = boardRows(log);
  const inMonths = [...new Set(days.map((day) => day.slice(0, 7)))].map((month) => ({ month, own: days.filter((day) => day.startsWith(month)) }));
  const months = inMonths.map(({ month, own }, index) => {
    // The year stands once, at its last month, if there is room for it.
    const withYear = own.length > 3 && inMonths[index + 1]?.month.slice(0, 4) !== month.slice(0, 4);
    return `<span class="month${own.length === 1 ? ' one' : ''}" style="--c:${days.indexOf(own[0])};--span:${own.length}">${shortMonth(`${month}-01`, lang)}${withYear ? ` ${month.slice(0, 4)}` : ''}</span>`;
  });
  const signs = (['new', 'improved', 'fixed', 'check'] as const).filter((sign) => allReleases(log).some((release) => days.includes(release.date) && signOf(release) === sign));
  const marks = (row: string, r: number) => days.map((day, c) => {
    const [release] = allReleases(log).filter((each) => rowOf(each) === row && each.date === day);
    if (!release) return '';
    const title = escape(release.title[lang]);
    const sign = signOf(release);
    const kind = sign === 'check' ? text.check : isApi(release) ? text.types.added.name : text.kinds[release.kind];
    return `<a class="mark ${sign}" href="#${release.id}" data-day="${day}" data-row="${row}" style="--c:${c};--r:${r}" aria-label="${dayText(log, day, lang)}, ${kind}: ${title}"><span class="${c < days.length / 2 ? 'left' : 'right'}" aria-hidden="true">${title}</span></a>`;
  }).join('');
  return `<div class="grid" style="--n:${days.length};--rows:${rows.length};--since:0">
${months.join('')}${days.map((day, c) => `<span class="day" style="--c:${c}">${Number(day.slice(8))}</span>`).join('')}
<div class="names" role="group" aria-label="${text.only}">${rows.map((row, r) => `<button type="button" data-row="${row}" style="--r:${r}" aria-pressed="false">${escape(nameOf(log, row, lang))}</button>`).join('')}</div>
${rows.map((row, r) => `<i class="lane" style="--r:${r}"></i>${marks(row, r)}`).join('\n')}
<i class="pole"></i><span class="from">${text.since(dayText(log, days[0], lang))}</span><input type="range" min="0" max="${days.length - 1}" value="0" aria-label="${text.line}" aria-valuetext="${dayText(log, days[0], lang)}">
</div>
<ul class="signs">${signs.map((sign) => `<li><i class="${sign}"></i>${sign === 'check' ? text.check : text.kinds[sign]}</li>`).join('')}</ul>`;
}

/** What the visitor's choice leaves, in one sentence. */
export function renderResult(log: Changelog, choice: Choice, lang: Lang) {
  const text = changelogText[lang];
  const { since, row } = choice;
  const day = since && dayText(log, since, lang);
  const updates = count(log, choice);
  const toCheck = !row || row === API ? countToCheck(log, since) : 0;
  const api = count(log, { since, row: API });
  const sentence = row
    ? day ? text.oneSince(nameOf(log, row, lang), updates, day) : text.one(nameOf(log, row, lang), updates)
    : day ? text.allSince(updates, api, day) : text.all(updates, api);
  return row === API && toCheck ? `${sentence} ${text.toCheck(toCheck)}` : sentence;
}

function renderRelease(log: Changelog, release: ProductRelease | ApiRelease, lang: Lang) {
  const text = changelogText[lang];
  const day = `<time datetime="${release.date}">${dateText(release.date, lang, { day: 'numeric', month: 'long' })}</time>`;
  const about = isApi(release) ? `<span>API: ${escape(nameOf(log, release.area, lang))}</span>` : `<span>${escape(nameOf(log, release.module, lang))}</span><span><i class="${release.kind}"></i>${text.kinds[release.kind]}</span>`;
  const body = isApi(release)
    ? `<dl>${release.changes.map(({ type, text: what }) => `<div class="${type}"><dt>${text.types[type].name}</dt><dd>${withCode(what[lang])}</dd></div>`).join('')}</dl>`
    : `<ul>${release.points[lang].map((point) => `<li>${withCode(point)}</li>`).join('')}</ul>`;
  return `<article id="${release.id}" data-row="${rowOf(release)}" data-day="${release.date}"${isShown(release, {}) ? '' : ' hidden'}><p class="meta">${day}${about}</p><h3><a href="#${release.id}">${withCode(release.title[lang])}</a></h3>${body}</article>`;
}

/** Every release, by month. What the visitor did not choose is hidden, not left out. */
export function renderReleases(log: Changelog, lang: Lang) {
  const text = changelogText[lang];
  const releases = allReleases(log);
  const months = [...new Set(releases.map(({ date }) => date.slice(0, 7)))];
  return `<div class="about" id="about-api" hidden><p>${withCode(text.about)} <a href="./api-docs">${text.docs}</a></p><dl>${(Object.keys(text.types) as ChangeType[]).map((type) => `<div class="${type}"><dt>${text.types[type].name}</dt><dd>${text.types[type].meaning}</dd></div>`).join('')}</dl></div>
<p class="none big" id="none" hidden>${text.none}</p>
${months.map((month) => {
    const own = releases.filter(({ date }) => date.startsWith(month));
    return `<section class="month"${own.some((release) => isShown(release, {})) ? '' : ' hidden'}><h2 class="big">${dateText(`${month}-01`, lang, { month: 'long' })} <span>${month.slice(0, 4)}</span></h2><div>${own.map((release) => renderRelease(log, release, lang)).join('\n')}</div></section>`;
  }).join('\n')}`;
}
