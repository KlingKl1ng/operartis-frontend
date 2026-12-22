import { drawClosingPlan } from '../site/closing';
import { byId } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { language, onLanguage, revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { NEWEST, OTHERS, renderList, renderNewest } from './list';
import { PUZZLES } from './puzzles/all';
import { startPuzzle, updateField } from './puzzles/play';
import { blogMarkup } from './text';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How long an unsolved problem is shown before it is solved. */
const PAUSE = 700;

translateMarkup({ en: 'Operartis | Blog', vi: 'Operartis | Blog', de: 'Operartis | Blog' }, siteMarkup, blogMarkup);
startHeader();
startHeaderColour(byId('more'));
startPuzzle(byId('puzzle'), PUZZLES[NEWEST.module]());

const list = byId('articles');
const puzzles = OTHERS.map(({ module }) => PUZZLES[module]());
const fields = () => [...list.querySelectorAll<HTMLElement>('.field')];
const update = (index: number) => updateField(fields()[index], puzzles[index], language());
const solve = (index: number) => { puzzles[index].solve(); update(index); };

let written = 'en'; // by the build
onLanguage(() => {
  if (written === language()) return;
  written = language();
  list.innerHTML = renderList(language());
  puzzles.forEach((_puzzle, index) => update(index));
  watch();
  byId('newest').innerHTML = renderNewest(language());
});

/** Every drawing solves its problem when it comes into view. */
function watch() {
  const observer = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    observer.unobserve(target);
    const index = fields().indexOf(target as HTMLElement);
    if (index >= 0) setTimeout(solve, calm ? 0 : PAUSE, index);
  }), { threshold: 0.6 });
  fields().forEach((field) => observer.observe(field));
}
watch();
drawClosingPlan();
revealPage();
