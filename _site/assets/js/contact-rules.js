// @ts-check
/**
 * Contact form rules shared by the browser (served as /assets/js/contact-rules.js)
 * and the server (server/contact.js). Plain ES module with no imports.
 */

export const INQUIRY_TYPES = /** @type {const} */ ({
  program: 'Program application',
  partnership: 'Partnership',
  mentorship: 'Mentorship',
  general: 'General inquiry',
});

/** @typedef {keyof typeof INQUIRY_TYPES} InquiryType */
/** @typedef {{ name: string, email: string, organization: string, inquiryType: string, message: string }} ContactValues */
/** @typedef {Partial<Record<keyof ContactValues, string>>} FieldErrors */

/** @param {unknown} v @returns {v is InquiryType} */
export const isInquiryType = (v) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(INQUIRY_TYPES, v);

export const LIMITS = /** @type {const} */ ({ name: 120, email: 254, organization: 160, messageMin: 10, messageMax: 5000 });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** @param {Record<string, unknown>} src @returns {ContactValues} */
export function readValues(src) {
  /** @param {string} k */
  const s = (k) => (typeof src[k] === 'string' ? /** @type {string} */ (src[k]).trim() : '');
  return {
    name: s('name'),
    email: s('email'),
    organization: s('organization'),
    inquiryType: s('inquiryType'),
    message: s('message'),
  };
}

/** @param {ContactValues} v @returns {FieldErrors} */
export function validate(v) {
  /** @type {FieldErrors} */
  const e = {};
  if (!v.name) e.name = 'Enter your name.';
  else if (v.name.length > LIMITS.name) e.name = `Your name must be ${LIMITS.name} characters or fewer.`;
  if (!v.email) e.email = 'Enter your email address.';
  else if (v.email.length > LIMITS.email || !EMAIL_RE.test(v.email))
    e.email = 'Enter an email address in the format name@domain.com.';
  if (v.organization.length > LIMITS.organization)
    e.organization = `Organization must be ${LIMITS.organization} characters or fewer.`;
  if (!isInquiryType(v.inquiryType)) e.inquiryType = 'Choose what your inquiry is about.';
  if (!v.message) e.message = 'Enter your message.';
  else if (v.message.length < LIMITS.messageMin) e.message = `Your message must be at least ${LIMITS.messageMin} characters.`;
  else if (v.message.length > LIMITS.messageMax) e.message = `Your message must be ${LIMITS.messageMax} characters or fewer.`;
  return e;
}

/** Visitor-facing messages for each outcome other than success. */
export const OUTCOME_MESSAGES = /** @type {const} */ ({
  invalid: 'Please correct the errors below and send again.',
  rejected: 'Your message could not be sent. Please wait a moment and try again.',
  unavailable: 'Sorry, the contact form is not available at the moment, so your message has not been sent.',
  failed:
    'Sorry, something went wrong and your message has not been sent. Your details are still in the form, so you can try again.',
});

/** @typedef {'sent' | keyof typeof OUTCOME_MESSAGES} Outcome */
