import { Info as Icon } from 'lucide-react';
import { HELP, type HelpTopic } from '../i18n/help';
import type { Translator } from '../i18n';

/** Opens the explanation of a setting. */
export function Info({ t, topic, name, onHelp }: { t: Translator; topic: HelpTopic; name: string; onHelp: (topic: HelpTopic) => void }) {
  const text = HELP[t.lang].open.replace('{0}', name);
  return <button type="button" className="hint" aria-label={text} title={text} onClick={() => onHelp(topic)}><Icon size={17} /></button>;
}
