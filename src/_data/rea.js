// @ts-check
/**
 * Everything the templates render. Entries that are not approved are removed here
 * unless SHOW_DRAFTS=true, so templates never see unpublishable content on the live site.
 */
import path from 'node:path';
import { existsSync } from 'node:fs';
import Image from '@11ty/eleventy-img';
import { loadContent, visibleItems, CONTENT_ROOT } from '../../lib/content-store.js';
import { isValuePublishable } from '../../lib/publishable.js';

const showDrafts = process.env.SHOW_DRAFTS === 'true';
const BRAND = path.resolve(import.meta.dirname, '..', 'assets', 'brand');

/**
 * Optimise an image to WebP at 1× and 2× the displayed width.
 * @param {string} file absolute path
 * @param {number} width displayed CSS width
 */
async function optimise(file, width) {
  const meta = await Image(file, {
    widths: [width, width * 2],
    formats: ['webp'],
    outputDir: '_site/img/',
    urlPath: '/img/',
  });
  const [x1, x2] = meta.webp;
  return {
    src: x1.url,
    srcset: `${x1.url} 1x, ${(x2 ?? x1).url} 2x`,
    width: x1.width,
    height: x1.height,
  };
}

/**
 * CMS uploads are stored as "/media/<file>" and live in content/media.
 * @param {string} value
 * @param {string} where for error messages
 */
function mediaFile(value, where) {
  const file = path.join(CONTENT_ROOT, 'media', path.basename(value));
  if (!existsSync(file)) throw new Error(`${where}: image "${value}" was not found in content/media.`);
  return file;
}

/**
 * The REA mark at a given display width. The source PNGs are 190×200, so widths are capped at 95 CSS px
 * (190 px at 2×) to keep the mark sharp.
 * @param {number} width
 */
async function logo(width) {
  const w = Math.min(width, 95);
  return {
    light: await optimise(path.join(BRAND, 'logo-on-light.png'), w),
    dark: await optimise(path.join(BRAND, 'logo-on-dark.png'), w),
  };
}

export default async function () {
  const { pages, settings, items } = await loadContent();
  const visible = visibleItems(items, showDrafts);

  for (const p of visible.partners) {
    p.img = await optimise(mediaFile(p.data.logo, `content/partners/${p.id}.yaml`), 200);
  }
  const trackTitles = Object.fromEntries(items.programs.map((p) => [p.id, p.data.title]));
  // Details are shown only for tracks that are themselves visible.
  const visibleTracks = new Map(visible.programs.map((p) => [p.id, p]));
  visible.trackDetails = visible.trackDetails.filter((d) => visibleTracks.has(d.data.track));
  for (const d of visible.trackDetails) {
    const track = /** @type {import('../../lib/content-store.js').Entry} */ (visibleTracks.get(d.data.track));
    d.trackTitle = track.data.title;
    d.trackIcon = track.data.icon;
  }
  for (const a of visible.alumni) {
    if (a.data.photo) a.img = await optimise(mediaFile(a.data.photo, `content/alumni/${a.id}.yaml`), 84);
    a.trackTitle = trackTitles[a.data.track];
    a.initials = a.data.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((/** @type {string} */ w) => w[0].toUpperCase())
      .join('');
  }

  // Application rules: one open program with a URL → that URL; several → the Applications section;
  // none → "Register your interest" through the contact form.
  const openPrograms = visible.programs.filter(
    (p) => !p.draft && p.data.applicationStatus === 'open' && p.data.applicationUrl,
  );
  const apply =
    openPrograms.length === 1
      ? { open: true, href: openPrograms[0].data.applicationUrl, external: true }
      : openPrograms.length > 1
        ? { open: true, href: '/programs#applications', external: false }
        : { open: false, href: '/get-involved?type=program#contact', external: false };

  const s = settings;
  return {
    pages,
    items: visible,
    apply,
    settings: {
      ...s,
      email: isValuePublishable(s.contactEmail) ? s.contactEmail.value : null,
      addressText: isValuePublishable(s.address) ? s.address.value : null,
      privacyUrl: isValuePublishable(s.privacyPolicyUrl) ? s.privacyPolicyUrl.value : null,
      publishedSocials: s.socials.filter((/** @type {{approved: boolean}} */ x) => x.approved),
      hasPendingContact:
        !isValuePublishable(s.contactEmail) ||
        !isValuePublishable(s.address) ||
        s.socials.some((/** @type {{approved: boolean}} */ x) => !x.approved),
    },
    logos: { header: await logo(34), footer: await logo(40), hero: await logo(92) },
  };
}
