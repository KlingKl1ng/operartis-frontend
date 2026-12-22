import type { Lang } from '../site/language';
import { CAPABILITIES, GROUPS, MODULES, moduleText } from '../site/modules';

/** The list as HTML: written into the page in English by the build, and again by the page for another language. */
export function renderCapabilities(lang: Lang) {
  const { capabilities, modules } = moduleText[lang];
  return CAPABILITIES.map((capability) => {
    const links = GROUPS[capability].map((module) => `<a href="${MODULES[module].article}" data-module="${module}">${modules[module].name}<span>${modules[module].question}</span></a>`);
    return `<div class="cap"><h3>${capabilities[capability].name}</h3><p>${capabilities[capability].promise}</p>${links.join('')}</div>`;
  }).join('');
}
