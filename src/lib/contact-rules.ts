/**
 * Contact form rules shared by the browser (ContactForm.astro) and the server (contact.ts).
 * No server imports here: this module is bundled into client JavaScript.
 */
export const INQUIRY_TYPES = {
  program: 'Program application',
  partnership: 'Partnership',
  mentorship: 'Mentorship',
  general: 'General inquiry',
} as const;
export type InquiryType = keyof typeof INQUIRY_TYPES;
export const isInquiryType = (v: unknown): v is InquiryType =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(INQUIRY_TYPES, v);

export interface ContactValues {
  name: string;
  email: string;
  organization: string;
  inquiryType: string;
  message: string;
}
export type FieldErrors = Partial<Record<keyof ContactValues, string>>;

export const LIMITS = { name: 120, email: 254, organization: 160, messageMin: 10, messageMax: 5000 } as const;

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

export function validate(v: ContactValues): FieldErrors {
  const e: FieldErrors = {};
  if (!v.name) e.name = 'Enter your name.';
  else if (v.name.length > LIMITS.name) e.name = `Your name must be ${LIMITS.name} characters or fewer.`;
  if (!v.email) e.email = 'Enter your email address.';
  else if (v.email.length > LIMITS.email || !EMAIL_RE.test(v.email))
    e.email = 'Enter an email address in the format name@domain.com.';
  if (v.organization.length > LIMITS.organization)
    e.organization = `Organization must be ${LIMITS.organization} characters or fewer.`;
  if (!isInquiryType(v.inquiryType)) e.inquiryType = 'Choose what your inquiry is about.';
  if (!v.message) e.message = 'Enter your message.';
  else if (v.message.length < LIMITS.messageMin)
    e.message = `Your message must be at least ${LIMITS.messageMin} characters.`;
  else if (v.message.length > LIMITS.messageMax)
    e.message = `Your message must be ${LIMITS.messageMax} characters or fewer.`;
  return e;
}

/** Visitor-facing messages for each outcome other than success. */
export const OUTCOME_MESSAGES = {
  invalid: 'Please correct the errors below and send again.',
  rejected: 'Your message could not be sent. Please wait a moment and try again.',
  unavailable: 'Sorry, the contact form is not available at the moment, so your message has not been sent.',
  failed:
    'Sorry, something went wrong and your message has not been sent. Your details are still in the form, so you can try again.',
} as const;
export type Outcome = 'sent' | keyof typeof OUTCOME_MESSAGES;
