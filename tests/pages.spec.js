// @ts-check
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PAGES = ['/', '/about', '/programs', '/partners', '/alumni', '/impact', '/get-involved', '/does-not-exist'];
const WIDTHS = [320, 768, 1280];
const THEMES = /** @type {const} */ (['light', 'dark']);

for (const path of PAGES) {
  test.describe(`page ${path}`, () => {
    test('loads with one h1, metadata and no console errors', async ({ page }) => {
      /** @type {string[]} */
      const errors = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', (e) => errors.push(e.message));
      const res = await page.goto(path);
      expect(res?.status()).toBe(path === '/does-not-exist' ? 404 : 200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /^https?:\/\//);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-default\.png$/);
      await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main');
      await page.waitForLoadState('networkidle');
      // The 404 page's own status is reported as a console error by the browser; anything else is a bug.
      expect(errors.filter((e) => !(path === '/does-not-exist' && /status of 404/.test(e)))).toEqual([]);
    });

    for (const theme of THEMES) {
      for (const width of WIDTHS) {
        test(`${theme} ${width}px: no horizontal scroll and no axe violations`, async ({ browser }) => {
          const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
          const page = await ctx.newPage();
          await page.goto(path);
          await page.waitForLoadState('networkidle');
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow, 'horizontal overflow (px)').toBeLessThanOrEqual(0);
          const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
          expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
          await ctx.close();
        });
      }
    }
  });
}

test('page titles are unique', async ({ page }) => {
  const titles = new Set();
  for (const path of PAGES.slice(0, -1)) {
    await page.goto(path);
    titles.add(await page.title());
  }
  expect(titles.size).toBe(PAGES.length - 1);
});

test('no broken internal links', async ({ page, request }) => {
  const seen = new Set();
  for (const path of PAGES.slice(0, -1)) {
    await page.goto(path);
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => /** @type {HTMLAnchorElement} */ (a).href));
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin !== new URL(page.url()).origin) continue;
      const target = url.pathname + url.search;
      if (seen.has(target)) continue;
      seen.add(target);
      const res = await request.get(target);
      expect(res.status(), `${target} (linked from ${path})`).toBeLessThan(400);
      if (url.hash) {
        await page.goto(target);
        await expect(page.locator(url.hash), `anchor ${url.hash} on ${url.pathname}`).toHaveCount(1);
        await page.goto(path);
      }
    }
  }
  expect(seen.size).toBeGreaterThan(5);
});

test('SEO files: sitemap, robots and favicon are served', async ({ request }) => {
  for (const f of ['/sitemap.xml', '/robots.txt', '/favicon.ico', '/og-default.png', '/apple-touch-icon.png']) {
    expect((await request.get(f)).status(), f).toBe(200);
  }
});
