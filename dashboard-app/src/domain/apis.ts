// The APIs of the tools and what changed in them. Both lists are shared with the website (operartis-api-catalog.js and
// changelog-data.js). The guides themselves come from the server after sign-in, so they are never public files.
import type { LangCode } from '../../../app-shared/hooks';

type Told = Record<LangCode, string>;
export interface ApiEntry { id: string; area: string; version: string; basePath: string; name: Told; summary: Told; files: Record<string, Told> }
export interface ApiChange { id: string; date: string; area: string; title: Told; changes: Array<{ type: 'added' | 'changed' | 'deprecated' | 'removed'; text: Told }> }
interface Shared { OPERARTIS_API_CATALOG?: { host: string; apis: ApiEntry[] }; OPERARTIS_CHANGELOG?: { API: ApiChange[] } }

const shared = () => (typeof window === 'undefined' ? {} : window) as Shared;
export const apis = (): ApiEntry[] => shared().OPERARTIS_API_CATALOG?.apis ?? [];
export const apiHost = (): string => shared().OPERARTIS_API_CATALOG?.host ?? '';
export const changesOf = (api: ApiEntry): ApiChange[] => (shared().OPERARTIS_CHANGELOG?.API ?? []).filter((change) => change.area === api.area);

const seenKey = (api: ApiEntry) => `operartis-api-changes-seen:${api.id}`;
/** The day of the latest change this person has looked at. */
export const seenUntil = (api: ApiEntry): string => { try { return localStorage.getItem(seenKey(api)) ?? ''; } catch { return ''; } };
export const isNew = (api: ApiEntry): boolean => (changesOf(api)[0]?.date ?? '') > seenUntil(api);
export const markSeen = (api: ApiEntry) => { const latest = changesOf(api)[0]?.date; if (latest) try { localStorage.setItem(seenKey(api), latest); } catch { /* new again next time */ } };

export interface GuideSection { id: string; number: string; title: string; titleHtml: string; html: string }
/** Turns the guide's Markdown into HTML; the converter escapes everything it does not turn into markup. */
export const convertGuide = (markdown: string, copyLabel: string): { title: string; sections: GuideSection[] } => (
  (window as unknown as { OperartisMarkdown: { convert: (text: string, options: { idPrefix: string; copyLabel: string }) => { title: string; sections: GuideSection[] } } })
    .OperartisMarkdown.convert(markdown, { idPrefix: 'api-doc-', copyLabel })
);
/** The id on the page for a place in the guide, however it is written. */
export const placeId = (place: string) => `api-doc-${place.replace(/^#/, '').replace(/^api-doc-/, '')}`;
