// What changelog-data.js holds, and how the page reads it. No drawing here.
import type { Lang } from '../site/language';
import { moduleText, type Module } from '../site/modules';

type Texts<Text = string> = Record<Lang, Text>;
export type Kind = 'new' | 'improved' | 'fixed';
export type ChangeType = 'added' | 'changed' | 'deprecated' | 'removed';
export interface ProductRelease { id: string; date: string; module: string; kind: Kind; title: Texts; points: Texts<string[]> }
export interface ApiRelease { id: string; date: string; area: string; title: Texts; changes: { type: ChangeType; text: Texts }[] }
export interface Changelog { MODULES: Record<string, Texts>; PRODUCT: ProductRelease[]; API: ApiRelease[] }

/** The board's last row. All other rows are modules. */
export const API = 'api';
export const isApi = (release: ProductRelease | ApiRelease): release is ApiRelease => 'changes' in release;
export const rowOf = (release: ProductRelease | ApiRelease) => (isApi(release) ? API : release.module);

/** Everything but an addition: the customer should look at their integration. */
export const needsCheck = (release: ProductRelease | ApiRelease) => isApi(release) && release.changes.some(({ type }) => type !== 'added');

/** All releases, newest first. On the same day the product comes before the API. */
export const allReleases = ({ PRODUCT, API: api }: Changelog) => [...PRODUCT, ...api].sort((a, b) => b.date.localeCompare(a.date));

/** The board shows the latest days on which something was released; older releases are only in the list. */
export const DAYS = 20;
export const boardDays = (log: Changelog) => [...new Set(allReleases(log).map(({ date }) => date))].sort().slice(-DAYS);
export const boardRows = (log: Changelog) => [...Object.keys(log.MODULES).filter((key) => log.PRODUCT.some(({ module }) => module === key)), API];

/** The dashboard's names of the modules in changelog-data.js are longer than the website's. */
const ON_THE_WEBSITE: Record<string, Module> = { forecaster: 'forecasting', inventory: 'inventory', abcxyz: 'abcxyz', vrp: 'routing', container: 'container', workforce: 'workforce', surgery: 'surgery' };
export function nameOf(log: Changelog, row: string, lang: Lang) {
  if (row === API) return 'API';
  const module = ON_THE_WEBSITE[row];
  return module ? moduleText[lang].modules[module].name : log.MODULES[row][lang];
}

/** What the visitor wants to see: from which day on, and only one row or all modules. */
export interface Choice { since?: string; row?: string }

/** Without a chosen row the list shows all modules; the API has its own readers, so it is only shown when chosen. */
export const isShown = (release: ProductRelease | ApiRelease, { since, row }: Choice) =>
  (!since || release.date >= since) && (row ? rowOf(release) === row : !isApi(release));

export const count = (log: Changelog, choice: Choice) => allReleases(log).filter((release) => isShown(release, choice)).length;
export const countToCheck = (log: Changelog, since?: string) => allReleases(log).filter((release) => needsCheck(release) && isShown(release, { since, row: API })).length;

export const dateText = (date: string, lang: Lang, parts: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { ...parts, timeZone: 'UTC' });
/** "Dec", "T12", "Dez": short enough for a narrow column, also in Vietnamese. */
export const shortMonth = (date: string, lang: Lang) => (lang === 'vi' ? `T${Number(date.slice(5, 7))}` : dateText(date, lang, { month: 'short' }));
/** "3 December", with the year only if it is not the year of the latest release. */
export const dayText = (log: Changelog, date: string, lang: Lang) =>
  dateText(date, lang, { day: 'numeric', month: 'long', ...(date.slice(0, 4) === allReleases(log)[0].date.slice(0, 4) ? {} : { year: 'numeric' }) });
