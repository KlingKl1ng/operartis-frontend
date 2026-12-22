import { drawClosingPlan } from '../site/closing';
import { byId, closest } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { language, onLanguage, revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { renderApis, renderChart, renderItems, renderOutcome, renderStages } from './render';
import { STAGES, type Item, type Stage } from './run';
import { apiMarkup, apiText } from './text';

/** Milliseconds per stage while the run plays once after loading. */
const PACE = 2300;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const run = byId('run');
let item: Item = 'jackets';
let stage: Stage = 'read'; // as the build wrote it, complete without any script
let playing: ReturnType<typeof setTimeout> | undefined;

translateMarkup({ en: apiText.en.title, vi: apiText.vi.title, de: apiText.de.title }, siteMarkup, apiMarkup);
startHeader();
startHeaderColour(byId('request'));

const press = (group: Element, key: 'item' | 'stage', chosen: string) =>
  group.querySelectorAll<HTMLElement>('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset[key] === chosen)));

function showStage(next: Stage) {
  stage = next;
  run.dataset.stage = stage;
  press(byId('stages'), 'stage', stage);
  byId('outcome').innerHTML = renderOutcome(item, stage, language());
}

function showItem(next: Item) {
  item = next;
  press(byId('items'), 'item', item);
  byId('chart').innerHTML = renderChart(item, language());
  showStage(stage);
}

/** Send, wait, read: once by itself, until the visitor takes over. */
function play(from = 0) {
  showStage(STAGES[from]);
  if (from < STAGES.length - 1) playing = setTimeout(play, PACE, from + 1);
}
/** Screen readers hear what the visitor's own choices bring, not the run that plays by itself. */
const announce = () => byId('outcome').setAttribute('role', 'status');

run.addEventListener('click', (event) => {
  const button = closest(event, 'button');
  if (!button) return;
  clearTimeout(playing);
  announce();
  if (button.dataset.item) showItem(button.dataset.item as Item);
  else if (button.dataset.stage) showStage(button.dataset.stage as Stage);
});

const signedIn = () => Boolean(window.OperartisAuth?.getUser());
const showGuides = () => {
  byId('apis').innerHTML = renderApis(window.OPERARTIS_API_CATALOG, window.OPERARTIS_CHANGELOG, language(), signedIn());
  byId('guides').textContent = signedIn() ? apiText[language()].guides : apiText[language()].signIn;
};
// The sign-in script tells the page first and updates its own state right after.
for (const name of ['operartis:authenticated', 'operartis:unauthorized', 'operartis:logged-out']) window.addEventListener(name, () => setTimeout(showGuides));

const copy = byId('copy');
let copied: ReturnType<typeof setTimeout> | undefined;
copy.addEventListener('click', async () => {
  const code = byId('code').textContent ?? '';
  try {
    await navigator.clipboard.writeText(code);
  } catch { // not allowed here: select the text, so that it can be copied by hand
    window.getSelection()?.selectAllChildren(byId('code'));
    return;
  }
  copy.textContent = apiText[language()].copied;
  clearTimeout(copied);
  copied = setTimeout(() => { copy.textContent = apiText[language()].copy; }, 2000);
});

onLanguage(() => {
  byId('items').innerHTML = renderItems(language(), item);
  byId('stages').innerHTML = renderStages(language(), stage);
  showItem(item);
  showGuides();
  copy.textContent = apiText[language()].copy;
});
if (!calm) play();
drawClosingPlan();
revealPage();
