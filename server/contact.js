// @ts-check
/** Contact form: spam checks and sending through Resend (https://resend.com). */
import { INQUIRY_TYPES, readValues, validate } from '../src/assets/js/contact-rules.js';

/** Real visitors take longer than this to fill in the form. */
const MIN_FILL_MS = 3000;

/**
 * Honeypot filled in, or submitted implausibly fast after the form loaded.
 * @param {Record<string, unknown>} src
 */
export function looksLikeSpam(src, now = Date.now()) {
  if (typeof src.website === 'string' && src.website.trim() !== '') return true;
  const started = Number(src.startedAt);
  if (Number.isFinite(started) && started > 0 && now - started < MIN_FILL_MS) return true;
  return false;
}

export function isConfigured() {
  const e = process.env;
  return Boolean(e.CONTACT_TO_EMAIL && e.CONTACT_FROM_EMAIL && e.RESEND_API_KEY);
}

/**
 * @typedef {{ status: 'sent' }
 *   | { status: 'invalid', errors: import('../src/assets/js/contact-rules.js').FieldErrors }
 *   | { status: 'rejected' } | { status: 'unavailable' } | { status: 'failed' }} SubmitResult
 */

/**
 * Validate, check for spam, and send. Reports 'sent' only when the provider accepted the email.
 * @param {Record<string, unknown>} src
 * @returns {Promise<SubmitResult>}
 */
export async function submitContact(src) {
  const values = readValues(src);
  const errors = validate(values);
  if (Object.keys(errors).length) return { status: 'invalid', errors };
  if (looksLikeSpam(src)) return { status: 'rejected' };
  if (!isConfigured()) return { status: 'unavailable' };

  const env = process.env;
  const type = INQUIRY_TYPES[/** @type {keyof typeof INQUIRY_TYPES} */ (values.inquiryType)];
  const text = [
    'New inquiry from the Ripple Effect Africa website.',
    '',
    `Name: ${values.name}`,
    `Email: ${values.email}`,
    `Organization: ${values.organization || '—'}`,
    `Inquiry type: ${type}`,
    '',
    'Message:',
    values.message,
  ].join('\n');

  try {
    const res = await fetch(`${env.RESEND_API_URL || 'https://api.resend.com'}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.CONTACT_FROM_EMAIL,
        to: String(env.CONTACT_TO_EMAIL)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        reply_to: values.email,
        subject: `[REA website] ${type}: ${values.name}`.replace(/[\r\n]+/g, ' ').slice(0, 200),
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error(`[contact] Email provider responded ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return { status: 'failed' };
    }
    return { status: 'sent' };
  } catch (err) {
    console.error('[contact] Email provider request failed:', err);
    return { status: 'failed' };
  }
}
