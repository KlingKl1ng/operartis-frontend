// Figures and their changes in words, for the board, the page of an item and the table of a P&L.
import { changeFrom } from '../data/timeline';
import { fmtNumber, fmtValue } from '../domain/format';
import type { StatementTableRow } from '../domain/types';
import type { Translator } from '../i18n';

/** A share with its sign: +4.1 %. */
export const signedShare = (value: number, locale: string) => `${value > 0.0005 ? '+' : value < -0.0005 ? '−' : ''}${fmtNumber(Math.abs(value) * 100, 1, 1, locale)}%`;

/** The change of a figure as the board and the page of an item write it. */
export const changeText = (change: number, points: boolean | undefined, t: Translator) => (points ? `${signedShare(change, t.numberLocale).slice(0, -1)} ${t('groups.points')}` : signedShare(change, t.numberLocale));

/** A figure of a row as it is written: with the decimals of its history, a margin in percent. */
export const statementFigure = (row: Pick<StatementTableRow, 'decimals' | 'percent'>, value: number | null, t: Translator): string => (
  value == null ? '—' : row.percent ? `${fmtNumber(value, 1, 1, t.numberLocale)}%` : fmtValue(value, row.decimals, t.numberLocale)
);
/** A range in words; nothing for a row that never missed, whose range would claim to be certain. */
export const statementRange = (row: Pick<StatementTableRow, 'decimals' | 'percent'>, range: [number, number] | null, t: Translator): string => (
  range && range[0] !== range[1] ? t('pnl.span', { from: statementFigure(row, range[0], t), to: statementFigure(row, range[1], t) }) : ''
);
/** How a figure moved against the year before; in points for a margin. */
export const statementChange = (row: Pick<StatementTableRow, 'percent'>, value: number | null, before: number | null, t: Translator): string => {
  if (value == null || before == null) return '';
  if (row.percent) return changeText((value - before) / 100, true, t);
  const change = changeFrom([before], value);
  return change == null ? '' : changeText(change, false, t);
};
