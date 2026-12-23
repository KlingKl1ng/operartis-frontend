import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Ask, Tabs, useWindow } from '../../../app-shared/look/ui';
import { createPortal } from 'react-dom';
import { requests } from '../api/client';
import type { ApiKey, Run } from '../api/types';
import { countKeys, keyOf, keyState, MOST_KEYS } from '../domain/keys';
import { at } from '../domain/route';
import { stateOf } from '../domain/runs';
import type { Translator } from '../i18n';
import { CopyButton, Facts, Head, Loaded, roleName, Secret, State, stateName, ToolLink, When } from './Parts';
import type { Page } from './shared';
import { Table, type Column } from './Table';

/** Two tabs: the password, and the API keys. */
export function Security(page: Page) {
  const { t, route, swap } = page;
  return (
    <>
      <Head title={t('security.title')}>{t('security.lead')}</Head>
      <Tabs<'password' | 'api-keys'> label={t('security.title')} prefix="security" value={route.panel} onChange={(panel) => swap(at('security', { panel }))} options={(['password', 'api-keys'] as const).map((value) => ({ value, label: t(`security.${value}`) }))} />
      <div role="tabpanel" id={`security-panel-${route.panel}`} aria-labelledby={`security-tab-${route.panel}`}>
        {route.panel === 'password' ? <Password {...page} /> : <Keys {...page} />}
      </div>
    </>
  );
}

function Password({ t, account, tell }: Page) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [differ, setDiffer] = useState(false);
  const me = account.data.me!;
  const change = async (event: FormEvent) => {
    event.preventDefault();
    if (next !== again) { setDiffer(true); return; }
    setBusy(true);
    tell('');
    try {
      await requests.changePassword(current, next);
      setCurrent(''); setNext(''); setAgain('');
      tell(t('security.changed'));
    } catch (error) { tell(t.error(error, 'security.not_changed'), true); }
    setBusy(false);
  };
  return (
    <div className="pair">
      <form className="block form" onSubmit={change} aria-label={t('security.change')}>
        <h3>{t('security.change')}</h3>
        <p className="note">{t('security.change_note')}</p>
        {/* Tells a password manager whose password this is. */}
        <input type="text" name="username" autoComplete="username" value={me.email} readOnly hidden />
        <div className="stack">
          <Secret t={t} label={t('security.current')} value={current} onChange={setCurrent} own="current-password" />
          <Secret t={t} label={t('security.next')} note={t('security.next_note')} value={next} onChange={(value) => { setNext(value); setDiffer(false); }} own="new-password" />
          <Secret t={t} label={t('security.again')} value={again} onChange={(value) => { setAgain(value); setDiffer(false); }} own="new-password" wrong={differ ? t('security.differ') : undefined} />
        </div>
        <button type="submit" className="btn dark" disabled={busy}>{t(busy ? 'profile.saving' : 'security.change')}</button>
      </form>
      <section className="block" aria-label={t('security.access')}>
        <h3>{t('security.access')}</h3>
        <Facts rows={[[t('security.status'), stateName(t, 'active')], [t('profile.role'), roleName(t, me.role)], [t('security.tools'), t.number(account.tools.length)], [t('security.others'), t('security.others_text')]]} />
      </section>
    </div>
  );
}

const LASTING = ['30', '90', '365', ''];

/** The new key, shown this one time. It closes only with its button, so that it is not lost by a click beside it. */
function NewKey({ t, token, onClose, onFail }: { t: Translator; token: string; onClose: () => void; onFail: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useWindow(ref, () => undefined);
  return createPortal(
    <div className="layer is-middle">
      <div className="shade" aria-hidden="true" />
      <section ref={ref} className="ask-box" role="alertdialog" aria-modal="true" aria-label={t('keys.secret')} aria-describedby="new-key-text">
        <h2 className="big">{t('keys.secret')}</h2>
        <p id="new-key-text">{t('keys.secret_text')}</p>
        <code className="secret-key" tabIndex={0}>{token}</code>
        <div className="acts">
          <CopyButton text={token} label={t('keys.copy')} done={t('keys.copied')} onFail={onFail} />
          <button type="button" className="btn line" onClick={onClose}>{t('keys.kept')}</button>
        </div>
      </section>
    </div>, document.body);
}

/** Keys and their states; `onRevoke` is left out where nobody may revoke them. */
export function KeyList({ t, keys, label, onRevoke, busy }: { t: Translator; keys: ApiKey[]; label: string; onRevoke: (key: ApiKey) => void; busy: boolean }) {
  const [asked, setAsked] = useState<ApiKey | null>(null);
  const columns = useMemo((): Array<Column<ApiKey>> => [
    { id: 'name', head: t('table.name'), long: true, by: (key) => key.name, cell: (key) => <b>{key.name}</b> },
    { id: 'prefix', head: t('table.prefix'), by: (key) => key.prefix, cell: (key) => <code>{key.prefix}</code> },
    { id: 'status', head: t('table.status'), by: (key) => t(`state.${keyState(key)}`), cell: (key) => <State t={t} status={keyState(key)} /> },
    { id: 'used', head: t('table.last_used'), by: (key) => key.last_used_at, cell: (key) => (key.last_used_at ? <When t={t} at={key.last_used_at} /> : t('keys.never')) },
    { id: 'valid', head: t('table.valid'), by: (key) => key.expires_at, cell: (key) => (key.expires_at ? <span title={t.ago(key.expires_at)}>{t.dateTime(key.expires_at)}</span> : t('keys.unlimited')) },
    { id: 'do', head: '', cell: (key) => (key.revoked_at ? null : <button type="button" className="plain" disabled={busy} onClick={() => setAsked(key)}>{t('keys.revoke')}</button>) },
  ], [t, busy]);
  return (
    <>
      <Table t={t} label={label} rows={keys} columns={columns} id={(key) => key.id} none={t('keys.none')} />
      {asked && <Ask title={t('keys.revoke_title')} text={t('keys.revoke_text', { name: asked.name })} yes={t('keys.revoke')} no={t('page.cancel')} onYes={() => { onRevoke(asked); setAsked(null); }} onClose={() => setAsked(null)} />}
    </>
  );
}

function Keys({ t, account, tell }: Page) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [days, setDays] = useState('90');
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const keys = account.data.keys;
  const full = !!keys && countKeys(keys) >= MOST_KEYS;
  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    tell('');
    try {
      const made = await requests.createKey({ ...(name.trim() ? { name: name.trim() } : {}), password, ...(days ? { expires_in_days: Number(days) } : {}) });
      setToken(made.token);
      setName('');
      await account.reload(['keys']);
    } catch (error) { tell(t.error(error, 'keys.not_created'), true); }
    setPassword('');
    setBusy(false);
  };
  const revoke = async (key: ApiKey) => {
    setBusy(true);
    tell('');
    try { await requests.revokeKey(key.id); await account.reload(['keys']); tell(t('keys.revoked', { name: key.name })); } catch (error) { tell(t.error(error, 'keys.not_revoked'), true); }
    setBusy(false);
  };
  const columns = useMemo((): Array<Column<Run>> => [
    { id: 'tool', head: t('table.tool'), by: (run) => t.tool(run.module), cell: (run) => <ToolLink t={t} module={run.module} /> },
    { id: 'status', head: t('table.status'), by: (run) => stateName(t, run.status), cell: (run) => <State t={t} status={stateOf(run.status)} /> },
    { id: 'key', head: t('table.key'), by: keyOf, cell: (run) => keyOf(run) || t('page.nothing') },
    { id: 'input', head: t('table.input'), long: true, by: (run) => run.input_filename, cell: (run) => run.input_filename || t('page.nothing') },
    { id: 'created', head: t('table.created'), by: (run) => run.created_at, cell: (run) => <When t={t} at={run.created_at} /> },
  ], [t]);
  return (
    <>
      <form className="block form" onSubmit={create} aria-label={t('keys.create')}>
        <h3>{t('keys.create')}</h3>
        <p className="note">{t('keys.create_note')}</p>
        {full ? <p className="callout">{t('keys.limit', { count: t.number(countKeys(keys)) })}</p> : (
          <>
            <input type="text" name="username" autoComplete="username" value={account.data.me!.email} readOnly hidden />
            <div className="fields key-fields">
              <label className="field"><span>{t('keys.name')}</span><input type="text" maxLength={80} autoComplete="off" placeholder={t('keys.name_example')} value={name} onChange={(event) => setName(event.target.value)} /></label>
              <label className="field"><span>{t('keys.valid')}</span><select value={days} onChange={(event) => setDays(event.target.value)}>{LASTING.map((value) => <option key={value} value={value}>{value ? t.count('day', Number(value)) : t('keys.unlimited')}</option>)}</select></label>
              <Secret t={t} label={t('keys.password')} value={password} onChange={setPassword} own="current-password" />
            </div>
            <button type="submit" className="btn dark" disabled={busy}>{t(busy ? 'keys.creating' : 'keys.create')}</button>
          </>
        )}
      </form>
      <section className="block" aria-label={t('keys.yours')}>
        <h3>{t('keys.yours')}</h3>
        <p className="note">{t('keys.yours_note')}</p>
        <Loaded t={t} account={account} part="keys">{(value) => <KeyList t={t} keys={value} label={t('keys.yours')} onRevoke={revoke} busy={busy} />}</Loaded>
      </section>
      <section className="block" aria-label={t('keys.runs')}>
        <h3>{t('keys.runs')}</h3>
        <p className="note">{t('keys.runs_note')}</p>
        <Loaded t={t} account={account} part="runs">{(runs) => <Table t={t} label={t('keys.runs')} rows={runs.filter((run) => run.source === 'api').slice(0, 20)} columns={columns} id={(run) => run.id} none={t('keys.runs_none')} />}</Loaded>
      </section>
      {token && <NewKey t={t} token={token} onClose={() => setToken(null)} onFail={() => tell(t('keys.not_copied'), true)} />}
    </>
  );
}
