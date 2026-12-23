import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { columnRoles } from '../../domain/roles';
import type { Mapping } from '../../domain/types';
import type { TextKey, Translator } from '../../i18n';
import type { FilePreview } from '../../parsing/preview';

const PAGE = 20;

/** The file as it is, with what each column is used for. Columns that are not used stand back. */
export function Preview({ t, file, mapping }: { t: Translator; file: FilePreview & { hidden: number }; mapping: Mapping }) {
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [file]);
  const roleOf = columnRoles(mapping);
  const roles = file.columns.map((column) => roleOf(column.name));
  const isText = (index: number) => ['sku', 'date', 'none'].includes(roles[index]) && !file.columns[index].date;
  const from = page * PAGE;
  const to = Math.min(file.rows.length, from + PAGE);
  return (
    <section className="preview" aria-label={t('data.preview')}>
      <div className="preview-bar"><h3>{t('data.preview')}</h3></div>
      <div className="scroll is-data" tabIndex={0} role="region" aria-label={t('data.preview')}>
        <table className="figures">
          <thead>
            <tr>
              {file.columns.map((column, index) => <th key={index} scope="col" data-role={roles[index]} className={isText(index) ? undefined : 'num'}><small>{t(`data.role_${roles[index]}` as TextKey)}</small>{column.date ? t.date(column.date) : column.name}</th>)}
              {file.hidden > 0 && <td className="num">+{t.number(file.hidden)}</td>}
            </tr>
          </thead>
          <tbody>
            {file.rows.slice(from, to).map((row, at) => <tr key={from + at}>{row.map((value, index) => <td key={index} data-role={roles[index]} className={isText(index) ? undefined : 'num'}>{value}</td>)}{file.hidden > 0 && <td className="num">…</td>}</tr>)}
          </tbody>
        </table>
      </div>
      {file.rows.length > PAGE && (
        <div className="preview-foot">
          <p>{t('data.rows', { first: t.number(from + 1), last: t.number(to), total: t.number(file.rows.length) })}</p>
          <span>
            <button type="button" className="square" disabled={!page} aria-label={t('data.previous_rows')} title={t('data.previous_rows')} onClick={() => setPage(page - 1)}><ChevronLeft size={20} /></button>
            <button type="button" className="square" disabled={to >= file.rows.length} aria-label={t('data.next_rows')} title={t('data.next_rows')} onClick={() => setPage(page + 1)}><ChevronRight size={20} /></button>
          </span>
        </div>
      )}
    </section>
  );
}
