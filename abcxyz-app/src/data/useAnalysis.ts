import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { saveBlob } from '../../../app-shared/api';
import { classify, FIRST_LIMITS, matrixOf } from '../domain/classes';
import { dayOf, fillReport, reportName, type ExcelBook } from '../domain/report';
import { analysisRequest } from '../domain/request';
import { unlinked } from '../domain/source';
import type { Item, Limits, Matrix, Measured, Source, Summary } from '../domain/types';
import type { Translator } from '../i18n';
import { analyze } from './api';

declare global { interface Window { ExcelJS?: { Workbook: new () => ExcelBook } } }

/** ExcelJS is large, so it is fetched only when a report is asked for. */
let loading: Promise<void> | null = null;
function loadExcel(): Promise<void> {
  if (window.ExcelJS) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/vendor/exceljs-4.4.0.min.js';
    script.onload = () => resolve();
    script.onerror = () => { loading = null; script.remove(); reject(new Error('ExcelJS')); };
    document.head.append(script);
  });
  return loading;
}

/** The data in use, the limits, and what came out. */
export function useAnalysis(t: Translator) {
  const [source, setSource] = useState<Source | null>(null);
  const [limits, setLimits] = useState<Limits>(FIRST_LIMITS);
  const [measured, setMeasured] = useState<{ items: Measured[]; summary: Summary } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const request = useRef(0);

  // The handle of a limit moves at once; with many items the picture may follow a moment later.
  const drawn = useDeferredValue(limits);
  const items = useMemo<Item[]>(() => measured?.items.map((item) => classify(item, drawn)) ?? [], [measured, drawn]);
  const matrix = useMemo<Matrix>(() => matrixOf(items), [items]);

  const clear = () => { request.current += 1; setMeasured(null); setBusy(false); setFailed(false); };
  const confirmData = (next: Source) => { clear(); setSource(next); };
  const forget = (id: string) => setSource((now) => unlinked(now, id));
  const startOver = () => { clear(); setSource(null); setLimits(FIRST_LIMITS); };

  const run = async () => {
    if (!source || busy) return;
    const own = ++request.current;
    setBusy(true);
    setFailed(false);
    try {
      const answer = await analyze(analysisRequest(source, limits));
      if (own === request.current) setMeasured({ items: answer.analysis_data ?? [], summary: answer.summary });
    } catch (problem) {
      if (own !== request.current) return;
      setFailed(true);
      setNotice(t.message(problem instanceof Error && problem.message ? problem.message : t('page.failed')));
    } finally {
      if (own === request.current) setBusy(false);
    }
  };

  const report = async () => {
    if (!measured || exporting) return;
    setExporting(true);
    try {
      const [, logo] = await Promise.all([loadExcel(), fetch('/icononly_transparent_nobuffer.png').then((answer) => (answer.ok ? answer.arrayBuffer() : null)).catch(() => null)]);
      const book = new window.ExcelJS!.Workbook();
      const format = window.OperartisFormat?.forLanguage(t.lang);
      const now = new Date();
      fillReport(book, {
        items, matrix, summary: measured.summary, logo,
        date: format?.date(dayOf(now)) ?? dayOf(now),
        currency: format?.currency(measured.summary.totalValue) ?? String(measured.summary.totalValue),
        safe: (value) => window.OperartisSecurity?.escapeSpreadsheetFormula(value) ?? value,
      });
      saveBlob(new Blob([await book.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), reportName(now));
    } catch { setNotice(t('page.report_failed')); } finally { setExporting(false); }
  };

  return { source, confirmData, forget, startOver, limits, setLimits, drawn, items, matrix, summary: measured?.summary ?? null, measured: measured?.items ?? null, busy, failed, run, report, exporting, notice, setNotice };
}
export type Analyzer = ReturnType<typeof useAnalysis>;
