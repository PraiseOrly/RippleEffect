// @ts-check
import { test, expect } from '@playwright/test';

const UNCONFIGURED = 'http://localhost:8092';

/** @param {import('@playwright/test').Page} page @param {Record<string, string>} [overrides] */
async function fill(page, overrides = {}) {
  const v = {
    name: 'Amara Test',
    email: 'amara@rea.test',
    organization: 'Test Org',
    inquiryType: 'general',
    message: 'Hello REA, this is an automated test message.',
    ...overrides,
  };
  await page.getByLabel('Name').fill(v.name);
  await page.getByLabel('Email').fill(v.email);
  await page.getByLabel('Organization').fill(v.organization);
  await page.getByLabel('Inquiry type').selectOption(v.inquiryType);
  await page.getByLabel('Message').fill(v.message);
  // The server rejects forms submitted faster than a person could fill them in.
  await page.locator('[data-started-at]').evaluate((el) => {
    /** @type {HTMLInputElement} */ (el).value = String(Date.now() - 10_000);
  });
  return v;
}

test.describe('contact form (JavaScript)', () => {
  test('validation errors are shown inline, announced, and linked from a summary', async ({ page }) => {
    await page.goto('/get-involved');
    await page.getByLabel('Email').fill('not-an-email');
    await page.getByRole('button', { name: 'Send message' }).click();

    const summary = page.locator('[data-message]');
    await expect(summary).toBeFocused();
    await expect(summary).toContainText('Please correct the errors below');
    await expect(summary.getByRole('link')).toHaveCount(4); // name, email, type, message
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#email-error')).toContainText('Enter an email address');
    // Error text is part of the field's accessible description.
    await expect(page.getByLabel('Email')).toHaveAccessibleDescription(/Enter an email address/);
    await expect(page.getByLabel('Email')).toHaveValue('not-an-email');
    await expect(page.locator('[data-success]')).toBeHidden();
  });

  test('success is shown only after the email was accepted', async ({ page, request }) => {
    await page.goto('/get-involved');
    const before = (await (await request.get('http://localhost:8099/sent')).json()).length;
    await fill(page, { message: 'Success path test message from Playwright.' });
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('[data-success]')).toBeVisible();
    await expect(page.locator('[data-success]')).toBeFocused();
    await expect(page.locator('[data-contact-form]')).toBeHidden();

    const sent = await (await request.get('http://localhost:8099/sent')).json();
    expect(sent.length).toBe(before + 1);
    const last = sent.at(-1);
    expect(last.to).toEqual(['inbox@rea.test']);
    expect(last.reply_to).toBe('amara@rea.test');
    expect(last.text).toContain('Success path test message');
  });

  test('a provider failure shows an error and keeps what the visitor typed', async ({ page }) => {
    await page.goto('/get-involved');
    await fill(page, { message: 'Please SIMULATE_PROVIDER_FAILURE for this one.' });
    await page.getByRole('button', { name: 'Send message' }).click();
    const msg = page.locator('[data-message]');
    await expect(msg).toContainText('something went wrong and your message has not been sent');
    await expect(msg).toBeFocused();
    await expect(page.locator('[data-success]')).toBeHidden();
    await expect(page.getByLabel('Name')).toHaveValue('Amara Test');
    await expect(page.getByLabel('Message')).toHaveValue('Please SIMULATE_PROVIDER_FAILURE for this one.');
  });

  test('when email is not configured, the form says so and never claims success', async ({ page }) => {
    await page.goto(`${UNCONFIGURED}/get-involved`);
    const msg = page.locator('[data-message]');
    await expect(msg).toContainText('not available at the moment');
    await fill(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(msg).toContainText('not available at the moment');
    await expect(page.locator('[data-success]')).toBeHidden();
    await expect(page.getByLabel('Name')).toHaveValue('Amara Test');
  });

  test('the honeypot field rejects bots', async ({ request }) => {
    const res = await request.post('/api/contact', {
      data: { name: 'Bot', email: 'bot@rea.test', inquiryType: 'general', message: 'Buy things now please', website: 'http://spam' },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).status).toBe('rejected');
  });

  test('the server validates too', async ({ request }) => {
    const res = await request.post('/api/contact', { data: { name: '', email: 'x', inquiryType: 'nope', message: '' } });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(Object.keys(body.errors).sort()).toEqual(['email', 'inquiryType', 'message', 'name']);
  });
});

test.describe('contact form (no JavaScript)', () => {
  test.use({ javaScriptEnabled: false });

  test('server-side errors are shown and input is kept', async ({ page }) => {
    await page.goto('/get-involved');
    await page.getByLabel('Name').fill('No Script');
    await page.getByLabel('Email').fill('bad');
    await page.getByLabel('Message').fill('Too short');
    // Bypass native validation, as an older browser might.
    await page.locator('#contact-form').evaluate((f) => f.setAttribute('novalidate', ''));
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page).toHaveURL(/\/get-involved\/send$/);
    await expect(page.locator('h1')).toHaveText('Be part of the ripple');
    await expect(page.locator('[data-message]')).toContainText('Please correct the errors below');
    await expect(page.locator('#email-error')).toContainText('Enter an email address');
    await expect(page.getByLabel('Name')).toHaveValue('No Script');
    await expect(page.getByLabel('Message')).toHaveValue('Too short');
  });

  test('a successful send shows the confirmation', async ({ page }) => {
    await page.goto('/get-involved');
    await page.getByLabel('Name').fill('No Script');
    await page.getByLabel('Email').fill('noscript@rea.test');
    await page.getByLabel('Inquiry type').selectOption('mentorship');
    await page.getByLabel('Message').fill('Sent without JavaScript, from a test.');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Thank you, your message has been sent.')).toBeVisible();
  });
});
