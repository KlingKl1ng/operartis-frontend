import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { Bell as BellIcon, Menu, RefreshCw } from 'lucide-react';
import { useLang, useStoredFlag } from '../../app-shared/hooks';
import { TopBar } from '../../app-shared/look/TopBar';
import { Drawer } from '../../app-shared/look/ui';
import { useAccount } from './data/useAccount';
import { useRoute } from './data/useRoute';
import { useTold } from './data/useTold';
import { isPrivileged } from './domain/people';
import { at, isAdminSection, type Route, type Section } from './domain/route';
import { savedZone } from './domain/time';
import { useTranslator } from './i18n';
import { Activity } from './views/Activity';
import { AdminOverview } from './views/admin/Overview';
import { Audit, Runs } from './views/admin/Lists';
import { Invites } from './views/admin/Invites';
import { User } from './views/admin/User';
import { Users } from './views/admin/Users';
import { ApiGuide } from './views/ApiGuide';
import { Bell } from './views/Bell';
import { Nav } from './views/Nav';
import { Overview } from './views/Overview';
import { Profile } from './views/Profile';
import { Reports } from './views/Reports';
import { Security } from './views/Security';
import { Settings } from './views/Settings';
import type { Page } from './views/shared';
import { Told } from './views/Told';
import { Tools } from './views/Tools';

const VIEWS: Record<Section, ComponentType<Page>> = {
  overview: Overview, modules: Tools, notifications: Activity, reports: Reports, profile: Profile, security: Security, api: ApiGuide, settings: Settings,
  'admin-overview': AdminOverview, 'admin-users': Users, 'admin-user': User, 'admin-invites': Invites, 'admin-jobs': Runs, 'admin-audit': Audit,
};

/** Below this width the sections are behind the menu button. */
const NARROW = '(max-width: 1000px)';
function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches);
  useEffect(() => {
    const query = window.matchMedia(NARROW);
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return narrow;
}

export default function App() {
  const { lang } = useLang();
  const { route: asked, go, swap } = useRoute();
  const { messages, tell, drop } = useTold();
  const say = useRef<(error: unknown) => void>(() => undefined);
  const account = useAccount(useCallback((error: unknown) => say.current(error), []));
  const { me, notices } = account.data;
  const t = useTranslator(lang, savedZone(me ?? null));
  say.current = (error) => tell(t.error(error, 'page.not_loaded'), true);

  const [hidden, setHidden] = useStoredFlag('dashboard-sidebar-collapsed');
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [round, setRound] = useState(0);
  const narrow = useNarrow();

  // Somebody who is no admin sees the overview in the place of an admin section.
  const route = isAdminSection(asked.section) && !isPrivileged(me?.role) ? at('overview') : asked;
  // Sections once opened stay as they were left: a half-written form, a chosen order.
  const visited = useRef<{ whose?: string; routes: Partial<Record<Section, Route>> }>({ routes: {} });
  if (visited.current.whose !== me?.id) visited.current = { whose: me?.id, routes: {} };
  if (me) visited.current.routes[route.section] = route;

  useEffect(() => { document.title = `Operartis | ${t('page.name')}`; }, [t]);
  useEffect(() => {
    const show = () => go(at('settings'));
    window.addEventListener('operartis:open-settings', show);
    return () => window.removeEventListener('operartis:open-settings', show);
  }, [go]);
  // Another section begins at its top, and the keyboard goes there.
  const place = `${route.section}/${route.user ?? ''}`;
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!me) return;
    if (last.current && last.current !== place) {
      if (!route.focus && !route.doc) window.scrollTo(0, 0);
      document.querySelector<HTMLElement>('main > section:not([hidden]) [data-title]')?.focus({ preventScroll: true });
    }
    last.current = place;
  }, [place, me, route]);

  const refresh = async () => {
    setRefreshing(true);
    setRound((count) => count + 1);
    const error = await account.reload();
    setRefreshing(false);
    if (error) tell(t.error(error, 'page.not_loaded'), true); else tell(t('page.refreshed'));
  };
  const unread = notices?.unread_count ?? 0;
  const bellName = unread ? t('bell.open_new', { count: t.number(unread) }) : t('bell.open');
  const menuName = t(narrow ? 'page.menu' : hidden ? 'page.menu_show' : 'page.menu_hide');
  const page = { t, account, go, swap, tell, round };
  return (
    <div className={`app ${hidden ? 'is-wide' : ''}`}>
      <TopBar
        name={t('page.name')}
        start={<button type="button" className="square menu" onClick={() => (narrow ? setMenu(true) : setHidden(!hidden))} aria-label={menuName} title={menuName} aria-expanded={narrow ? menu : !hidden}><Menu size={22} /></button>}
      >
        <div className="top-acts">
          <button type="button" className={`square ${refreshing ? 'is-busy' : ''}`} disabled={refreshing || account.busy || !me} onClick={refresh} aria-label={t('page.refresh')} title={t('page.refresh')}><RefreshCw size={20} /></button>
          <button type="button" className="square bell-button" onClick={() => setBell(true)} aria-label={bellName} title={bellName}><BellIcon size={20} />{unread > 0 && <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}</button>
        </div>
      </TopBar>
      {me && (
        <div className="frame">
          {!narrow && !hidden && <aside><Nav {...page} route={route} active /></aside>}
          <main key={me.id}>
            {(Object.keys(VIEWS) as Section[]).map((section) => {
              const View = VIEWS[section];
              const own = visited.current.routes[section];
              // Passwords are not kept.
              if (!own || (section !== route.section && (section === 'security' || (isAdminSection(section) && !isPrivileged(me.role))))) return null;
              return <section key={section} hidden={section !== route.section} aria-label={t.maybe(`nav.${section}`, t('nav.admin-users'))}><View {...page} route={own} active={section === route.section} /></section>;
            })}
          </main>
        </div>
      )}
      {menu && narrow && <Drawer title={t('page.menu')} closeLabel={t('page.close')} onClose={() => setMenu(false)}><Nav {...page} route={route} active onPick={() => setMenu(false)} /></Drawer>}
      {bell && me && <Bell {...page} route={route} active onClose={() => setBell(false)} />}
      <Told t={t} messages={messages} onClose={drop} />
    </div>
  );
}
