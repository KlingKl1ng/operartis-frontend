// Which section is open. It stands in the address after the #, so a section can be linked to and the browser's back
// button works. Links to these addresses are in e-mails, notifications, the tools and the API guide: keep them.

export const SECTIONS = ['overview', 'modules', 'notifications', 'reports', 'profile', 'security', 'api', 'settings', 'admin-overview', 'admin-users', 'admin-user', 'admin-invites', 'admin-jobs', 'admin-audit'] as const;
export type Section = (typeof SECTIONS)[number];
export const isAdminSection = (section: Section) => section.startsWith('admin-');

export const FILTERS = ['all', 'module-runs', 'system'] as const;
export type Filter = (typeof FILTERS)[number];

export interface Route {
  section: Section;
  filter: Filter;
  /** One entry of the activity list to show: `job:<id>` or `notification:<id>`. */
  focus: string | null;
  /** The person on the page about one user. */
  user: string | null;
  /** The API whose guide is open, and the place in it. */
  api: string | null;
  doc: string | null;
  /** Which half of the security page. */
  panel: 'password' | 'api-keys';
}

export const at = (section: Section, rest: Partial<Omit<Route, 'section'>> = {}): Route => ({ section, filter: 'all', focus: null, user: null, api: null, doc: null, panel: 'password', ...rest });

export function readRoute(hash: string): Route {
  const [name, query = ''] = hash.replace(/^#/, '').split('?');
  const given = new URLSearchParams(query);
  const section = (name === 'activity' ? 'notifications' : name) as Section;
  switch (SECTIONS.includes(section) ? section : 'overview') {
    case 'notifications': {
      const run = given.get('job');
      const notice = given.get('notification');
      if (run) return at('notifications', { filter: 'module-runs', focus: `job:${run}` });
      if (notice) return at('notifications', { filter: 'system', focus: `notification:${notice}` });
      const filter = given.get('filter') as Filter;
      return at('notifications', { filter: FILTERS.includes(filter) ? filter : 'all' });
    }
    case 'admin-user': return at('admin-user', { user: given.get('id') });
    case 'api': return at('api', { api: given.get('module'), doc: given.get('doc') });
    case 'security': return at('security', { panel: given.get('tab') === 'api-keys' ? 'api-keys' : 'password' });
    default: return at(SECTIONS.includes(section) ? section : 'overview');
  }
}

/** The address of a section, without the #. */
export function writeRoute(route: Route): string {
  const query = new URLSearchParams();
  if (route.section === 'notifications') {
    if (route.filter !== 'all') query.set('filter', route.filter);
    if (route.focus) { const [kind, ...id] = route.focus.split(':'); query.set(kind, id.join(':')); }
  }
  if (route.section === 'admin-user' && route.user) query.set('id', route.user);
  if (route.section === 'security' && route.panel === 'api-keys') query.set('tab', 'api-keys');
  if (route.section === 'api') { if (route.api) query.set('module', route.api); if (route.doc) query.set('doc', route.doc); }
  const text = query.toString();
  return text ? `${route.section}?${text}` : route.section;
}
