// What the form sends. The server knows name, email, company and message (backend/contact.py); the choices go into the message.
import type { Lang } from '../site/language';

export const WISHES = ['demo', 'advice', 'build', 'partner', 'other'] as const;
export const TOPICS = ['demand', 'stock', 'loads', 'routes', 'rosters', 'theatres', 'else'] as const;
export type Wish = (typeof WISHES)[number];
export type Topic = (typeof TOPICS)[number];

export interface Entry { wish: Wish; topics: Topic[]; name: string; email: string; company: string; message: string }
export type Field = 'name' | 'email' | 'message';
export type Problem = 'missing' | 'email';

export const isWish = (value?: string): value is Wish => (WISHES as readonly (string | undefined)[]).includes(value);
export const isTopic = (value?: string): value is Topic => (TOPICS as readonly (string | undefined)[]).includes(value);

/** A demo can be asked for without a word. Everything else needs one. */
export const needsMessage = (wish: Wish) => wish !== 'demo';

/** The same rule as on the server. */
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const isEmail = (value: string) => EMAIL.test(value.trim());

/** What still has to be filled in or corrected, in the order of the form. */
export function problemsOf({ wish, name, email, message }: Entry): Partial<Record<Field, Problem>> {
  return {
    ...(needsMessage(wish) && !message.trim() ? { message: 'missing' as const } : {}),
    ...(name.trim() ? {} : { name: 'missing' as const }),
    ...(isEmail(email) ? {} : { email: email.trim() ? ('email' as const) : ('missing' as const) }),
  };
}

/** How much of the way is done, up to sending: the subject, the name and the email address count one quarter each. */
export const shareOf = ({ topics, name, email, message }: Entry) => [topics.length > 0 || message.trim(), name.trim(), isEmail(email)].filter(Boolean).length / 4;

/** For the inbox, so always in English; the visitor's own words stay as they are. */
const WISH: Record<Wish, string> = { demo: 'See a demo', advice: 'Get advice', build: 'Have a tool built', partner: 'Work together', other: 'Something else' };
const TOPIC: Record<Topic, string> = { demand: 'Demand', stock: 'Stock', loads: 'Container loads', routes: 'Routes', rosters: 'Staff rosters', theatres: 'Operating theatres', else: 'Something else' };
const LANGUAGE: Record<Lang, string> = { en: 'English', vi: 'Vietnamese', de: 'German' };

export function payloadOf(entry: Entry, lang: Lang) {
  const facts = [`Request: ${WISH[entry.wish]}`, ...(entry.topics.length ? [`About: ${entry.topics.map((topic) => TOPIC[topic]).join(', ')}`] : []), `Language: ${LANGUAGE[lang]}`];
  return {
    name: entry.name.trim(),
    email: entry.email.trim(),
    company: entry.company.trim(),
    message: [facts.join('\n'), entry.message.trim()].filter(Boolean).join('\n\n'),
  };
}
