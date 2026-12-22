import { drawClosingPlan } from '../site/closing';
import { byId } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { startBoard } from './board';
import { startCapabilities } from './capabilities';
import { startHero } from './hero';
import { homeMarkup, homeText } from './text';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

translateMarkup({ en: homeText.en.title, vi: homeText.vi.title, de: homeText.de.title }, siteMarkup, homeMarkup);
startHeader();
startHero(calm);
startHeaderColour(byId('try'));
startCapabilities();
startBoard(calm);
drawClosingPlan();
revealPage();
