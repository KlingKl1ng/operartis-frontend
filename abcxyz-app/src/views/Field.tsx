import { useMemo, useRef, type CSSProperties } from 'react';
import { useWidth } from '../../../app-shared/look/useWidth';
import { ABC, XYZ } from '../domain/classes';
import { placeDots } from '../domain/dots';
import type { Abc, ClassCode, Item, Limits, Matrix, Xyz } from '../domain/types';
import type { TextKey, Translator } from '../i18n';

/** Files up to this size show how the items change their class when a limit moves. */
const MOST_MOVING = 700;

/** The nine classes as nine fields, with the items in them as dots. A field opens the list of its items. */
export function Field({ t, items, matrix, limits, chosen, onChoose, onMeaning }: { t: Translator; items: Item[]; matrix: Matrix; limits: Limits; chosen: ClassCode | null; onChoose: (code: ClassCode | null) => void; onMeaning: () => void }) {
  const [frame, width] = useWidth<HTMLDivElement>(720);
  const small = width < 480;
  const height = small ? 122 : 172;
  const plan = useMemo(() => placeDots(items, { width: width / 3, height, left: small ? 9 : 16, right: small ? 7 : 14, top: small ? 50 : 62, bottom: small ? 27 : 38 }), [items, width, height, small]);
  // On arrival the dots come from anywhere and find their field; afterwards they only move with the limits.
  const first = useRef<Item[] | null>(null);
  first.current ??= items;
  const far = (index: number, salt: number) => ((Math.sin(index * 12.9898 + salt) * 43758.5453) % 1) * 170;

  const name = (letter: Abc | Xyz) => t(`field.${letter.toLowerCase()}` as TextKey);
  const swing = (value: number) => t.number(value, 0, 2);
  const range: Record<Abc | Xyz, string> = {
    A: t('setup.up_to', { value: t.percent(limits.a) }), B: t('setup.up_to', { value: t.percent(limits.b) }), C: t('setup.above', { value: t.percent(limits.b) }),
    X: t('setup.up_to', { value: swing(limits.x) }), Y: t('setup.up_to', { value: swing(limits.y) }), Z: t('setup.above', { value: swing(limits.y) }),
  };
  const row = (abc: Abc) => XYZ.reduce((sum, xyz) => { const cell = matrix[`${abc}${xyz}`]; return { count: sum.count + cell.count, share: sum.share + cell.pctValue }; }, { count: 0, share: 0 });
  return (
    <section className="field-part" aria-labelledby="field-title">
      <header className="part-head"><h3 id="field-title">{t('field.title')}</h3><button type="button" className="plain" onClick={onMeaning}>{t('field.meaning')}</button></header>
      <div className="nine" style={{ '--high': `${height}px` } as CSSProperties}>
        <div className="nine-top" aria-hidden="true">{XYZ.map((letter) => <p key={letter} className={`is-${letter}`}><b>{letter}</b> <span>{name(letter)}</span><small>{range[letter]}</small></p>)}</div>
        <div className="nine-side" aria-hidden="true">
          {ABC.map((letter) => { const sum = row(letter); return <p key={letter}><b>{letter}</b> <span>{name(letter)}</span><small>{range[letter]}</small><small className="nine-sum">{t.items(sum.count)}<br />{t.percent(sum.share, 0, 1)} {t('field.of_value')}</small></p>; })}
        </div>
        <div ref={frame} className="nine-fields">
          {ABC.flatMap((abc) => XYZ.map((xyz) => {
            const code = `${abc}${xyz}` as ClassCode;
            const cell = matrix[code];
            return (
              <button key={code} type="button" className={`is-${xyz} ${cell.count ? '' : 'is-empty'}`} aria-pressed={chosen === code} disabled={!cell.count} aria-label={`${code}, ${name(abc)}, ${name(xyz)}: ${t.items(cell.count)}, ${t.percent(cell.pctValue, 0, 1)} ${t('field.of_value')}`} onClick={() => onChoose(chosen === code ? null : code)}>
                <b>{code}</b>
                <span className="nine-value">{cell.count > 0 && <><strong>{t.percent(cell.pctValue, 0, 1)}</strong><small>{t('field.of_value')}</small></>}</span>
                <small className="nine-count">{!cell.count ? t('field.none') : small ? t.items(cell.count) : t('field.cell', { items: t.items(cell.count), share: t.percent(cell.pctCount, 0, 1) })}</small>
              </button>
            );
          }))}
          <svg width={width} height={height * 3} aria-hidden="true" className={items.length <= MOST_MOVING ? 'is-moving' : undefined}>
            {plan.dots.map((dot, index) => (
              <circle key={dot.key} r={Math.max(2, plan.pitch * 0.4)} className={`is-${dot.code[0]} is-${dot.code[1]}`} style={{ transform: `translate(${dot.x}px,${dot.y}px)`, ...(items.length <= MOST_MOVING && { '--x': `${far(index, 1)}px`, '--y': `${far(index, 2)}px`, '--w': `${(index % 9) * 0.05}s` }) } as CSSProperties} />
            ))}
          </svg>
        </div>
      </div>
      <p className="note">{plan.perDot === 1 ? t('field.dot_one') : t('field.dot_many', { count: t.number(plan.perDot) })}</p>
    </section>
  );
}
