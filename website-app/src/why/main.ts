import { drawClosingPlan } from '../site/closing';
import { byId } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { startCount } from './count';
import { startLevels } from './levels';
import { startProof } from './proof';
import { whyMarkup, whyText } from './text';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

translateMarkup({ en: whyText.en.title, vi: whyText.vi.title, de: whyText.de.title }, siteMarkup, whyMarkup);
startHeader();
startHeaderColour(byId('data-phases'));
startCount(calm);
startLevels(calm);
startProof();
drawClosingPlan();
revealPage();
