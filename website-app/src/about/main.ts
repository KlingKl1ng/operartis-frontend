import { drawClosingPlan } from '../site/closing';
import { byId } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { startAtlas } from './atlas';
import { startBoards } from './boards';
import { startPromises } from './promises';
import { aboutMarkup, aboutText } from './text';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

translateMarkup({ en: aboutText.en.title, vi: aboutText.vi.title, de: aboutText.de.title }, siteMarkup, aboutMarkup);
startHeader();
startHeaderColour(byId('about-who'));
startAtlas(calm);
startBoards(calm);
startPromises(calm);
drawClosingPlan();
revealPage();
