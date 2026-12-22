import { byId } from '../site/dom';
import { startHeader, startHeaderColour } from '../site/header';
import { revealPage, translateMarkup } from '../site/language';
import { siteMarkup } from '../site/text';
import { startForm } from './form';
import { startKnot } from './knot';
import { contactMarkup, contactText } from './text';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

translateMarkup({ en: contactText.en.title, vi: contactText.vi.title, de: contactText.de.title }, siteMarkup, contactMarkup);
startHeader();
startHeaderColour(byId('next'));
startForm(startKnot(calm));
revealPage();
