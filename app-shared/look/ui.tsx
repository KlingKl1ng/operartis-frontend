import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const reachable = 'button:not(:disabled, [tabindex="-1"]), a[href], input:not(:disabled, [hidden]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';

// The open windows, the top one last: only that one answers the keyboard.
const windows: HTMLElement[] = [];

/** Keeps the keyboard inside a window while it is open, closes it on Escape, and gives the focus back afterwards. */
export function useWindow(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const element = ref.current;
    if (!element) return;
    (element.querySelector<HTMLElement>('[data-first]') ?? element.querySelector<HTMLElement>(reachable))?.focus({ preventScroll: true });
    windows.push(element);
    // Listens on the document, so that a field inside can keep Escape for itself.
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || windows[windows.length - 1] !== element) return;
      if (event.key === 'Escape') { event.preventDefault(); close.current(); return; }
      if (event.key !== 'Tab') return;
      const all = [...element.querySelectorAll<HTMLElement>(reachable)].filter((node) => node.getClientRects().length);
      const first = all[0];
      const last = all[all.length - 1];
      if (!first) return;
      const at = document.activeElement;
      if (event.shiftKey && (at === first || !element.contains(at))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (at === last || !element.contains(at))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const scroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      windows.splice(windows.indexOf(element), 1);
      document.documentElement.style.overflow = scroll;
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [ref]);
}

/** A panel that slides in from the right: settings, explanations. */
export function Drawer({ title, closeLabel, onClose, children, wide }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  return createPortal(
    <div className="layer">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className={`drawer ${wide ? 'is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2 className="big">{title}</h2><button type="button" className="square" onClick={onClose} aria-label={closeLabel} title={closeLabel}><X size={20} /></button></header>
        <div className="drawer-body">{children}</div>
      </section>
    </div>, document.body);
}

/** A short message or question in the middle of the page. */
export function Ask({ title, text, yes, no, onYes, onClose }: { title: string; text: string; yes: string; no?: string; onYes: () => void; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  return createPortal(
    <div className="layer is-middle">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className="ask-box" role="alertdialog" aria-modal="true" aria-label={title} aria-describedby="ask-text">
        <h2 className="big">{title}</h2>
        <p id="ask-text">{text}</p>
        <div className="acts">
          <button type="button" className="btn dark" data-first onClick={onYes}>{yes}</button>
          {no && <button type="button" className="btn line" onClick={onClose}>{no}</button>}
        </div>
      </section>
    </div>, document.body);
}

/** Views of one thing, chosen by an underlined word. */
export function Tabs<T extends string>({ label, value, options, onChange, prefix, extra }: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  /** Ties each tab to its panel: `${prefix}-panel-${value}`. */
  prefix: string;
  extra?: (value: T) => ReactNode;
}) {
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const to = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: options.length - 1 }[event.key];
    if (to == null) return;
    event.preventDefault();
    const next = options[(to + options.length) % options.length];
    onChange(next.value);
    document.getElementById(`${prefix}-tab-${next.value}`)?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {options.map((option, index) => (
        <span key={option.value} role="presentation">
          <button
            type="button"
            role="tab"
            id={`${prefix}-tab-${option.value}`}
            aria-controls={`${prefix}-panel-${option.value}`}
            aria-selected={option.value === value}
            tabIndex={option.value === value ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >{option.label}</button>
          {extra?.(option.value)}
        </span>
      ))}
    </div>
  );
}

/** One of a few, side by side; the chosen one is underlined. */
export function Choice<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: Array<{ value: T; label: string }>; onChange: (value: T) => void; disabled?: boolean }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map((option) => <button key={option.value} type="button" aria-pressed={option.value === value} disabled={disabled} onClick={() => onChange(option.value)}>{option.label}</button>)}
    </div>
  );
}

export function Switch({ on, onChange, label, note, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; note?: ReactNode; disabled?: boolean }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <i aria-hidden="true" />
      <span>{label}{note && <small>{note}</small>}</span>
    </label>
  );
}

/** A tick box; `some` is the state between all and none. */
export function Tick({ on, some, onChange, label, disabled }: { on: boolean; some?: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <input
      type="checkbox"
      className="tickbox"
      aria-label={label}
      checked={on}
      disabled={disabled}
      ref={(element) => { if (element) element.indeterminate = !!some && !on; }}
      onChange={onChange}
    />
  );
}
