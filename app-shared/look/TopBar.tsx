import { memo, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import logo from '../../icononly_transparent_quadratic.png';

/** Where the page runs, by its address. */
export const deploymentEnvironment = (): 'local' | 'staging' | 'production' => {
  const { hostname, protocol } = window.location;
  if (['localhost', '127.0.0.1', '::1'].includes(hostname) || protocol === 'file:') return 'local';
  return hostname.includes('staging') ? 'staging' : 'production';
};

/** operartis-auth-ui.js mounts the account button here; it must never re-render. */
const AuthSlot = memo(function AuthSlot() { return <div id="operartis-auth-topbar-slot" className="account" />; });

/**
 * The head of a tool: the way back to the website, the tool's name, the settings and the account. The dashboard has a
 * menu before the logo (`start`) and its own buttons (`children`) in the place of the settings.
 */
export function TopBar({ name, settings, onSettings, start, children }: { name: string; settings?: string; onSettings?: () => void; start?: ReactNode; children?: ReactNode }) {
  const environment = deploymentEnvironment();
  return (
    <header className="top">
      {start}
      <a className="logo" href="/" aria-label="Operartis"><img src={logo} alt="" /><span>Operartis</span></a>
      <h1>{name}</h1>
      {environment !== 'production' && <small className="where">{environment === 'local' ? 'Local' : 'Staging'}</small>}
      {onSettings && <button type="button" className="square" onClick={onSettings} aria-label={settings} title={settings}><SlidersHorizontal size={20} /></button>}
      {children}
      <AuthSlot />
    </header>
  );
}
