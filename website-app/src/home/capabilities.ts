// The three capabilities with their modules. Pointing at a module shows a picture of it.
import { byId, closest } from '../site/dom';
import { language, onLanguage } from '../site/language';
import { MODULES, moduleText, pictureOf, type Module } from '../site/modules';
import { renderCapabilities } from './capability-list';

export function startCapabilities() {
  const list = byId('capl');
  const picture = byId<HTMLImageElement>('shot');
  const caption = byId('cap');
  let shown: Module = 'routing';

  const show = (module: Module) => {
    const text = moduleText[language()];
    shown = module;
    list.querySelectorAll('a').forEach((link) => link.classList.toggle('on', link.dataset.module === module));
    picture.src = pictureOf(module, language());
    picture.alt = text.screenshot(text.modules[module].name);
    caption.textContent = text.modules[module].caption;
  };

  onLanguage(() => {
    list.innerHTML = renderCapabilities(language());
    show(shown);
  });

  const point = (event: Event) => {
    const module = closest(event, 'a')?.dataset.module as Module | undefined;
    if (module && module !== shown) show(module);
  };
  list.addEventListener('mouseover', point);
  list.addEventListener('focusin', point);

  // Loads the other pictures shortly before the section comes into view, so they change without a pause.
  new IntersectionObserver((entries, observer) => {
    if (!entries[0].isIntersecting) return;
    observer.disconnect();
    for (const module of Object.keys(MODULES) as Module[]) new Image().src = pictureOf(module, language());
  }, { rootMargin: '600px' }).observe(list);
}
