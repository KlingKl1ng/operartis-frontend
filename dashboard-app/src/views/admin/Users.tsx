import { useMemo, useState } from 'react';
import { Ask } from '../../../../app-shared/look/ui';
import { requests } from '../../api/client';
import type { AdminPerson } from '../../api/types';
import { link } from '../../data/useRoute';
import { isEnding, mayChange, rolesFor } from '../../domain/people';
import { at } from '../../domain/route';
import { Head, Loaded, roleName, State, stateName, When } from '../Parts';
import type { Page } from '../shared';
import { Table, type Column } from '../Table';

const STATUSES = ['active', 'suspended', 'ended'];
interface Draft { role: string; status: string }

/** Everybody with an account. Role and status are changed right in the list. */
export function Users({ t, account, go, tell }: Page) {
  const me = account.data.me!;
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [ending, setEnding] = useState<AdminPerson | null>(null);

  const draftOf = (person: AdminPerson): Draft => drafts[person.id] ?? person;
  const changed = (person: AdminPerson) => { const draft = draftOf(person); return draft.role !== person.role || draft.status !== person.status; };
  const save = async (person: AdminPerson) => {
    const { role, status } = draftOf(person);
    setBusy(person.id);
    tell('');
    try {
      await requests.admin.changePerson(person.id, { role, status });
      await account.reload(['people', 'adminOverview', 'audit']);
      setDrafts(({ [person.id]: _, ...others }) => others);
      tell(t('users.saved', { email: person.email }));
    } catch (error) { tell(t.error(error, 'users.not_saved'), true); }
    setBusy(null);
  };
  const columns = useMemo((): Array<Column<AdminPerson>> => {
    const set = (person: AdminPerson, change: Partial<Draft>) => setDrafts((now) => { const { role, status } = now[person.id] ?? person; return { ...now, [person.id]: { role, status, ...change } }; });
    return [
      {
        id: 'person', head: t('table.person'), long: true, by: (person) => person.full_name || person.email,
        cell: (person) => <><a className="quiet" href={link(at('admin-user', { user: person.id }))} aria-label={t('users.open', { email: person.email })}><b>{person.full_name || t('users.unnamed')}</b></a>{person.id === me.id && <small className="mark">{t('users.you')}</small>}<small>{person.email}</small></>,
      },
      {
        id: 'role', head: t('table.role'), by: (person) => roleName(t, person.role),
        cell: (person) => (mayChange(me, person) ? (
          <select aria-label={t('users.role_of', { email: person.email })} value={draftOf(person).role} disabled={busy === person.id} onChange={(event) => set(person, { role: event.target.value })}>{rolesFor(me, person.role).map((role) => <option key={role} value={role}>{roleName(t, role)}</option>)}</select>
        ) : roleName(t, person.role)),
      },
      {
        id: 'status', head: t('table.status'), by: (person) => stateName(t, person.status),
        cell: (person) => (
          <>
            {mayChange(me, person) ? <select aria-label={t('users.status_of', { email: person.email })} value={draftOf(person).status} disabled={busy === person.id} onChange={(event) => set(person, { status: event.target.value })}>{STATUSES.map((status) => <option key={status} value={status}>{stateName(t, status)}</option>)}</select> : <State t={t} status={person.status} />}
            {person.deletion_due_at && <small className="is-wrong">{t('users.deleted_on', { date: t.date(person.deletion_due_at) })}</small>}
          </>
        ),
      },
      { id: 'created', head: t('user.created'), by: (person) => person.created_at, cell: (person) => <time dateTime={person.created_at} title={t.dateTime(person.created_at)}>{t.date(person.created_at)}</time> },
      { id: 'login', head: t('table.last_login'), by: (person) => person.last_login_at, cell: (person) => (person.last_login_at ? <When t={t} at={person.last_login_at} /> : t('keys.never')) },
      {
        id: 'do', head: '',
        cell: (person) => changed(person) && <button type="button" className="btn dark small" disabled={busy === person.id} onClick={() => (isEnding(person.status, draftOf(person).status) ? setEnding(person) : void save(person))}>{t('users.save')}</button>,
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, me, drafts, busy]);
  return (
    <>
      <Head title={t('users.title')}>{t('users.lead')}</Head>
      <Loaded t={t} account={account} part="people">{(people) => <Table t={t} label={t('users.title')} rows={people} columns={columns} id={(person) => person.id} none={t('users.none')} onRow={(person) => go(at('admin-user', { user: person.id }))} />}</Loaded>
      {ending && <Ask title={t('users.end_title')} text={t('users.end_text', { email: ending.email })} yes={t('users.end_yes')} no={t('page.cancel')} onYes={() => { void save(ending); setEnding(null); }} onClose={() => setEnding(null)} />}
    </>
  );
}
