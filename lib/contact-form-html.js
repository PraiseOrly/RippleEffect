// @ts-check
/**
 * The contact form's HTML, as one function used in two places:
 * - at build time by Eleventy (empty form on /get-involved), and
 * - at request time by the server (no-JavaScript fallback: re-renders the form with the
 *   visitor's input and error messages, or the success message once the email was sent).
 */
import { INQUIRY_TYPES, LIMITS, OUTCOME_MESSAGES } from '../src/assets/js/contact-rules.js';

/** @param {unknown} s */
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

/** @typedef {import('../src/assets/js/contact-rules.js').ContactValues} ContactValues */
/** @typedef {import('../src/assets/js/contact-rules.js').FieldErrors} FieldErrors */

const LABELS = /** @type {const} */ ({
  name: 'Name',
  email: 'Email',
  organization: 'Organization',
  inquiryType: 'Inquiry type',
  message: 'Message',
});

/**
 * @param {{
 *   values?: Partial<ContactValues>,
 *   errors?: FieldErrors,
 *   outcome?: import('../src/assets/js/contact-rules.js').Outcome,
 *   privacyUrl?: string | null,
 * }} [opts]
 */
export function renderContactForm({ values = {}, errors = {}, outcome, privacyUrl } = {}) {
  const sent = outcome === 'sent';
  const message = outcome && outcome !== 'sent' ? OUTCOME_MESSAGES[outcome] : '';
  const errorEntries = /** @type {[keyof ContactValues, string][]} */ (Object.entries(errors));

  /** @param {keyof ContactValues} f */
  const errorP = (f) =>
    `<p class="field-error" id="${f}-error" data-error-for="${f}">${
      errors[f] ? `<span class="sr-only">Error: </span>${esc(errors[f])}` : ''
    }</p>`;
  /** @param {keyof ContactValues} f */
  const invalid = (f) => (errors[f] ? ' aria-invalid="true"' : '');

  const options = [
    `<option value=""${values.inquiryType ? '' : ' selected'}>Choose an option</option>`,
    ...Object.entries(INQUIRY_TYPES).map(
      ([v, label]) => `<option value="${v}"${values.inquiryType === v ? ' selected' : ''}>${esc(label)}</option>`,
    ),
  ].join('');

  return `<div class="contact" data-contact>
  <div class="form-success" data-success tabindex="-1"${sent ? '' : ' hidden'}>
    <h3>Thank you, your message has been sent.</h3>
    <p>We have received your message and will reply to the email address you gave.</p>
  </div>
  <form id="contact-form" class="form" action="/get-involved/send" method="post" data-contact-form${sent ? ' hidden' : ''}>
    <div class="form-message${message ? ' form-message--show' : ''}" data-message tabindex="-1">
      <p data-message-text>${esc(message)}</p>
      <ul data-error-list${errorEntries.length ? '' : ' hidden'}>${errorEntries
        .map(([f, m]) => `<li><a href="#${f}">${esc(m)}</a></li>`)
        .join('')}</ul>
    </div>
    <p class="sr-only" aria-live="polite" data-live></p>
    <p class="form-hint">All fields are required except Organization.</p>

    <div class="field">
      <label for="name">${LABELS.name}</label>
      ${errorP('name')}
      <input id="name" name="name" type="text" autocomplete="name" required maxlength="${LIMITS.name}" value="${esc(values.name)}"${invalid('name')} aria-describedby="name-error">
    </div>

    <div class="field">
      <label for="email">${LABELS.email}</label>
      ${errorP('email')}
      <input id="email" name="email" type="email" autocomplete="email" inputmode="email" spellcheck="false" required maxlength="${LIMITS.email}" value="${esc(values.email)}"${invalid('email')} aria-describedby="email-error">
    </div>

    <div class="field">
      <label for="organization">${LABELS.organization} <span class="optional">(optional)</span></label>
      ${errorP('organization')}
      <input id="organization" name="organization" type="text" autocomplete="organization" maxlength="${LIMITS.organization}" value="${esc(values.organization)}"${invalid('organization')} aria-describedby="organization-error">
    </div>

    <div class="field">
      <label for="inquiryType">${LABELS.inquiryType}</label>
      ${errorP('inquiryType')}
      <select id="inquiryType" name="inquiryType" required${invalid('inquiryType')} aria-describedby="inquiryType-error">${options}</select>
    </div>

    <div class="field">
      <label for="message">${LABELS.message}</label>
      <p class="form-hint" id="message-hint">At least ${LIMITS.messageMin} characters.</p>
      ${errorP('message')}
      <textarea id="message" name="message" rows="6" required minlength="${LIMITS.messageMin}" maxlength="${LIMITS.messageMax}"${invalid('message')} aria-describedby="message-hint message-error">${esc(values.message)}</textarea>
    </div>

    <div class="hp" aria-hidden="true">
      <label for="website">Leave this field empty</label>
      <input id="website" name="website" type="text" tabindex="-1" autocomplete="off">
    </div>
    <input type="hidden" name="startedAt" value="" data-started-at>
    ${
      privacyUrl
        ? `<p class="form-hint">Read our <a href="${esc(privacyUrl)}">privacy policy</a> to see how we handle your details.</p>`
        : ''
    }
    <div><button class="btn" type="submit" data-submit>Send message</button></div>
  </form>
</div>`;
}
