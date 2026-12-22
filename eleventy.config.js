// @ts-check
import './lib/load-env.js';
import { readFileSync } from 'node:fs';
import { renderContactForm } from './lib/contact-form-html.js';

/** @param {any} eleventyConfig */
export default function (eleventyConfig) {
  // Static assets
  eleventyConfig.addPassthroughCopy({ 'src/assets/js': 'assets/js' });
  eleventyConfig.addPassthroughCopy({ 'src/assets/static': '/' });
  eleventyConfig.addPassthroughCopy({
    'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2': 'assets/fonts/inter-latin-wght-normal.woff2',
    'node_modules/@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2':
      'assets/fonts/inter-latin-ext-wght-normal.woff2',
  });
  // The CMS editor (Decap), self-hosted so the admin screen does not depend on a third-party CDN.
  eleventyConfig.addPassthroughCopy({ 'node_modules/decap-cms/dist/*.js': 'admin/decap' });

  eleventyConfig.addWatchTarget('content/');
  eleventyConfig.addWatchTarget('lib/');
  eleventyConfig.addWatchTarget('src/assets/css/');

  // The stylesheet is small, so it is inlined: one less request on slow mobile connections.
  eleventyConfig.addShortcode('inlineCss', () => readFileSync('src/assets/css/global.css', 'utf8'));

  // The contact form's markup lives in one function shared with the server's no-JavaScript fallback.
  eleventyConfig.addShortcode('contactForm', (/** @type {string | null} */ privacyUrl) =>
    renderContactForm({ privacyUrl }),
  );

  /** "/about.html" → "/about", "/index.html" → "/" */
  eleventyConfig.addFilter('cleanUrl', (/** @type {string} */ url) =>
    // Pages are written as /about/index.html (served at /about on any static host); canonical form has no trailing slash.
    url.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/(.)\/$/, '$1') || '/',
  );
  /** True when every entry in a list is awaiting approval (badges the section heading). */
  eleventyConfig.addFilter(
    'allDrafts',
    (/** @type {{draft: boolean}[]} */ list) => list.length > 0 && list.every((e) => e.draft),
  );
  eleventyConfig.addFilter('monthYear', (/** @type {Date} */ d) =>
    new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d),
  );
  eleventyConfig.addFilter('isoDate', (/** @type {Date} */ d) => d.toISOString().slice(0, 10));
  /** Split a heading so its trailing highlight can take the gradient. */
  eleventyConfig.addFilter('splitHighlight', (/** @type {string} */ heading, /** @type {string|undefined} */ hi) =>
    hi && heading.endsWith(hi) ? [heading.slice(0, heading.length - hi.length), hi] : [heading, ''],
  );
  eleventyConfig.addFilter('xmlEscape', (/** @type {string} */ s) =>
    String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
  );

  eleventyConfig.setServerOptions({ port: 8080 });
}

export const config = {
  dir: { input: 'src', output: '_site', includes: '_includes', data: '_data' },
  templateFormats: ['njk'],
  htmlTemplateEngine: 'njk',
};
