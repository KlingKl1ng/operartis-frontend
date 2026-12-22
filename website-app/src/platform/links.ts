// Two small pictures of how one tool uses what another one knows.
import { byId, closest } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { platformText } from './text';

/** Textbook safety stock: 95 % of cycles without a shortage, two weeks of lead time. */
export const safetyStock = (weeklyError: number) => Math.round(1.645 * weeklyError * Math.sqrt(2));

const WIDTH = 240;
const HEIGHT = 150;

/** The forecast with its uncertainty on the left, the stock with its reserve on the right. */
function startReserve() {
  const slider = byId<HTMLInputElement>('error');
  const forecast = byId<SVGSVGElement>('forecastArt');
  const stock = byId<SVGSVGElement>('stockArt');
  const draw = () => {
    const error = Number(slider.value);
    const points = Array.from({ length: 13 }, (_, i) => ({ x: (i / 12) * WIDTH, y: 78 - Math.sin(i / 1.9) * 20 - i * 1.2, spread: error * (0.35 + i / 14) }));
    const line = (offset: (spread: number) => number) => points.map(({ x, y, spread }) => `${x.toFixed(1)} ${(y + offset(spread)).toFixed(1)}`);
    forecast.innerHTML = `<path class="soft" d="M${line((spread) => -spread).join('L')}L${line((spread) => spread).reverse().join('L')}Z"/><path class="pen" d="M${line(() => 0).join('L')}"/>`;

    const pieces = safetyStock(error);
    const floor = Math.round(HEIGHT - pieces * 0.72);
    const cycles = [0, 1, 2].map((cycle) => `${(cycle * WIDTH) / 3} ${floor - 62}L${((cycle + 1) * WIDTH) / 3} ${floor}`);
    stock.innerHTML = `<rect class="soft" x="0" y="${floor}" width="${WIDTH}" height="${HEIGHT - floor}"/><path class="pen" d="M${cycles.join('L')}"/>`;
    byId('reserve').textContent = platformText[language()].reserve(pieces);
  };
  slider.addEventListener('input', draw);
  onLanguage(draw);
}

/** Four theatre teams on five days. A theatre can only run with a team on duty. */
function startTeams() {
  const TEAMS = 4;
  const DAYS = 5;
  const grid = byId('teams');
  const onDuty = Array.from({ length: TEAMS }, (_, team) => Array.from({ length: DAYS }, (_day, day) => !(team === 3 && day === 2)));
  // 2 January 2023 was a Monday.
  const dayName = (day: number, weekday: 'short' | 'long') => new Intl.DateTimeFormat(language(), { weekday, timeZone: 'UTC' }).format(Date.UTC(2023, 0, 2 + day));

  const count = () => {
    for (let day = 0; day < DAYS; day++) {
      const running = onDuty.filter((team) => team[day]).length;
      const cell = grid.querySelector<HTMLElement>(`[data-rooms="${day}"]`)!;
      cell.textContent = String(running);
      cell.classList.toggle('less', running < TEAMS);
    }
  };
  onLanguage(() => {
    const { team, rooms } = platformText[language()];
    const days = [...Array(DAYS).keys()];
    grid.innerHTML = [
      `<span></span>${days.map((day) => `<span class="day">${dayName(day, 'short')}</span>`).join('')}`,
      ...onDuty.map((duty, index) => `<span class="name">${team(index + 1)}</span>${days.map((day) => `<button type="button" aria-pressed="${duty[day]}" aria-label="${team(index + 1)}, ${dayName(day, 'long')}" data-team="${index}" data-day="${day}"></button>`).join('')}`),
      `<span class="name rooms">${rooms}</span>${days.map((day) => `<b data-rooms="${day}"></b>`).join('')}`,
    ].join('');
    count();
  });
  grid.addEventListener('click', (event) => {
    const button = closest(event, 'button');
    if (!button) return;
    const { team, day } = button.dataset;
    const row = onDuty[Number(team)];
    row[Number(day)] = !row[Number(day)];
    button.setAttribute('aria-pressed', String(row[Number(day)]));
    count();
  });
}

export function startLinks() {
  startReserve();
  startTeams();
}
