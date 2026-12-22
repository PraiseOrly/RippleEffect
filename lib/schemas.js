// @ts-check
/**
 * Validated schemas for every content file in content/.
 * The build stops with a clear message if a file does not match.
 * Keep these in step with the CMS fields in src/admin/config.yml.njk.
 */
import { z } from 'zod';

const approved = z.boolean().default(false);
const order = z.number().int().default(100);
/** Empty strings from the CMS count as "not set". */
const optionalText = z
  .string()
  .nullish()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));
const optionalUrl = z
  .string()
  .nullish()
  .transform((v) => (v && v.trim() ? v.trim() : undefined))
  .pipe(z.url().optional());
const optionalDate = z
  .union([z.string(), z.date()])
  .nullish()
  .transform((v) => (v === '' || v == null ? undefined : new Date(v)))
  .refine((d) => d === undefined || !Number.isNaN(d.getTime()), 'Not a valid date');

/** A list of short lines; empty lines from the CMS are dropped. */
const textList = z
  .array(z.string().nullish())
  .nullish()
  .transform((v) => (v ?? []).map((x) => (x ?? '').trim()).filter(Boolean));

const simpleItem = z.object({ title: z.string().min(1), description: z.string().min(1), order, approved });

const link = z.object({ label: z.string().min(1), href: z.string().min(1) });
const sectionCopy = z.object({ heading: z.string().min(1), intro: optionalText });

export const pageSchema = z.object({
  seoTitle: z.string().min(1),
  seoDescription: z.string().min(1).max(200),
  eyebrow: optionalText,
  heading: z.string().min(1),
  /** Words at the end of the heading shown in the gradient accent. */
  headingHighlight: optionalText,
  intro: optionalText,
  ctas: z.array(link).nullish().transform((v) => v ?? []),
  sections: z
    .record(z.string(), sectionCopy)
    .nullish()
    .transform((v) => v ?? {}),
});

const approvableValue = z
  .object({ value: z.string().nullish().transform((v) => v ?? ''), approved })
  .nullish()
  .transform((v) => v ?? { value: '', approved: false });

export const settingsSchema = z.object({
  siteName: z.string().min(1),
  shortName: z.string().min(1),
  tagline: z.string().min(1),
  contactEmail: approvableValue,
  address: approvableValue,
  privacyPolicyUrl: approvableValue,
  socials: z
    .array(
      z.object({
        platform: z.enum(['LinkedIn', 'X', 'Instagram', 'Facebook', 'YouTube', 'TikTok', 'Other']),
        label: optionalText,
        url: z.url(),
        approved,
      }),
    )
    .nullish()
    .transform((v) => v ?? []),
});

/** @type {Record<import('./publishable.js').ItemCollection, z.ZodType>} */
export const itemSchemas = {
  programs: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    icon: z.enum(['technology', 'business', 'public']).default('technology'),
    order,
    approved,
    applicationStatus: z.enum(['open', 'closed']).default('closed'),
    applicationUrl: optionalUrl,
  }),
  /** Who a track is for, what it focuses on and who can apply. Approved separately from the track itself. */
  trackDetails: z.object({
    /** Id of an entry in content/programs. */
    track: z.string().min(1),
    intro: optionalText,
    audience: textList,
    focusAreas: textList,
    eligibility: textList,
    order,
    approved,
  }),
  offerings: simpleItem,
  journey: simpleItem,
  partnerTypes: simpleItem,
  theoryOfChange: simpleItem,
  partners: z.object({
    name: z.string().min(1),
    logo: z.string().min(1),
    description: optionalText,
    website: optionalUrl,
    order,
    approved,
  }),
  alumni: z.object({
    name: z.string().min(1),
    photo: optionalText,
    photoAlt: optionalText,
    cohort: z.string().min(1),
    /** Id of an entry in content/programs. */
    track: z.string().min(1),
    testimonial: z.string().min(1).max(600),
    currentRole: optionalText,
    order,
    consentConfirmed: z.boolean().default(false),
    approved,
  }),
  alumniFeatures: z.object({
    title: z.string().min(1),
    status: z.enum(['active', 'planned']).default('planned'),
    order,
    approved,
  }),
  metrics: z
    .object({
      label: z.string().min(1),
      value: z.string().nullish().transform((v) => (v ?? '').trim()),
      definition: z.string().nullish().transform((v) => (v ?? '').trim()),
      asOf: optionalDate,
      order,
      approved,
    })
    .superRefine((m, ctx) => {
      // An approved figure must be complete: never publish a number without its definition and date.
      if (!m.approved) return;
      if (!m.value) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Approved metrics need a value.' });
      if (!m.definition)
        ctx.addIssue({ code: 'custom', path: ['definition'], message: 'Approved metrics need a definition.' });
      if (!m.asOf) ctx.addIssue({ code: 'custom', path: ['asOf'], message: 'Approved metrics need an "as of" date.' });
    }),
  aboutStatements: z.object({ label: z.string().min(1), text: z.string().min(1), order, approved }),
  values: z.object({ name: z.string().min(1), order, approved }),
};
