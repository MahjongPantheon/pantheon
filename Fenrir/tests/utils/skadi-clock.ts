/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import type { Page } from '@playwright/test';

/** Install page.clock before navigation, then pause after assets have loaded. */
export async function pauseSkadiTime(page: Page) {
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
}

/** Jump a deadline without rendering every intermediate WebGL frame. */
export async function advanceSkadiTime(page: Page, milliseconds: number) {
  await page.clock.fastForward(milliseconds);
  // Rust receives the browser's monotonic and wall clocks through this frame.
  await page.evaluate(() => window.__skadiUi.frame());
}
