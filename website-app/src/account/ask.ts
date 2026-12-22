/** What the server said: the answer, that the link is of no use any more, or nothing we can rely on. */
export type Answer = { data: Record<string, string> } | 'invalid' | 'offline';

/** A refusal means the link is invalid. Too many attempts or a fault on our side does not, so the visitor can try again. */
export const verdict = (status: number) => (status >= 400 && status < 429 ? 'invalid' : 'offline');

export async function ask(path: string, body?: Record<string, string>): Promise<Answer> {
  try {
    const response = await window.OperartisApi!.apiFetch(path, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { method: 'GET' });
    return response.ok ? { data: await response.json() } : verdict(response.status);
  } catch {
    return 'offline';
  }
}
