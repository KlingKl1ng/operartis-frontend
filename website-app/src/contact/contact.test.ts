import { describe, expect, it } from 'vitest';
import { TOPICS, WISHES, isEmail, payloadOf, problemsOf, shareOf, type Entry } from './message';
import { DOTS, orderAt, placed, smooth } from './sign';

const entry: Entry = { wish: 'demo', topics: [], name: 'Test Person', email: 'test@example.com', company: '', message: '' };

describe('the form', () => {
  it('lets a visitor ask for a demo with a name and an email address', () => {
    expect(problemsOf(entry)).toEqual({});
  });

  it('asks for a few words for everything else', () => {
    for (const wish of WISHES.filter((each) => each !== 'demo')) {
      expect(problemsOf({ ...entry, wish })).toEqual({ message: 'missing' });
      expect(problemsOf({ ...entry, wish, message: 'Twelve vans' })).toEqual({});
    }
  });

  it('names what is missing or wrong, and does not count spaces', () => {
    expect(problemsOf({ ...entry, name: '  ', email: '' })).toEqual({ name: 'missing', email: 'missing' });
    expect(problemsOf({ ...entry, email: 'test@example' })).toEqual({ email: 'email' });
    for (const [address, good] of [['a@b.de', true], [' a@b.de ', true], ['a b@c.de', false], ['a@@b.de', false], ['a.de', false]] as const) expect(isEmail(address), address).toBe(good);
  });

  it('sends the four fields the server knows, with the choices in English at the top of the message', () => {
    expect(payloadOf({ ...entry, topics: ['routes', 'stock'], name: ' Test Person ', message: ' Mười hai xe \n' }, 'vi')).toEqual({
      name: 'Test Person', email: 'test@example.com', company: '',
      message: 'Request: See a demo\nAbout: Routes, Stock\nLanguage: Vietnamese\n\nMười hai xe',
    });
    expect(payloadOf(entry, 'de').message).toBe('Request: See a demo\nLanguage: German');
  });

  it('never exceeds what the server accepts', () => {
    const longest = payloadOf({ ...entry, wish: 'build', topics: [...TOPICS], message: 'x'.repeat(7500) }, 'vi');
    expect(longest.message.length).toBeLessThanOrEqual(8000);
  });
});

describe('the drawing', () => {
  it('visits every dot once, however much is filled in', () => {
    for (const share of [0, 0.25, 0.5, 0.75, 1]) {
      const order = orderAt(share);
      expect([...order].sort((a, b) => a - b)).toEqual([...DOTS.keys()]);
      expect(order.slice(0, placed(share))).toEqual([...DOTS.keys()].slice(0, placed(share)));
    }
  });

  it('gets shorter with every part, and stays in its frame', () => {
    const length = (share: number) => orderAt(share).slice(1).reduce((sum, dot, i, rest) => {
      const [a, b] = [DOTS[i ? rest[i - 1] : orderAt(share)[0]], DOTS[dot]];
      return sum + Math.hypot(a.x - b.x, a.y - b.y);
    }, 0);
    const lengths = [0, 0.25, 0.5, 0.75, 1].map(length);
    lengths.slice(1).forEach((each, i) => expect(each).toBeLessThan(lengths[i]));
    for (const { x, y } of DOTS) expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(104);
  });

  it('follows the form', () => {
    expect(shareOf({ ...entry, name: '', email: '' })).toBe(0);
    expect(shareOf(entry)).toBe(0.5);
    expect(shareOf({ ...entry, topics: ['routes'] })).toBe(0.75);
    expect(smooth([{ x: 0, y: 0 }])).toBe('');
  });
});
