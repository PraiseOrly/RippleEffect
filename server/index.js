// @ts-check
/**
 * A small, dependency-free Node server for the built site (_site/):
 * - serves the static pages with clean URLs (/about → about.html) and the 404 page,
 * - POST /api/contact (JSON, used by the form's JavaScript) and GET /api/contact (is sending available?),
 * - POST /get-involved/send (the form without JavaScript: re-renders the page with errors or success),
 * - /api/auth and /api/auth/callback (GitHub sign-in for the CMS editor at /admin).
 *
 * Run with `npm start` after `npm run build`. Configure with environment variables (see .env.example).
 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { submitContact, isConfigured } from './contact.js';
import { startAuth, finishAuth } from './cms-auth.js';
import { renderContactForm } from '../lib/contact-form-html.js';
import { OUTCOME_MESSAGES } from '../src/assets/js/contact-rules.js';

// Load .env for local use (hosts set real environment variables instead).
const envFile = path.resolve(import.meta.dirname, '..', '.env');
if (existsSync(envFile) && process.env.NO_DOTENV !== 'true') process.loadEnvFile(envFile);

const ROOT = path.resolve(process.env.SITE_DIR || path.join(import.meta.dirname, '..', '_site'));
const PORT = Number(process.env.PORT || 8080);
const MAX_BODY = 20_000;

const TYPES = /** @type {Record<string, string>} */ ({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
});
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.xml', '.txt', '.svg', '.yml']);

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

function baseHeaders() {
  /** @type {Record<string, string>} */
  const h = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  if (process.env.NOINDEX === 'true' || process.env.SHOW_DRAFTS === 'true') h['X-Robots-Tag'] = 'noindex, nofollow';
  return h;
}

/** Compressed copies of static text files, keyed by path + modification time. */
const compressed = new Map();

/** @param {Req} req @param {Res} res @param {string} file @param {number} [status] */
async function sendFile(req, res, file, status = 200) {
  const ext = path.extname(file).toLowerCase();
  const info = await stat(file);
  const rel = path.relative(ROOT, file);
  /** @type {Record<string, string>} */
  const headers = { ...baseHeaders(), 'Content-Type': TYPES[ext] ?? 'application/octet-stream' };
  headers['Cache-Control'] =
    ext === '.html' || ext === '.xml' || ext === '.txt' || rel.startsWith('admin')
      ? 'no-cache'
      : rel.startsWith('img') || rel.startsWith(`assets${path.sep}fonts`)
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=604800';

  let body = await readFile(file);
  const accepts = String(req.headers['accept-encoding'] ?? '');
  if (COMPRESSIBLE.has(ext) && body.length > 1024 && /\bbr\b|\bgzip\b/.test(accepts)) {
    const enc = /\bbr\b/.test(accepts) ? 'br' : 'gzip';
    const key = `${file}:${info.mtimeMs}:${enc}`;
    if (!compressed.has(key)) compressed.set(key, enc === 'br' ? zlib.brotliCompressSync(body) : zlib.gzipSync(body));
    body = compressed.get(key);
    headers['Content-Encoding'] = enc;
    headers['Vary'] = 'Accept-Encoding';
  }
  headers['Content-Length'] = String(body.length);
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

/** Map a URL path to a built file, or null. @param {string} pathname */
async function resolveFile(pathname) {
  let p;
  try {
    p = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (p.includes('\0')) return null;
  const candidates = p.endsWith('/') ? [p + 'index.html'] : [p, p + '.html'];
  for (const c of candidates) {
    const file = path.join(ROOT, path.normalize(c));
    if (!file.startsWith(ROOT + path.sep)) return null; // path traversal
    try {
      if ((await stat(file)).isFile()) return file;
    } catch {
      /* try the next candidate */
    }
  }
  return null;
}

/** @param {Req} req @returns {Promise<string | null>} null when the body is too large */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    /** @type {Buffer[]} */
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        resolve(null);
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/** POSTs must come from this site (basic cross-site and bot protection). @param {Req} req */
function sameOrigin(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try {
    return new URL(o).host === req.headers.host;
  } catch {
    return false;
  }
}

/** @param {Res} res @param {number} status @param {unknown} body */
function json(res, status, body) {
  res.writeHead(status, { ...baseHeaders(), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

const STATUS = /** @type {const} */ ({ sent: 200, invalid: 422, rejected: 400, unavailable: 503, failed: 502 });

/** @param {Req} req @param {Res} res */
async function contactApi(req, res) {
  if (req.method === 'GET') return json(res, 200, { available: isConfigured() });
  if (req.method !== 'POST') return json(res, 405, { status: 'rejected' });
  if (!sameOrigin(req)) return json(res, 403, { status: 'rejected', message: OUTCOME_MESSAGES.rejected });
  const raw = await readBody(req);
  if (raw === null) return json(res, 413, { status: 'rejected', message: 'Your message is too long.' });
  /** @type {Record<string, unknown>} */
  let data;
  try {
    data = String(req.headers['content-type']).includes('application/json')
      ? JSON.parse(raw)
      : Object.fromEntries(new URLSearchParams(raw));
  } catch {
    return json(res, 400, { status: 'rejected', message: OUTCOME_MESSAGES.rejected });
  }
  const result = await submitContact(data);
  if (result.status === 'sent') return json(res, 200, { status: 'sent' });
  return json(res, STATUS[result.status], {
    status: result.status,
    message: OUTCOME_MESSAGES[result.status],
    ...(result.status === 'invalid' ? { errors: result.errors } : {}),
  });
}

/** The form without JavaScript: render the Get Involved page with the outcome. @param {Req} req @param {Res} res */
async function contactFallback(req, res) {
  if (req.method !== 'POST') {
    res.writeHead(303, { ...baseHeaders(), Location: '/get-involved#contact' });
    return res.end();
  }
  const raw = sameOrigin(req) ? await readBody(req) : '';
  const data = raw ? Object.fromEntries(new URLSearchParams(raw)) : {};
  const result = raw === null || !sameOrigin(req) ? { status: /** @type {const} */ ('rejected') } : await submitContact(data);

  const shell = await readFile(path.join(ROOT, '_server', 'get-involved.html'), 'utf8');
  const { privacyUrl } = JSON.parse(await readFile(path.join(ROOT, '_server', 'form-config.json'), 'utf8'));
  const form = renderContactForm({
    values: result.status === 'sent' ? {} : data,
    errors: result.status === 'invalid' ? result.errors : {},
    outcome: result.status,
    privacyUrl,
  });
  const body = shell.replace('<!--CONTACT_FORM-->', form);
  res.writeHead(STATUS[result.status], {
    ...baseHeaders(),
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
  });
  res.end(body);
}

/** @param {Req} req @param {Res} res */
async function handle(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const p = url.pathname;

  if (p === '/api/contact') return contactApi(req, res);
  if (p === '/get-involved/send') return contactFallback(req, res);
  if (p === '/api/auth') return startAuth(req, res, url);
  if (p === '/api/auth/callback') return finishAuth(req, res, url);

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...baseHeaders(), Allow: 'GET, HEAD' });
    return res.end();
  }
  // Internal build files are never served.
  if (p.startsWith('/_server')) return sendFile(req, res, path.join(ROOT, '404.html'), 404);

  // One canonical form per page: /about, not /about.html or /about/.
  const canonical = p.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (canonical !== p && !p.startsWith('/admin')) {
    res.writeHead(301, { ...baseHeaders(), Location: canonical + url.search });
    return res.end();
  }
  if (p === '/admin') {
    res.writeHead(301, { ...baseHeaders(), Location: '/admin/' });
    return res.end();
  }
  if (p.length > 1 && p.endsWith('/') && !p.startsWith('/admin')) {
    res.writeHead(301, { ...baseHeaders(), Location: p.replace(/\/+$/, '') + url.search });
    return res.end();
  }

  const file = await resolveFile(p);
  if (file) return sendFile(req, res, file);
  return sendFile(req, res, path.join(ROOT, '404.html'), 404);
}

if (!existsSync(path.join(ROOT, 'index.html'))) {
  console.error(`No built site found in ${ROOT}. Run "npm run build" first.`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal server error');
  });
});
server.listen(PORT, () => {
  console.log(`Ripple Effect Africa running at http://localhost:${PORT}`);
  if (!isConfigured()) console.log('Contact form: email not configured, the form will say it is unavailable.');
});

// Exported for tests that start the server in-process.
export { server };
// Check the form fallback's page shell at startup rather than on the first form post.
if (!existsSync(path.join(ROOT, '_server', 'get-involved.html'))) {
  console.warn('Warning: _server/get-involved.html is missing; the no-JavaScript form fallback will fail.');
}
