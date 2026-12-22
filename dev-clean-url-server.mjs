import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 5174);
const apiHost = process.env.API_HOST || '127.0.0.1';
const apiPort = Number(process.env.API_PORT || 8000);

const cleanRoutes = new Set([
  'abcxyz',
  'about',
  'blog',
  'accept-invite',
  'admin',
  'api-docs',
  'blog-abc-xyz-analysis',
  'blog-inventory-optimizer',
  'blog-ml-forecaster',
  'blog-surgery-scheduling',
  'blog-vehicle-routing',
  'blog-workforce-scheduling',
  'blog-container-optimization',
  'changelog',
  'contact',
  'container',
  'dashboard',
  'forecaster',
  'imprint',
  'index',
  'inventory',
  'mlforecaster',
  'platform',
  'privacy',
  'reset-password',
  'surgery',
  'terminal',
  'terms',
  'why-aps',
  'workforce',
]);

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
}

function safeFilePath(pathname) {
  const decoded = decodeURIComponent(pathname);
  const relative = normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  const fullPath = resolve(join(root, relative));
  return fullPath.startsWith(root) ? fullPath : null;
}

function routeTarget(pathname) {
  if (pathname === '/') return '/index.html';
  const slug = pathname.slice(1);
  // Like nginx's try_files $uri.html $uri/index.html: a clean route whose page
  // moved into a folder (/inventory) falls through to that folder's index.html.
  if (cleanRoutes.has(slug) && existsSync(join(root, `${slug}.html`))) return `/${slug}.html`;
  // Like nginx's try_files $uri.html: any top-level page works without its .html,
  // also one added after this server started (a new blog post).
  if (/^[A-Za-z0-9_-]+$/.test(slug) && !existsSync(join(root, slug)) && existsSync(join(root, `${slug}.html`))) return `/${slug}.html`;
  return pathname;
}

function redirectLocation(slug, search) {
  if (slug === 'index' || slug === 'terminal') return `/${search}`;
  return `/${slug}${search}`;
}

// The built module pages call "/api/vrp/…", "/api/inventory/…", "/api/container/…", "/api/workforce/…" and
// "/api/surgery/…" when run locally (app-shared/api.ts); the backend serves them without "/api".
function backendProxyPath(url) {
  return /^\/api\/(vrp|inventory|container|workforce|surgery)(\/|\?|$)/.test(url) ? url.slice('/api'.length) : url;
}

/** Somebody opened an address in the browser, as opposed to a script that asks the API. */
const wantsPage = (req) => req.method === 'GET' && String(req.headers.accept || '').startsWith('text/html');
const sendErrorPage = (res, status, page) => send(res, status, readFileSync(join(root, page)), { 'Content-Type': 'text/html; charset=utf-8' });

function proxyApi(req, res) {
  const headers = { ...req.headers, host: `${apiHost}:${apiPort}` };
  delete headers.connection;
  const proxyReq = httpRequest(
    {
      hostname: apiHost,
      port: apiPort,
      path: backendProxyPath(req.url || '/'),
      method: req.method,
      headers,
    },
    (proxyRes) => {
      // An address that neither a file nor the backend knows: the same page as nginx's error_page 404
      if (proxyRes.statusCode === 404 && wantsPage(req)) {
        proxyRes.resume();
        sendErrorPage(res, 404, '404.html');
        return;
      }
      const responseHeaders = { ...proxyRes.headers };
      delete responseHeaders.connection;
      res.writeHead(proxyRes.statusCode || 502, responseHeaders);
      proxyRes.pipe(res);
    },
  );
  proxyReq.on('error', () => {
    if (!res.headersSent && wantsPage(req)) {
      sendErrorPage(res, 502, '50x.html');
    } else if (!res.headersSent) {
      send(res, 502, 'API unavailable', { 'Content-Type': 'text/plain; charset=utf-8' });
    } else {
      res.destroy();
    }
  });
  req.pipe(proxyReq);
}

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${host}:${port}`);
    const pathname = url.pathname;

    const htmlMatch = pathname.match(/^\/([A-Za-z0-9_-]+)\.html$/);
    if (htmlMatch && cleanRoutes.has(htmlMatch[1])) {
      res.writeHead(301, {
        Location: redirectLocation(htmlMatch[1], url.search),
        'Cache-Control': 'no-store',
      });
      res.end();
      return;
    }

    const target = routeTarget(pathname);
    let fullPath = safeFilePath(target);
    // Serve a built module's index.html for its folder (/vrp/), like nginx's try_files $uri/index.html
    if (fullPath && existsSync(fullPath) && statSync(fullPath).isDirectory()) {
      fullPath = join(fullPath, 'index.html');
    }
    if (!fullPath || !existsSync(fullPath) || !statSync(fullPath).isFile()) {
      proxyApi(req, res);
      return;
    }

    const type = mimeTypes[extname(fullPath).toLowerCase()] || 'application/octet-stream';
    const size = statSync(fullPath).size;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      // Byte ranges, so <video> can seek (and play at all in Safari)
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start > end || start >= size) {
        send(res, 416, '', { 'Content-Range': `bytes */${size}` });
        return;
      }
      res.writeHead(206, {
        'Cache-Control': 'no-store',
        'Content-Type': type,
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Content-Length': end - start + 1,
      });
      createReadStream(fullPath, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, {
      'Cache-Control': 'no-store',
      'Content-Type': type,
      'Accept-Ranges': 'bytes',
      'Content-Length': size,
    });
    createReadStream(fullPath).pipe(res);
  } catch (error) {
    send(res, 500, 'Internal Server Error', { 'Content-Type': 'text/plain; charset=utf-8' });
  }
});

server.listen(port, host, () => {
  console.log(`Operartis frontend server running at http://${host}:${port}/`);
  console.log(`API proxy: /auth, /contact, and other backend routes → http://${apiHost}:${apiPort}`);
  console.log('Clean URLs enabled: /platform, /why-aps, /about, /contact, /forecaster, /mlforecaster, /inventory, /abcxyz, /dashboard');
});
