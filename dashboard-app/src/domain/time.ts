// Instants and time zones. A profile names an IANA zone, or none: then the device's zone counts ("automatic").

/** The server writes UTC, partly without saying so. */
export function timeOf(value: string | null | undefined): number | null {
  if (!value) return null;
  const plain = /^\d{4}-\d{2}-\d{2}T/.test(value) && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const time = Date.parse(plain ? `${value}Z` : value);
  return Number.isFinite(time) ? time : null;
}

export function isZone(name: string | null | undefined): name is string {
  if (!name) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: name }); return true; } catch { return false; }
}

// Some browsers still report a zone under its old name. Today's name is shown and stored where the browser knows it.
const RENAMED: Record<string, string> = {
  'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Europe/Kiev': 'Europe/Kyiv',
  'Atlantic/Faeroe': 'Atlantic/Faroe', 'America/Godthab': 'America/Nuuk', 'Pacific/Truk': 'Pacific/Chuuk', 'Pacific/Ponape': 'Pacific/Pohnpei', 'Pacific/Enderbury': 'Pacific/Kanton',
};
export const todaysName = (zone: string) => (RENAMED[zone] && isZone(RENAMED[zone]) ? RENAMED[zone] : zone);
export const deviceZone = (): string => { try { return todaysName(Intl.DateTimeFormat().resolvedOptions().timeZone || ''); } catch { return ''; } };
/** The zone saved in a profile; '' for automatic, or for a name that is no zone. */
export const savedZone = (person: { timezone?: string | null } | null) => (isZone(person?.timezone) ? person.timezone : '');

/** "UTC+07:00" for a zone at a moment. */
export function offsetOf(zone: string, moment = new Date()): string {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(moment).find((part) => part.type === 'timeZoneName')?.value ?? '';
    const text = name.replace('GMT', 'UTC');
    return text === 'UTC' ? 'UTC+00:00' : text;
  } catch { return ''; }
}
/** Two names for the same clock all year round (Asia/Saigon and Asia/Ho_Chi_Minh, or Berlin and Paris). */
export const sameClock = (one: string, other: string) => [0, 6].every((month) => {
  const moment = new Date(Date.UTC(new Date().getFullYear(), month, 1));
  return offsetOf(one, moment) === offsetOf(other, moment);
});

export interface ZoneGroup { region: string; zones: Array<{ zone: string; place: string; offset: string }> }
/** Every zone the browser knows, by region; `also` is listed even when the browser does not name it. */
export function zoneGroups(also: string[] = []): ZoneGroup[] {
  let known: string[] = [];
  try { known = Intl.supportedValuesOf('timeZone'); } catch { /* only the ones below */ }
  const groups = new Map<string, ZoneGroup['zones']>();
  for (const zone of new Set([...[...known, 'UTC', deviceZone()].map(todaysName), ...also].filter(isZone))) {
    const slash = zone.indexOf('/');
    const region = slash > 0 ? zone.slice(0, slash) : '';
    const place = zone.slice(slash + 1).replace(/_/g, ' ').replace(/\//g, ' / ');
    groups.set(region, [...(groups.get(region) ?? []), { zone, place, offset: offsetOf(zone) }]);
  }
  return [...groups].sort(([one], [other]) => Number(one === '') - Number(other === '') || one.localeCompare(other))
    .map(([region, zones]) => ({ region, zones: zones.sort((one, other) => one.place.localeCompare(other.place)) }));
}

const KEPT = 'operartis_timezone_keep';
/** Whether to ask about the zone: a chosen zone and the device disagree, and the person has not said to keep it. */
export function zoneQuestion(person: { timezone?: string | null } | null): { saved: string; device: string } | null {
  const saved = savedZone(person);
  const device = deviceZone();
  if (!saved || !device || sameClock(saved, device)) return null;
  try { if (localStorage.getItem(KEPT) === `${saved}|${device}`) return null; } catch { /* then it is asked again */ }
  return { saved, device };
}
export const keepZone = ({ saved, device }: { saved: string; device: string }) => { try { localStorage.setItem(KEPT, `${saved}|${device}`); } catch { /* asked again next time */ } };
