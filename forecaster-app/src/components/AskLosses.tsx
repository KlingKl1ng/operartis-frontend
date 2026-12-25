import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useWindow } from '../../../app-shared/look/ui';
import { fmtNumber } from '../domain/format';
import type { Translator } from '../i18n';

/** Before a run that would not follow values below zero: follow them, or stay at zero. */
export function AskLosses({ t, losses, total, onAnswer, onClose }: { t: Translator; losses: { values: number; lines: number }; total: number; onAnswer: (allow: boolean) => void; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, onClose);
  const n = (value: number) => fmtNumber(value, 0, 0, t.numberLocale);
  return createPortal(
    <div className="layer is-middle">
      <div className="shade" onClick={onClose} aria-hidden="true" />
      <section ref={ref} className="ask-box" role="alertdialog" aria-modal="true" aria-label={t('page.losses_title')} aria-describedby="losses-text">
        <h2 className="big">{t('page.losses_title')}</h2>
        <p id="losses-text">{t('page.losses_text', { values: n(losses.values), lines: n(losses.lines), total: n(total) })}</p>
        <div className="acts">
          <button type="button" className="btn dark" data-first onClick={() => onAnswer(true)}>{t('page.losses_allow')}</button>
          <button type="button" className="btn line" onClick={() => onAnswer(false)}>{t('page.losses_keep')}</button>
          <button type="button" className="plain" onClick={onClose}>{t('page.confirm_cancel')}</button>
        </div>
      </section>
    </div>, document.body);
}
