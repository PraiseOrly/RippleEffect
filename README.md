# Ripple Effect Africa website

The website for Ripple Effect Africa (REA), a pan-African philanthropic leadership platform.

- **Pages** are built as complete HTML by [Eleventy](https://www.11ty.dev/), so they load fast and search engines can read them.
- **Content** (programs, partners, alumni, impact figures, page text) lives in YAML files in [`content/`](content/), separate from the page code.
- **Editing** happens at `/admin` in [Decap CMS](https://decapcms.org/), an editing screen with a sign-in, so REA staff can update content without code.
- **Hosting** needs only Node.js. A small server with no dependencies serves the pages and handles the contact form and the CMS sign-in, so it runs on any Node host or in Docker.

**Unapproved content never appears on the live site.** Every content item has an **Approved** switch. Items that are not approved are left out of the live build entirely, and every build is checked automatically to prove it.

---

## Contents

1. [Quick start](#quick-start)
2. [Environment variables](#environment-variables)
3. [How it fits together](#how-it-fits-together)
4. [Checks and tests](#checks-and-tests)
5. [Deployment](#deployment)
6. [Editing guide for REA staff](#editing-guide-for-rea-staff)

---

## Quick start

Requires **Node.js 22.12 or later**.

```bash
npm install
cp .env.example .env        # optional: fill in what you need
npm run dev                 # site + CMS at http://localhost:8080
```

| Command | What it does |
|---|---|
| `npm run dev` | Rebuilds on every change and runs the site at http://localhost:8080 with the editor at http://localhost:8080/admin/ (no sign-in needed locally). Drafts are hidden, as on the live site. |
| `npm run dev:drafts` | The same, but unapproved content is shown with a **Needs REA review** badge. |
| `npm run build` | Builds the live site into `_site/`, then runs the draft check (fails if anything unapproved appears). |
| `npm run build:drafts` | Builds a preview copy with drafts shown, then checks that every draft is badged. |
| `npm start` | Serves `_site/` (after a build), including the contact form and CMS sign-in. |
| `npm run typecheck` / `npm run lint` | Type-checks the JavaScript (JSDoc + TypeScript) and lints it. |
| `npm test` | Builds, then runs the browser tests (pages, accessibility, links, menu, theme, form). |
| `npm run verify` | All of the above. Run it before every deployment. |

The first time you run the tests, install the test browser with `npx playwright install chromium`.

## Environment variables

All configuration is in environment variables; see [`.env.example`](.env.example). Locally they can go in `.env`.

| Variable | Used by | Purpose |
|---|---|---|
| `SITE_URL` | build | The canonical domain, e.g. `https://www.rippleeffectafrica.org`. Used for canonical URLs, social cards, the sitemap and CMS sign-in. **If it is not set, the build is treated as a preview and marked `noindex`.** |
| `SHOW_DRAFTS` | build | `true` shows unapproved content with a review badge. Off by default. Never set it on the live site. |
| `NOINDEX` | build and server | `true` keeps a deployment out of search engines (`noindex` meta tag, blocking `robots.txt`, `X-Robots-Tag` header). Set it on every preview or staging copy. |
| `PORT` | server | Port to listen on (default `8080`). |
| `CONTACT_TO_EMAIL` | server | Where contact form messages go (comma-separate several addresses). |
| `CONTACT_FROM_EMAIL` | server | Sender address, on a domain verified with Resend, e.g. `Ripple Effect Africa <website@rippleeffectafrica.org>`. |
| `RESEND_API_KEY` | server | API key from [Resend](https://resend.com). If any of these three email settings is missing, the form tells visitors it is unavailable; it never pretends to send. |
| `CMS_GITHUB_REPO` | build | Repository the CMS saves to, as `owner/name`. |
| `CMS_GITHUB_BRANCH` | build | Branch the CMS saves to (default `main`). |
| `CMS_GITHUB_CLIENT_ID`, `CMS_GITHUB_CLIENT_SECRET` | server | From a GitHub OAuth App, for CMS sign-in (see [Deployment](#deployment)). |

`RESEND_API_URL` exists only so the tests can point the form at a mock email service.

## How it fits together

```
content/                 All editable content (YAML). The CMS edits these files.
  pages/                 Page headings, introductions and buttons
  settings/site.yaml     Name, tagline, contact email, address, social links, privacy policy
  programs/ partners/ alumni/ metrics/ …   One file per item
  media/                 Images uploaded through the CMS (partner logos, alumni photos)
lib/
  schemas.js             Validated schema for every content file (the build stops on bad content)
  publishable.js         THE rule for what may go live (approved; alumni also need consent; metrics need a value)
  content-store.js       Loads and validates content
  contact-form-html.js   The contact form's HTML (used by the build and by the server)
src/                     Eleventy templates
  _data/rea.js           Applies the publishing rule, optimises images, works out the "Apply" link
  _includes/             Layout, header, footer, reusable building blocks (macros.njk)
  *.njk                  One template per page
  admin/                 The CMS editing screen and its configuration (config.yml.njk)
  assets/                CSS (inlined into each page), browser JavaScript, logos, favicons
server/                  The Node server: static files, contact form, CMS sign-in
scripts/check-drafts.js  Post-build safety check
tests/                   Playwright + axe browser tests
```

**Approval rules** ([`lib/publishable.js`](lib/publishable.js)):

- An item appears on the live site only when **Approved** is on.
- Alumni profiles also need **consent confirmed**.
- Impact figures also need a **value**. The schema refuses an approved figure without a value, definition and "as of" date.
- If a section has nothing approved, the whole section is left out, including its heading and any preview of it on the home page.
- Contact email, address, social links and the privacy policy link each have their own **Approved** switch.

**Applications** follow these rules:

- When exactly one program is set to *Open* with an application link, every "Apply to a program" button goes to that link.
- When several programs are open, the buttons go to the Applications section of the Programs page.
- When none is open, the site says applications are not currently open and offers **Register your interest**, which opens the contact form with *Program application* selected.

**Contact form** behaviour:

- Visitors with JavaScript get validation in the browser, sending without a page reload, and error messages announced to screen readers.
- Without JavaScript, the form still posts to the server, which shows the page again with any errors and keeps what the visitor typed.
- **Validation** uses the same rules in both places ([`src/assets/js/contact-rules.js`](src/assets/js/contact-rules.js)).
- **Spam protection:**
  - a hidden "honeypot" field that people never see,
  - a minimum fill time of 3 seconds,
  - a same-origin check,
  - a size limit.
- **Success** is shown only after Resend has accepted the email.

**Privacy:** no analytics or tracking scripts are included. Fonts, images and the CMS editor are all served from the site itself.

## Checks and tests

- **Draft check** ([`scripts/check-drafts.js`](scripts/check-drafts.js)) runs automatically after every `npm run build`.
  - **Live build:** it fails if any unapproved item appears anywhere in the output. It looks for the item's marker, any of its text that is 24 characters or longer, draft markup, placeholder text (such as "000+", "Alumni Name" or example.org) and unapproved contact details.
  - **Drafts build:** it fails if any unapproved item is missing or shown without its badge.
- **Browser tests** (`npm test`) cover:
  - all 7 pages and the 404 page, with one `h1` each, metadata and no console errors;
  - no horizontal scrolling and no [axe](https://github.com/dequelabs/axe-core) WCAG 2.2 AA violations, in both themes at 320, 768 and 1280 px;
  - no broken internal links;
  - the mobile menu (aria-expanded, Escape, focus order) and the theme (follows the system, remembers the choice, no flash);
  - `?type=` preselection and the application rules;
  - the contact form: success, validation errors, a failed send and "not configured", with and without JavaScript.

## Deployment

The site needs any host that can **build with Node.js and run `npm start`**. It also needs to **rebuild automatically when the GitHub repository changes**, because that is how CMS edits reach the live site. Render, Railway, Fly.io, DigitalOcean App Platform and a small VPS all work. On a container host, use the included [`Dockerfile`](Dockerfile).

### 1. Live site

| Setting | Value |
|---|---|
| Build command | `npm ci && npm run build` |
| Start command | `npm start` |
| Node version | 22.12 or later |
| Environment | `SITE_URL`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, `RESEND_API_KEY`, `CMS_GITHUB_REPO`, `CMS_GITHUB_BRANCH`, `CMS_GITHUB_CLIENT_ID`, `CMS_GITHUB_CLIENT_SECRET` |
| Auto-deploy | On every push to the content branch (`main`) |

The build fails, and nothing is deployed, if content is invalid or anything unapproved would appear.

### 2. Preview copy for REA review (optional)

Create a second deployment from the same repository with `SHOW_DRAFTS=true` and `NOINDEX=true`. Protect it with the host's password feature if it offers one. Reviewers then see every pending item with its **Needs REA review** badge.

### 3. Contact form email

1. Create a [Resend](https://resend.com) account and verify REA's sending domain. Resend gives you DNS records to add.
2. Create an API key and set `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` and `CONTACT_TO_EMAIL`.
3. Send a test message from `/get-involved` and confirm it arrives.

To use a different provider, change only `submitContact()` in [`server/contact.js`](server/contact.js).

### 4. CMS sign-in (GitHub)

Editors sign in with a GitHub account that has write access to the repository.

1. Go to GitHub → **Settings → Developer settings → OAuth Apps → New OAuth App**.
   - Homepage URL: your `SITE_URL`
   - Authorization callback URL: `<SITE_URL>/api/auth/callback`
2. Set `CMS_GITHUB_CLIENT_ID` and `CMS_GITHUB_CLIENT_SECRET` on the host, along with `CMS_GITHUB_REPO` (e.g. `rea-org/website`), then redeploy.
3. Invite each editor to the repository with **Write** access (repository → Settings → Collaborators).
4. Each editor opens `<SITE_URL>/admin/` and chooses **Login with GitHub**.

Saving in the CMS commits to the repository. The host then rebuilds, and the change is live a minute or two later.

> **Not yet tested in production:** GitHub sign-in needs a real OAuth App and domain, which were not available during development. Local editing (`npm run dev`) was tested end to end: adding a partner with a logo, adding an alumni profile, updating a figure and opening applications.

---

## Editing guide for REA staff

You can change everything on the website yourself, including page text, programs, partners, alumni profiles and impact figures. You don't need to write code.

### Signing in

1. Go to **your website address followed by `/admin`**, for example `https://www.rippleeffectafrica.org/admin`.
2. Click **Login with GitHub** and sign in. Your GitHub account must first be invited to the website's repository; ask whoever manages the site.

### The most important rule: the "Approved" switch

Every item has a switch called **Approved by REA for the live site**.

- **Off** (the default): the item is saved but **does not appear on the public website**.
- **On**: the item appears on the website after the next update, a minute or two after you publish.

Only switch it on once REA has approved the exact wording. If a whole section has nothing approved, that section is hidden automatically, so the site never shows empty boxes.

### Making a change

1. Choose a collection on the left, such as **Partners (logos)**.
2. Open an item, or click **New** to add one.
3. Fill in the fields. Each field has a short hint underneath.
4. Click **Publish** at the top, then **Publish now**.

The website updates itself shortly afterwards. If the update fails, for example because a required field is missing, the live site stays as it was, and the reason is recorded in the hosting service's build log.

### Common tasks

**Add a partner**
1. **Partners (logos)** → **New**.
2. Enter the partner's name.
3. Under **Logo**, click **Choose an image**, then **Upload**, then **Choose selected**. Use a logo at least 400 px wide on a transparent or white background.
4. Optionally add a short description and website link.
5. Switch **Approved** on when REA has confirmed the partnership can be announced. Then **Publish → Publish now**.

**Add an alumni profile**
1. **Alumni profiles** → **New**.
2. Enter their name, cohort (e.g. "Cohort 2026"), leadership track and a short testimonial (up to 600 characters).
3. Add a photo and a current role if you have them.
4. Switch on **The person has given written consent** only once you hold their written consent.
5. Switch on **Approved** when the wording is approved.

A profile appears only when **both** switches are on.

**Update an impact figure**
1. **Impact figures** → choose the figure, e.g. "Young leaders reached".
2. Enter the **Value** exactly as it should appear (e.g. "1,250"), a **Definition** of what is counted, and the **As of** date.
3. Switch on **Approved**.

The site won't publish an approved figure that is missing any of the three. Never enter an estimate or a sample number.

**Open or close applications**
1. **Programs (leadership tracks)** → choose the program.
2. Set **Applications** to **Open** and paste the **Application link**.
3. Publish.

The site then shows **Apply to a program** buttons that go to that link. Set it back to **Closed** when applications end. Visitors will then see "Applications are not currently open" and a **Register your interest** button.

**Edit who a track is for, its focus areas or its eligibility**
1. **Track details (who it's for, focus, eligibility)** → choose the track.
2. Edit the lines in each list. One line is one bullet, and an empty list is hidden.
3. Switch on **Approved**, then publish. The details appear on the Programs page under "Inside each track".

**Change page text**: open **Page text**, choose the page, edit the heading or introduction, and publish.

**Add contact details or social links**: open **Site settings and contact details**. Each detail has its own **Approved** switch.

### If something goes wrong

- **Undo a change:** every save is recorded in the repository's history. Ask the developer to restore an earlier version.
- **The page didn't update:** wait two minutes and refresh. If it still hasn't changed, the update may have been blocked by a missing field; ask the developer to check the host's build log.
