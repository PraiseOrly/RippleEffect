// @ts-check
/**
 * Reads every YAML file under content/, validates it, and works out what may be shown.
 * Used by the site build and by scripts/check-drafts.js.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
import { COLLECTION_DIRS, ITEM_COLLECTIONS, isPublishable, entryMarker } from './publishable.js';
import { pageSchema, settingsSchema, itemSchemas } from './schemas.js';

export const CONTENT_ROOT = path.resolve(import.meta.dirname, '..', 'content');

/** @param {string} dir */
async function yamlFiles(dir) {
  try {
    return (await readdir(dir)).filter((f) => /\.ya?ml$/.test(f)).sort();
  } catch {
    return [];
  }
}

/**
 * @param {import('zod').ZodType} schema
 * @param {string} file
 */
async function readValidated(schema, file) {
  const raw = parse(await readFile(file, 'utf8')) ?? {};
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.') || '(file)'}: ${i.message}`).join('\n');
    throw new Error(`Invalid content in ${path.relative(process.cwd(), file)}:\n${issues}`);
  }
  return result.data;
}

/**
 * @typedef {{ id: string, collection: string, data: any, draft: boolean, marker: string,
 *   img?: { src: string, srcset: string, width: number, height: number }, trackTitle?: string, trackIcon?: string, initials?: string }} Entry
 * @typedef {Record<import('./publishable.js').ItemCollection, Entry[]>} Items
 */

/** Load and validate everything. Every entry is returned, each flagged with `draft`. */
export async function loadContent(root = CONTENT_ROOT) {
  /** @type {Record<string, any>} */
  const pages = {};
  for (const f of await yamlFiles(path.join(root, 'pages'))) {
    pages[f.replace(/\.ya?ml$/, '')] = await readValidated(pageSchema, path.join(root, 'pages', f));
  }
  const settings = await readValidated(settingsSchema, path.join(root, 'settings', 'site.yaml'));

  const items = /** @type {Items} */ ({});
  for (const collection of ITEM_COLLECTIONS) {
    const dir = path.join(root, COLLECTION_DIRS[collection]);
    /** @type {Entry[]} */
    const list = [];
    for (const f of await yamlFiles(dir)) {
      const id = f.replace(/\.ya?ml$/, '');
      const data = await readValidated(itemSchemas[collection], path.join(dir, f));
      list.push({ id, collection, data, draft: !isPublishable(collection, data), marker: entryMarker(collection, id) });
    }
    list.sort((a, b) => (a.data.order ?? 100) - (b.data.order ?? 100) || a.id.localeCompare(b.id));
    items[collection] = list;
  }

  // Alumni and track details must point at a real program.
  const programIds = new Set(items.programs.map((p) => p.id));
  for (const [collection, list] of /** @type {const} */ ([['alumni', items.alumni], ['track-details', items.trackDetails]])) {
    for (const a of list) {
      if (!programIds.has(a.data.track)) {
        throw new Error(`content/${collection}/${a.id}.yaml: track "${a.data.track}" is not a program in content/programs.`);
      }
    }
  }

  return { pages, settings, items };
}

/**
 * What this build may render: on the live site only publishable entries;
 * in a preview build (showDrafts) everything, with drafts flagged.
 * @param {Items} items
 * @param {boolean} showDrafts
 * @returns {Items}
 */
export function visibleItems(items, showDrafts) {
  return /** @type {Items} */ (
    Object.fromEntries(Object.entries(items).map(([k, list]) => [k, list.filter((e) => showDrafts || !e.draft)]))
  );
}
