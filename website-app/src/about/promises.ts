// The promises: the wrong word is struck out as its line comes into view.
import { byId } from '../site/dom';

export function startPromises(calm: boolean) {
  const lines = byId('promises').querySelectorAll('li');
  if (calm) return lines.forEach((line) => line.classList.add('struck'));
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      target.classList.add('struck');
    }
  }, { rootMargin: '0px 0px -22% 0px' });
  lines.forEach((line) => observer.observe(line));
}
