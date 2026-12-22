import { byId } from './dom';
import { createRandom } from './random';

/** The drawing beside the last headline: seven tidy routes around one depot. */
export function drawClosingPlan() {
  const ROUTES = 7;
  const STOPS = 9;
  const CENTRE = 300;
  const random = createRandom(5);
  const routes = Array.from({ length: ROUTES }, (_, route) => {
    const direction = (route / ROUTES) * 6.283 + 0.2;
    return Array.from({ length: STOPS }, (_stop, index) => {
      const along = index / (STOPS - 1);
      const angle = direction + (along - 0.5) * 0.74;
      const radius = 70 + Math.sin(along * 3.1416) * 205 + random.next() * 22;
      return [CENTRE + Math.cos(angle) * radius, CENTRE + Math.sin(angle) * radius].map((value) => value.toFixed(1));
    });
  });
  const drawn = routes.map((stops) => {
    const path = `<path d="M${CENTRE} ${CENTRE}L${stops.map((stop) => stop.join(' ')).join('L')}Z" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`;
    return path + stops.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="#fff"/>`).join('');
  });
  byId<SVGSVGElement>('endArt').innerHTML = `${drawn.join('')}<rect x="288" y="288" width="24" height="24" fill="#131517" stroke="#fff" stroke-width="4"/>`;
}
