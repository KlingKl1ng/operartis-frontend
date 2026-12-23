import { useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { nextOrder, sorted, type Order, type Sortable } from '../domain/sort';
import type { Translator } from '../i18n';

export interface Column<Row> {
  id: string;
  head: string;
  cell: (row: Row) => ReactNode;
  /** What the column is sorted by; without it the column cannot be sorted. */
  by?: (row: Row) => Sortable;
  num?: boolean;
  /** The cell keeps its lines short instead of growing with a long text. */
  long?: boolean;
}

/**
 * Rows with a head to sort by. On a phone every row becomes a small list of its own, and the order is chosen above.
 * A row that leads somewhere has a link or a button in its first cell; a click anywhere else in the row does the same.
 */
export function Table<Row>({ t, label, rows, columns, id, none, first = null, onRow, marked }: {
  t: Translator; label: string; rows: Row[]; columns: Array<Column<Row>>; id: (row: Row) => string; none: string;
  first?: Order | null; onRow?: (row: Row) => void; marked?: string | null;
}) {
  const [order, setOrder] = useState<Order | null>(first);
  const shown = useMemo(() => {
    const column = columns.find((one) => one.id === order?.column);
    return order && column ? sorted(rows, column.by, order.direction, t.lang) : rows;
  }, [rows, columns, order, t.lang]);
  if (!rows.length) return <p className="none">{none}</p>;

  const onClick = (event: MouseEvent, row: Row) => {
    if ((event.target as Element).closest('a, button, input, select, label') || window.getSelection()?.toString()) return;
    onRow!(row);
  };
  const sortable = columns.filter((column) => column.by);
  return (
    <div className="listing">
      {sortable.length > 0 && rows.length > 1 && (
        <div className="listing-sort">
          <label className="field"><span>{t('table.sort')}</span>
            <select value={order?.column ?? ''} onChange={(event) => setOrder(event.target.value ? { column: event.target.value, direction: order?.direction ?? 'ascending' } : null)}>
              <option value="">{t('table.default')}</option>
              {sortable.map((column) => <option key={column.id} value={column.id}>{column.head}</option>)}
            </select>
          </label>
          {order && <button type="button" className="btn line small" onClick={() => setOrder({ ...order, direction: order.direction === 'ascending' ? 'descending' : 'ascending' })}>{order.direction === 'ascending' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}{t(order.direction === 'ascending' ? 'table.up' : 'table.down')}</button>}
        </div>
      )}
      <div className="scroll" tabIndex={0} role="region" aria-label={label}>
        <table className="figures list" aria-label={label}>
          <thead>
            <tr>{columns.map((column) => {
              const by = order?.column === column.id ? order.direction : undefined;
              return (
                <th key={column.id} scope="col" className={column.num ? 'num' : undefined} aria-sort={by ?? (column.by ? 'none' : undefined)}>
                  {column.by ? <button type="button" onClick={() => setOrder(nextOrder(order, column.id))}>{column.head}{by && (by === 'ascending' ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />)}</button> : column.head || <span className="sr">{t('table.actions')}</span>}
                </th>
              );
            })}</tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={id(row)} id={`row-${id(row)}`} className={`${onRow ? 'is-ready' : ''} ${marked === id(row) ? 'is-marked' : ''}`} onClick={onRow ? (event) => onClick(event, row) : undefined}>
                {columns.map((column) => <td key={column.id} data-label={column.head || undefined} className={[column.num && 'num', column.long && 'is-long'].filter(Boolean).join(' ') || undefined}><div>{column.cell(row)}</div></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
