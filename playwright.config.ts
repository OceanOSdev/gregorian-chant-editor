import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import {
  devOrigin,
  devPort,
  openGroupsBuildOrigin,
  openGroupsBuildPort,
  openGroupsDevOrigin,
  openGroupsDevPort,
  previewOrigin,
  previewPort,
} from './tests/e2e/helpers/origins.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
// The Playwright launcher: the repository's own vite.config.ts on 127.0.0.1
// with a strict port, plus a private dependency cache (dev) or output
// directory (preview) so these servers never share state with an owner's
// `npm run dev` or `dist/`.
const viteServer = 'node tests/e2e/support/vite-server.mjs --root .';
const previewOut = '.playwright/preview-dist';
// CN-5B-5 (CN-5B plan, section 2): the enabled domain exists only here, by
// the launcher's --open-groups substitution, on its own ports, cache and
// ignored output directory. Its specs live in tests/e2e/open-groups/ and run
// only in the *-open-groups projects; the ordinary projects never see them.
const openGroupsOut = '.playwright/open-groups-dist';
const openGroupsSpecs = 'open-groups/**';

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: '.playwright/test-results',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: '.playwright/report', open: 'never' }],
  ],
  use: {
    viewport: { width: 1440, height: 1100 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: openGroupsSpecs,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1100 },
      },
    },
    {
      name: 'firefox',
      testIgnore: openGroupsSpecs,
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 1440, height: 1100 },
      },
    },
    {
      name: 'chromium-open-groups',
      testMatch: openGroupsSpecs,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1100 },
      },
    },
    {
      name: 'firefox-open-groups',
      testMatch: openGroupsSpecs,
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 1440, height: 1100 },
      },
    },
  ],
  // Every server starts for every invocation. Specs choose their origin with
  // `test.use({ baseURL })`. reuseExistingServer is false so an unrelated
  // application already listening on either port fails the run instead of
  // being tested.
  webServer: [
    {
      name: 'dev fixture',
      command: `${viteServer} --mode dev --cache-dir .playwright/vite-cache --port ${devPort}`,
      cwd: root,
      url: `${devOrigin}/tests/e2e/fixtures/browser-fixture.html`,
      reuseExistingServer: false,
      timeout: 60_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      name: 'production preview',
      command: `${viteServer} --mode build --out-dir ${previewOut} && ${viteServer} --mode preview --out-dir ${previewOut} --port ${previewPort}`,
      cwd: root,
      url: `${previewOrigin}/`,
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      name: 'open-groups dev fixture',
      command: `${viteServer} --mode dev --open-groups --cache-dir .playwright/vite-cache-open-groups --port ${openGroupsDevPort}`,
      cwd: root,
      url: `${openGroupsDevOrigin}/tests/e2e/fixtures/open-groups-fixture.html`,
      reuseExistingServer: false,
      timeout: 60_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      name: 'open-groups optimized build',
      command: `${viteServer} --mode build --open-groups --out-dir ${openGroupsOut} && ${viteServer} --mode preview --out-dir ${openGroupsOut} --port ${openGroupsBuildPort}`,
      cwd: root,
      url: `${openGroupsBuildOrigin}/`,
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
  ],
});
