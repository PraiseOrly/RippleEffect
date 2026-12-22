import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { SHOW_DRAFTS, NOINDEX, VERCEL_ENV } from 'astro:env/server';
import { isPublishable, entryMarker, isValuePublishable, type ItemCollection } from './publishable';

export const showDrafts: boolean = SHOW_DRAFTS;

/**
 * Search engines may index this build only if it is not a preview:
 * not a Vercel preview/development deployment, not a drafts build, and NOINDEX is off.
 */
export const indexable: boolean = !NOINDEX && !SHOW_DRAFTS && (!VERCEL_ENV || VERCEL_ENV === 'production');

/** An entry ready to render: `draft` is true only for unapproved entries shown in preview mode. */
export type Visible<C extends ItemCollection> = CollectionEntry<C> & { draft: boolean; marker: string };

/**
 * Entries of a collection that may be rendered in this build, sorted by `order`.
 * Production: publishable entries only. Preview (SHOW_DRAFTS): everything, with drafts flagged.
 */
export async function getVisible<C extends ItemCollection>(collection: C): Promise<Visible<C>[]> {
  const all = (await getCollection(collection)) as CollectionEntry<C>[];
  return all
    .map((entry) => {
      const ok = isPublishable(collection, entry.data as Parameters<typeof isPublishable>[1]);
      return Object.assign(entry, { draft: !ok, marker: entryMarker(collection, entry.id) });
    })
    .filter((e) => showDrafts || !e.draft)
    .sort((a, b) => {
      const ao = (a.data as { order?: number }).order ?? 100;
      const bo = (b.data as { order?: number }).order ?? 100;
      return ao - bo || a.id.localeCompare(b.id);
    });
}

/** True when every item in a section is a draft (so the section heading gets a badge too). */
export const allDrafts = (items: { draft: boolean }[]) => items.length > 0 && items.every((i) => i.draft);

export async function getPage(id: string) {
  const page = await getEntry('pages', id);
  if (!page) throw new Error(`Missing page copy: src/content/pages/${id}.yaml`);
  return page.data;
}

export async function getSettings() {
  const s = await getEntry('settings', 'site');
  if (!s) throw new Error('Missing site settings: src/content/settings/site.yaml');
  const d = s.data;
  return {
    ...d,
    email: isValuePublishable(d.contactEmail) ? d.contactEmail.value : null,
    addressText: isValuePublishable(d.address) ? d.address.value : null,
    privacyUrl: isValuePublishable(d.privacyPolicyUrl) ? d.privacyPolicyUrl.value : null,
    publishedSocials: d.socials.filter((s) => s.approved),
    /** Contact details exist in content but await approval (preview only). */
    hasPendingContact:
      !isValuePublishable(d.contactEmail) || !isValuePublishable(d.address) || d.socials.some((s) => !s.approved),
  };
}

/**
 * Where "Apply to a program" should go, following the application rules:
 * open + URL → that URL; otherwise register interest via the contact form.
 */
export async function getApplyTarget() {
  const programs = (await getVisible('programs')).filter((p) => !p.draft);
  const open = programs.filter((p) => p.data.applicationStatus === 'open' && p.data.applicationUrl);
  if (open.length === 1) return { open: true as const, href: open[0].data.applicationUrl!, external: true, programs: open };
  if (open.length > 1) return { open: true as const, href: '/programs#applications', external: false, programs: open };
  return { open: false as const, href: '/get-involved?type=program#contact', external: false, programs: [] };
}
