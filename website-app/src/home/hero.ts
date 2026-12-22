// The opening animation: five planning problems in turn, each solved by a real search while the visitor watches.
import { byId, closest } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { createLoading } from './problems/loading';
import { createRoster } from './problems/roster';
import { createRoutes } from './problems/routes';
import { createStock } from './problems/stock';
import { createTheatres } from './problems/theatres';
import { createRandom } from '../site/random';
import { createStage } from './stage';
import { homeText } from './text';

/** Seconds: the poor plan is shown, the search runs, the good plan is shown. */
const HOLD = 1.1;
const RUN = 5.4;
const REST = 3.2;

export function createProblems() {
  const random = createRandom(11);
  const stock = createStock(random);
  const routes = createRoutes(random);
  const loading = createLoading(random);
  const roster = createRoster(random, () => homeText[language()].shiftLetters);
  const theatres = createTheatres(random);
  return [routes, roster, loading, theatres, stock];
}

/** @param calm no movement: every problem is shown solved, and changes only when the visitor chooses another */
export function startHero(calm: boolean) {
  const problems = createProblems();
  const stage = createStage(byId<HTMLCanvasElement>('stage'));
  const tabs = byId('tabs');
  const reading = byId('val');
  const unit = byId('unit');
  let current = 0;
  let started = false;
  let clock = 0;
  let shown = 0;

  const show = (index: number) => {
    const problem = problems[index];
    current = index;
    clock = 0;
    problem.reset();
    tabs.querySelectorAll('[aria-pressed]').forEach((tab, at) => tab.setAttribute('aria-pressed', String(at === index)));
    unit.textContent = homeText[language()].problems[problem.key].unit;
    shown = problem.reading();
    if (calm) {
      for (let attempt = 0; attempt < problem.rate * 330; attempt++) problem.improve();
      shown = problem.reading();
    }
    reading.textContent = String(shown);
    stage.aim(problem);
    if (calm) { stage.settle(1); stage.draw(problem, 1); }
  };

  onLanguage(() => {
    const text = homeText[language()];
    const names = problems.map(({ key }, index) => {
      const { name, question } = text.problems[key];
      return `<button type="button" aria-pressed="${index === current}"><i></i>${name}<small>${question}</small></button>`;
    });
    tabs.innerHTML = `${names.join('')}<button type="button" class="again">${text.mixAgain}</button>`;
    unit.textContent = text.problems[problems[current].key].unit;
    if (!started) return;
    stage.aim(problems[current]); // the letters on the roster change too
    if (calm) { stage.settle(1); stage.draw(problems[current], 1); }
  });
  tabs.addEventListener('click', (event) => {
    const button = closest(event, 'button');
    if (!button) return;
    const index = [...tabs.children].indexOf(button);
    show(index < problems.length ? index : current);
  });

  stage.measure();
  show(0);
  started = true;
  window.addEventListener('resize', () => {
    stage.measure();
    if (calm) stage.draw(problems[current], 1);
  });
  if (calm) return;

  let last = 0;
  let owed = 0;
  const frame = (time: number) => {
    const seconds = Math.min(0.05, (time - last) / 1000 || 0);
    last = time;
    clock += seconds;
    if (window.scrollY < window.innerHeight) { // it waits while it is out of sight
      const problem = problems[current];
      if (clock > HOLD && clock < HOLD + RUN) {
        const progress = (clock - HOLD) / RUN; // slow at first, so single improvements can be seen
        for (owed += problem.rate * 60 * seconds * (0.12 + 1.9 * progress ** 2); owed >= 1; owed--) problem.improve();
        stage.aim(problem);
      }
      stage.settle(1 - 0.0009 ** (seconds * (clock < HOLD ? 1.1 : 1.7)));
      stage.draw(problem, Math.min(1, Math.max(0, (clock - 0.35) * 2.2)));
      shown += (problem.reading() - shown) * 0.25;
      reading.textContent = String(Math.round(shown));
      tabs.querySelectorAll<HTMLElement>('i').forEach((bar, index) => {
        bar.style.transform = `scaleX(${index === current ? Math.min(1, clock / (HOLD + RUN + REST)) : 0})`;
      });
      if (clock > HOLD + RUN + REST) show((current + 1) % problems.length);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
