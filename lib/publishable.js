// @ts-check
/**
 * The single source of truth for "may this entry appear on the live site?".
 * Used by the site build (src/_data/content.js) and by the post-build check
 * (scripts/check-drafts.js), so both apply exactly the same rules.
 */

/** Collection key → folder under content/. */
export const COLLECTION_DIRS = /** @type {const} */ ({
  programs: 'programs',
  trackDetails: 'track-details',
  offerings: 'offerings',
  journey: 'journey',
  partnerTypes: 'partner-types',
  partners: 'partners',
  alumni: 'alumni',
  alumniFeatures: 'alumni-features',
  metrics: 'metrics',
  theoryOfChange: 'theory-of-change',
  aboutStatements: 'about-statements',
  values: 'values',
});

/** @typedef {keyof typeof COLLECTION_DIRS} ItemCollection */

/** @type {ItemCollection[]} */
export const ITEM_COLLECTIONS = /** @type {ItemCollection[]} */ (Object.keys(COLLECTION_DIRS));

/**
 * True when an entry may be published on the live site.
 * @param {ItemCollection} collection
 * @param {{ approved?: boolean, consentConfirmed?: boolean, value?: string | null }} data
 */
export function isPublishable(collection, data) {
  if (data.approved !== true) return false;
  // Alumni profiles also need the person's documented consent.
  if (collection === 'alumni' && data.consentConfirmed !== true) return false;
  // A metric without a value is never shown, approved or not.
  if (collection === 'metrics' && !data.value) return false;
  return true;
}

/**
 * The marker attribute every rendered entry carries; the build check searches for it.
 * @param {string} collection
 * @param {string} id
 */
export function entryMarker(collection, id) {
  return `${collection}/${id}`;
}

/**
 * Settings values with their own approval (contact email, address, privacy policy URL).
 * @param {{ value?: string | null, approved?: boolean } | undefined | null} v
 * @returns {boolean}
 */
export function isValuePublishable(v) {
  return Boolean(v && v.approved === true && v.value && v.value.trim());
}

/** Text that must never appear on the live site, whatever the content says. */
export const FORBIDDEN_PATTERNS = [
  { label: 'review badge', re: /Needs REA review/i },
  { label: 'zero placeholder figure', re: /(^|[\s>])0{2,}\+?(?=[\s<]|$)/m },
  { label: 'placeholder name', re: /Alumni Name/i },
  { label: 'placeholder logo', re: /Partner logo/i },
  { label: 'placeholder photo', re: /\bPHOTO\b/ },
  { label: 'example email/domain', re: /@?example\.(org|com|net)/i },
  { label: 'lorem ipsum', re: /lorem ipsum/i },
  { label: 'placeholder note', re: /\b(placeholder|TODO|TBD|TBC)\b/ },
  { label: 'testimonial placeholder', re: /Add an alumni testimonial/i },
];
