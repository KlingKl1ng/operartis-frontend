import { byId } from '../site/dom';
import { startHeader } from '../site/header';
import { revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { lostMarkup, lostTitle } from './text';

const map = byId('map');
const lines = byId<SVGSVGElement>('lines');
const stops = [...map.querySelectorAll('a')];

/** Where an element of the map stands, in percent, as written in the markup. */
const at = (element: HTMLElement) => ['--x', '--y'].map((axis) => parseFloat(element.style.getPropertyValue(axis))).join(' ');

function line(kind: string, d: string) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('class', kind);
  path.setAttribute('d', d);
  return path;
}

/** The way back to one stop, in gold: the plan made again. */
function leadTo(stop: HTMLElement) {
  for (const other of stops) other.classList.toggle('next', other === stop);
  lines.querySelector('.back')?.remove();
  const back = line('back', `M${at(byId('here'))}L${at(stop)}`);
  back.style.transformOrigin = at(byId('here')).replace(' ', 'px ') + 'px';
  lines.append(back);
}

function startMap() {
  const last = stops[stops.length - 1];
  lines.append(line('round', `M${stops.map(at).join('L')}Z`), line('astray', `M${at(last)}L${at(byId('here'))}`));
  for (const stop of stops) for (const event of ['pointerenter', 'focus']) stop.addEventListener(event, () => leadTo(stop));
  leadTo(stops[0]);
}

/** The address as the visitor typed it; a very long one is cut. */
function showAddress() {
  let address = location.pathname;
  try { address = decodeURI(address); } catch { /* not a valid address: shown as it is */ }
  byId('address').textContent = address.length > 60 ? `${address.slice(0, 60)}…` : address;
}

translateMarkup(lostTitle, siteMarkup, lostMarkup);
startHeader();
byId('top').classList.add('mid');
startMap();
showAddress();
revealPage();
