// @ts-check
import { defineConfig, envField, fontProviders } from 'astro/config';
import { loadEnv } from 'vite';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import keystatic from '@keystatic/astro';
import vercel from '@astrojs/vercel';
import node from '@astrojs/node';

// astro.config cannot use import.meta.env, so read .env files and the process environment directly.
const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), ''), ...process.env };
const isDev = process.argv.includes('dev');
const onVercel = Boolean(env.VERCEL);

// One variable sets the canonical domain. A production deployment must set it.
if (env.VERCEL_ENV === 'production' && !env.SITE_URL) {
  throw new Error('SITE_URL must be set for production builds (e.g. https://rippleeffectafrica.org).');
}
const site = env.SITE_URL || 'http://localhost:4321';

// The CMS is mounted locally during development, and in deployed builds only once
// GitHub storage has been configured (local file storage cannot work on a serverless host).
const cmsEnabled = isDev || Boolean(env.PUBLIC_KEYSTATIC_GITHUB_REPO);

const interFiles = './node_modules/@fontsource-variable/inter/files';

export default defineConfig({
  site,
  trailingSlash: 'never',
  build: { format: 'file' },
  // Vercel in deployment; a plain Node server locally so `astro preview` and tests work.
  adapter: onVercel ? vercel() : node({ mode: 'standalone' }),
  integrations: [
    react(),
    ...(cmsEnabled ? [keystatic()] : []),
    sitemap({
      filter: (page) => !/\/(404|keystatic|get-involved\/send)/.test(page),
    }),
  ],
  env: {
    schema: {
      SHOW_DRAFTS: envField.boolean({ context: 'server', access: 'public', default: false }),
      NOINDEX: envField.boolean({ context: 'server', access: 'public', default: false }),
      VERCEL_ENV: envField.string({ context: 'server', access: 'public', optional: true }),
      CONTACT_TO_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CONTACT_FROM_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Testing only: point the mailer at a mock server.
      RESEND_API_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Inter',
      cssVariable: '--font-inter',
      fallbacks: ['system-ui', 'sans-serif'],
      options: {
        variants: [
          {
            src: [`${interFiles}/inter-latin-wght-normal.woff2`],
            weight: '100 900',
            style: 'normal',
            display: 'swap',
            unicodeRange: [
              'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
            ],
          },
          {
            src: [`${interFiles}/inter-latin-ext-wght-normal.woff2`],
            weight: '100 900',
            style: 'normal',
            display: 'swap',
            unicodeRange: [
              'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF',
            ],
          },
        ],
      },
    },
  ],
});
