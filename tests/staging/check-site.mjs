// Is the website that runs on a server the one in this folder, and does the server follow its rules?
//
//   node tests/staging/check-site.mjs https://staging.operartis.io
//
// It only reads. It signs in nowhere and sends no form. Run it from the commit that was released: it compares every
// public file. Then it follows every link and picture on every page and looks at redirects, blocked files, security
// headers, the map tiles and the backend. It takes well under a minute.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const site = new URL(process.argv[2] || 'https://staging.operartis.io').origin;
const production = !new URL(site).hostname.startsWith('staging.') && site.startsWith('https:');
const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root));
let failures = 0;

function say(what, wrong, count = '') {
  if (wrong.length) failures += 1;
  console.log(`${wrong.length ? 'FAIL' : 'ok  '}  ${what}${count === '' ? '' : ` (${count})`}`);
  for (const line of wrong.slice(0, 12)) console.log(`        ${line}`);
  if (wrong.length > 12) console.log(`        and ${wrong.length - 12} more`);
}

/** Runs `job` for every item, a few at a time, and returns what each one had to complain about. */
async function each(items, job, atOnce = 10) {
  const left = [...items]; const wrong = [];
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (left.length) {
      const item = left.shift();
      try { const problem = await job(item); if (problem) wrong.push(problem); } catch (error) { wrong.push(`${item}: ${error.cause?.code || error.message}`); }
    }
  }));
  return wrong.sort();
}
const get = (path, options = {}) => fetch(new URL(path, site), { redirect: 'manual', signal: AbortSignal.timeout(20_000), ...options });

// The public files: all committed ones except those .dockerignore keeps out of the image
const ignored = read('.dockerignore').toString().split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'))
  .map((line) => new RegExp(`^${line.replace(/\/$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}(/|$)`));
const committed = execFileSync('git', ['ls-files', '-z'], { cwd: root }).toString().split('\0').filter(Boolean);
const files = committed.filter((file) => !file.startsWith('.') && !ignored.some((rule) => rule.test(file)));
const errorPages = ['404.html', '50x.html'];
const pages = files.filter((file) => /^([\w-]+|[\w-]+\/index)\.html$/.test(file) && !errorPages.includes(file) && file !== 'terminal.html');
const addressOf = (file) => (file === 'index.html' ? '/' : `/${file.replace(/(\/index)?\.html$/, '')}`);

// 1. Every file is the one from this folder. Pictures and videos are compared by size, everything else byte by byte.
say('every public file is the one from this folder', await each(files.filter((file) => !errorPages.includes(file) && file !== 'terminal.html'), async (file) => {
  const address = pages.includes(file) ? addressOf(file) : `/${file.split('/').map(encodeURIComponent).join('/')}`;
  if (/\.(png|jpe?g|webp|ico|mp4|webm|xlsx|woff2?)$/.test(file)) {
    const answer = await get(address, { method: 'HEAD', headers: { 'Accept-Encoding': 'identity' } });
    if (answer.status !== 200) return `${address}: ${answer.status}`;
    return Number(answer.headers.get('content-length')) === statSync(new URL(encodeURI(file), root)).size ? '' : `${address}: another size`;
  }
  const answer = await get(address);
  if (answer.status !== 200) return `${address}: ${answer.status}`;
  return Buffer.from(await answer.arrayBuffer()).equals(read(encodeURI(file))) ? '' : `${address}: another version`;
}), files.length);

// 2. Whatever a page points to on this site exists, with and without the slash at the end of a tool's address
const targets = new Map();
for (const file of pages) {
  const html = read(file).toString().replace(/<!--[\s\S]*?-->/g, '').replace(/<script(?![^>]*\ssrc=)[\s\S]*?<\/script>/g, '');
  for (const from of file.includes('/') ? [addressOf(file), `${addressOf(file)}/`] : [addressOf(file)]) {
    for (const [, target] of html.matchAll(/\s(?:src|href|poster)="([^"]+)"/g)) {
      const url = new URL(target.replace(/&amp;/g, '&'), new URL(from, site));
      if (url.origin === site) targets.set(url.pathname + url.search, from);
    }
  }
}
for (const file of files.filter((name) => name.endsWith('.css'))) {
  for (const [, target] of read(file).toString().matchAll(/url\(["']?(?!data:|#)([^"')]+)["']?\)/g)) {
    const url = new URL(target, new URL(file, `${site}/`));
    if (url.origin === site) targets.set(url.pathname + url.search, `/${file}`);
  }
}
say('every link, picture, script and style on every page exists', await each(targets.keys(), async (target) => {
  const answer = await get(target, { method: 'HEAD', redirect: 'follow' });
  return answer.status === 200 ? '' : `${target} on ${targets.get(target)}: ${answer.status}`;
}), `${targets.size} on ${pages.length} pages`);

// 3. An unknown address shows our own page and still says "not found"
const lost = await get('/there-is-no-such-page', { headers: { Accept: 'text/html' } });
say('an unknown address shows our "not found" page', lost.status === 404 && Buffer.from(await lost.arrayBuffer()).equals(read('404.html')) ? [] : [`status ${lost.status}, or another page`]);

if (site.startsWith('https:') || process.env.NGINX_RULES) {
  // 4. Old addresses, also the ones in emails and bookmarks
  const redirects = { '/index.html': '/', '/terminal.html': '/' };
  for (const name of ['dashboard', 'forecaster', 'abcxyz', 'inventory', 'mlforecaster', 'platform', 'why-aps', 'about', 'contact', 'blog', 'privacy', 'terms', 'imprint']) redirects[`/${name}.html`] = `/${name}`;
  for (const name of ['reset-password', 'accept-invite']) redirects[`/${name}.html?token=example`] = `/${name}?token=example`;
  say('old addresses lead to the new ones', await each(Object.keys(redirects), async (from) => {
    const answer = await get(from); const to = answer.headers.get('location');
    return answer.status === 301 && to === redirects[from] ? '' : `${from}: ${answer.status} ${to || ''}`;
  }), Object.keys(redirects).length);

  // 5. Sources, drafts and settings are not public
  const hidden = committed.filter((file) => !files.includes(file) && /(^[^/]+$|index\.html$|\.test\.|\.conf$|main\.tsx?$)/.test(file));
  say('sources, drafts, tests and settings are not public', await each(hidden, async (file) => {
    const { status } = await get(`/${encodeURI(file)}`);
    return status === 403 || status === 404 ? '' : `/${file}: ${status}`;
  }), hidden.length);

  // 6. The server runs with the rules in .coolify/: a source folder is refused (403), not merely missing (404)
  const rules = read(`.coolify/nginx-${production ? 'production' : 'staging'}.conf`).toString();
  const folders = ['website-app', 'forecaster-app', 'abcxyz-app', 'dashboard-app', 'app-shared'];
  say('the nginx file from .coolify/ is in Coolify', await each(folders, async (folder) => {
    const { status } = await get(`/${folder}/`);
    return status === 403 ? '' : `/${folder}/: ${status} instead of 403, so Coolify still has the older file`;
  }));
  const first = await get('/');
  const headers = [...rules.slice(0, rules.search(/^\s*location /m)).matchAll(/add_header (\S+) "([^"]*)" always;/g)];
  say('security headers', headers.filter(([, name, value]) => first.headers.get(name) !== value).map(([, name]) => `${name}: ${first.headers.get(name)}`), headers.length);
  if (production && /noindex/.test(first.headers.get('x-robots-tag') || '')) say('search engines may list the site', ['X-Robots-Tag says noindex']);

  // 7. The map and the backend. The question "may this page send you something?" sends nothing yet.
  const tile = await get('/map-tiles/6/33/21.png');
  say('map tiles', tile.status === 200 && tile.headers.get('content-type') === 'image/png' ? [] : [`status ${tile.status}`]);
}
if (site.startsWith('https:')) {
  const backend = production ? 'https://api.operartis.io' : 'https://api-staging.operartis.io';
  const health = await fetch(`${backend}/healthz`, { signal: AbortSignal.timeout(20_000) });
  say('the backend answers', health.ok ? [] : [`status ${health.status}`]);
  const may = await fetch(`${backend}/contact`, { method: 'OPTIONS', headers: { Origin: site, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' }, signal: AbortSignal.timeout(20_000) });
  say('the backend accepts requests from this website', may.headers.get('access-control-allow-origin') === site ? [] : [`allowed: ${may.headers.get('access-control-allow-origin')}`]);
}
console.log(failures ? `\n${failures} of the checks above failed on ${site}` : `\n${site} is the version in this folder, and everything answers.`);
process.exitCode = failures ? 1 : 0;
