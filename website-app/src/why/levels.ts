// The four levels of analytics, drawn step by step on the stock of one item.
import { byId, closest } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { ARRIVES, CAME, DUE, TODAY, WEEKS, emptyStretch, forecast, forecastHigh, forecastLow, past, planned, type Point } from './stock';
import { whyText } from './text';

const HEIGHT = 320;
const TOP = 46;
const BOTTOM = 34;
const FULL = 430; // pieces at the top of the chart
/** Time per level while the chart runs through them once. */
const PACE = 1900;

/** @param calm no movement: the chart shows the last level from the start */
export function startLevels(calm: boolean) {
  const svg = byId<SVGSVGElement>('chart');
  const buttons = [...byId('levels').querySelectorAll('button')];
  let level = calm ? 3 : 0;

  const draw = () => {
    const width = svg.clientWidth;
    if (!width) return;
    const text = whyText[language()].chart;
    const x = (week: number) => (week / WEEKS) * width;
    const y = (pieces: number) => HEIGHT - BOTTOM - (pieces / FULL) * (HEIGHT - BOTTOM - TOP);
    const line = (points: Point[]) => points.map(({ week, pieces }) => `${x(week).toFixed(1)} ${y(pieces).toFixed(1)}`).join('L');
    const label = (week: number, height: number, words: string, kind = '', anchor = 'middle') => `<text x="${x(week)}" y="${height}" class="${kind}" text-anchor="${anchor}">${words}</text>`;
    const mark = (week: number, kind = '') => `<path class="mark ${kind}" d="M${x(week)} ${TOP - 8}V${y(0)}"/>`;
    const empty = ([from, to]: [number, number]) => `<rect class="empty" x="${x(from)}" y="${y(0) - 12}" width="${x(to) - x(from)}" height="12"/>`;

    const parts = [
      `<rect class="ahead" x="${x(TODAY)}" y="${TOP - 8}" width="${width - x(TODAY)}" height="${y(0) - TOP + 8}"/>`,
      label(0, 16, text.stock, 'quiet', 'start'),
      `<path class="base" d="M0 ${y(0)}H${width}"/>`,
      label(TODAY, HEIGHT - 10, text.today),
      empty(emptyStretch(past)!),
      label((DUE + CAME) / 2, HEIGHT - 10, text.empty, 'bad'),
    ];
    if (level === 1) parts.push(mark(DUE), mark(CAME), label(DUE, TOP - 14, text.due, '', 'end'), label(CAME, TOP - 14, text.came, '', 'start'));
    if (level >= 2) {
      const stretch = emptyStretch(forecast)!;
      parts.push(`<path class="band" d="M${line(forecastLow)}L${line([...forecastHigh].reverse())}Z"/>`, `<path class="guess" d="M${line(forecast)}"/>`);
      if (level === 2) parts.push(empty(stretch), label(Math.min((stretch[0] + WEEKS) / 2, WEEKS * (1 - 50 / width)), HEIGHT - 10, text.again, 'bad'));
    }
    if (level === 3) parts.push(`<path class="plan" d="M${line(planned)}"/>`, label(ARRIVES, y(planned.find(({ week, pieces }) => week === ARRIVES && pieces > 200)!.pieces) - 12, text.arrives));
    parts.push(`<path class="stock" d="M${line(past)}"/>`, `<circle class="now" cx="${x(TODAY)}" cy="${y(past[past.length - 1].pieces)}" r="6"/>`);
    svg.innerHTML = parts.join('');
    byId('answer').textContent = whyText[language()].answers[level];
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === level)));
  };

  let running: ReturnType<typeof setInterval> | undefined;
  byId('levels').addEventListener('click', (event) => {
    const button = closest<HTMLButtonElement>(event, 'button');
    if (!button) return;
    clearInterval(running);
    level = buttons.indexOf(button);
    draw();
  });
  onLanguage(draw);
  new ResizeObserver(draw).observe(svg);
  if (calm) return;

  // Runs through the levels once when the chart comes into view, unless the visitor has already chosen one.
  let touched = false;
  byId('levels').addEventListener('click', () => { touched = true; });
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    if (touched) return;
    running = setInterval(() => {
      level++;
      draw();
      if (level === 3) clearInterval(running);
    }, PACE);
  }, { threshold: 0.6 }).observe(svg);
}
