/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
if (process.env.RUN_IN_DOCKER) {
  dotenv.config({ path: '/env/.env.e2e' });
} else {
  dotenv.config({ path: '/env/.env.development' });
}
// Optional local credentials; exported environment variables take precedence.
dotenv.config({ path: '.env.e2e.local' });

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// require('dotenv').config();

// Parallelize isolated DOM/API journeys and lightweight menu fixtures. Keep an
// explicit allowlist: new rendering or shared-fixture suites start in the safe
// one-worker phase until their resource use has been checked. Concurrent table
// and particle simulations contend for Chromium's software GPU and can time out.
const parallelSpecs = [
  '**/abortive-draw-settings.spec.ts',
  '**/addon-rollout.spec.ts',
  '**/avatars.spec.ts',
  '**/chombo.spec.ts',
  '**/correct-seating.spec.ts',
  '**/event-copy.spec.ts',
  '**/event-validation.spec.ts',
  '**/events.spec.ts',
  '**/forseti-layout.spec.ts',
  '**/local-session.spec.ts',
  '**/nicknames.spec.ts',
  '**/open.spec.ts',
  '**/recovery.spec.ts',
  '**/referee-notes.spec.ts',
  '**/register.spec.ts',
  '**/registration-mappings.spec.ts',
  '**/sanma.spec.ts',
  '**/sigrun-pwa.spec.ts',
  '**/sigrun-ui.spec.ts',
  '**/tobi-settings.spec.ts',
  '**/tournament.spec.ts',
  '**/tyr-layout.spec.ts',
  '**/yaku-settings.spec.ts',
  '**/skadi-achievement-tiers.spec.ts',
  '**/skadi-bootstrap-loading.spec.ts',
  '**/skadi-button-press.spec.ts',
  '**/skadi-challenge-portraits.spec.ts',
  '**/skadi-character-layout.spec.ts',
  '**/skadi-character-scrollbar.spec.ts',
  '**/skadi-characters.spec.ts',
  '**/skadi-coins.spec.ts',
  '**/skadi-crossfade.spec.ts',
  '**/skadi-dev-client.spec.ts',
  '**/skadi-dora-i18n.spec.ts',
  '**/skadi-event-list.spec.ts',
  '**/skadi-friendly-copy.spec.ts',
  '**/skadi-friendly-states.spec.ts',
  '**/skadi-game-length.spec.ts',
  '**/skadi-gaming-profile.spec.ts',
  '**/skadi-header-transition.spec.ts',
  '**/skadi-help-animation.spec.ts',
  '**/skadi-image-clipping.spec.ts',
  '**/skadi-input-scroll.spec.ts',
  '**/skadi-loading-background-gate.spec.ts',
  '**/skadi-loading-buttons.spec.ts',
  '**/skadi-login-tabs.spec.ts',
  '**/skadi-mail-header.spec.ts',
  '**/skadi-message-retention.spec.ts',
  '**/skadi-outfit-funding.spec.ts',
  '**/skadi-outfits.spec.ts',
  '**/skadi-points.spec.ts',
  '**/skadi-popup-errors.spec.ts',
  '**/skadi-portrait-loading.spec.ts',
  '**/skadi-portrait-viewer.spec.ts',
  '**/skadi-profile-labels.spec.ts',
  '**/skadi-profile-place-labels.spec.ts',
  '**/skadi-pwa-install.spec.ts',
  '**/skadi-shop-entry.spec.ts',
  '**/skadi-shop-errors.spec.ts',
  '**/skadi-socket.spec.ts',
  '**/skadi-startup.spec.ts',
  '**/skadi-ui-kit.spec.ts',
  '**/skadi-watch-progress.spec.ts',
  '**/skadi-yaku-i18n.spec.ts',
];

// Scheduling does not change the browser or its existing screenshot baselines.
const chromiumSnapshots = '{testDir}/{testFilePath}-snapshots/{arg}-chromium-{platform}{ext}';

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* A failed attempt must keep CI red even if a retry passes. */
  failOnFlakyTests: !!process.env.CI,
  /* One diagnostic retry records a trace; flaky tests still fail the run. */
  retries: process.env.CI ? 1 : 0,
  /* Isolated browser contexts and uniquely named accounts/events share four workers. */
  workers: 4,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['list'],
    ['github'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    [
      'junit',
      {
        outputFile: './test-results/junit-report.xml',
        embedAnnotationsAsProperties: true,
      },
    ],
  ],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    // baseURL: 'http://127.0.0.1:3000',

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      testMatch: parallelSpecs,
      snapshotPathTemplate: chromiumSnapshots,
      // A teardown project also runs after failures; dependencies would skip it.
      teardown: 'chromium-isolated',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium-isolated',
      testIgnore: parallelSpecs,
      snapshotPathTemplate: chromiumSnapshots,
      fullyParallel: false,
      workers: 1,
      use: { ...devices['Desktop Chrome'] },
    },

    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },
    //
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://127.0.0.1:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});
