// The sign-in window (operartis-auth-ui.js) and the data files the dashboard shares with the website; the other shared
// scripts are declared in app-shared/globals.d.ts.
interface Window {
  OperartisAuth?: {
    getUser: () => { email: string } | null;
    showLogin: () => void;
  };
  /** changelog-data.js */
  OPERARTIS_CHANGELOG: import('./changelog/releases').Changelog;
  /** operartis-api-catalog.js */
  OPERARTIS_API_CATALOG: import('./api/catalog').Catalog;
}
