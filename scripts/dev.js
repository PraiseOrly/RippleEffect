// @ts-check
/**
 * Local development: rebuilds the site when templates or content change, runs the site server
 * (so the contact form works), and runs the local CMS backend so /admin edits files on this computer.
 *
 *   npm run dev          → http://localhost:8080        (live-site view: drafts hidden)
 *   npm run dev:drafts   → same, with drafts shown and badged
 *   CMS editor           → http://localhost:8080/admin/
 */
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const bin = (/** @type {string} */ name) => `node_modules/.bin/${name}`;
/** @type {import('node:child_process').ChildProcess[]} */
const children = [];
/** @param {string} cmd @param {string[]} args @param {Record<string, string>} [env] */
const run = (cmd, args, env = {}) => {
  const child = spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });
  children.push(child);
  return child;
};
const stop = () => {
  for (const c of children) c.kill();
  process.exit();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

rmSync('_site', { recursive: true, force: true });
run(bin('eleventy'), ['--watch', '--quiet']);
run(bin('decap-server'), [], { PORT: '8081' });

while (!existsSync('_site/index.html') || !existsSync('_site/_server/get-involved.html')) await sleep(300);
run(process.execPath, ['--watch-path=server', '--watch-path=lib', 'server/index.js']);
