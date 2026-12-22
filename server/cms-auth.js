// @ts-check
/**
 * GitHub sign-in for the CMS editor (/admin). Decap CMS opens a popup at /api/auth;
 * we send the editor to GitHub, receive the code at /api/auth/callback, exchange it for a token,
 * and hand the token back to the editor window. Editors need a GitHub account with write access
 * to the site's repository.
 *
 * Environment: CMS_GITHUB_CLIENT_ID, CMS_GITHUB_CLIENT_SECRET (from a GitHub OAuth App whose
 * callback URL is <SITE_URL>/api/auth/callback).
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';

/** @typedef {import('node:http').IncomingMessage} Req */
/** @typedef {import('node:http').ServerResponse} Res */

export const cmsAuthConfigured = () =>
  Boolean(process.env.CMS_GITHUB_CLIENT_ID && process.env.CMS_GITHUB_CLIENT_SECRET);

/** @param {Req} req */
function origin(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, '');
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  return `${proto}://${req.headers.host}`;
}

/** @param {Req} req @param {string} name */
function cookie(req, name) {
  const m = (req.headers.cookie ?? '').match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : '';
}

/** @param {Res} res @param {number} status @param {string} html */
function html(res, status, html) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}

/** Step 1: send the editor to GitHub. @param {Req} req @param {Res} res @param {URL} url */
export function startAuth(req, res, url) {
  if (!cmsAuthConfigured()) return html(res, 503, '<p>CMS sign-in is not configured on this server.</p>');
  const state = randomBytes(16).toString('hex');
  const scope = url.searchParams.get('scope') === 'public_repo' ? 'public_repo' : 'repo';
  const params = new URLSearchParams({
    client_id: /** @type {string} */ (process.env.CMS_GITHUB_CLIENT_ID),
    redirect_uri: `${origin(req)}/api/auth/callback`,
    scope,
    state,
  });
  const secure = origin(req).startsWith('https:') ? '; Secure' : '';
  res.writeHead(302, {
    Location: `https://github.com/login/oauth/authorize?${params}`,
    'Set-Cookie': `cms_oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=600${secure}`,
    'Cache-Control': 'no-store',
  });
  res.end();
}

/** Step 2: exchange the code for a token and pass it to the editor window. @param {Req} req @param {Res} res @param {URL} url */
export async function finishAuth(req, res, url) {
  const code = url.searchParams.get('code') ?? '';
  const state = Buffer.from(url.searchParams.get('state') ?? '');
  const expected = Buffer.from(cookie(req, 'cms_oauth_state'));
  const site = origin(req);
  /** @param {'success' | 'error'} kind @param {object} payload */
  const reply = (kind, payload) =>
    html(
      res,
      kind === 'success' ? 200 : 400,
      `<!doctype html><meta charset="utf-8"><title>Signing in…</title><p>Signing in…</p><script>
(function () {
  var msg = 'authorization:github:${kind}:' + ${JSON.stringify(JSON.stringify(payload))};
  function receive(e) {
    if (e.origin !== ${JSON.stringify(site)}) return;
    window.opener.postMessage(msg, e.origin);
    window.removeEventListener('message', receive);
  }
  window.addEventListener('message', receive);
  window.opener && window.opener.postMessage('authorizing:github', ${JSON.stringify(site)});
})();
</script>`,
    );

  if (!code || !expected.length || state.length !== expected.length || !timingSafeEqual(state, expected)) {
    return reply('error', { message: 'Sign-in could not be verified. Please try again.' });
  }
  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.CMS_GITHUB_CLIENT_ID,
        client_secret: process.env.CMS_GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${site}/api/auth/callback`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = /** @type {{ access_token?: string, error_description?: string }} */ (await r.json());
    if (!data.access_token) return reply('error', { message: data.error_description || 'GitHub did not return a token.' });
    return reply('success', { token: data.access_token, provider: 'github' });
  } catch (err) {
    console.error('[cms-auth] token exchange failed:', err);
    return reply('error', { message: 'Could not reach GitHub. Please try again.' });
  }
}
