import { useMemo, useState, type FormEvent } from 'react';
import { requests } from '../../api/client';
import type { Invite } from '../../api/types';
import { invitableRoles } from '../../domain/people';
import { CopyButton, Head, Loaded, roleName, State, stateName, When } from '../Parts';
import type { Page } from '../shared';
import { Table, type Column } from '../Table';

/** A new account begins with an invitation. */
export function Invites({ t, account, tell }: Page) {
  const me = account.data.me!;
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ email: string; address: string } | null>(null);
  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    tell('');
    try {
      const { accept_url } = await requests.admin.invite(email.trim(), role);
      setMade({ email: email.trim(), address: accept_url });
      tell(t('invites.created', { email: email.trim() }));
      setEmail('');
      void account.reload(['invites', 'adminOverview', 'audit']);
    } catch (error) { tell(t.error(error, 'invites.not_created'), true); }
    setBusy(false);
  };
  const columns = useMemo((): Array<Column<Invite>> => {
    const revoke = async (invite: Invite) => {
      setBusy(true);
      tell('');
      try { await requests.admin.revokeInvite(invite.id); await account.reload(['invites', 'adminOverview', 'audit']); tell(t('invites.revoked', { email: invite.email })); } catch (error) { tell(t.error(error, 'invites.not_revoked'), true); }
      setBusy(false);
    };
    return [
      { id: 'email', head: t('invites.email'), long: true, by: (invite) => invite.email, cell: (invite) => <b>{invite.email}</b> },
      { id: 'role', head: t('table.role'), by: (invite) => roleName(t, invite.role), cell: (invite) => roleName(t, invite.role) },
      { id: 'status', head: t('table.status'), by: (invite) => stateName(t, invite.status), cell: (invite) => <State t={t} status={invite.status} /> },
      { id: 'created', head: t('table.created'), by: (invite) => invite.created_at, cell: (invite) => <When t={t} at={invite.created_at} /> },
      { id: 'expires', head: t('table.valid'), by: (invite) => invite.expires_at, cell: (invite) => <span title={t.ago(invite.expires_at)}>{t.dateTime(invite.expires_at)}</span> },
      { id: 'by', head: t('table.invited_by'), long: true, by: (invite) => invite.invited_by_email, cell: (invite) => invite.invited_by_email || t('page.nothing') },
      { id: 'do', head: '', cell: (invite) => invite.status === 'pending' && <button type="button" className="plain" disabled={busy} onClick={() => revoke(invite)}>{t('invites.revoke')}</button> },
    ];
  }, [t, busy, account, tell]);
  return (
    <>
      <Head title={t('invites.title')}>{t('invites.lead')}</Head>
      <form className="form invite" onSubmit={create} aria-label={t('invites.title')}>
        <div className="fields">
          <label className="field"><span>{t('invites.email')}</span><input type="email" required maxLength={320} autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label className="field"><span>{t('invites.role')}</span><select value={role} onChange={(event) => setRole(event.target.value)}>{invitableRoles(me).map((one) => <option key={one} value={one}>{roleName(t, one)}</option>)}</select></label>
        </div>
        <button type="submit" className="btn dark" disabled={busy}>{t(busy ? 'invites.creating' : 'invites.create')}</button>
      </form>
      {made && (
        <div className="callout made">
          <p>{t('invites.link', { email: made.email })}. {t('invites.link_note')}</p>
          <code className="secret-key" tabIndex={0}>{made.address}</code>
          <CopyButton text={made.address} label={t('invites.copy')} done={t('invites.copied')} onFail={() => tell(t('keys.not_copied'), true)} className="btn line small" />
        </div>
      )}
      <section className="block" aria-label={t('invites.history')}>
        <h3>{t('invites.history')}</h3>
        <Loaded t={t} account={account} part="invites">{(invites) => <Table t={t} label={t('invites.history')} rows={invites} columns={columns} id={(invite) => invite.id} none={t('invites.none')} />}</Loaded>
      </section>
    </>
  );
}
