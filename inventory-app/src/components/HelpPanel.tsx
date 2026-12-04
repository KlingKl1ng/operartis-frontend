import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { ChevronDown, Info, Lightbulb, X } from 'lucide-react';
import { HELP, HELP_TOPICS, type HelpTopic } from '../i18n/help';
import type { Translator } from '../i18n';
import { label as symbols } from './Label';

/**
 * The "i" after a setting's name. It sits inside the field's <label>, so it is
 * not a <button>: a button there would become the control the label points to,
 * and a click on the name would open the help instead of the setting.
 */
export function InfoButton({ topic, name, onOpen, t }: { topic: HelpTopic; name: string; onOpen: (topic: HelpTopic) => void; t: Translator }) {
  const open = (event: MouseEvent | KeyboardEvent) => {
    // Keep the label from passing the click on to its control.
    event.preventDefault();
    event.stopPropagation();
    onOpen(topic);
  };
  const text = HELP[t.lang].open.replace('{0}', name);
  return (
    <span
      className="inv-info"
      role="button"
      tabIndex={0}
      aria-label={text}
      title={text}
      onClick={open}
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') open(event); }}
    >
      <Info size={12} aria-hidden="true" />
    </span>
  );
}

/**
 * The settings explained, at the right edge of the page: every topic with a
 * one-line summary, the chosen one opened with its detail and an example. It
 * leaves the sidebar free, so a setting can be changed while reading about it.
 */
export function HelpPanel({ topic, onTopic, onClose, t }: { topic: HelpTopic; onTopic: (topic: HelpTopic) => void; onClose: () => void; t: Translator }) {
  const help = HELP[t.lang];
  const opened = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // The topic asked for is brought into view, also when the panel was already open on another one.
  useEffect(() => {
    opened.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [topic]);

  return (
    <aside className="inv-help" aria-label={help.panelTitle}>
      <header className="inv-help-head">
        <Info size={16} aria-hidden="true" />
        <h2>{help.panelTitle}</h2>
        <button className="ops-icon-button" type="button" onClick={onClose} aria-label={help.close} title={help.close}><X size={17} /></button>
      </header>
      <div className="inv-help-body ops-scroller">
        <p className="inv-help-intro">{help.intro}</p>
        {HELP_TOPICS.map((key) => {
          const entry = help.entries[key];
          const isOpen = key === topic;
          return (
            <section key={key} className={`inv-help-topic ${isOpen ? 'is-open' : ''}`} ref={isOpen ? (node) => { opened.current = node; } : undefined}>
              <button type="button" className="inv-help-toggle" aria-expanded={isOpen} onClick={() => onTopic(key)}>
                <span>
                  <strong>{symbols(entry.title)}</strong>
                  <small>{symbols(entry.short)}</small>
                </span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              {isOpen && (
                <div className="inv-help-detail">
                  {entry.blocks.map((block, index) => (
                    <div key={index} className="inv-help-block">
                      {block.heading && <h3>{symbols(block.heading)}</h3>}
                      {block.text && <p>{symbols(block.text)}</p>}
                      {block.example && (
                        <p className="inv-help-example">
                          <span className="inv-help-example-label"><Lightbulb size={12} aria-hidden="true" /> {help.example}</span>
                          {symbols(block.example)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
}
