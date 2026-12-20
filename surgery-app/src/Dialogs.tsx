// The popups: where the input comes from, and the facts of one case.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CalendarX2, Check, DoorClosed, Download, FileSpreadsheet, FolderOpen, Hospital, ListX, Lock, LockOpen, Move, Plus, Stethoscope, Trash2, Upload, UserX, X } from 'lucide-react';
import { listSaved, listTemplates } from './api';
import type { TextKey, Translator } from './i18n';
import { absences, addDays, clock, closuresInPeriod, nameOf, setAway, urgencyColour, urgencyRanks } from './model';
import type { PlannedCase, Scenario, TemplateInfo } from './types';
import type { LangCode } from '../../app-shared/hooks';

export function Dialog({ icon, title, subtitle, onClose, footer, children, t, width }: {
  icon: ReactNode; title: string; subtitle: string; onClose: () => void; footer?: ReactNode; children: ReactNode; t: Translator; width?: number;
}) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="ops-modal-layer" role="presentation">
      <button className="ops-modal-backdrop" type="button" onClick={onClose} aria-label={t('close')} tabIndex={-1} />
      <div className="ops-modal sgs-dialog" role="dialog" aria-modal="true" aria-label={title} style={width ? { width: `min(${width}px, 100%)` } : undefined}>
        <header className="sgs-dialog-header">
          <span className="sgs-dialog-icon">{icon}</span>
          <span><h2>{title}</h2><small>{subtitle}</small></span>
          <button className="ops-icon-button" type="button" onClick={onClose} aria-label={t('close')}><X size={18} /></button>
        </header>
        <div className="sgs-dialog-body ops-scroller">{children}</div>
        {footer && <footer className="ops-modal-footer sgs-dialog-footer">{footer}</footer>}
      </div>
    </div>
  );
}

export function InputDialog({ busy, trouble, library, onTemplate, onDownload, onFile, onClose, t, lang }: {
  busy: string | null;
  trouble: string | null;
  /** The "My inputs" tab; it gets a way to switch to the templates. */
  library: (showTemplates: () => void) => ReactNode;
  onTemplate: (template: TemplateInfo) => void;
  onDownload: (template: TemplateInfo) => void;
  onFile: (file: File) => void;
  onClose: () => void;
  t: Translator;
  lang: LangCode;
}) {
  const [tab, setTab] = useState<'library' | 'template' | 'upload'>(trouble ? 'upload' : 'template');
  const touched = useRef(false);
  const choose = (next: typeof tab) => { touched.current = true; setTab(next); };
  // Start in "My inputs" once something is saved there; until then the template is the useful first step.
  useEffect(() => { if (!trouble) listSaved().then((inputs) => { if (inputs.length && !touched.current) setTab('library'); }).catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [templates, setTemplates] = useState<TemplateInfo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { listTemplates(lang).then(setTemplates).catch(() => setFailed(true)); }, [lang]);
  const tabs: Array<[typeof tab, TextKey, ReactNode]> = [
    ['library', 'tabLibrary', <FolderOpen size={15} />], ['template', 'tabTemplate', <FileSpreadsheet size={15} />], ['upload', 'tabUpload', <Upload size={15} />],
  ];

  return (
    <Dialog icon={<Hospital size={19} />} title={t('inputTitle')} subtitle={t('inputSubtitle')} onClose={onClose} t={t}>
      <div className="sgs-dialog-tabs" role="tablist">
        {tabs.map(([id, text, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : ''} onClick={() => choose(id)}>{icon}{t(text)}</button>
        ))}
      </div>
      {tab === 'library' && library(() => choose('template'))}
      {tab === 'template' && (
        <>
          <p className="sgs-dialog-hint">{t('templateHint')}</p>
          {!templates && <p className="sgs-none">{t(failed ? 'connectionFailed' : 'templatesLoading')}</p>}
          <div className="sgs-templates">
            {templates?.map((template) => (
              <div key={template.id} className="sgs-template">
                <span className="sgs-template-flag"><Stethoscope size={20} /></span>
                <span>
                  {/* The server names the example in the page language, the same name the data card shows once loaded. */}
                  <strong>{template.name}</strong>
                  <small>{template.description}</small>
                  <small className="sgs-template-meta">{t('templateMeta', t.n(template.counts.cases), t.n(template.counts.rooms), t.n(template.counts.surgeons), t.n(template.days), t.day(template.start_date))}</small>
                </span>
                <button type="button" className="ops-icon-button" onClick={() => onDownload(template)} title={t('downloadTemplate')} aria-label={t('downloadTemplate')}><Download size={16} /></button>
                <button type="button" className="sgs-button is-primary" disabled={Boolean(busy)} onClick={() => onTemplate(template)}>
                  <Check size={15} />{busy === template.id ? t('reading') : t('useTemplate')}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      {tab === 'upload' && (
        <>
          <button
            type="button" className={`sgs-drop ${over ? 'is-over' : ''}`} disabled={Boolean(busy)} onClick={() => picker.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(event) => { event.preventDefault(); setOver(false); const file = event.dataTransfer.files[0]; if (file && !busy) onFile(file); }}
          >
            <Upload size={26} /><strong>{t(busy === 'file' ? 'reading' : 'dropFile')}</strong><small>{t('orChoose')}</small>
          </button>
          <input ref={picker} type="file" hidden accept=".xlsx,.xlsm,.json" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onFile(file); }} />
          {trouble && <div className="sgs-trouble" role="alert"><strong>{t('importFailed')}</strong><p>{trouble}</p></div>}
          <p className="sgs-dialog-hint">{t('uploadHint')}</p>
          <p className="sgs-dialog-hint sgs-privacy">{t('privacyHint')}</p>
          {templates?.[0] && (
            <p className="sgs-dialog-hint"><button type="button" className="sgs-link" onClick={() => onDownload(templates[0])}><Download size={13} />{t('downloadTemplate')}</button></p>
          )}
        </>
      )}
    </Dialog>
  );
}

export interface CaseActions { broken: boolean; onMove: () => void; onTakeOff: () => void; onLock: (locked: boolean) => void }

/** The facts of one case, where it stands in the plan on screen, and what the planner can do with it by hand. */
export function CaseDialog({ scenario, caseId, placed, actions, dark, onClose, t }: {
  scenario: Scenario; caseId: string; placed: PlannedCase | null; actions: CaseActions | null; dark: boolean; onClose: () => void; t: Translator;
}) {
  const item = scenario.cases.find((entry) => entry.id === caseId);
  if (!item) return null;
  // A frozen or locked date that still holds: the case stays where it is until the planner releases it.
  const held = Boolean(placed?.kept);
  const changed = Boolean(placed?.moved) || Boolean(item.planned && !placed);
  const footer = actions && (
    <>
      {item.locked
        ? <button type="button" className="sgs-button" onClick={() => actions.onLock(false)}><LockOpen size={15} />{t('unlock')}</button>
        : placed && <button type="button" className="sgs-button" title={t('lockHint')} onClick={() => actions.onLock(true)}><Lock size={15} />{t('lock')}</button>}
      <span className="sgs-dialog-gap" />
      {placed && <button type="button" className="sgs-button" disabled={held} onClick={actions.onTakeOff}><ListX size={15} />{t('takeOff')}</button>}
      <button type="button" className="sgs-button is-primary" disabled={held} onClick={actions.onMove}><Move size={15} />{t(placed ? 'move' : 'placeInPlan')}</button>
    </>
  );
  const rank = urgencyRanks(scenario)(item.urgency_id);
  const urgency = scenario.urgency_classes[rank];
  const room = (id: string) => nameOf(scenario.rooms.find((entry) => entry.id === id), id);
  const session = placed && scenario.sessions.find((entry) => entry.room_id === placed.room_id && entry.session_id === placed.session_id);
  const fact = (label: TextKey, value: ReactNode) => <><dt>{t(label)}</dt><dd>{value}</dd></>;
  const date = (iso: string) => t.day(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <Dialog icon={<Stethoscope size={19} />} title={t('caseTitle', item.id)} subtitle={item.procedure ?? t('caseSubtitle')} onClose={onClose} footer={footer} t={t} width={520}>
      <p className={`sgs-case-place ${placed ? '' : 'is-waiting'}`}>
        {placed
          ? <>{placed.kept && <Lock size={14} />}<strong>{date(placed.date)}</strong><span>{room(placed.room_id)}{session ? ` · ${clock(session.start)}–${clock(session.end)}` : ''}</span></>
          : <strong>{t('caseWaiting')}</strong>}
        {actions?.broken && <em className="is-bad">{t('breaksRule')}</em>}
        {placed?.late && <em className="is-bad">{t('afterDueDate')}</em>}
        {placed?.kept && <em>{t('dateKept')}</em>}
        {changed && <em className="is-warn">{t('dateChanged')}</em>}
      </p>
      {actions && held && <p className="sgs-dialog-hint sgs-held">{t(item.locked ? 'heldLocked' : 'heldFrozen')}</p>}
      <dl className="sgs-facts">
        {fact('colUrgency', <span className="sgs-urgency" style={urgencyColour(rank, scenario.urgency_classes.length, dark)}>{nameOf(urgency, urgency.id)}</span>)}
        {fact('colSurgeon', nameOf(scenario.surgeons.find((entry) => entry.id === item.surgeon_id), item.surgeon_id))}
        {item.specialty_id && fact('colSpecialty', nameOf(scenario.specialties.find((entry) => entry.id === item.specialty_id), item.specialty_id))}
        {fact('colDuration', item.minutes_sd > 0 ? t('durationWithSpread', t.n(item.minutes), t.n(item.minutes_sd)) : t('minutesShort', t.n(item.minutes)))}
        {fact('colDue', item.due_date ? date(item.due_date) : '–')}
        {item.ready_date && fact('readyFrom', date(item.ready_date))}
        {fact('bedsAfter', t('bedsAfterValue', t.n(item.icu_nights), t.n(item.ward_nights)))}
        {item.needs.length > 0 && fact('needs', item.needs.join(', '))}
        {item.allowed_room_ids && fact('onlyRooms', item.allowed_room_ids.map(room).join(', '))}
        {item.planned && fact('publishedDate', <>{date(item.planned.date)} · {room(item.planned.room_id)}{item.locked ? ` · ${t('locked')}` : ''}</>)}
      </dl>
    </Dialog>
  );
}

/** A surgeon is away or a room is closed. Each entry changes the input at once, so the plan on the page is checked against it. */
export function ChangeDialog({ scenario, onChange, onClose, t }: { scenario: Scenario; onChange: (next: Scenario) => void; onClose: () => void; t: Translator }) {
  const first = scenario.start_date;
  const last = addDays(scenario.start_date, scenario.days - 1);
  const [tab, setTab] = useState<'away' | 'closed'>('away');
  const [surgeon, setSurgeon] = useState(scenario.surgeons[0]?.id ?? '');
  const [room, setRoom] = useState(scenario.rooms[0]?.id ?? '');
  const [start, setStart] = useState(first);
  const [end, setEnd] = useState(first);
  // Earliest first: absences, then closures.
  const away = useMemo(() => absences(scenario).sort((a, b) => a.start.localeCompare(b.start)), [scenario]);
  const closed = useMemo(() => closuresInPeriod(scenario).sort((a, b) => a.start.localeCompare(b.start)), [scenario]);
  const valid = Boolean(start && end && start <= end && end >= first && start <= last && (tab === 'away' ? surgeon : true));
  const short = (iso: string) => t.day(iso, { weekday: 'short', day: 'numeric', month: 'short' });
  const range = (from: string, to: string) => (from === to ? short(from) : t('dayRange', short(from), short(to)));
  const surgeonName = (id: string) => nameOf(scenario.surgeons.find((entry) => entry.id === id), id);
  const roomName = (id: string | null) => (id === null ? t('allRooms') : nameOf(scenario.rooms.find((entry) => entry.id === id), id));
  const add = () => {
    if (!valid) return;
    onChange(tab === 'away' ? setAway(scenario, surgeon, start, end, true) : { ...scenario, closures: [...scenario.closures, { room_id: room || null, start, end }] });
  };
  const tabs: Array<[typeof tab, TextKey, ReactNode]> = [['away', 'tabAway', <UserX size={15} />], ['closed', 'tabClosed', <DoorClosed size={15} />]];
  return (
    <Dialog icon={<CalendarX2 size={19} />} title={t('changeTitle')} subtitle={t('changeSubtitle')} onClose={onClose} t={t} width={560}
      footer={<button type="button" className="sgs-button is-primary" onClick={onClose}><Check size={15} />{t('done')}</button>}>
      <div className="sgs-dialog-tabs" role="tablist">
        {tabs.map(([id, text, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)}>{icon}{t(text)}</button>
        ))}
      </div>
      <div className="sgs-change-form">
        {tab === 'away' ? (
          <label className="ops-field is-wide"><span>{t('colSurgeon')}</span>
            <select className="ops-select" value={surgeon} onChange={(event) => setSurgeon(event.target.value)}>
              {scenario.surgeons.map((entry) => <option key={entry.id} value={entry.id}>{nameOf(entry, entry.id)}</option>)}
            </select>
          </label>
        ) : (
          <label className="ops-field is-wide"><span>{t('colRoom')}</span>
            <select className="ops-select" value={room} onChange={(event) => setRoom(event.target.value)}>
              {scenario.rooms.map((entry) => <option key={entry.id} value={entry.id}>{nameOf(entry, entry.id)}</option>)}
              <option value="">{t('allRooms')}</option>
            </select>
          </label>
        )}
        <label className="ops-field"><span>{t('fromDay')}</span>
          <input className="ops-input" type="date" value={start} min={first} max={last} onChange={(event) => { setStart(event.target.value); if (event.target.value > end) setEnd(event.target.value); }} />
        </label>
        <label className="ops-field"><span>{t('toDay')}</span>
          <input className="ops-input" type="date" value={end} min={start || first} max={last} onChange={(event) => setEnd(event.target.value)} />
        </label>
        <button type="button" className="sgs-button is-primary" disabled={!valid} onClick={add}><Plus size={15} />{t('add')}</button>
      </div>
      <p className="sgs-dialog-hint">{t('changeHint')}</p>
      <h3 className="sgs-dialog-label">{t('reportedTitle')}</h3>
      {!away.length && !closed.length ? <p className="sgs-muted">{t('reportedNone')}</p> : (
        <ul className="sgs-reported">
          {away.map((row) => (
            <li key={`${row.surgeon_id}|${row.start}`}>
              <UserX size={14} /><span><strong>{t('awayRow', surgeonName(row.surgeon_id))}</strong><small>{range(row.start, row.end)}</small></span>
              <button type="button" className="ops-icon-button" title={t('remove')} aria-label={`${t('remove')}: ${t('awayRow', surgeonName(row.surgeon_id))}, ${range(row.start, row.end)}`}
                onClick={() => onChange(setAway(scenario, row.surgeon_id, row.start, row.end, false))}><Trash2 size={14} /></button>
            </li>
          ))}
          {closed.map((row) => (
            <li key={`closure-${row.index}`}>
              <DoorClosed size={14} /><span><strong>{t('closedRow', roomName(row.room_id))}</strong><small>{range(row.start, row.end)}</small></span>
              <button type="button" className="ops-icon-button" title={t('remove')} aria-label={`${t('remove')}: ${t('closedRow', roomName(row.room_id))}, ${range(row.start, row.end)}`}
                onClick={() => onChange({ ...scenario, closures: scenario.closures.filter((_, index) => index !== row.index) })}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
