import type { Lang } from '../site/language';
import { CAPABILITIES, GROUPS, MODULES, moduleText, pictureOf, type Module } from '../site/modules';
import { platformText } from './text';

/** The seven tools as HTML: written into the page in English by the build, and again by the page for another language. */
export function renderTools(lang: Lang) {
  const { capabilities, modules, screenshot } = moduleText[lang];
  const { labels, steps, tools } = platformText[lang];
  const tool = (key: Module) => {
    const { name, caption } = modules[key];
    const { article } = MODULES[key];
    return `<article class="tool" id="${key}">
<div><h4>${name}</h4><p class="ask">${steps[key].question}</p>
<dl><dt>${labels.give}</dt><dd>${tools[key].give}</dd><dt>${labels.get}</dt><dd>${tools[key].get}</dd><dt>${labels.sure}</dt><dd>${tools[key].sure}</dd></dl>
<a class="more" href="${article}">${labels.article(name)}</a></div>
<figure><div class="fr"><img src="${pictureOf(key, lang)}" alt="${screenshot(name)}" loading="lazy"></div><figcaption>${caption}</figcaption></figure>
</article>`;
  };
  return CAPABILITIES.map((capability) => `<section class="group">
<header><h3>${capabilities[capability].name}</h3><p>${capabilities[capability].promise}</p></header>
<div>${GROUPS[capability].map(tool).join('\n')}</div>
</section>`).join('\n');
}
