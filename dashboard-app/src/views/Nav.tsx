import { apis, isNew } from '../domain/apis';
import { isPrivileged } from '../domain/people';
import { at, type Section } from '../domain/route';
import { link } from '../data/useRoute';
import type { Page } from './shared';

const GROUPS: Array<{ name: 'you' | 'account' | 'organization'; sections: Section[] }> = [
  { name: 'you', sections: ['overview', 'modules', 'notifications', 'reports'] },
  { name: 'account', sections: ['profile', 'security', 'api', 'settings'] },
  { name: 'organization', sections: ['admin-overview', 'admin-users', 'admin-invites', 'admin-jobs', 'admin-audit'] },
];

/** The sections, as words. `onPick` closes the menu on a phone. */
export function Nav({ t, account, route, onPick }: Page & { onPick?: () => void }) {
  const open = route.section === 'admin-user' ? 'admin-users' : route.section;
  const news = apis().some(isNew);
  return (
    <nav className="nav" aria-label={t('page.sections')}>
      {GROUPS.filter((group) => group.name !== 'organization' || isPrivileged(account.data.me?.role)).map((group) => (
        <div key={group.name}>
          <h3>{t(`nav.${group.name}`)}</h3>
          <ul>
            {group.sections.map((section) => (
              <li key={section}>
                <a href={link(at(section))} aria-current={section === open ? 'page' : undefined} onClick={onPick}>
                  {t.maybe(`nav.${section}`, section)}
                  {section === 'api' && news && <i className="dot"><span className="sr">{t('nav.api_new')}</span></i>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
