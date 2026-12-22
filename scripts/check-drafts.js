// @ts-check
/**
 * Post-build safety check on the built site (_site/).
 *
 * Live-site build (SHOW_DRAFTS off) fails if:
 *  - any unapproved entry's marker (data-entry="collection/id") appears,
 *  - any unapproved entry's text (24+ characters) appears anywhere in the HTML,
 *  - any draft markup (data-draft, "Needs REA review") appears,
 *  - any placeholder text appears ("000+", "Alumni Name", example.org, lorem ipsum, ...),
 *  - an unapproved contact email, address, social link or privacy URL appears.
 *
 * Drafts build (SHOW_DRAFTS=true) fails if any unapproved entry is missing, or shown without its badge.
 */
import '../lib/load-env.js';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { loadContent } from '../lib/content-store.js';
import { FORBIDDEN_PATTERNS, isValuePublishable } from '../lib/publishable.js';

const OUT = path.resolve(process.argv[2] || '_site');
const drafts = process.env.SHOW_DRAFTS === 'true';

/** @param {string} dir @returns {Promise<string[]>} */
async function htmlFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'admin') out.push(...(await htmlFiles(p)));
    } else if (/\.(html|xml|txt|json)$/.test(e.name)) out.push(p);
  }
  return out;
}

/** @param {string} s */
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
/** Visible text: scripts and styles removed, tags replaced by spaces. @param {string} html */
const visibleText = (html) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  ).replace(/\s+/g, ' ');
/** @param {string} s */
const norm = (s) => s.replace(/\s+/g, ' ').trim();

const { settings, items } = await loadContent();
const files = await htmlFiles(OUT);
const pages = await Promise.all(
  files.map(async (f) => {
    const html = await readFile(f, 'utf8');
    return { file: path.relative(OUT, f), html, decoded: norm(decode(html)), text: visibleText(html) };
  }),
);
if (!pages.some((p) => p.file === 'index.html')) {
  console.error(`check-drafts: no built site in ${OUT}. Run the build first.`);
  process.exit(1);
}

/** @type {string[]} */
const problems = [];
const pending = Object.values(items)
  .flat()
  .filter((e) => e.draft);

if (!drafts) {
  for (const e of pending) {
    const marker = `data-entry="${e.marker}"`;
    for (const p of pages) if (p.html.includes(marker)) problems.push(`${p.file}: unapproved entry ${e.marker} is rendered`);
    // Long text fields of unapproved entries must not leak anywhere (body, meta tags, JSON).
    // `track` holds the id of an approved program (used in its URLs), not text of this entry.
    const texts = Object.entries(e.data)
      .filter(([k]) => k !== 'track')
      .map(([, v]) => v)
      .flatMap((v) => (Array.isArray(v) ? v : [v]))
      .filter((v) => typeof v === 'string' && norm(v).length >= 24);
    for (const t of texts) {
      for (const p of pages) {
        if (p.decoded.includes(norm(t))) problems.push(`${p.file}: text of unapproved ${e.marker} appears: "${norm(t).slice(0, 60)}…"`);
      }
    }
  }
  for (const p of pages) {
    if (/\sdata-draft[\s=>]/.test(p.html)) problems.push(`${p.file}: draft markup (data-draft) present`);
    for (const { label, re } of FORBIDDEN_PATTERNS) {
      const m = p.text.match(re);
      if (m) problems.push(`${p.file}: ${label}: "${m[0].trim()}"`);
    }
  }
  const unapprovedValues = [
    ...[settings.contactEmail, settings.address, settings.privacyPolicyUrl].filter((v) => !isValuePublishable(v) && v.value),
    ...settings.socials.filter((/** @type {{approved: boolean}} */ s) => !s.approved).map((/** @type {{url: string}} */ s) => ({ value: s.url })),
  ];
  for (const v of unapprovedValues) {
    for (const p of pages) if (p.decoded.includes(norm(v.value))) problems.push(`${p.file}: unapproved contact detail "${v.value}" appears`);
  }
} else {
  const all = pages.map((p) => p.html).join('\n');
  for (const e of pending) {
    // Alumni and metrics may legitimately be empty collections; every existing pending entry must show, badged.
    const tag = all.match(new RegExp(`<[^>]*data-entry="${e.marker.replace(/[/.]/g, '\\$&')}"[^>]*>`));
    if (!tag) problems.push(`unapproved entry ${e.marker} is not shown in the drafts preview`);
    else if (!/\sdata-draft[\s>]/.test(tag[0])) problems.push(`unapproved entry ${e.marker} is shown without its review badge`);
  }
}

if (problems.length) {
  console.error(`\n✖ check-drafts (${drafts ? 'drafts preview' : 'live site'}) found ${problems.length} problem(s):`);
  for (const p of [...new Set(problems)]) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(
  `✔ check-drafts (${drafts ? 'drafts preview' : 'live site'}): ${pages.length} files checked, ${pending.length} unapproved entries ${drafts ? 'all shown with badges' : 'all absent'}.`,
);
