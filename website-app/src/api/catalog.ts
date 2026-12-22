// What operartis-api-catalog.js holds. The dashboard's API section reads the same file.
import type { Changelog } from '../changelog/releases';
import type { Lang } from '../site/language';

export interface Api {
  id: string;
  /** Its module in changelog-data.js. */
  area: string;
  version: string;
  basePath: string;
  name: Record<Lang, string>;
  summary: Record<Lang, string>;
  features: Record<Lang, string[]>;
  /** A first request with curl. */
  example: string;
}
export interface Catalog { host: string; apis: Api[] }

/** The day of the last change to this API. */
export const lastChange = (log: Changelog, api: Api) => log.API.filter(({ area }) => area === api.area).map(({ date }) => date).sort().at(-1);
