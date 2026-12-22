// The opening: the search for the shortest way from Germany to a city, run in the browser and shown as it spreads.
import { byId, closest } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { placeLabels } from './labels';
import { land } from './land';
import { ALL, CITIES, LINKS, START, findWay, type City } from './network';
import { aboutText } from './text';

/** How fast the search spreads, in kilometres per millisecond, and how long the found way takes to appear. */
const SPEED = 3.4;
const REVEAL = 800;
/** The part of the map that is shown on wide screens. Narrow ones show the found way only. */
const WHOLE = { left: 60, right: 1420, top: -6, bottom: 560 };
const NARROW = 760;
/** How near a click has to be to a city, in pixels. */
const NEAR = 28;

/** @param calm no movement: the way is there from the start */
export function startAtlas(calm: boolean) {
  const svg = byId<SVGSVGElement>('atlas');
  const choices = byId('goals');
  let goal: City = 'vn';
  let search = findWay(goal);
  let spots = {} as Record<City, { x: number; y: number }>;
  let running = 0;

  const write = (share: number) => {
    const lang = language();
    const text = aboutText[lang];
    const found = [...search.reached.values()].filter((distance) => distance <= search.total * share).length;
    byId('km').textContent = text.kilometres(Math.round(search.total * share).toLocaleString(lang));
    byId('between').textContent = text.between(text.cities[START], text.cities[goal]);
    byId('searched').textContent = text.searched(found, ALL.length);
  };

  const view = (width: number, height: number) => {
    let { left, right, top, bottom } = WHOLE;
    if (width < NARROW) {
      const xs = search.way.map((city) => CITIES[city][0]);
      const ys = search.way.map((city) => CITIES[city][1]);
      [left, right, top, bottom] = [Math.min(...xs) - 90, Math.max(...xs) + 90, Math.min(...ys) - 90, Math.max(...ys) + 90];
    }
    const scale = Math.min(width / (right - left), height / (bottom - top), 1.6);
    return { scale, x: width / 2 - ((left + right) / 2) * scale, y: height / 2 - ((top + bottom) / 2) * scale };
  };

  /** @param moving the search spreads now; otherwise its end is drawn */
  const draw = (moving: boolean) => {
    const { clientWidth: width, clientHeight: height } = svg;
    if (!width) return;
    const { scale, x, y } = view(width, height);
    const narrow = width < NARROW;
    spots = Object.fromEntries(ALL.map((city) => [city, { x: CITIES[city][0] * scale + x, y: CITIES[city][1] * scale + y }])) as typeof spots;
    const at = (city: City) => `${spots[city].x.toFixed(1)} ${spots[city].y.toFixed(1)}`;
    const time = (kilometres: number) => (moving ? Math.round(kilometres / SPEED) : 0);
    const end = time(search.total);
    const names = aboutText[language()].cities;

    const named = narrow ? [START, goal] : search.way;
    const widths = named.map((city) => names[city].length * (city === START || city === goal ? 9.6 : 8.2));
    const labels = placeLabels(named.map((city) => spots[city]), widths, search.way.map((city) => spots[city]), width);

    const radius = narrow ? 3 : 4.5;
    svg.innerHTML = [
      `<path class="land" d="${land}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(4)})"/>`,
      `<path class="links" d="${LINKS.map(([a, b]) => `M${at(a)}L${at(b)}`).join('')}"/>`,
      ...search.tried.map(({ from, to, start, length, covered }) =>
        `<path class="tried" pathLength="1" d="M${at(from)}L${at(to)}" style="--rest:${(1 - covered).toFixed(3)};--for:${moving ? time(length * covered) : 0}ms;--after:${time(start)}ms;--then:${end}ms"/>`),
      `<path class="found" pathLength="1" d="M${search.way.map(at).join('L')}" style="--for:${moving ? REVEAL : 0}ms;--after:${end}ms"/>`,
      ...ALL.map((city) => {
        const when = search.reached.get(city);
        const kind = search.way.includes(city) ? 'on' : when === undefined ? '' : 'seen';
        return `<circle class="${kind}" cx="${spots[city].x.toFixed(1)}" cy="${spots[city].y.toFixed(1)}" r="${city === START || city === goal ? radius + 3.5 : radius}" style="--after:${time(when ?? 0)}ms;--then:${end}ms"/>`;
      }),
      ...named.map((city, i) => `<text class="${city === START || city === goal ? 'end' : ''}" x="${labels[i].x.toFixed(1)}" y="${labels[i].y.toFixed(1)}" text-anchor="${labels[i].anchor}" style="--after:${city === START ? 0 : end}ms">${names[city]}</text>`),
      '<text class="tip" text-anchor="middle"></text>',
    ].join('');
    choices.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.city === goal)));
  };

  const run = (moving: boolean) => {
    cancelAnimationFrame(running);
    draw(moving);
    if (!moving) return write(1);
    const duration = search.total / SPEED;
    const begin = performance.now();
    const step = () => {
      const share = Math.min(1, (performance.now() - begin) / duration);
      write(share);
      if (share < 1) running = requestAnimationFrame(step);
    };
    step();
  };
  const choose = (city: City) => {
    if (city === START) return;
    goal = city;
    search = findWay(goal);
    run(!calm);
  };

  /** The city under the pointer, if one is near enough. */
  const cityAt = (event: MouseEvent) => {
    const box = svg.getBoundingClientRect();
    const away = (city: City) => Math.hypot(spots[city].x - event.clientX + box.left, spots[city].y - event.clientY + box.top);
    const nearest = ALL.reduce((best, city) => (away(city) < away(best) ? city : best));
    return away(nearest) < NEAR && nearest !== START ? nearest : undefined;
  };
  svg.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const city = cityAt(event);
    const tip = svg.querySelector('.tip')!;
    svg.style.cursor = city ? 'pointer' : '';
    // Cities on the way already carry their name.
    tip.textContent = city && !search.way.includes(city) ? aboutText[language()].cities[city] : '';
    if (!city) return;
    tip.setAttribute('x', String(spots[city].x));
    tip.setAttribute('y', String(spots[city].y - 13));
  });
  svg.addEventListener('pointerleave', () => { svg.querySelector('.tip')!.textContent = ''; });
  svg.addEventListener('click', (event) => { const city = cityAt(event); if (city) choose(city); });
  choices.addEventListener('click', (event) => {
    const city = closest(event, 'button')?.dataset.city;
    if (city) choose(city as City);
  });

  onLanguage(() => {
    choices.querySelectorAll('button').forEach((button) => { button.textContent = aboutText[language()].cities[button.dataset.city as City]; });
    run(false);
  });
  // A new size shows the result at once; the search itself runs once the page is there.
  let size = '';
  new ResizeObserver(() => {
    const now = `${svg.clientWidth} ${svg.clientHeight}`;
    if (now === size) return;
    const first = !size;
    size = now;
    run(first && !calm);
  }).observe(svg);
}
