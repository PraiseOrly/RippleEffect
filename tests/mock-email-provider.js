// @ts-check
/**
 * Stand-in for the Resend API, used only by the tests.
 * Accepts every email, except when the message contains "SIMULATE_PROVIDER_FAILURE" (returns 500).
 * GET /sent returns the emails accepted so far.
 */
import http from 'node:http';

/** @type {unknown[]} */
const sent = [];
http
  .createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/sent') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(sent));
    }
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const ok = req.url === '/emails' && req.headers.authorization === 'Bearer test-key';
      const email = ok ? JSON.parse(body) : null;
      if (!ok || String(email?.text).includes('SIMULATE_PROVIDER_FAILURE')) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ message: 'Simulated provider failure' }));
      }
      sent.push(email);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: `test-${sent.length}` }));
    });
  })
  .listen(Number(process.env.PORT || 8099));
