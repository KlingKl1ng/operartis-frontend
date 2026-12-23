import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { requests } from '../api/client';
import type { Artifact } from '../api/types';
import { Head, Loaded, ToolLink, When } from './Parts';
import type { Page } from './shared';
import { Statistics } from './Statistics';
import { Table, type Column } from './Table';

/** Files that can still be downloaded, and all runs in figures. */
export function Reports({ t, account, tell }: Page) {
  const [busy, setBusy] = useState<string | null>(null);
  const columns = useMemo((): Array<Column<Artifact>> => {
    const download = async (file: Artifact) => {
      setBusy(file.id);
      tell('');
      try { await requests.download(file); tell(t('reports.downloaded', { name: file.filename })); } catch (error) { tell(t.error(error, 'reports.not_downloaded'), true); }
      setBusy(null);
    };
    return [
      { id: 'file', head: t('table.file'), long: true, by: (file) => file.filename, cell: (file) => <b>{file.filename}</b> },
      { id: 'tool', head: t('table.tool'), by: (file) => t.tool(file.module), cell: (file) => <ToolLink t={t} module={file.module} /> },
      { id: 'size', head: t('table.size'), num: true, by: (file) => file.byte_size, cell: (file) => t.bytes(file.byte_size) },
      { id: 'created', head: t('table.created'), by: (file) => file.created_at, cell: (file) => <When t={t} at={file.created_at} /> },
      { id: 'expires', head: t('table.expires'), by: (file) => file.expires_at, cell: (file) => <When t={t} at={file.expires_at} /> },
      { id: 'do', head: '', cell: (file) => <button type="button" className="btn line small" disabled={busy === file.id} aria-label={t('reports.download_file', { name: file.filename })} onClick={() => download(file)}><Download size={17} />{t('reports.download')}</button> },
    ];
  }, [t, busy, tell]);
  return (
    <>
      <Head title={t('reports.title')}>{t('reports.lead', { days: t.number(account.data.overview?.retention_days || 180) })}</Head>
      <section className="block" aria-label={t('reports.files')}>
        <h3>{t('reports.files')}</h3>
        <Loaded t={t} account={account} part="artifacts">{(files) => <Table t={t} label={t('reports.files')} rows={files} columns={columns} id={(file) => file.id} none={t('reports.none')} />}</Loaded>
      </section>
      <Loaded t={t} account={account} part="statistics">{(figures) => <Statistics t={t} figures={figures} title={t('stats.title')} />}</Loaded>
    </>
  );
}
