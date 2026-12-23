// The marks on the map, drawn when the map first asks for them. The name of a mark says all there is to draw:
// 'stop|#1f5fe0|7|light', 'open||light' (not planned yet), 'missed||dark', 'depot||light', 'group|12 stops|dark'.
import type { Map as MapLibreMap } from 'maplibre-gl';
import { onRoute } from '../domain/colors';

const FONT = 'Archivo, "Helvetica Neue", Arial, sans-serif';
const SCALE = 2;
const PAPER = { light: '#ffffff', dark: '#131517' };
const INK = { light: '#131517', dark: '#f1f3f4' };
const MISSED = { light: '#d9331b', dark: '#ff4a30' };
type Mode = 'light' | 'dark';

export const markName = {
  stop: (color: string, number: number, dark: boolean) => `stop|${color}|${number}|${dark ? 'dark' : 'light'}`,
  plain: (what: 'open' | 'missed' | 'depot', dark: boolean) => `${what}||${dark ? 'dark' : 'light'}`,
};
export const groupMark = (text: string, dark: boolean) => `group|${text}|${dark ? 'dark' : 'light'}`;

function canvas(width: number, height: number) {
  const element = document.createElement('canvas');
  element.width = width * SCALE;
  element.height = height * SCALE;
  const context = element.getContext('2d', { willReadFrequently: true })!;
  context.scale(SCALE, SCALE);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  return { context, image: () => context.getImageData(0, 0, element.width, element.height) };
}

function disc(fill: string, ring: string, label: string, ink: string, radius = 11.5): ImageData {
  const { context, image } = canvas(30, 30);
  context.beginPath();
  context.arc(15, 15, radius, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
  context.lineWidth = 2;
  context.strokeStyle = ring;
  context.stroke();
  if (label) {
    context.fillStyle = ink;
    context.font = `650 ${label.length > 2 ? 10 : 13}px ${FONT}`;
    context.fillText(label, 15, 15.5);
  }
  return image();
}

function square(mode: Mode): ImageData {
  const { context, image } = canvas(30, 30);
  context.fillStyle = PAPER[mode];
  context.fillRect(3, 3, 24, 24);
  context.fillStyle = INK[mode];
  context.fillRect(5, 5, 20, 20);
  return image();
}

export const GROUP_HEIGHT = 26;
export const groupWidth = (text: string) => Math.ceil(text.length * 7.6 + 20);

function group(text: string, mode: Mode): ImageData {
  const width = groupWidth(text);
  const { context, image } = canvas(width, GROUP_HEIGHT);
  context.fillStyle = PAPER[mode];
  context.fillRect(0, 0, width, GROUP_HEIGHT);
  context.fillStyle = INK[mode];
  context.fillRect(2, 2, width - 4, GROUP_HEIGHT - 4);
  context.fillStyle = PAPER[mode];
  context.font = `600 13px ${FONT}`;
  context.fillText(text, width / 2, GROUP_HEIGHT / 2 + 0.5);
  return image();
}

/** Draws a mark the map asks for and does not have yet. */
export function drawMark(map: MapLibreMap, name: string) {
  const parts = name.split('|');
  const mode: Mode = parts[parts.length - 1] === 'dark' ? 'dark' : 'light';
  const mark = parts[0] === 'stop' ? disc(parts[1], PAPER[mode], parts[2], onRoute(mode === 'dark'))
    : parts[0] === 'open' ? disc(PAPER[mode], INK[mode], '', '', 7)
      : parts[0] === 'missed' ? disc(MISSED[mode], PAPER[mode], '!', PAPER[mode], 11.5)
        : parts[0] === 'depot' ? square(mode)
          : parts[0] === 'group' ? group(parts[1], mode) : null;
  if (mark && !map.hasImage(name)) map.addImage(name, mark, { pixelRatio: SCALE });
}
