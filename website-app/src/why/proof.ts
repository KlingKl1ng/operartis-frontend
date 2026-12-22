// A fresh example with a proven distance to the best route, calculated in the browser.
import { byId } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { drawMap } from './map';
import { whyText } from './text';
import { UNITS_PER_KM, createPlaces, distancesOf, findTour, lengthOf, lowerBound } from './tour';

const ORDERS = 24;
/** The first example has a small gap; many of the later ones are proven to be the best. */
const FIRST = 7;

export function startProof() {
  let example = FIRST;
  let lengths = { came: 0, plan: 0, bound: 0 };

  const write = () => {
    const text = whyText[language()];
    const { came, plan, bound } = lengths;
    // The gap is rounded up and the bound down, so both stay true.
    const percent = Math.ceil((plan / bound - 1) * 1000 - 1e-6) / 10;
    const planKm = Math.round(plan / UNITS_PER_KM);
    const rows = { came: Math.round(came / UNITS_PER_KM), plan: planKm, bound: percent > 0 ? Math.floor(bound / UNITS_PER_KM) : planKm };
    for (const [key, km] of Object.entries(rows)) {
      const row = byId(`km-${key}`);
      row.querySelector('b')!.textContent = text.km(km);
      row.querySelector('i')!.style.width = `${(lengths[key as keyof typeof lengths] / came) * 100}%`;
    }
    byId('gap').textContent = percent > 0 ? text.gap(percent) : text.best;
  };
  const calculate = () => {
    const places = createPlaces(ORDERS, example);
    const distances = distancesOf(places);
    const asTheyCame = places.map((_place, index) => index);
    const tour = findTour(distances, 80);
    const plan = lengthOf(tour, distances);
    lengths = { came: lengthOf(asTheyCame, distances), plan, bound: lowerBound(distances, plan) };
    drawMap(byId<SVGSVGElement>('example'), places, tour, asTheyCame);
    write();
  };
  byId('another').addEventListener('click', () => { example++; calculate(); });
  calculate();
  onLanguage(write);
}
