// @ts-check
import { test, expect } from '@playwright/test';

test.describe('mobile menu', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test('opens and closes with aria-expanded, Escape returns focus', async ({ page }) => {
    await page.goto('/');
    const btn = page.getByRole('button', { name: 'Menu' });
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toBeHidden();

    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(nav).toBeVisible();

    // Focus moves from the button straight into the menu links.
    await btn.focus();
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('Home');

    await page.keyboard.press('Escape');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toBeHidden();
    await expect(btn).toBeFocused();
  });

  test('marks the current page', async ({ page }) => {
    await page.goto('/alumni');
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Alumni' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

test.describe('theme', () => {
  test('follows the system preference on first visit', async ({ browser }) => {
    for (const scheme of /** @type {const} */ (['light', 'dark'])) {
      const ctx = await browser.newContext({ colorScheme: scheme });
      const page = await ctx.newPage();
      await page.goto('/');
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(bg).toBe(scheme === 'dark' ? 'rgb(5, 7, 10)' : 'rgb(255, 255, 255)');
      await ctx.close();
    }
  });

  test('remembers the choice and applies it before first paint', async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: 'light' });
    const page = await ctx.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // On the next page, the theme must already be set when the body is first parsed.
    await page.addInitScript(() => {
      document.addEventListener(
        'readystatechange',
        () => {
          // @ts-ignore
          window.__themeAtParse = document.documentElement.getAttribute('data-theme');
        },
        { once: true },
      );
    });
    await page.goto('/about');
    expect(await page.evaluate(() => /** @type {any} */ (window).__themeAtParse)).toBe('dark');
    await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
    await ctx.close();
  });
});

test('"Become a partner" opens the form with Partnership selected', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Become a partner' }).click();
  await expect(page).toHaveURL(/\/get-involved\?type=partnership/);
  await expect(page.getByLabel('Inquiry type')).toHaveValue('partnership');
});

for (const type of ['program', 'partnership', 'mentorship', 'general']) {
  test(`?type=${type} preselects the inquiry type`, async ({ page }) => {
    await page.goto(`/get-involved?type=${type}`);
    await expect(page.getByLabel('Inquiry type')).toHaveValue(type);
  });
}

test('with applications closed, every program offers "Register your interest"', async ({ page }) => {
  await page.goto('/programs');
  await expect(page.getByText('Applications are not currently open.')).toHaveCount(3);
  const links = page.getByRole('link', { name: /Register your interest in/ });
  await expect(links).toHaveCount(3);
  await expect(links.first()).toHaveAttribute('href', '/get-involved?type=program#contact');
});
