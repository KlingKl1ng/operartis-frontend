// The opening: every order multiplies the sequences, and a good route is still found at once.
import { byId } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { drawMap } from './map';
import { digits, duration, measured } from './numbers';
import { whyText } from './text';
import { createPlaces, distancesOf, findTour, sequences } from './tour';

const CHECKED_PER_SECOND = 1e9;
/** Where the slider rests after the opening, and the pause per order until then. */
const REST = 30;
const PACE = 95;

/** @param calm no movement: the slider rests from the start */
export function startCount(calm: boolean) {
  const slider = byId<HTMLInputElement>('orders');
  const all = createPlaces(Number(slider.max), 11);
  const allDistances = distancesOf(all);
  let found = 0;

  const write = () => {
    const lang = language();
    const orders = Number(slider.value);
    const ways = sequences(orders);
    byId('ordersnow').textContent = String(orders);
    slider.setAttribute('aria-valuetext', whyText[lang].orders(orders));
    byId('ways').textContent = digits(ways, lang);
    byId('tryall').textContent = duration(Number(ways) / CHECKED_PER_SECOND, lang);
    byId('found').textContent = measured(found, lang);
  };
  const plan = () => {
    const count = Number(slider.value) + 1; // and the depot
    const distances = allDistances.slice(0, count).map((row) => row.slice(0, count));
    const start = performance.now();
    const tour = findTour(distances);
    found = performance.now() - start;
    drawMap(byId<SVGSVGElement>('route'), all.slice(0, count), tour);
    write();
  };

  let running: ReturnType<typeof setInterval> | undefined;
  const stop = () => clearInterval(running);
  slider.addEventListener('input', () => { stop(); plan(); });
  slider.addEventListener('pointerdown', stop);
  if (calm) slider.value = String(REST);
  plan();
  onLanguage(write);
  if (calm) return;
  running = setInterval(() => {
    slider.value = String(Number(slider.value) + 1);
    plan();
    if (Number(slider.value) >= REST) stop();
  }, PACE);
}
