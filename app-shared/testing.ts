// For the tests of every module that follows a calculation: a server whose answers are given one after the other.
import { vi } from 'vitest';

type Answer = () => Promise<Response>;
export const reply = (status: number, body: unknown): Answer => () => Promise.resolve(new Response(JSON.stringify(body), { status }));
export const gatewayError: Answer = () => Promise.resolve(new Response('Bad Gateway', { status: 502 }));
export const noConnection: Answer = () => Promise.reject(new TypeError('Failed to fetch'));
export const tooMany = reply(429, { detail: 'Too many requests. Please wait and try again.' });

/**
 * Follows a run for a minute. Its start gets `started`, every question after that the next of the answers, and the
 * last one stays. Says how it ended (the result, or the message of the problem) and how often the page asked.
 */
export async function followed(follow: () => Promise<unknown>, started: unknown, answers: Answer[]): Promise<{ outcome: unknown; asked: number }> {
  vi.useFakeTimers();
  let asked = 0;
  const apiFetch = (_path: string, init?: RequestInit) => (init?.method === 'POST' ? reply(200, started)() : answers[Math.min(asked++, answers.length - 1)]());
  vi.stubGlobal('window', { OperartisApi: { apiFetch }, location: { hostname: 'operartis.io' }, setTimeout });
  try {
    const outcome = follow().catch((problem: Error) => problem.message);
    await vi.advanceTimersByTimeAsync(60_000);
    return { outcome: await outcome, asked };
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
}
