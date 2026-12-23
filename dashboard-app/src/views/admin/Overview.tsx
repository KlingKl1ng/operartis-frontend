import { useState, type FormEvent } from 'react';
import { Sentence } from '../../../../app-shared/look/Sentence';
import { requests } from '../../api/client';
import { link } from '../../data/useRoute';
import { at } from '../../domain/route';
import type { Translator } from '../../i18n';
import { Loaded, States } from '../Parts';
import type { Page } from '../shared';

const KINDS = ['info', 'success', 'warning', 'error'] as const;

function Say({ t, metrics }: { t: Translator; metrics: Record<string, number> }) {
  const users = metrics.users ?? 0;
  const invites = metrics.pending_invites ?? 0;
  const sessions = metrics.active_sessions ?? 0;
  return (
    <Sentence
      text={t(users === 1 ? 'admin.say_one' : 'admin.say')}
      parts={{
        people: <a className="word" href={link(at('admin-users'))}>{t.count('person', users)}</a>,
        active: t('admin.active', { count: t.number(metrics.active_users ?? 0) }),
        invites: <a className="word" href={link(at('admin-invites'))}>{t(invites === 0 ? 'admin.invites_none' : invites === 1 ? 'admin.invites_one' : 'admin.invites_many', { count: t.number(invites) })}</a>,
        sessions: t(sessions === 1 ? 'admin.sessions_one' : 'admin.sessions_many', { count: t.number(sessions) }),
      }}
    />
  );
}

function Announce({ t, account, tell }: Page) {
  const empty = { title: '', body: '', severity: 'info', action_url: '' };
  const [draft, setDraft] = useState(empty);
  const [busy, setBusy] = useState(false);
  const set = (name: keyof typeof empty, value: string) => setDraft((now) => ({ ...now, [name]: value }));
  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    tell('');
    try {
      await requests.admin.announce(draft);
      setDraft(empty);
      tell(t('admin.sent'));
      void account.reload(['notices', 'audit']);
    } catch (error) { tell(t.error(error, 'admin.not_sent'), true); }
    setBusy(false);
  };
  return (
    <form className="block form announce" onSubmit={send} aria-label={t('admin.announce')}>
      <h3>{t('admin.announce')}</h3>
      <p className="note">{t('admin.announce_note')}</p>
      <div className="fields">
        <label className="field"><span>{t('admin.announce_title')}</span><input type="text" minLength={3} maxLength={255} required value={draft.title} onChange={(event) => set('title', event.target.value)} /></label>
        <label className="field"><span>{t('admin.announce_severity')}</span><select value={draft.severity} onChange={(event) => set('severity', event.target.value)}>{KINDS.map((kind) => <option key={kind} value={kind}>{t(`severity.${kind}`)}</option>)}</select></label>
        <label className="field is-wide"><span>{t('admin.announce_body')}</span><textarea rows={4} maxLength={4000} value={draft.body} onChange={(event) => set('body', event.target.value)} /></label>
        <label className="field is-wide"><span>{t('admin.announce_link')}</span><input type="text" maxLength={1000} placeholder="/dashboard#reports" value={draft.action_url} onChange={(event) => set('action_url', event.target.value)} /></label>
      </div>
      <button type="submit" className="btn dark" disabled={busy}>{t(busy ? 'admin.sending' : 'admin.send')}</button>
    </form>
  );
}

/** The organization in one sentence, its states, and a message to everyone. */
export function AdminOverview(page: Page) {
  const { t, account } = page;
  return (
    <>
      <div data-title tabIndex={-1}><Loaded t={t} account={account} part="adminOverview">{({ metrics }) => <><Say t={t} metrics={metrics} /><p className="say-more">{t('admin.stored', { size: t.bytes(metrics.artifact_bytes ?? 0) })}</p></>}</Loaded></div>
      <Loaded t={t} account={account} part="adminOverview">{(value) => (
        <div className="three">
          {([['admin.people', value.user_statuses], ['admin.invites', value.invite_statuses], ['admin.runs', value.job_statuses]] as const).map(([name, counts]) => (
            <section key={name} className="block" aria-label={t(name)}><h3>{t(name)}</h3><States t={t} counts={counts} none={t('admin.none')} /></section>
          ))}
        </div>
      )}</Loaded>
      <Announce {...page} />
    </>
  );
}
