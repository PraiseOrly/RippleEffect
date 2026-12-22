// @ts-check
import { defineConfig, devices } from '@playwright/test';

/**
 * Tests run against the built site (run `npm run build` first; `npm test` does this).
 * Three servers: the site with email configured (pointing at a mock provider),
 * the site with email NOT configured, and the mock email provider itself.
 */
const site = (port, env) => ({
  command: 'node server/index.js',
  url: `http://localhost:${port}`,
  reuseExistingServer: false,
  env: { NO_DOTENV: 'true', PORT: String(port), ...env },
});

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:8091', ...devices['Desktop Chrome'] },
  webServer: [
    { command: 'node tests/mock-email-provider.js', port: 8099, env: { PORT: '8099' }, reuseExistingServer: false },
    site(8091, {
      CONTACT_TO_EMAIL: 'inbox@rea.test',
      CONTACT_FROM_EMAIL: 'website@rea.test',
      RESEND_API_KEY: 'test-key',
      RESEND_API_URL: 'http://localhost:8099',
    }),
    site(8092, {}),
  ],
});
