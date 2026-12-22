// @ts-check
/*
 * Contact form enhancement. Without JavaScript the form posts to /get-involved/send and the server
 * re-renders it. With JavaScript: browser validation with the same rules as the server, JSON submit,
 * input kept on failure, and success shown only once the server confirms the email was sent.
 */
import { INQUIRY_TYPES, OUTCOME_MESSAGES, readValues, validate } from './contact-rules.js';

/** @typedef {import('./contact-rules.js').FieldErrors} FieldErrors */

const form = /** @type {HTMLFormElement | null} */ (document.querySelector('[data-contact-form]'));

if (form) {
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (document.querySelector(sel));
  const success = $('[data-success]');
  const msgBox = $('[data-message]');
  const msgText = $('[data-message-text]');
  const errorList = $('[data-error-list]');
  const live = $('[data-live]');
  const submit = /** @type {HTMLButtonElement} */ ($('[data-submit]'));
  const startedAt = /** @type {HTMLInputElement} */ ($('[data-started-at]'));
  const select = /** @type {HTMLSelectElement} */ (form.elements.namedItem('inquiryType'));
  let attempted = false;

  // Our own messages replace the browser's validation bubbles once JavaScript is running.
  form.noValidate = true;
  startedAt.value = String(Date.now());

  // ?type=program|partnership|mentorship|general preselects the inquiry type.
  const type = new URLSearchParams(location.search).get('type');
  if (type && Object.prototype.hasOwnProperty.call(INQUIRY_TYPES, type) && !select.value) select.value = type;

  /** @param {string} text @param {FieldErrors} [errors] @param {boolean} [focus] */
  const showMessage = (text, errors = {}, focus = true) => {
    msgText.textContent = text;
    errorList.replaceChildren(
      ...Object.entries(errors).map(([field, err]) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `#${field}`;
        a.textContent = err ?? '';
        li.append(a);
        return li;
      }),
    );
    errorList.hidden = Object.keys(errors).length === 0;
    msgBox.classList.toggle('form-message--show', Boolean(text));
    if (focus && text) msgBox.focus();
  };

  /** @param {FieldErrors} errors */
  const showFieldErrors = (errors) => {
    form.querySelectorAll('[data-error-for]').forEach((el) => {
      const field = /** @type {HTMLElement} */ (el).dataset.errorFor ?? '';
      const control = /** @type {HTMLElement | null} */ (form.elements.namedItem(field));
      const err = errors[/** @type {keyof FieldErrors} */ (field)];
      el.replaceChildren();
      if (err) {
        const sr = document.createElement('span');
        sr.className = 'sr-only';
        sr.textContent = 'Error: ';
        el.append(sr, err);
        control?.setAttribute('aria-invalid', 'true');
      } else {
        control?.removeAttribute('aria-invalid');
      }
    });
  };

  const formData = () => /** @type {Record<string, string>} */ (Object.fromEntries(new FormData(form).entries()));

  // After the first attempt, re-check fields as the visitor moves between them.
  form.addEventListener('focusout', () => {
    if (attempted) showFieldErrors(validate(readValues(formData())));
  });

  // Say up front if sending is unavailable, instead of letting visitors type in vain.
  fetch('/api/contact', { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : { available: false }))
    .catch(() => ({ available: false }))
    .then((/** @type {{ available?: boolean }} */ d) => {
      if (!d.available) showMessage(OUTCOME_MESSAGES.unavailable, {}, false);
    });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    attempted = true;
    const data = formData();
    const errors = validate(readValues(data));
    showFieldErrors(errors);
    if (Object.keys(errors).length) {
      showMessage(OUTCOME_MESSAGES.invalid, errors);
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Sending…';
    form.setAttribute('aria-busy', 'true');
    live.textContent = 'Sending your message…';
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      });
      /** @type {{ status?: string, message?: string, errors?: FieldErrors }} */
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.status === 'sent') {
        form.reset();
        form.hidden = true;
        success.hidden = false;
        success.focus();
        return;
      }
      if (body.errors) showFieldErrors(body.errors);
      showMessage(body.message || OUTCOME_MESSAGES.failed, body.errors ?? {});
    } catch {
      showMessage(OUTCOME_MESSAGES.failed);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Send message';
      form.removeAttribute('aria-busy');
      live.textContent = '';
    }
  });
}
