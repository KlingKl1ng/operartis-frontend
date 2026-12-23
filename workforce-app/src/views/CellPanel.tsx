import { useEffect, useRef, type CSSProperties } from 'react';
import { Lock, LockOpen, X } from 'lucide-react';
import type { RosterState } from '../data/useRoster';
import { shiftColor } from '../domain/colors';
import { personName, shiftTimes } from '../domain/roster';
import type { CellBreak, CellChoice } from '../domain/types';
import type { Translator } from '../i18n';

/** One day of one person: what it holds, every other choice with the rules it would break, and the lock. */
export function CellPanel({ t, f, dark, focus }: { t: Translator; f: RosterState; dark: boolean; /** Opened with the keyboard: it goes on in here. */ focus: boolean }) {
  const { cell, roster } = f;
  const box = useRef<HTMLElement>(null);
  const place = cell && `${cell.staffId}|${cell.date}`;
  useEffect(() => { if (focus) box.current?.focus({ preventScroll: true }); }, [place, focus]);
  if (!cell || !roster) return null;
  const { scenario } = roster;
  const { answer } = cell;
  const person = scenario.staff.find((item) => item.id === cell.staffId);
  const nameOf = (rows: Array<{ id: string; name: string }>, id: string) => rows.find((item) => item.id === id)?.name ?? id;
  const now = answer?.current[0];
  const shiftOf = (id: string) => scenario.shifts.find((item) => item.id === id);
  const busy = f.checking || f.busy;
  const close = () => {
    f.closeCell();
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`td[data-p="${CSS.escape(cell.staffId)}"][data-d="${cell.date}"]`)?.focus({ preventScroll: true }));
  };
  const choice = (item: CellChoice) => {
    const shift = shiftOf(item.shift_id);
    return (
      <li key={`${item.shift_id}|${item.ward_id}|${item.skill_id}`} className={item.current ? 'is-now' : undefined}>
        <span className="shift" style={{ '--c': shiftColor(scenario, item.shift_id, dark) } as CSSProperties}>{item.shift_id}</span>
        <div>
          <p><b>{shift?.name ?? item.shift_id}</b> {shift && shiftTimes(shift)}</p>
          <p className="note">{nameOf(scenario.wards, item.ward_id)}, {nameOf(scenario.skills, item.skill_id)}</p>
          <p className={`note ${item.minimum > item.planned ? 'is-wrong' : ''}`}>{t('cell.staffing', { have: t.number(item.planned), need: t.number(item.minimum) })}</p>
          {!item.allowed && <Breaks t={t} items={item.breaks} />}
        </div>
        <Pick t={t} current={item.current} allowed={item.allowed} off={busy || answer!.locked} label={`${shift?.name ?? item.shift_id}, ${nameOf(scenario.wards, item.ward_id)}, ${nameOf(scenario.skills, item.skill_id)}`} onPick={() => f.chooseCell({ shift_id: item.shift_id, ward_id: item.ward_id, skill_id: item.skill_id }, item.allowed)} />
      </li>
    );
  };
  const dayOff = answer && (
    <li key="off" className={answer.off.current ? 'is-now' : undefined}>
      <span className="shift is-off">–</span>
      <div><p><b>{t('cell.off')}</b></p>{!answer.off.allowed && <Breaks t={t} items={answer.off.breaks} />}</div>
      <Pick t={t} current={answer.off.current} allowed={answer.off.allowed} off={busy || answer.locked} label={t('cell.off')} onPick={() => f.chooseCell(null, answer.off.allowed)} />
    </li>
  );
  const allowed = answer?.choices.filter((item) => item.allowed) ?? [];
  const blocked = answer?.choices.filter((item) => !item.allowed) ?? [];
  return (
    <section ref={box} tabIndex={-1} className="desk-side cell-panel" aria-label={t('cell.title')} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); close(); } }}>
      <header>
        <div><h3>{person ? personName(person) : cell.staffId}</h3><p>{t.day(cell.date, 'long')}</p></div>
        <button type="button" className="square" onClick={close} aria-label={t('page.close')} title={t('page.close')}><X size={20} /></button>
      </header>
      {cell.trouble && <p className="callout is-wrong" role="alert">{cell.trouble}</p>}
      {!answer && !cell.trouble && <p className="none" role="status">{t('cell.loading')}</p>}
      {answer && (
        <>
          <p className="cell-now">{answer.absent ? t('cell.absent') : now ? `${shiftOf(now.shift_id)?.name ?? now.shift_id}, ${nameOf(scenario.wards, now.ward_id)}, ${nameOf(scenario.skills, now.skill_id)}` : t('cell.off')}</p>
          <button type="button" className="btn line small" disabled={busy} aria-pressed={answer.locked} onClick={() => f.lockCell(!answer.locked)}>{answer.locked ? <LockOpen size={17} aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}{t(answer.locked ? 'cell.unlock' : 'cell.lock')}</button>
          <p className="note">{t(answer.locked ? 'cell.locked_hint' : 'cell.hint')}</p>
          <h4>{t('cell.allowed')}</h4>
          <ul className="choices">{allowed.map(choice)}{answer.off.allowed && dayOff}</ul>
          {!allowed.length && !answer.off.allowed && <p className="note">{t('cell.none_allowed')}</p>}
          {(blocked.length > 0 || !answer.off.allowed) && <><h4>{t('cell.blocked')}</h4><ul className="choices">{blocked.map(choice)}{!answer.off.allowed && dayOff}</ul></>}
        </>
      )}
    </section>
  );
}

function Pick({ t, current, allowed, off, label, onPick }: { t: Translator; current: boolean; allowed: boolean; off: boolean; label: string; onPick: () => void }) {
  if (current) return <span className="is-goldt">{t('cell.now')}</span>;
  const words = t(allowed ? 'cell.choose' : 'cell.choose_anyway');
  return <button type="button" className="plain" disabled={off} aria-label={`${words}: ${label}`} onClick={onPick}>{words}</button>;
}

/** The rules a choice would break. */
function Breaks({ t, items }: { t: Translator; items: CellBreak[] }) {
  return (
    <ul className="breaks">
      {items.map((item, index) => (
        <li key={`${item.code}-${index}`}>{[t.maybe(`breach.${item.code}`, item.message), item.date && t.day(item.date), item.actual !== null && item.limit !== null && t('rules.limit', { actual: t.number(item.actual, 0, 1), limit: t.number(item.limit, 0, 1) })].filter(Boolean).join(' · ')}</li>
      ))}
    </ul>
  );
}
