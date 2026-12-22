// The build and the tests read the same plain data files that the pages and the dashboard load (changelog-data.js,
// operartis-api-catalog.js). Those files put their data on `window`.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const source = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

export function sharedData(): Pick<Window, 'OPERARTIS_CHANGELOG' | 'OPERARTIS_API_CATALOG'> {
  const holder = {} as Window;
  for (const file of ['changelog-data.js', 'operartis-api-catalog.js']) new Function('window', source(file))(holder);
  return holder;
}

/** Changes with the file, so that browsers never keep an old copy: "changelog-data.js?v=content" becomes "…?v=3f2a91c0". */
export const withVersions = (html: string) =>
  html.replace(/([\w-]+\.js)\?v=content/g, (_link, file: string) => `${file}?v=${createHash('sha256').update(source(file)).digest('hex').slice(0, 8)}`);
