import { closest } from '../../site/dom';
import { language, onLanguage, type Lang } from '../../site/language';
import { looks, style, words, type Puzzle } from './puzzle';

/** Brings a field up to date. The pieces stay the same elements, so they glide to their new places and keep the focus. */
export function updateField(field: HTMLElement, puzzle: Puzzle, lang: Lang) {
  const { pieces, lines = '' } = puzzle.view(lang);
  field.querySelector('svg')!.innerHTML = lines;
  const there = new Map([...field.querySelectorAll<HTMLElement>('[data-id]')].map((element) => [element.dataset.id!, element]));
  for (const each of pieces) {
    let element = there.get(each.id);
    if (!element) {
      element = field.appendChild(document.createElement('span'));
      element.dataset.id = each.id;
    }
    there.delete(each.id);
    element.className = looks(each);
    element.style.cssText = style(each);
    element.textContent = each.text ?? '';
    if (element instanceof HTMLButtonElement) element.setAttribute('aria-label', each.label ?? '');
  }
  there.forEach((element) => element.remove());
}

/** Makes the problem in `host` work, which the build wrote there with renderPuzzle. */
export function startPuzzle(host: HTMLElement, puzzle: Puzzle) {
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => host.querySelector<T>(selector)!;
  const field = part('.field');
  const update = () => {
    const lang = language();
    updateField(field, puzzle, lang);
    part('.result').textContent = puzzle.view(lang).result;
  };
  field.addEventListener('click', (event) => {
    const piece = closest(event, 'button[data-id]');
    if (!piece) return;
    const { bottom, height } = piece.getBoundingClientRect();
    puzzle.press(piece.dataset.id!, { up: event.detail ? Math.min(1, Math.max(0, (bottom - event.clientY) / height)) : 0.5 }); // no detail: pressed with a key
    update();
  });
  field.addEventListener('keydown', (event) => {
    const step = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    const piece = closest(event, 'button.column');
    if (!step || !piece) return;
    event.preventDefault();
    puzzle.press(piece.dataset.id!, { step });
    update();
  });
  part('.keys').addEventListener('click', (event) => {
    const action = closest(event, 'button')?.dataset.do;
    if (action !== 'solve' && action !== 'start') return;
    puzzle[action]();
    update();
  });
  onLanguage(() => {
    const lang = language();
    part('.task b').textContent = words[lang].first;
    part('.task span').textContent = puzzle.task[lang];
    part('[data-do=solve]').textContent = puzzle.button?.[lang] ?? words[lang].best;
    part('[data-do=start]').textContent = words[lang].again;
    part('.keys small').textContent = words[lang].note;
    update();
  });
}
