import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { requests } from '../api/client';
import type { Person, ProfileUpdate } from '../api/types';
import { initials, languagesOf } from '../domain/people';
import { deviceZone, offsetOf, savedZone, zoneGroups } from '../domain/time';
import type { Translator } from '../i18n';
import { Languages } from './Languages';
import { Facts, Head, roleName } from './Parts';
import type { Page } from './shared';

type Draft = Required<ProfileUpdate>;
const draftOf = (me: Person): Draft => ({
  full_name: me.full_name ?? '', company_name: me.company_name ?? '', position_title: me.position_title ?? '', phone: me.phone ?? '',
  gender: me.gender ?? '', languages: languagesOf(me), timezone: savedZone(me), avatar_data_url: me.avatar_data_url ?? null,
});
const same = (one: Draft, other: Draft) => JSON.stringify(one) === JSON.stringify(other);

const PICTURES = ['image/png', 'image/jpeg', 'image/webp'];
const MOST_BYTES = 256 * 1024;
const GENDERS = ['female', 'male', 'non_binary', 'custom'] as const;

const readFile = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

/** Other pages and tabs show the name and the picture too. */
function spread(me: Person) {
  try {
    localStorage.setItem('operartis_user_profile', JSON.stringify({ email: me.email, full_name: me.full_name || '', role: me.role, avatar_data_url: me.avatar_data_url || '' }));
    localStorage.setItem('operartis_user_updated', JSON.stringify({ at: Date.now() }));
  } catch { /* they follow at their next sign-in check */ }
  window.dispatchEvent(new CustomEvent('operartis:user-updated', { detail: { user: me } }));
}

function Zone({ t, value, saved, onChange }: { t: Translator; value: string; saved: string; onChange: (zone: string) => void }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 30_000); return () => window.clearInterval(timer); }, []);
  const groups = useMemo(() => zoneGroups(saved ? [saved] : []), [saved]);
  const device = deviceZone();
  const zone = value || device;
  return (
    <label className="field is-wide">
      <span>{t('profile.timezone')}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{device ? t('profile.timezone_auto', { zone: `${device.replace(/_/g, ' ')} (${offsetOf(device)})` }) : t('profile.timezone_automatic')}</option>
        {groups.map(({ region, zones }) => <optgroup key={region} label={region || t('profile.timezone_other')}>{zones.map((one) => <option key={one.zone} value={one.zone}>{one.place} ({one.offset})</option>)}</optgroup>)}
      </select>
      {zone && <small className="note">{t('profile.timezone_now', { time: new Intl.DateTimeFormat(t.numberLocale, { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(now) })}</small>}
    </label>
  );
}

export function Profile({ t, account, tell }: Page) {
  const me = account.data.me!;
  const [draft, setDraft] = useState(() => draftOf(me));
  const [saving, setSaving] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const saved = draftOf(me);
  // A refresh of the page brings the profile again. It fills the form only when nothing in it was changed.
  const before = useRef(saved);
  useEffect(() => {
    const next = draftOf(me);
    setDraft((now) => (same(now, before.current) ? next : now));
    before.current = next;
  }, [me]);
  const changed = !same(draft, saved);
  const set = <Name extends keyof Draft>(name: Name, value: Draft[Name]) => setDraft((now) => ({ ...now, [name]: value }));

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    tell('');
    if (!PICTURES.includes(file.type)) { tell(t('profile.picture_type'), true); return; }
    if (file.size > MOST_BYTES) { tell(t('profile.picture_size'), true); return; }
    try { set('avatar_data_url', await readFile(file)); } catch { tell(t('profile.picture_type'), true); }
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    tell('');
    try {
      const { avatar_data_url, ...rest } = draft;
      const next = await requests.saveProfile(avatar_data_url === saved.avatar_data_url ? rest : draft);
      before.current = draftOf(next);
      setDraft(before.current);
      account.put('me', next);
      spread(next);
      tell(t('profile.saved'));
      // The days of the chart are days in the time zone of the profile.
      if (draft.timezone !== saved.timezone) void account.reload(['overview']);
    } catch (error) { tell(t.error(error, 'profile.not_saved'), true); }
    setSaving(false);
  };
  const text = (name: 'full_name' | 'company_name' | 'position_title' | 'phone', most: number, own: string) => (
    <label className="field"><span>{t(`profile.${name}`)}</span><input type={name === 'phone' ? 'tel' : 'text'} maxLength={most} autoComplete={own} value={draft[name]} onChange={(event) => set(name, event.target.value)} /></label>
  );
  const { overview } = account.data;
  return (
    <>
      <Head title={t('profile.title')}>{t('profile.lead')}</Head>
      <div className="pair">
        <form className="block form" onSubmit={save} aria-label={t('profile.title')}>
          <div className="picture">
            {draft.avatar_data_url ? <img src={draft.avatar_data_url} alt={t('profile.picture')} width="88" height="88" /> : <b aria-hidden="true">{initials({ ...me, full_name: draft.full_name })}</b>}
            <div>
              <div className="acts">
                <button type="button" className="btn line small" onClick={() => picker.current?.click()}>{t('profile.picture_change')}</button>
                {draft.avatar_data_url && <button type="button" className="plain" onClick={() => set('avatar_data_url', null)}>{t('profile.picture_clear')}</button>}
              </div>
              <p className="note">{t('profile.picture_note')}</p>
            </div>
            <input ref={picker} type="file" accept={PICTURES.join(',')} hidden onChange={choose} aria-label={t('profile.picture_change')} />
          </div>
          <div className="fields">
            {text('full_name', 255, 'name')}
            {text('company_name', 255, 'organization')}
            {text('position_title', 255, 'organization-title')}
            {text('phone', 64, 'tel')}
            <label className="field"><span>{t('profile.gender')}</span>
              <select value={draft.gender} onChange={(event) => set('gender', event.target.value)}>
                <option value="">{t('profile.gender_none')}</option>
                {draft.gender === 'prefer_not_to_say' && <option value="prefer_not_to_say">{t('profile.gender_none')}</option>}
                {GENDERS.map((gender) => <option key={gender} value={gender}>{t(`profile.gender_${gender}`)}</option>)}
              </select>
            </label>
            <Languages t={t} value={draft.languages} onChange={(codes) => set('languages', codes)} />
            <Zone t={t} value={draft.timezone} saved={saved.timezone} onChange={(zone) => set('timezone', zone)} />
          </div>
          <div className="acts">
            <button type="submit" className="btn dark" disabled={saving || !changed}>{t(saving ? 'profile.saving' : 'profile.save')}</button>
            {changed && !saving && <button type="button" className="plain" onClick={() => setDraft(saved)}>{t('profile.reset')}</button>}
          </div>
        </form>
        <div>
          <section className="block" aria-label={t('profile.account')}>
            <h3>{t('profile.account')}</h3>
            <Facts rows={[[t('profile.email'), me.email], [t('profile.role'), roleName(t, me.role)], [t('profile.company_name'), me.company_name || t('profile.missing')], [t('profile.position_title'), me.position_title || t('profile.missing')]]} />
          </section>
          <section className="block" aria-label={t('profile.data')}>
            <h3>{t('profile.data')}</h3>
            <p className="note">{t('profile.data_note')}</p>
            <Facts rows={[
              [t('profile.kept'), t.count('day', overview?.retention_days || 180)],
              [t('profile.files'), overview ? t.number(overview.metrics.reports_available ?? 0) : t('page.nothing')],
              [t('profile.size'), overview ? t.bytes(overview.metrics.artifact_bytes ?? 0) : t('page.nothing')],
            ]} />
          </section>
        </div>
      </div>
    </>
  );
}
