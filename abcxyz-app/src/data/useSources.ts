import { useEffect, useRef, useState } from 'react';
import { saveBlob } from '../../../app-shared/api';
import { changeMapping, fromServer, guessMapping, isComplete, numberColumns, readTable, sameMapping, toServer, unlinked } from '../domain/source';
import type { Mapping, Source } from '../domain/types';
import type { TextKey, Translator } from '../i18n';
import { datasets, template, TEMPLATE_NAME, type Dataset, type Version } from './api';

export type Mode = Source['mode'];
const saved = (source: Source, dataset: Dataset, version: Version): Source => {
  const mapping = fromServer(version.settings);
  return { ...source, datasetId: dataset.id, datasetName: dataset.name, versionId: version.id, savedVersionId: version.id, savedMapping: mapping };
};

/** What is being prepared in the data window: the sample or a file, until it is used on the page. */
export function useSources({ t, initial, startMode, startFile }: { t: Translator; initial: Source | null; startMode: Mode; startFile: File | null }) {
  const [mode, setModeNow] = useState<Mode>(startMode);
  // A file dropped on the start page is read at once, so nothing else is shown in its place.
  const [sources, setSources] = useState<Partial<Record<Mode, Source | null>>>(initial && !startFile ? { [initial.mode]: initial } : {});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState(initial?.datasetName ?? initial?.fileName.replace(/\.[^.]+$/, '') ?? '');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const source = sources[mode] ?? null;
  const fail = (problem: unknown, fallback: TextKey) => setError(problem instanceof Error && problem.message ? t.message(problem.message) : t(fallback));

  const setMode = (next: Mode) => { setModeNow(next); setError(''); setSaveMessage(''); };

  // The sample is fetched the first time it is looked at.
  const wantsSample = mode === 'template' && !sources.template;
  useEffect(() => {
    if (!wantsSample) return;
    let live = true;
    setLoading(true);
    setError('');
    (async () => {
      const file = new File([await template()], TEMPLATE_NAME, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const table = await readTable(file);
      const mapping: Mapping = { sku: 0, cost: 2, data: table.headers.map((_, index) => index).filter((index) => index >= 3) };
      if (live) setSources((all) => ({ ...all, template: { mode: 'template', fileName: file.name, file, ...table, mapping } }));
    })().catch((problem) => { if (live) fail(problem, 'data.sample_error'); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [wantsSample]); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (file: File) => {
    setMode('custom');
    setLoading(true);
    try {
      const table = await readTable(file);
      setSources((all) => ({ ...all, custom: { mode: 'custom', fileName: file.name, file, ...table, mapping: guessMapping(table) } }));
      setName(file.name.replace(/\.[^.]+$/, ''));
    } catch (problem) { fail(problem, 'data.read_error'); } finally { setLoading(false); }
  };
  const first = useRef(startFile);
  useEffect(() => { const file = first.current; first.current = null; if (file) void upload(file); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openVersion = async (dataset: Dataset, version: Version) => {
    const file = new File([await datasets.original(dataset.id)], dataset.filename);
    const table = await readTable(file);
    setSources((all) => ({ ...all, custom: saved({ mode: 'custom', fileName: dataset.filename, file, ...table, mapping: fromServer(version.settings) }, dataset, version) }));
    setName(dataset.name);
    setMode('custom');
  };

  const map = (change: Partial<Mapping>) => {
    setSaveMessage('');
    setSources((all) => {
      const now = all[mode];
      if (!now) return all;
      const mapping = changeMapping(now.mapping, change);
      return { ...all, [mode]: { ...now, mapping, versionId: sameMapping(mapping, now.savedMapping) ? now.savedVersionId : null } };
    });
  };

  const save = async () => {
    if (!source || !isComplete(source.mapping) || saving) return;
    setSaving(true);
    setError('');
    setSaveMessage('');
    try {
      const mapping = toServer(source.mapping);
      const result = source.datasetId ? await datasets.saveVersion(source.datasetId, mapping) : await datasets.saveNew(new File([source.file], source.fileName), name.trim() || source.fileName, mapping);
      setSources((all) => ({ ...all, [mode]: saved(all[mode]!, result, result.version) }));
      setName(result.name);
      setSaveMessage(source.datasetId ? t('data.saved_version') : t('data.saved_as', { name: result.name }));
    } catch (problem) { fail(problem, 'data.save_error'); } finally { setSaving(false); }
  };

  return {
    mode, setMode, source, loading, error, upload, openVersion, map, name, setName, save, saving, saveMessage,
    complete: isComplete(source?.mapping),
    changed: !!source?.datasetId && !sameMapping(source.mapping, source.savedMapping),
    chooseNumbers: () => { if (source) map({ data: numberColumns(source, source.mapping) }); },
    forget: (id: string) => setSources((all) => ({ ...all, custom: unlinked(all.custom, id) })),
    removeFile: () => { setSources((all) => ({ ...all, custom: null })); setError(''); setSaveMessage(''); },
    downloadTemplate: () => { if (sources.template) saveBlob(sources.template.file, TEMPLATE_NAME); },
  };
}
export type Sources = ReturnType<typeof useSources>;
