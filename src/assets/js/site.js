// @ts-check
/* Theme toggle and mobile menu. The inline script in <head> has already applied any saved theme. */

const root = document.documentElement;
const media = window.matchMedia('(prefers-color-scheme: dark)');
const toggle = /** @type {HTMLButtonElement | null} */ (document.querySelector('[data-theme-toggle]'));

/** @returns {'light' | 'dark'} */
const currentTheme = () => {
  const t = root.dataset.theme;
  if (t === 'light' || t === 'dark') return t;
  return media.matches ? 'dark' : 'light';
};

const updateToggleLabel = () => {
  if (!toggle) return;
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  toggle.setAttribute('aria-label', `Switch to ${next} theme`);
  toggle.title = `Switch to ${next} theme`;
};
updateToggleLabel();
media.addEventListener('change', updateToggleLabel);

toggle?.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('rea-theme', next);
  } catch {
    /* Storage unavailable: the choice lasts until the page is left. */
  }
  updateToggleLabel();
});

// Mobile menu: a disclosure button with aria-expanded. Closes on Escape (focus returns to the button),
// when a link is chosen, and when the window grows to desktop width.
const menuBtn = /** @type {HTMLButtonElement | null} */ (document.querySelector('[data-menu-toggle]'));
const nav = document.getElementById('site-nav');

/** @param {boolean} open @param {boolean} [returnFocus] */
const setOpen = (open, returnFocus = false) => {
  if (!menuBtn || !nav) return;
  menuBtn.setAttribute('aria-expanded', String(open));
  nav.dataset.open = String(open);
  if (!open && returnFocus) menuBtn.focus();
};
setOpen(false);

menuBtn?.addEventListener('click', () => setOpen(menuBtn.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menuBtn?.getAttribute('aria-expanded') === 'true') setOpen(false, true);
});
nav?.addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.closest('a')) setOpen(false);
});
window.matchMedia('(min-width: 900px)').addEventListener('change', (e) => {
  if (e.matches) setOpen(false);
});
