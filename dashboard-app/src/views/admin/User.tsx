import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Ask } from '../../../../app-shared/look/ui';
import { requests } from '../../api/client';
import type { AdminPersonDetail, ApiKey } from '../../api/types';
import { link } from '../../data/useRoute';
import { ApiError } from '../../../../app-shared/api';
import { initials, languagesOf, maySetSession } from '../../domain/people';
import { languageName } from '../../domain/languages';
import { at } from '../../domain/route';
import type { TextKey } from '../../i18n';
import { Facts, Head, roleName, State } from '../Parts';
import { KeyList } from '../Security';
import type { Page } from '../shared';
import { Statistics } from '../Statistics';

const HOURS = [12, 168];

/** One account: who it is, how long a sign-in lasts, its keys and its runs. */
export function User({ t, account, route, tell, round }: Page) {
  const me = account.data.me!;
  const id = route.user;
  const [person, setPerson] = useState<AdminPersonDetail | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [hours, setHours] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  const load = useCallback(async (still: () => boolean) => {
    if (!id) { setPerson(null); setProblem(t('user.not_found')); return; }
    try {
      const next = await requests.admin.person(id);
      if (still()) { setPerson(next); setProblem(null); setHours(null); }
    } catch (error) {
      if (still()) { setPerson(null); setProblem(error instanceof ApiError && error.status === 404 ? t('user.not_found') : t.error(error, 'page.not_loaded')); }
    }
  }, [id, t]);
  useEffect(() => {
    let current = true;
    setPerson((now) => (now?.id === id ? now : null));
    setProblem(null);
    void load(() => current);
    return () => { current = false; };
    // Another language says the same about the same person.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, round]);

  const back = <a className="back" href={link(at('admin-users'))}><ArrowLeft size={19} aria-hidden="true" />{t('user.back')}</a>;
  if (!person) return <>{back}<Head title={t('nav.admin-users')} /><p className={`none ${problem ? '' : 'is-loading'}`}>{problem ?? t('page.loading')}</p></>;

  const isMe = person.id === me.id;
  const may = maySetSession(me, person);
  const act = async (work: () => Promise<unknown>, done: string, otherwise: TextKey) => {
    setBusy(true);
    tell('');
    try { await work(); await load(() => true); tell(done); } catch (error) { tell(t.error(error, otherwise), true); }
    setBusy(false);
  };
  const revoke = (key: ApiKey) => act(async () => { await requests.admin.revokeKey(person.id, key.id); if (isMe) await account.reload(['keys']); }, t('keys.revoked', { name: key.name }), 'keys.not_revoked');
  const missing = t('page.nothing');
  const gender = person.gender && (person.gender === 'prefer_not_to_say' ? t('profile.gender_none') : t.maybe(`profile.gender_${person.gender}`, person.gender));
  return (
    <>
      {back}
      <header className="head is-person">
        {person.avatar_data_url ? <img src={person.avatar_data_url} alt="" width="88" height="88" /> : <b aria-hidden="true">{initials(person)}</b>}
        <div><h2 className="big" data-title tabIndex={-1}>{person.full_name || t('users.unnamed')}</h2><p>{person.email}</p></div>
      </header>
      <section className="block" aria-label={t('user.details')}>
        <h3>{t('user.details')}</h3>
        <Facts rows={[
          [t('table.role'), roleName(t, person.role)],
          [t('user.primary'), t(person.is_primary_owner ? 'user.yes' : 'user.no')],
          [t('table.status'), <State key="status" t={t} status={person.status} />],
          ...(person.ended_at ? [[t('user.ended'), t.dateTime(person.ended_at)] as [string, string]] : []),
          ...(person.deletion_due_at ? [[t('user.deletion'), <span key="due" className="is-wrong">{t.date(person.deletion_due_at)}</span>] as [string, React.ReactNode]] : []),
          [t('profile.company_name'), person.company_name || missing],
          [t('profile.position_title'), person.position_title || missing],
          [t('profile.gender'), gender || missing],
          [t('profile.phone'), person.phone || missing],
          [t('profile.languages'), languagesOf(person).map((code) => languageName(code, t.lang)).join(', ') || missing],
          [t('profile.timezone'), person.timezone || t('profile.timezone_automatic')],
          [t('user.created'), t.dateTime(person.created_at)],
          [t('user.last_login'), person.last_login_at ? t.dateTime(person.last_login_at) : t('keys.never')],
          [t('user.updated'), person.profile_updated_at ? t.dateTime(person.profile_updated_at) : missing],
        ]} />
      </section>
      <section className="block" aria-label={t('user.session')}>
        <h3>{t('user.session')}</h3>
        <p className="note">{t(may ? 'user.session_note' : 'user.session_locked')}</p>
        <div className="acts session">
          <select aria-label={t('user.session')} value={hours ?? person.session_ttl_hours} disabled={!may || busy} onChange={(event) => setHours(Number(event.target.value))}>
            {[...new Set([...HOURS, person.session_ttl_hours])].map((value) => <option key={value} value={value}>{t.maybe(`user.session_${value}`, `${value} h`)}</option>)}
          </select>
          {may && hours !== null && hours !== person.session_ttl_hours && <button type="button" className="btn dark small" disabled={busy} onClick={() => act(() => requests.admin.changePerson(person.id, { session_ttl_hours: hours }), t('user.session_saved'), 'user.session_not_saved')}>{t('user.session_save')}</button>}
          {may && !isMe && <button type="button" className="plain" disabled={busy} onClick={() => setAsking(true)}>{t('user.sign_out')}</button>}
        </div>
      </section>
      <section className="block" aria-label={t('keys.theirs')}>
        <h3>{t('keys.theirs')}</h3>
        <KeyList t={t} keys={person.api_keys} label={t('keys.theirs')} onRevoke={revoke} busy={busy} />
      </section>
      <Statistics t={t} figures={person.run_statistics} title={t(isMe ? 'stats.title' : 'stats.title_user')} />
      {asking && <Ask title={t('user.sign_out_title')} text={t('user.sign_out_text', { email: person.email })} yes={t('user.sign_out')} no={t('page.cancel')} onYes={() => { setAsking(false); void act(() => requests.admin.signOut(person.id), t('user.signed_out', { email: person.email }), 'user.session_not_saved'); }} onClose={() => setAsking(false)} />}
    </>
  );
}
