/**
 * The single source of truth for "may this entry appear in production?".
 * Pure TypeScript with no Astro imports, so the post-build check
 * (scripts/check-drafts.ts) applies exactly the same rules as the site.
 */

/** Collection name → folder under src/content. */
export const COLLECTION_DIRS = {
  pages: 'pages',
  settings: 'settings',
  programs: 'programs',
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
} as const;

export type CollectionKey = keyof typeof COLLECTION_DIRS;

/** Collections whose entries are items with an `approved` field. */
export const ITEM_COLLECTIONS = [
  'programs',
  'offerings',
  'journey',
  'partnerTypes',
  'partners',
  'alumni',
  'alumniFeatures',
  'metrics',
  'theoryOfChange',
  'aboutStatements',
  'values',
] as const satisfies readonly CollectionKey[];

export type ItemCollection = (typeof ITEM_COLLECTIONS)[number];

interface Approvable {
  approved?: boolean;
  consentConfirmed?: boolean;
  value?: string | null;
}

/** True when an entry may be published in production. */
export function isPublishable(collection: ItemCollection, data: Approvable): boolean {
  if (data.approved !== true) return false;
  // Alumni profiles also need the person's documented consent.
  if (collection === 'alumni' && data.consentConfirmed !== true) return false;
  // A metric without a value is never shown, approved or not.
  if (collection === 'metrics' && !data.value) return false;
  return true;
}

/** The marker attribute every rendered entry carries; the build check searches for it. */
export function entryMarker(collection: string, id: string): string {
  return `${collection}/${id}`;
}

/** Settings fields that carry their own approval (contact email, address, socials, privacy policy). */
export interface ApprovableValue {
  value?: string | null;
  approved?: boolean;
}

export function isValuePublishable(v: ApprovableValue | undefined | null): boolean {
  return Boolean(v && v.approved === true && v.value && v.value.trim());
}

/** Text that must never appear in a production build, whatever the content says. */
export const FORBIDDEN_PATTERNS: { label: string; re: RegExp }[] = [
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
