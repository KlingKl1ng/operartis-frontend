import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CellValue, Source } from '../../domain/types';
import type { Translator } from '../../i18n';

const PAGE = 20;

/** The file as it is, with the role each column has. Columns that are not used stand back. */
export function Preview({ t, source }: { t: Translator; source: Source }) {
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [source.file]);
  const { headers, rows, mapping } = source;
  const role = (index: number) => (index === mapping.sku ? 'sku' : index === mapping.cost ? 'cost' : mapping.data.includes(index) ? 'period' : 'none');
  const isText = (index: number) => role(index) === 'sku' || role(index) === 'none';
  const write = (value: CellValue, index: number) => (typeof value === 'number' && index !== mapping.sku ? t.number(value, 0, 2) : String(value ?? ''));
  const from = page * PAGE;
  const to = Math.min(rows.length, from + PAGE);
  return (
    <section className="preview" aria-label={t('data.preview')}>
      <div className="preview-bar"><h3>{t('data.preview')} <small>{t.items(rows.length)} · {t.periods(mapping.data.length)}</small></h3></div>
      <div className="scroll is-data" tabIndex={0} role="region" aria-label={t('data.preview')}>
        <table className="figures">
          <thead>
            <tr>{headers.map((header, index) => <th key={index} scope="col" data-role={role(index)} className={isText(index) ? undefined : 'num'}><small>{t(`data.role_${role(index)}`)}</small>{header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.slice(from, to).map((row, at) => (
              <tr key={from + at}>{headers.map((_, index) => <td key={index} data-role={role(index)} className={isText(index) ? undefined : 'num'}>{write(row[index] ?? null, index)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > PAGE && (
        <div className="preview-foot">
          <p>{t('data.rows', { first: t.number(from + 1), last: t.number(to), total: t.number(rows.length) })}</p>
          <span>
            <button type="button" className="square" disabled={!page} aria-label={t('data.previous')} title={t('data.previous')} onClick={() => setPage(page - 1)}><ChevronLeft size={20} /></button>
            <button type="button" className="square" disabled={to >= rows.length} aria-label={t('data.next')} title={t('data.next')} onClick={() => setPage(page + 1)}><ChevronRight size={20} /></button>
          </span>
        </div>
      )}
    </section>
  );
}
