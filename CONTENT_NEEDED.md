# Content REA still needs to supply or approve

Everything below is either **missing** or **waiting for REA's approval**. Until it is approved, the live site leaves it out entirely. You can see it, marked **Needs REA review**, in the preview copy (`SHOW_DRAFTS=true`).

**Where it goes** names the editing screen at `/admin`, with the file in brackets.

## 1. Before launch (required)

| Item | Status | Where it goes |
|---|---|---|
| **Privacy policy** covering the contact form (what personal data is collected, why, how long it is kept, who to contact). The contact form collects names and email addresses, so the site should not launch without one. We have not written one for you. | Missing | Publish the policy (as a page or a document), then add its link under **Site settings → Privacy policy link** and switch Approved on (`content/settings/site.yaml`). The form and footer then link to it. |
| **Contact form recipient**: the inbox that should receive messages | Missing | Not content: the developer sets `CONTACT_TO_EMAIL` on the host. |
| **Sending domain** for form emails (e.g. `website@rippleeffectafrica.org`), verified with Resend | Missing | Developer setup; see README → Deployment. |
| **Website domain** | Missing | Developer sets `SITE_URL`. |
| **GitHub accounts** for each staff member who will edit content | Missing | Developer invites them to the repository. |

## 2. Brand assets

| Item | Status | Where it goes |
|---|---|---|
| **SVG logo** (vector), in versions for light and dark backgrounds | Missing. The site uses the 190 × 200 px PNGs from the draft, so the logo is never shown larger than 95 px. | Replace `src/assets/brand/logo-on-light.png` and `logo-on-dark.png` (developer). |
| **Square app icon / favicon** artwork | Generated from the PNG logo for now | `src/assets/static/` (developer; re-run `node scripts/make-brand-assets.js`). |
| **Social share image** (1200 × 630) | A provisional image was generated from the logo and approved headline | `src/assets/static/og-default.png` (developer). |
| **Brand guidance**: official colour palette, typography guidance and any illustrations (requested in REA's content guide) | Missing. The site uses the draft's colours (adjusted for contrast) and Inter. | Developer updates `src/assets/css/global.css`. |
| **Theory of Change graphic** (the content guide says REA will provide or approve one) | Missing. The site shows the five steps as a connected flow built from text. | Supply the graphic; developer adds it to the Impact page. |
| **Photography** of REA participants and events, with consent | Missing. No stock photos of people are used. | Alumni photos go in through the CMS. Other photography needs a design change (developer). |

## 3. Wording approved on 22 December 2026

These sections were approved on 22 December 2026, on REA's behalf, using the draft wording and REA's content guide. They now appear on the live site. To change any of them, edit the entry in the CMS. To take one down, switch **Approved** off. The questions further down are still open.

| Section | Items | Where to edit |
|---|---|---|
| About: **Vision, Mission, Purpose** | 3 statements | **Vision, mission and purpose** (`content/about-statements/`) |
| About: **Core values** | Integrity; Service & Impact; Collaboration; Innovation; Inclusion | **Core values** (`content/values/`) |
| Programs: **The REA Leadership Journey** | Identify, Nurture, Activate, Connect, Amplify | **Leadership journey stages** (`content/journey/`) |
| Programs: **What we offer** | 8 offerings (Leadership Cohorts … Alumni & Leadership Network) | **What we offer** (`content/offerings/`) |
| Partners: **Partner types** | 5 types (Universities & Academia … Diaspora & Professional Networks) | **Partner types** (`content/partner-types/`) |
| Alumni: **Community features** | Continued learning; Alumni-led projects; Mentorship; Communities of practice; Annual leadership gathering. All are shown as **Planned**. Mark the ones already running as **Active**. | **Alumni community features** (`content/alumni-features/`) |
| Impact: **Theory of Change** | Inputs, Activities, Outputs, Outcomes, Long-term impact | **Theory of Change steps** (`content/theory-of-change/`) |

Each of these section headings appears only when at least one of its items is approved. You can edit them under **Page text**. The last three ("Our partners", "Meet our alumni", "Impact in numbers") stay hidden until REA supplies partners, consented alumni profiles and verified figures.
- "Vision, mission and purpose"
- "Our core values"
- "The REA Leadership Journey"
- "What we offer"
- "Who we partner with"
- "Our partners"
- "Meet our alumni"
- "The alumni community"
- "Impact in numbers"
- "Theory of Change"

### Questions raised by REA's content guide

- **Purpose statement:** the guide asks for vision, mission and core values, but the draft also has a **Purpose** statement. Should it stay?
- **"What we offer":** REA's guide also mentions **industry exposure**. On 22 December 2026 it was decided to leave it out and keep the eight offerings as they are. REA still needs to **confirm which offerings apply across all programs**.
- **Theory of Change wording:** the guide describes it as showing how developing emerging leaders leads to individual growth, organizational contribution and wider impact across Africa. The five-step wording is live. Send a final narrative or graphic if you want to replace it.

## 4. Facts and figures (none supplied)

| Item | Status | Where it goes |
|---|---|---|
| **Impact figures**: Young leaders reached, Countries represented, Mentors engaged, Partner institutions. Each needs a verified **value**, a **definition** of what is counted, and an **"as of" date**. | No values. The site never shows sample numbers. | **Impact figures** (`content/metrics/`). The Impact preview on the home page appears once at least one figure is approved. |
| **Partners**: name, logo (at least 400 px wide), optional description and website, and confirmation that each partnership can be announced | None supplied | **Partners (logos)** (`content/partners/`, logos stored in `content/media/`) |
| **Alumni profiles**: photo (optional), name, cohort, leadership track, testimonial (up to 600 characters), optional current role, and **written consent** from each person | None supplied | **Alumni profiles** (`content/alumni/`) |
| **Program details**: eligibility criteria for each track (optional), when applications open, and the application link | None supplied; all three tracks show "Applications are not currently open" and "Register your interest" | **Programs (leadership tracks)** (`content/programs/`) |

### Suggested eligibility criteria (draft, not on the site)

REA's guide asks for eligibility criteria for each track but does not give any. The suggestions below are **only a starting point for REA to edit**. They are not REA policy and are **not shown on the website**. Choose or rewrite each line and fill in every **[REA to decide]**. Then add the final criteria in `/admin` under **Programs (leadership tracks) → [track] → Eligibility**, one line per criterion. They appear on the track card straight away, because the tracks themselves are already approved.

**Criteria shared by all three tracks** (REA to confirm each one):
- Aged **[REA to decide, e.g. 18–35]**. The African Union's Youth Charter defines youth as 15–35.
- A citizen or resident of an African country **[REA to decide: any African country, or a list; does diaspora count?]**.
- Able to commit **[REA to decide: hours per week]** for the length of the program **[REA to decide: weeks or months]**.
- Able to take part **[REA to decide: online / in person in (city) / both]** in **[REA to decide: language(s)]**.
- Committed to sharing what they learn with others and staying engaged as REA alumni.

**Technology & Innovation:**
- Building, leading or working on a technology product, platform or digital initiative, **[REA to decide: or a student in a technical field?]**.
- **[REA to decide: minimum experience, e.g. at least one year]**.
- Focused on solving an African challenge with technology.

**Business & Entrepreneurship:**
- A founder or co-founder of a business, or an executive or investor early in their career.
- **[REA to decide: stage of business, e.g. idea / early revenue / growth; any revenue or team-size limits]**.
- Interested in creating jobs, growing businesses or mobilising capital in Africa.

**Politics & Public Leadership:**
- Working or volunteering in public service, government, civil society, policy or community leadership.
- **[REA to decide: minimum experience]**.
- Willing to take part in a **non-partisan** program. **[REA to decide: may people hold or run for political office while taking part?]**

**Also needed before applications open:** application dates for each track, and the application link (a full `https://` address). Until then, all three tracks show "Applications are not currently open" with a "Register your interest" button.

## 5. Contact and social details (none supplied)

| Item | Where it goes |
|---|---|
| Public contact email | **Site settings → Contact email** (`content/settings/site.yaml`) |
| Postal address (if REA wants one shown) | **Site settings → Postal address** |
| Social media links (LinkedIn, X, Instagram, …) | **Site settings → Social media links** |

Each of these appears in the footer, and on the Get Involved page where relevant, only once its **Approved** switch is on.

## 6. Defaults chosen for you (please confirm or change)

| Choice | Current setting | Where to change it |
|---|---|---|
| Section headings with no wording in the brief, such as "Vision, mission and purpose", "Who we partner with" and "Impact in numbers" | Plain descriptive labels | **Page text** |
| Link labels on the home page, such as "More about REA", "See our partners", "Meet the alumni network" and "See our impact" | Plain descriptive labels | Templates (developer) |
| Search descriptions (`seoDescription`) for each page | Built from the approved copy on that page | **Page text** |
| Confirmation shown after the form is sent: "Thank you, your message has been sent. We have received your message and will reply to the email address you gave." | Does not promise a reply time | `lib/contact-form-html.js` (developer) |
| Alumni without a photo | Shown with their initials in a ring | Upload a photo in the CMS |
| Partner logos | Always shown on a white tile so they stay legible in dark mode | Developer |
| Apostrophes | Typographic (’), as in REA's content guide, e.g. “Africa’s future.” | **Page text** |
