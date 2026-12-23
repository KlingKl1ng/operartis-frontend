import { Drawer } from '../../../app-shared/look/ui';
import { HELP, HELP_TOPICS, type HelpTopic } from '../i18n/help';
import { label } from '../components/Label';
import type { Translator } from '../i18n';

/** What each setting does, with an example. Opens at the setting that was asked about. */
export function Help({ t, topic, onClose }: { t: Translator; topic: HelpTopic; onClose: () => void }) {
  const help = HELP[t.lang];
  return (
    <Drawer title={help.panelTitle} closeLabel={help.close} onClose={onClose} wide>
      <p className="note">{help.intro}</p>
      {HELP_TOPICS.map((name) => {
        const entry = help.entries[name];
        return (
          <details key={name} className="help-topic" open={name === topic} ref={(element) => { if (element && name === topic) requestAnimationFrame(() => element.scrollIntoView({ block: 'nearest' })); }}>
            <summary><h3>{label(entry.title)}</h3><p className="note">{label(entry.short)}</p></summary>
            {entry.blocks.map((block, index) => (
              <div key={index}>
                {block.heading && <h4>{label(block.heading)}</h4>}
                {block.text && <p>{label(block.text)}</p>}
                {block.example && <p className="help-example"><strong>{help.example}</strong> {label(block.example)}</p>}
              </div>
            ))}
          </details>
        );
      })}
    </Drawer>
  );
}
