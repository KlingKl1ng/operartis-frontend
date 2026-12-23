import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Download } from 'lucide-react';
import { Choice, Tabs } from '../../../app-shared/look/ui';
import { requests } from '../api/client';
import type { Guide } from '../api/types';
import { link } from '../data/useRoute';
import { apiHost, apis, changesOf, convertGuide, isNew, markSeen, placeId, type ApiEntry } from '../domain/apis';
import { countKeys } from '../domain/keys';
import { at } from '../domain/route';
import type { Translator } from '../i18n';
import { Facts, Head } from './Parts';
import type { Page } from './shared';

type Panel = 'guide' | 'samples' | 'changes';
type Loading = Guide | 'loading' | { error: string };
const isGuide = (state: Loading | undefined): state is Guide => typeof state === 'object' && 'markdown' in state;

/** The guides of the APIs. They come from the server after sign-in, so they are never public files. */
export function ApiGuide({ t, account, route, active, swap, tell }: Page) {
  const all = apis();
  const [panel, setPanel] = useState<Panel>('guide');
  const [guides, setGuides] = useState<Record<string, Loading>>({});
  const [, setSeen] = useState(0);
  const api = all.find((one) => one.id === route.api) ?? all[0];
  const state = api && guides[api.id];

  const load = async (of: ApiEntry) => {
    setGuides((now) => ({ ...now, [of.id]: 'loading' }));
    let next: Loading;
    try { next = await requests.guide(of.id); } catch (error) { next = { error: t.error(error, 'api.not_loaded') }; }
    setGuides((now) => ({ ...now, [of.id]: next }));
  };
  useEffect(() => { if (active && api && !state) void load(api); });
  // A place in the guide was asked for: it is in the guide, whichever tab was open.
  useEffect(() => { if (route.doc) setPanel('guide'); }, [route]);
  useEffect(() => { if (active && api && panel === 'changes') { markSeen(api); setSeen((count) => count + 1); } }, [active, api, panel]);

  if (!api) return <Head title={t('api.title')}>{t('api.lead')}</Head>;
  const changes = changesOf(api);
  const count = countKeys(account.data.keys ?? []);
  const download = async (name: string) => {
    tell('');
    try { await requests.guideFile(api.id, name); tell(t('reports.downloaded', { name })); } catch (error) { tell(t.error(error, 'reports.not_downloaded'), true); }
  };
  return (
    <>
      <Head title={t('api.title')}>{t('api.lead')}</Head>
      {all.length > 1 && <Choice label={t('api.pick')} value={api.id} options={all.map((one) => ({ value: one.id, label: one.name[t.lang] + (isNew(one) ? ' •' : '') }))} onChange={(id) => { swap(at('api', { api: id })); }} />}
      <section className="block api-about" aria-label={api.name[t.lang]}>
        <h3>{api.name[t.lang]}</h3>
        <p>{api.summary[t.lang]}</p>
        <Facts rows={[
          [t('api.base'), <code key="base">{apiHost()}{api.basePath}</code>],
          [t('api.version'), api.version],
          [t('api.last_change'), changes[0] ? t.date(`${changes[0].date}T12:00:00Z`) : t('page.nothing')],
          [t('api.keys'), <span key="keys" className="acts">{account.data.keys ? t(count === 1 ? 'api.keys_one' : 'api.keys_many', { count: t.number(count) }) : t('page.nothing')}<a className="plain" href={link(at('security', { panel: 'api-keys' }))}>{t('api.keys_open')}</a></span>],
        ]} />
      </section>
      <Tabs<Panel>
        label={api.name[t.lang]} prefix="api" value={panel} onChange={setPanel} options={(['guide', 'samples', 'changes'] as const).map((value) => ({ value, label: t(`api.${value}`) }))}
        extra={(value) => value === 'changes' && isNew(api) && <i className="dot"><span className="sr">{t('nav.api_new')}</span></i>}
      />
      <div role="tabpanel" id={`api-panel-${panel}`} aria-labelledby={`api-tab-${panel}`}>
        {panel === 'changes' ? <Changes t={t} api={api} /> : isGuide(state) ? (
          panel === 'guide' ? <Text key={api.id} t={t} guide={state} place={route.doc} asked={route} active={active} onFile={download} /> : (
            <ul className="samples">
              {state.files.map((name) => (
                <li key={name}><div><h3>{name}</h3>{api.files[name] && <p>{api.files[name][t.lang]}</p>}</div><button type="button" className="btn line small" aria-label={t('reports.download_file', { name })} onClick={() => download(name)}><Download size={17} />{t('reports.download')}</button></li>
              ))}
            </ul>
          )
        ) : state && state !== 'loading' ? <p className="none">{state.error} <button type="button" className="plain" onClick={() => load(api)}>{t('page.retry')}</button></p> : <p className="none is-loading">{t('api.loading')}</p>}
      </div>
    </>
  );
}

function Changes({ t, api }: { t: Translator; api: ApiEntry }) {
  const changes = changesOf(api);
  return (
    <div className="changes">
      <p className="note">{t('api.changes_note')}</p>
      {!changes.length && <p className="none">{t('api.changes_none')}</p>}
      <ol>
        {changes.map((change) => (
          <li key={change.id}>
            <time dateTime={change.date}>{t.date(`${change.date}T12:00:00Z`)}</time>
            <div>
              <h3>{change.title[t.lang]}</h3>
              <ul>{change.changes.map((one, index) => <li key={index}><b className={`type is-${one.type}`}>{t(`api.type_${one.type}`)}</b><p>{withCode(one.text[t.lang])}</p></li>)}</ul>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
/** `code` in a text stands between backquotes. */
const withCode = (text: string) => text.split('`').map((piece, index) => (index % 2 ? <code key={index}>{piece}</code> : piece));

/** The guide with its contents beside it, which follow the reading. */
function Text({ t, guide, place, asked, active, onFile }: { t: Translator; guide: Guide; place: string | null; asked: unknown; active: boolean; onFile: (name: string) => void }) {
  const article = useRef<HTMLElement>(null);
  /** Picked in the contents: stays marked until the reader scrolls by hand. */
  const pinned = useRef(false);
  const doc = useMemo(() => convertGuide(guide.markdown, t('api.copy')), [guide, t]);
  const [open, setOpen] = useState(doc.sections[0]?.id);
  // The guide is our own text from the server; the converter escapes everything it does not turn into markup.
  const html = useMemo(() => ({
    __html: doc.sections.map((section) => `<section id="${section.id}"><h2>${section.number ? `<i>${section.number}</i>` : ''}<span>${section.id === 'api-doc-overview' ? escape(doc.title || 'Overview') : section.titleHtml}</span></h2>${section.html}</section>`).join(''),
  }), [doc]);

  const goTo = (id: string, smooth = true) => {
    const target = document.getElementById(id);
    if (!target) return;
    const section = target.closest('section')?.id;
    if (section) { pinned.current = true; setOpen(section); }
    const still = !smooth || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  };
  useLayoutEffect(() => { if (active && place) goTo(placeId(place), false); }, [active, place, asked]);

  useEffect(() => {
    if (!active) return;
    const follow = () => {
      const sections = [...(article.current?.querySelectorAll(':scope > section') ?? [])];
      if (pinned.current || !sections.length) return;
      // The last section may be too short to ever reach the line, so at the end of the page it is the one.
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      const line = window.innerHeight * 0.3;
      setOpen((end ? sections[sections.length - 1] : sections.filter((section) => section.getBoundingClientRect().top <= line).pop() ?? sections[0]).id);
    };
    const free = () => { pinned.current = false; };
    const onKey = (event: globalThis.KeyboardEvent) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) free(); };
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('wheel', free, { passive: true });
    window.addEventListener('touchmove', free, { passive: true });
    window.addEventListener('keydown', onKey);
    follow();
    return () => {
      window.removeEventListener('scroll', follow);
      window.removeEventListener('wheel', free);
      window.removeEventListener('touchmove', free);
      window.removeEventListener('keydown', onKey);
    };
  }, [active, html]);

  const onClick = async (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    const copy = target.closest<HTMLElement>('[data-copy]');
    if (copy) {
      const code = copy.closest('.doc-code')?.querySelector('code')?.textContent ?? '';
      let said = t('api.copied');
      try { await navigator.clipboard.writeText(code); } catch { said = t('api.not_copied'); }
      copy.textContent = said;
      window.setTimeout(() => { copy.textContent = t('api.copy'); }, 1600);
      return;
    }
    const file = target.closest<HTMLElement>('[data-api-file]');
    if (file) { event.preventDefault(); onFile(file.dataset.apiFile!); return; }
    const inside = target.closest<HTMLElement>('[data-doc-anchor]');
    if (inside) { event.preventDefault(); goTo(placeId((inside.getAttribute('href') ?? '').split('#').pop()!)); }
  };
  return (
    <div className="guide">
      <nav aria-label={t('api.contents')}>
        <h3>{t('api.contents')}</h3>
        <ol>{doc.sections.map((section) => <li key={section.id}><button type="button" aria-current={section.id === open || undefined} onClick={() => goTo(section.id)}><i>{section.number}</i>{section.id === 'api-doc-overview' ? t('api.overview') : section.title}</button></li>)}</ol>
      </nav>
      <div>
        {t.lang !== 'en' && <p className="note">{t('api.english')}</p>}
        <article ref={article} lang="en" className="guide-text" onClick={onClick} dangerouslySetInnerHTML={html} />
      </div>
    </div>
  );
}
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
