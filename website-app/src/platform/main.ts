import { drawClosingPlan } from '../site/closing';
import { byId } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { language, onLanguage, revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { startLinks } from './links';
import { platformMarkup, platformText } from './text';
import { startTimeline } from './timeline';
import { renderTools } from './tool-list';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

translateMarkup({ en: platformText.en.title, vi: platformText.vi.title, de: platformText.de.title }, siteMarkup, platformMarkup);
startHeader();
startHeaderColour(byId('tools'));
startTimeline(calm);
let written = 'en'; // the build wrote the list in English
onLanguage(() => {
  if (written === language()) return;
  written = language();
  byId('toollist').innerHTML = renderTools(language());
});
startLinks();
drawClosingPlan();
revealPage();
