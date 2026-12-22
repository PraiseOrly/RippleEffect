import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { COLLECTION_DIRS, type CollectionKey } from './lib/publishable';

const yaml = (key: CollectionKey) =>
  glob({ base: `./src/content/${COLLECTION_DIRS[key]}`, pattern: '*.{yaml,yml}' });

const approved = z.boolean().default(false);
const order = z.number().int().default(100);

/** Title + short description: journey stages, offerings, partner types, theory of change. */
const simpleItem = z.object({ title: z.string().min(1), description: z.string().min(1), order, approved });

const link = z.object({ label: z.string().min(1), href: z.string().min(1) });
const sectionCopy = z.object({ heading: z.string().min(1), intro: z.string().optional() });

/** Page copy. All of it is approved copy; pending material lives in the item collections. */
const pages = defineCollection({
  loader: yaml('pages'),
  schema: z.object({
    seoTitle: z.string().min(1),
    seoDescription: z.string().min(1).max(200),
    eyebrow: z.string().optional(),
    heading: z.string().min(1),
    /** Words in the heading to show in the gradient accent. */
    headingHighlight: z.string().optional(),
    intro: z.string().optional(),
    ctas: z.array(link).default([]),
    sections: z.record(z.string(), sectionCopy).default({}),
  }),
});

const approvableValue = z.object({ value: z.string().default(''), approved }).default({ value: '', approved: false });

const settings = defineCollection({
  loader: yaml('settings'),
  schema: z.object({
    siteName: z.string(),
    shortName: z.string(),
    tagline: z.string(),
    contactEmail: approvableValue,
    address: approvableValue,
    privacyPolicyUrl: approvableValue,
    socials: z
      .array(
        z.object({
          platform: z.enum(['LinkedIn', 'X', 'Instagram', 'Facebook', 'YouTube', 'TikTok', 'Other']),
          label: z.string().optional(),
          url: z.url(),
          approved,
        }),
      )
      .default([]),
  }),
});

const programs = defineCollection({
  loader: yaml('programs'),
  schema: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    icon: z.enum(['technology', 'business', 'public']).default('technology'),
    order,
    approved,
    eligibility: z.array(z.string().min(1)).default([]),
    applicationStatus: z.enum(['open', 'closed']).default('closed'),
    applicationUrl: z.url().optional().or(z.literal('').transform(() => undefined)),
  }),
});

const partners = defineCollection({
  loader: yaml('partners'),
  schema: ({ image }) =>
    z.object({
      name: z.string().min(1),
      logo: image(),
      description: z.string().optional(),
      website: z.url().optional().or(z.literal('').transform(() => undefined)),
      order,
      approved,
    }),
});

const alumni = defineCollection({
  loader: yaml('alumni'),
  schema: ({ image }) =>
    z.object({
      name: z.string().min(1),
      photo: image().optional(),
      photoAlt: z.string().optional(),
      cohort: z.string().min(1),
      track: reference('programs'),
      testimonial: z.string().min(1).max(600),
      currentRole: z.string().optional(),
      order,
      consentConfirmed: z.boolean().default(false),
      approved,
    }),
});

const alumniFeatures = defineCollection({
  loader: yaml('alumniFeatures'),
  schema: z.object({ title: z.string().min(1), status: z.enum(['active', 'planned']).default('planned'), order, approved }),
});

const metrics = defineCollection({
  loader: yaml('metrics'),
  schema: z
    .object({
      label: z.string().min(1),
      value: z.string().default(''),
      definition: z.string().default(''),
      asOf: z.coerce.date().optional().or(z.literal('').transform(() => undefined)),
      order,
      approved,
    })
    .superRefine((m, ctx) => {
      // An approved figure must be complete; never publish a number without its definition and date.
      if (!m.approved) return;
      for (const key of ['value', 'definition'] as const) {
        if (!m[key].trim()) ctx.addIssue({ code: 'custom', path: [key], message: `Approved metrics need a ${key}.` });
      }
      if (!m.asOf) ctx.addIssue({ code: 'custom', path: ['asOf'], message: 'Approved metrics need an "as of" date.' });
    }),
});

const aboutStatements = defineCollection({
  loader: yaml('aboutStatements'),
  schema: z.object({ label: z.string().min(1), text: z.string().min(1), order, approved }),
});

const values = defineCollection({
  loader: yaml('values'),
  schema: z.object({ name: z.string().min(1), order, approved }),
});

export const collections = {
  pages,
  settings,
  programs,
  offerings: defineCollection({ loader: yaml('offerings'), schema: simpleItem }),
  journey: defineCollection({ loader: yaml('journey'), schema: simpleItem }),
  partnerTypes: defineCollection({ loader: yaml('partnerTypes'), schema: simpleItem }),
  partners,
  alumni,
  alumniFeatures,
  metrics,
  theoryOfChange: defineCollection({ loader: yaml('theoryOfChange'), schema: simpleItem }),
  aboutStatements,
  values,
};
