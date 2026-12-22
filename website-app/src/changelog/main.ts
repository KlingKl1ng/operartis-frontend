import { drawClosingPlan } from '../site/closing';
import { byId, closest } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { language, onLanguage, revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { API, allReleases, boardDays, dayText, isApi, type Choice } from './releases';
import { renderBoard, renderReleases, renderResult } from './render';
import { changelogMarkup, changelogText } from './text';

const log = window.OPERARTIS_CHANGELOG;
const days = boardDays(log);
const board = byId('board');
const list = byId('list');
const choice: Choice = {};

translateMarkup({ en: changelogText.en.title, vi: changelogText.vi.title, de: changelogText.de.title }, siteMarkup, changelogMarkup);
startHeader();
startHeaderColour(list);

/** Shows what is chosen on the board, in the sentence below it and in the list. */
function show() {
  const { since, row } = choice;
  const at = since ? days.indexOf(since) : 0;
  const line = board.querySelector('input')!;
  board.querySelector<HTMLElement>('.grid')!.style.setProperty('--since', String(at));
  line.value = String(at);
  line.setAttribute('aria-valuetext', dayText(log, days[at], language()));
  board.querySelector('.from')!.textContent = changelogText[language()].since(dayText(log, days[at], language()));
  board.querySelectorAll<HTMLElement>('.names button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.row === row)));
  board.querySelectorAll<HTMLElement>('.mark').forEach((mark) => mark.classList.toggle('out', Boolean((since && mark.dataset.day! < since) || (row && mark.dataset.row !== row))));

  list.querySelectorAll<HTMLElement>('article').forEach((article) => {
    article.hidden = Boolean(since && article.dataset.day! < since) || (row ? article.dataset.row !== row : article.dataset.row === API);
  });
  list.querySelectorAll<HTMLElement>('.month').forEach((month) => { month.hidden = !month.querySelector('article:not([hidden])'); });
  byId('about-api').hidden = row !== API;
  byId('none').hidden = Boolean(list.querySelector('article:not([hidden])'));
  byId('result').textContent = renderResult(log, choice, language());
  byId('reset').hidden = !since && !row;
}

/** The address says when the API is chosen, so that this view can be linked to. */
function choose(next: Choice) {
  Object.assign(choice, { since: undefined, row: undefined }, next);
  history.replaceState(null, '', choice.row === API ? '#api' : location.pathname + location.search);
  show();
}

/** An address can ask for the API (#api) or for one release (#its-id). */
function followAddress(behavior: ScrollBehavior = 'auto') {
  const asked = decodeURIComponent(location.hash.slice(1));
  const release = allReleases(log).find(({ id }) => id === asked);
  if (!release && asked !== 'api') return;
  Object.assign(choice, { since: undefined, row: asked === 'api' || isApi(release!) ? API : undefined });
  show();
  (release ? document.getElementById(asked)! : list).scrollIntoView({ behavior });
}

board.addEventListener('click', (event) => {
  const row = closest(event, '.names button')?.dataset.row;
  if (row) choose({ since: choice.since, row: row === choice.row ? undefined : row });
  // A mark is a link to its release. Pressed again, the address stays the same, but the list may have changed.
  if (closest(event, '.mark')) setTimeout(followAddress);
});
board.addEventListener('input', (event) => {
  const at = Number((event.target as HTMLInputElement).value);
  choose({ row: choice.row, since: at ? days[at] : undefined });
});
byId('reset').addEventListener('click', () => {
  choose({});
  board.querySelector('input')!.focus({ preventScroll: true }); // the button itself disappears
});
window.addEventListener('hashchange', () => followAddress());

let written = 'en'; // by the build
onLanguage(() => {
  if (written !== language()) {
    written = language();
    board.classList.remove('arriving');
    board.innerHTML = renderBoard(log, language());
    list.innerHTML = renderReleases(log, language());
  }
  show();
});
drawClosingPlan();
revealPage();
followAddress('instant');
