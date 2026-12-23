import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Message } from '../data/useTold';
import type { Translator } from '../i18n';

function One({ t, message, onClose }: { t: Translator; message: Message; onClose: () => void }) {
  const [held, setHeld] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;
  // It stays as long as somebody points at it or has the keyboard in it.
  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(() => close.current(), message.wrong ? 8000 : 4500);
    return () => window.clearTimeout(timer);
  }, [held, message.wrong]);
  return (
    <li className={message.wrong ? 'is-bad' : ''} role={message.wrong ? 'alert' : 'status'} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <p>{message.text}</p>
      <button type="button" className="square" onClick={onClose} aria-label={t('page.close')} title={t('page.close')}><X size={18} /></button>
    </li>
  );
}

/** What was just done, or went wrong, at the edge of the page. */
export function Told({ t, messages, onClose }: { t: Translator; messages: Message[]; onClose: (id: number) => void }) {
  return <ul className="tolds" aria-label={t('page.told')}>{messages.map((message) => <One key={message.id} t={t} message={message} onClose={() => onClose(message.id)} />)}</ul>;
}
