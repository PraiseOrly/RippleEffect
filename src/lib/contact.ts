/**
 * Contact form: spam checks and sending. Server-only.
 * Used by the JSON endpoint (/api/contact, JavaScript path) and the
 * HTML fallback page (/get-involved/send, no-JavaScript path).
 */
import { CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL, RESEND_API_KEY, RESEND_API_URL } from 'astro:env/server';
import { INQUIRY_TYPES, readValues, validate, type FieldErrors, type InquiryType } from './contact-rules';

export { OUTCOME_MESSAGES } from './contact-rules';

/** Real visitors take longer than this to fill in the form. */
const MIN_FILL_MS = 3000;

/** Honeypot filled in, or submitted implausibly fast after the form loaded. */
export function looksLikeSpam(src: Record<string, unknown>, now = Date.now()): boolean {
  if (typeof src.website === 'string' && src.website.trim() !== '') return true;
  const started = Number(src.startedAt);
  if (Number.isFinite(started) && started > 0 && now - started < MIN_FILL_MS) return true;
  return false;
}

export function isConfigured(): boolean {
  return Boolean(CONTACT_TO_EMAIL && CONTACT_FROM_EMAIL && RESEND_API_KEY);
}

export type SubmitResult =
  | { status: 'sent' }
  | { status: 'invalid'; errors: FieldErrors }
  | { status: 'rejected' }
  | { status: 'unavailable' }
  | { status: 'failed' };

/** Validate, check for spam, and send. Reports 'sent' only when the provider accepted the email. */
export async function submitContact(src: Record<string, unknown>): Promise<SubmitResult> {
  const values = readValues(src);
  const errors = validate(values);
  if (Object.keys(errors).length) return { status: 'invalid', errors };
  if (looksLikeSpam(src)) return { status: 'rejected' };
  if (!isConfigured()) return { status: 'unavailable' };

  const type = INQUIRY_TYPES[values.inquiryType as InquiryType];
  const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ');
  const text = [
    `New inquiry from the Ripple Effect Africa website.`,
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
    const res = await fetch(`${RESEND_API_URL || 'https://api.resend.com'}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: CONTACT_FROM_EMAIL,
        to: CONTACT_TO_EMAIL!
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        reply_to: values.email,
        subject: oneLine(`[REA website] ${type}: ${values.name}`).slice(0, 200),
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
