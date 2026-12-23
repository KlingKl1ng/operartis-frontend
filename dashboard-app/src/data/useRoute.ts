import { useCallback, useEffect, useState } from 'react';
import { readRoute, writeRoute, type Route } from '../domain/route';

// The page has a <base>, so an address that begins with # would lead to the home page: its own path stands before it.
const here = () => (typeof window === 'undefined' ? '/dashboard' : window.location.pathname + window.location.search);
export const link = (route: Route) => `${here()}#${writeRoute(route)}`;

/** The open section, which stands in the address. */
export function useRoute() {
  const [route, setRoute] = useState<Route>(() => readRoute(window.location.hash));
  useEffect(() => {
    const onMove = () => setRoute(readRoute(window.location.hash));
    window.addEventListener('hashchange', onMove);
    return () => window.removeEventListener('hashchange', onMove);
  }, []);
  /** Opens a section as a new step in the browser's history. */
  const go = useCallback((to: Route) => {
    // The same entry once more, for example from the messages: the address stays, but the page goes there again.
    if (link(to) === link(readRoute(window.location.hash))) setRoute(to); else window.location.hash = writeRoute(to);
  }, []);
  /** Changes something within the section; "back" still leads to where one came from. */
  const swap = useCallback((to: Route) => { window.history.replaceState(null, '', link(to)); setRoute(to); }, []);
  return { route, go, swap };
}
