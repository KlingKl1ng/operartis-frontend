// Order of the rows in a table: a click on a column sorts it upwards, a second one downwards, a third one goes back.

export type Direction = 'ascending' | 'descending';
export interface Order { column: string; direction: Direction }
export type Sortable = string | number | null | undefined;

export const nextOrder = (now: Order | null, column: string): Order | null => (
  now?.column !== column ? { column, direction: 'ascending' } : now.direction === 'ascending' ? { column, direction: 'descending' } : null
);

const isEmpty = (value: Sortable) => value === null || value === undefined || value === '';
/** Empty cells stay at the end either way; rows that are equal keep their order. */
export function sorted<Row>(rows: Row[], value: ((row: Row) => Sortable) | undefined, direction: Direction, lang: string): Row[] {
  if (!value) return rows;
  const compare = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' }).compare;
  return [...rows].sort((one, other) => {
    const [left, right] = [value(one), value(other)];
    if (isEmpty(left) || isEmpty(right)) return Number(isEmpty(left)) - Number(isEmpty(right));
    const result = typeof left === 'number' && typeof right === 'number' ? left - right : compare(String(left), String(right));
    return direction === 'descending' ? -result : result;
  });
}
