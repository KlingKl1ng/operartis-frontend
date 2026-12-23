import { useRef, useState, type DragEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import type { TextKey, Translator } from '../i18n';
import { ACCEPTED, type DataView } from './data/DataWindow';

/** Before there is an input: what the page does, and three ways in. */
export function Start({ t, onData }: { t: Translator; onData: (view: DataView, file?: File) => void }) {
  const field = useRef<HTMLInputElement>(null);
  const [dropping, setDropping] = useState(false);
  const ways: Array<{ name: TextKey; hint: TextKey; go: () => void }> = [
    { name: 'page.start_own', hint: 'page.start_own_hint', go: () => field.current?.click() },
    { name: 'page.start_saved', hint: 'page.start_saved_hint', go: () => onData('saved') },
    { name: 'page.start_sample', hint: 'page.start_sample_hint', go: () => onData('sample') },
  ];
  return (
    <main
      className={`start ${dropping ? 'is-dropping' : ''}`}
      onDragOver={(event: DragEvent) => { if ([...event.dataTransfer.types].includes('Files')) { event.preventDefault(); setDropping(true); } }}
      onDragLeave={(event: DragEvent) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false); }}
      onDrop={(event: DragEvent) => { event.preventDefault(); setDropping(false); const file = event.dataTransfer.files[0]; if (file) onData('own', file); }}
    >
      <div className="start-words">
        <h2 className="big">{t('page.start_title')}</h2>
        <p>{t('page.start_lead')}</p>
        <ul>
          {ways.map((way) => (
            <li key={way.name}><button type="button" onClick={way.go}><span><strong>{t(way.name)}</strong><small>{t(way.hint)}</small></span><ArrowRight size={24} aria-hidden="true" /></button></li>
          ))}
        </ul>
        <input ref={field} type="file" accept={ACCEPTED.join(',')} hidden aria-label={t('page.start_own')} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onData('own', file); }} />
      </div>
      <div className="start-picture" aria-hidden="true">
        {dropping ? <p className="big">{t('page.drop_here')}</p> : (
          <>
            <p>{t('page.example')}</p>
            {/* The drawing beside the sign-in form of this tool: cases finding their place in the theatres. */}
            <img className="start-plan" src="/assets/sign-in-theatres.svg" alt="" />
          </>
        )}
      </div>
    </main>
  );
}

/** The module is switched off on this server, or not open for this account. */
export function Closed({ t }: { t: Translator }) {
  return (
    <main className="overview closed">
      <h2 className="big">{t('page.closed_title')}</h2>
      <p>{t('page.closed_text')}</p>
      <p className="acts"><a className="btn dark" href="/contact">{t('page.closed_contact')}</a></p>
    </main>
  );
}
