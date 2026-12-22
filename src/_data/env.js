// @ts-check
/** Build-time settings, all from environment variables (see .env.example). */
const showDrafts = process.env.SHOW_DRAFTS === 'true';
const siteUrlSet = Boolean(process.env.SITE_URL);

export default {
  showDrafts,
  /** Canonical origin, without trailing slash. */
  siteUrl: (process.env.SITE_URL || 'http://localhost:8080').replace(/\/+$/, ''),
  /**
   * Search engines may index this build only if it is a real production build:
   * SITE_URL set, not a drafts preview, and NOINDEX not turned on (set NOINDEX=true on preview hosts).
   */
  indexable: siteUrlSet && !showDrafts && process.env.NOINDEX !== 'true',
  year: new Date().getFullYear(),
  /** GitHub repository the CMS saves to ("owner/name") and its branch. */
  cmsRepo: process.env.CMS_GITHUB_REPO || 'set-CMS_GITHUB_REPO/in-environment',
  cmsBranch: process.env.CMS_GITHUB_BRANCH || 'main',
  /** Changes every build; appended to asset URLs so browsers can cache them for a long time. */
  version: Date.now().toString(36),
};
