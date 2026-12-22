// The legal pages as HTML. The build writes them in English, the page itself in the other languages.
import type { Lang } from '../site/language';
import { linesOf, sectionWith, type Block, type LegalText, type Question } from './document';

const words: Record<Lang, { questions: string; section: (number: number, title: string) => string; note: string }> = {
  en: { questions: 'Questions', section: (number, title) => `Section ${number}: ${title}`, note: 'Every answer is quoted word for word from the full text below.' },
  vi: { questions: 'Câu hỏi', section: (number, title) => `Mục ${number}: ${title}`, note: 'Mỗi câu trả lời được trích nguyên văn từ toàn văn bên dưới.' },
  de: { questions: 'Fragen', section: (number, title) => `Abschnitt ${number}: ${title}`, note: 'Jede Antwort ist wörtlich aus dem vollständigen Text darunter zitiert.' },
};

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
/** The terms name the privacy policy; there its name becomes a link. */
const POLICY = /Privacy Policy|Chính sách bảo mật|Datenschutzerklärung/;
const withLinks = (html: string) => html.replace(/[\w.]+@operartis\.io/g, (address) => `<a href="mailto:${address}">${address}</a>`);

/** Cuts a line around the answers in it: [text, number of the question or -1]. */
function pieces(line: string, questions: Question[]): [string, number][] {
  const index = questions.findIndex(({ answer }) => line.includes(answer));
  if (index < 0) return [[line, -1]];
  const { answer } = questions[index];
  const [before, after] = [line.slice(0, line.indexOf(answer)), line.slice(line.indexOf(answer) + answer.length)];
  return [...pieces(before, questions), [answer, index] as [string, number], ...pieces(after, questions)].filter(([text]) => text);
}

const renderHead = ({ title, updated, lead }: LegalText) => `<header><h1 class="big">${title}</h1><p>${escape(lead)}</p><p class="when">${updated}</p></header>`;

/** The whole text once more in very small print, as a picture: its letters are drawn by the style, so that searching the
 *  page or copying from it finds the text only once. */
const renderPrint = ({ sections }: LegalText, questions: Question[]) => `<div id="print" aria-hidden="true"><div>${sections.map(({ title, blocks }) =>
  `<p><b data-w="${escape(title)}"></b>${linesOf(blocks).map((line) => pieces(line, questions).map(([text, q]) => `<i${q < 0 ? '' : ` data-q="${q}"`} data-w="${escape(text)}"></i>`).join('')).join('<i data-w=" "></i>')}</p>`).join('')}</div></div>`;

export function renderAnswer(text: LegalText, questions: Question[], chosen: number, lang: Lang) {
  const { answer } = questions[chosen];
  const index = sectionWith(text, answer);
  const { id, title } = text.sections[index];
  return `<p>${withLinks(escape(answer))}</p><a href="#policy-${id}">${words[lang].section(index + 1, title)}</a>`;
}

/** The top of the privacy policy and the terms: questions, the small print, and the sentence that answers. */
export function renderQuestions(text: LegalText, questions: Question[], chosen: number, lang: Lang) {
  return `${renderHead(text)}
<div class="ask"><div id="questions" role="group" aria-label="${words[lang].questions}">${questions.map(({ ask }, index) => `<button type="button" data-ask="${index}" aria-pressed="${index === chosen}">${ask}</button>`).join('')}</div>
${renderPrint(text, questions)}
<div class="answer"><div class="room" aria-hidden="true">${questions.map((_, index) => `<div>${renderAnswer(text, questions, index, lang)}</div>`).join('')}</div><div id="answer" role="status">${renderAnswer(text, questions, chosen, lang)}</div></div>
<p class="note">${words[lang].note}</p></div>`;
}

function renderBlock(block: Block, questions: Question[], policyLink: boolean) {
  const line = (text: string) => {
    const html = pieces(text, questions).map(([piece, q]) => (q < 0 ? escape(piece) : `<span data-q="${q}">${escape(piece)}</span>`)).join('');
    return withLinks(policyLink ? html.replace(POLICY, '<a href="./privacy">$&</a>') : html);
  };
  return typeof block === 'string' ? `<p>${line(block)}</p>` : `<ul>${block.map((point) => `<li>${line(point)}</li>`).join('')}</ul>`;
}

/** The full text with its list of sections. The ids are the addresses of the sections. */
export function renderDocument(text: LegalText, questions: Question[], { policyLink = false } = {}) {
  return `<nav id="contents" aria-label="${text.contents}"><h2>${text.contents}</h2><ol>${text.sections.map(({ id, title }) => `<li><a href="#policy-${id}">${title}</a></li>`).join('')}</ol></nav>
<div class="text">${text.sections.map(({ id, title, blocks }, index) => `<section id="policy-${id}"><h2>${index + 1}. ${title}</h2>${blocks.map((block) => renderBlock(block, questions, policyLink)).join('')}</section>`).join('\n')}</div>`;
}

/** The imprint opens with who is behind the site; what remains stands below. */
const FIRST = ['provider', 'represented', 'contact'];
export function renderCompany(text: LegalText) {
  const [provider, ...others] = FIRST.map((id) => text.sections.find((section) => section.id === id)!);
  const [introduction, [name, ...address]] = provider.blocks as [string, string[]];
  return `${renderHead(text)}
<div class="company"><section id="policy-${provider.id}"><h2>${provider.title}</h2><p>${introduction}</p><p class="name big">${name}</p>${address.map((line) => `<p class="address">${line}</p>`).join('')}</section>
<div>${others.map(({ id, title, blocks }) => `<section id="policy-${id}"><h2>${title}</h2>${linesOf(blocks).map((line) => `<p class="address">${withLinks(line)}</p>`).join('')}</section>`).join('')}</div></div>`;
}
export const renderRemaining = ({ sections }: LegalText) => sections.filter(({ id }) => !FIRST.includes(id)).map(({ id, title, blocks }) =>
  `<section id="policy-${id}"><h2 class="big">${title}</h2><div>${blocks.map((block) => renderBlock(block, [], false)).join('')}</div></section>`).join('\n');
