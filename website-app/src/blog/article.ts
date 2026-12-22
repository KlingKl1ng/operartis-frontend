// The layout of an article. The build writes it in English, the page itself again for another language, as a whole:
// the languages need not have the same number of paragraphs or points.
import type { Lang } from '../site/language';
import { CAPABILITIES, GROUPS } from '../site/modules';
import { ARTICLES, addressOf, renderDate, type Article } from './articles';

interface Section {
  title: string;
  before: string[];
  list?: string[];
  pictures?: { src: string; width: number; height: number; alt: string; caption: string }[];
  after?: string[];
}
export interface ArticleText {
  /** Why it is hard, where it comes up, who needs a tool for it, and how Operartis helps. */
  why: Section;
  where: Section;
  who: Section;
  /** Every point of its list starts with a short sentence, which becomes a heading. */
  tool: Section;
  end: { title: string; text: string };
}

const words: Record<Lang, { more: string; demo: string; full: string }> = {
  en: { more: 'More plans to try.', demo: 'Book a demo', full: 'Open the picture in full size' },
  vi: { more: 'Thêm những kế hoạch để thử.', demo: 'Đặt lịch demo', full: 'Mở hình ở kích thước đầy đủ' },
  de: { more: 'Weitere Pläne zum Ausprobieren.', demo: 'Demo buchen', full: 'Bild in voller Größe öffnen' },
};

const paragraphs = (texts: string[] = []) => texts.map((text) => `<p>${text}</p>`).join('');

/** "Term: explanation" for all points, or points without a term. */
function renderPlaces(list: string[]) {
  const pairs = list.map((point) => point.match(/^([^:]{2,50}): (.+)$/s));
  return pairs.every(Boolean)
    ? `<dl>${pairs.map((pair) => `<div><dt>${pair![1]}</dt><dd>${pair![2][0].toUpperCase()}${pair![2].slice(1)}</dd></div>`).join('')}</dl>`
    : `<ul>${list.map((point) => `<li>${point}</li>`).join('')}</ul>`;
}

/** Splits "It keeps the rules. Capacity and …" into its heading and the rest. */
export const splitPoint = (point: string): [heading: string, rest: string] => {
  const end = point.indexOf('. ');
  return [point.slice(0, end + 1), point.slice(end + 2)];
};

/** Two others: first about the same capability, then the newest. */
export function othersThan(article: Article): Article[] {
  const group = (other: Article) => CAPABILITIES.find((capability) => GROUPS[capability].includes(other.module));
  const others = ARTICLES.filter((other) => other !== article);
  return [...others.filter((other) => group(other) === group(article)), ...others.filter((other) => group(other) !== group(article))].slice(0, 2);
}

export const renderOpening = (article: Article, lang: Lang) => `<h1 class="big">${article.words[lang].title}</h1>
<p class="when"><a href="./blog">Blog</a>${renderDate(article, lang)}</p>
<p class="lead">${article.words[lang].lead}</p>`;

export function renderBody(article: Article, { why, where, who, tool }: ArticleText, lang: Lang) {
  const [introduction, ...cases] = who.before;
  return `<section class="part pad why" id="why"><h2 class="big">${why.title}</h2><div>${paragraphs(why.before)}</div></section>
<section class="part pad where" id="where"><header class="head"><h2 class="big">${where.title}</h2>${paragraphs(where.before)}</header>${renderPlaces(where.list!)}${paragraphs(where.after)}</section>
<section class="part pad who" id="who"><div><h2 class="big">${who.title}</h2><p>${introduction}</p></div><div>${paragraphs(cases)}<ul>${who.list!.map((point) => `<li>${point}</li>`).join('')}</ul></div></section>
<section class="part pad tool" id="tool"><header class="head"><h2 class="big">${tool.title}</h2>${paragraphs(tool.before)}</header>
<ul>${tool.list!.map((point) => { const [heading, rest] = splitPoint(point); return `<li><h3>${heading}</h3><p>${rest}</p></li>`; }).join('')}</ul>
${tool.pictures!.map(({ src, width, height, alt, caption }) => `<figure${width > 1000 ? '' : ' class="small"'}><a href="${src}" title="${words[lang].full}"><img src="${src}" alt="${alt}" width="${width}" height="${height}" loading="lazy"></a><figcaption>${caption}</figcaption></figure>`).join('\n')}
<div class="result">${paragraphs(tool.after)}</div></section>
<section class="part pad more"><h2 class="big">${words[lang].more}</h2>${othersThan(article).map((other) => `<a href="${addressOf(other)}">${other.words[lang].title}</a>`).join('')}</section>`;
}

export const renderEnd = ({ topic }: Article, { end }: ArticleText, lang: Lang) => `<h2 class="big">${end.title}</h2><p>${end.text}</p><div class="acts"><a class="btn solid" href="./contact#demo-${topic}">${words[lang].demo}</a></div>`;
