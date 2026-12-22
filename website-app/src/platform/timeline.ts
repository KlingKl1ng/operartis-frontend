// The timeline at the top: a line moves from years ahead to tomorrow and shows which question comes when.
import { byId, closest } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { CAPABILITIES, moduleText, type Module } from '../site/modules';
import { LEVELS, ROW_COUNT, STEPS, TICKS, nearestStep, placeOf, stepOf, type Step } from './horizon';
import { platformText } from './text';

/** Milliseconds per step while the line runs through once after loading. */
const PACE = 380;
/** Lines of the timeline per capability, and the line each one starts on. */
const ROWS_OF = [2, 1, 2];
const STARTS = ROWS_OF.map((_rows, index) => ROWS_OF.slice(0, index).reduce((sum, rows) => sum + rows, 0));

const percent = (place: number) => `${(place * 100).toFixed(2)}%`;
const nameOf = ({ key, planned }: Step) => (planned ? platformText[language()].planned[key as keyof typeof platformText.en.planned] : moduleText[language()].modules[key as Module].name);

/** Links from other pages to a planning level, and where the line then stands. */
const LEVEL_STEPS: Record<string, number> = {
  '#horizon-strategic': stepOf('network'),
  '#horizon-tactical': stepOf('forecasting'),
  '#horizon-operational': stepOf('workforce'),
};

/** @param calm no movement: the line stands at tomorrow from the start */
export function startTimeline(calm: boolean) {
  const area = byId('time');
  const scroller = byId('timescroll');
  const names = byId('lanes');
  const distance = byId('far');
  const answer = byId('answer');
  const last = STEPS.length - 1;
  let current = last;
  let running: ReturnType<typeof setInterval> | undefined;

  const lineOf = () => area.querySelector<HTMLElement>('[role=slider]')!;
  const show = (index: number, bringIntoView = true) => {
    current = Math.min(last, Math.max(0, index));
    const step = STEPS[current];
    const text = platformText[language()];
    const { distance: far, question } = text.steps[step.key];
    const line = lineOf();
    line.style.left = percent(placeOf(step.at));
    line.setAttribute('aria-valuenow', String(current));
    line.setAttribute('aria-valuetext', `${far} ${text.ahead}: ${question} ${nameOf(step)}${step.planned ? `, ${text.onRoadmap}` : ''}`);
    area.querySelectorAll('.step').forEach((block, at) => block.classList.toggle('now', at === current));
    distance.textContent = far;
    byId('ask').textContent = question;
    byId('who').textContent = step.planned ? `${nameOf(step)}, ${text.onRoadmap}` : nameOf(step);
    const link = byId<HTMLAnchorElement>('see');
    link.textContent = step.planned ? text.seeRoadmap : text.seeTool;
    link.href = step.planned ? '#next' : `#${step.key}`;
    byId<HTMLButtonElement>('back').disabled = current === 0;
    byId<HTMLButtonElement>('on').disabled = current === last;
    if (bringIntoView) scroller.scrollTo({ left: placeOf(step.at) * area.offsetWidth - scroller.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' });
  };
  const stop = () => {
    clearInterval(running);
    running = undefined;
    answer.classList.remove('running');
  };
  /** The visitor takes over. */
  const choose = (index: number) => { stop(); show(index); };

  onLanguage(() => {
    const text = platformText[language()];
    names.innerHTML = CAPABILITIES.map((capability, index) => `<li style="grid-row:${STARTS[index] + 2} / span ${ROWS_OF[index]}">${moduleText[language()].capabilities[capability].name}</li>`).join('');
    const hadFocus = area.contains(document.activeElement);
    area.innerHTML = [
      ...LEVELS.map(({ key, from }) => `<span class="level" style="left:${percent(placeOf(from))}">${text.levels[key]}</span>`),
      ...[...STARTS, ROW_COUNT].map((row) => `<i class="lane" style="--row:${row}"></i>`),
      ...STEPS.map((step, index) => {
        const left = placeOf(step.from);
        return `<button type="button" class="step${step.planned ? ' plan' : ''}" tabindex="-1" data-step="${index}" style="--row:${step.row};left:${percent(left)};width:calc(${percent(placeOf(step.to) - left)} - 4px)">${nameOf(step)}</button>`;
      }),
      ...TICKS.map(({ key, at }) => `<span class="tick" style="left:${percent(placeOf(at))}">${text.ticks[key]}</span>`),
      `<span class="tick last">${text.today}</span>`,
      `<div class="line" role="slider" tabindex="0" aria-label="${byId('timescroll').getAttribute('aria-label')}" aria-valuemin="0" aria-valuemax="${last}"></div>`,
    ].join('');
    show(current);
    if (hadFocus) lineOf().focus();
  });

  area.addEventListener('keydown', (event) => {
    const target = { ArrowRight: current + 1, ArrowUp: current + 1, ArrowLeft: current - 1, ArrowDown: current - 1, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    choose(target);
  });
  area.addEventListener('click', (event) => {
    const step = closest(event, '.step')?.dataset.step;
    if (step) choose(Number(step));
  });
  // Dragging with a mouse or pen. A finger scrolls the timeline instead, and chooses with a tap.
  area.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    const { left, width } = area.getBoundingClientRect();
    const follow = (move: PointerEvent) => { stop(); show(nearestStep((move.clientX - left) / width), false); };
    if (!closest(event, '.step')) follow(event);
    const release = () => {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    event.preventDefault();
    lineOf().focus({ preventScroll: true });
  });
  byId('back').addEventListener('click', () => choose(current - 1));
  byId('on').addEventListener('click', () => choose(current + 1));

  const followLink = () => {
    const step = LEVEL_STEPS[window.location.hash];
    if (step !== undefined) choose(step);
    return step !== undefined;
  };
  window.addEventListener('hashchange', followLink);
  if (followLink() || calm) return;

  // Once through the whole timeline, then it rests at tomorrow.
  answer.classList.add('running');
  show(0);
  running = setInterval(() => {
    show(current + 1);
    if (current === last) stop();
  }, PACE);
}
