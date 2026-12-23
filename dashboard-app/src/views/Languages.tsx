import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { findLanguages, languageName, MOST_LANGUAGES } from '../domain/languages';
import type { Translator } from '../i18n';

/** Up to three languages, chosen from a list one can search. */
export function Languages({ t, value, onChange }: { t: Translator; value: string[]; onChange: (codes: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  /** The chosen ones come first in the list as it was opened, so that a row does not jump away when it is ticked. */
  const first = useRef(value);
  const found = open ? findLanguages(t.lang, search, first.current) : [];
  const full = value.length >= MOST_LANGUAGES;

  const show = (next: boolean) => { first.current = value; setSearch(''); setActive(0); setOpen(next); if (!next) button.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  useEffect(() => { list.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [active, open]);

  const toggle = (code: string) => { if (value.includes(code)) onChange(value.filter((one) => one !== code)); else if (!full) onChange([...value, code]); };
  const onKeyDown = (event: KeyboardEvent) => {
    const to = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: found.length - 1 }[event.key];
    if (event.key === 'Escape') { event.preventDefault(); show(false); return; }
    if (event.key === 'Enter') { event.preventDefault(); if (found[active]) toggle(found[active].code); return; }
    if (to === undefined || !found.length || ((event.key === 'Home' || event.key === 'End') && search)) return;
    event.preventDefault();
    setActive((to + found.length) % found.length);
  };
  return (
    <div className="field is-wide languages" ref={box} onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
      <span id={`${id}-name`}>{t('profile.languages')}</span>
      <button ref={button} type="button" className="languages-open" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${id}-name ${id}-value`} onClick={() => show(!open)}>
        <span id={`${id}-value`} className={value.length ? '' : 'is-empty'}>{value.length ? value.map((code) => languageName(code, t.lang)).join(', ') : t('profile.languages_none')}</span><ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="languages-list">
          <input
            type="text" autoFocus role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={found[active] ? `${id}-${found[active].code}` : undefined} autoComplete="off"
            aria-label={t('profile.languages_search')} placeholder={t('profile.languages_search')} value={search} onChange={(event) => { setSearch(event.target.value); setActive(0); }} onKeyDown={onKeyDown}
          />
          <p className="note" role="status">{full ? t('profile.languages_limit') : t('profile.languages_count', { count: value.length })}</p>
          <ul ref={list} id={`${id}-list`} role="listbox" aria-multiselectable="true" aria-label={t('profile.languages')}>
            {found.map((language, index) => {
              const chosen = value.includes(language.code);
              return (
                <li key={language.code} id={`${id}-${language.code}`} role="option" aria-selected={chosen} aria-disabled={(full && !chosen) || undefined} className={index === active ? 'is-active' : ''} onPointerDown={(event) => event.preventDefault()} onClick={() => { setActive(index); toggle(language.code); }}>
                  <span>{language.name}</span>{chosen && <Check size={18} aria-hidden="true" />}
                </li>
              );
            })}
          </ul>
          {!found.length && <p className="none">{t('profile.languages_nothing')}</p>}
        </div>
      )}
    </div>
  );
}
