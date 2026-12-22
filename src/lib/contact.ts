/**
 * Contact form: validation, spam checks and sending. Server-only.
 * Used by both the JSON endpoint (/api/contact, JavaScript path) and the
 * HTML fallback page (/get-involved/send, no-JavaScript path).
 */
import { CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL, RESEND_API_KEY, RESEND_API_URL } from 'astro:env/server';

export const INQUIRY_TYPES = {
  program: 'Program application',
  partnership: 'Partnership',
  mentorship: 'Mentorship',
  general: 'General inquiry',
} as const;
export type InquiryType = keyof typeof INQUIRY_TYPES;
export const isInquiryType = (v: unknown): v is InquiryType => typeof v === 'string' && v in INQUIRY_TYPES;

export interface ContactValues {
  name: string;
  email: string;
  organization: string;
  inquiryType: string;
  message: string;
}
export type FieldErrors = Partial<Record<keyof ContactValues, string>>;

export const LIMITS = { name: 120, email: 254, organization: 160, messageMin: 10, messageMax: 5000 } as const;
/** Real visitors take longer than this to fill in the form. */
const MIN_FILL_MS = 3000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function readValues(src: Record<string, unknown>): ContactValues {
  const s = (k: string) => (typeof src[k] === 'string' ? (src[k] as string).trim() : '');
  return {
    name: s('name'),
    email: s('email'),
    organization: s('organization'),
    inquiryType: s('inquiryType'),
    message: s('message'),
  };
}

/** Same rules as the browser-side validation in ContactForm.astro. */
export function validate(v: ContactValues): FieldErrors {
  const e: FieldErrors = {};
  if (!v.name) e.name = 'Enter your name.';
  else if (v.name.length > LIMITS.name) e.name = `Your name must be ${LIMITS.name} characters or fewer.`;
  if (!v.email) e.email = 'Enter your email address.';
  else if (v.email.length > LIMITS.email || !EMAIL_RE.test(v.email))
    e.email = 'Enter an email address in the format name@example.com.';
  if (v.organization.length > LIMITS.organization)
    e.organization = `Organization must be ${LIMITS.organization} characters or fewer.`;
  if (!isInquiryType(v.inquiryType)) e.inquiryType = 'Choose what your inquiry is about.';
  if (!v.message) e.message = 'Enter your message.';
  else if (v.message.length < LIMITS.messageMin) e.message = `Your message must be at least ${LIMITS.messageMin} characters.`;
  else if (v.message.length > LIMITS.messageMax) e.message = `Your message must be ${LIMITS.messageMax} characters or fewer.`;
  return e;
}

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
    `New ${type.toLowerCase()} inquiry from the Ripple Effect Africa website.`,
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
        to: CONTACT_TO_EMAIL!.split(',').map((s) => s.trim()).filter(Boolean),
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

/** Visitor-facing messages for each non-success outcome. */
export const OUTCOME_MESSAGES = {
  invalid: 'Please correct the errors below and send again.',
  rejected: 'Your message could not be sent. Please wait a moment and try again.',
  unavailable: 'Sorry, the contact form is not available at the moment, so your message has not been sent.',
  failed: 'Sorry, something went wrong and your message has not been sent. Your details are still in the form, so you can try again.',
} as const;
