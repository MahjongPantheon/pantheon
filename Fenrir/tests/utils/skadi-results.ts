/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import type { Page } from '@playwright/test';
import { advanceSkadiTime } from './skadi-clock';

export async function finishWinnerAnimations(page: Page) {
  // Phase changes can start a new reveal clock on the frame after a large jump.
  // Step those phases until the actual winner content finishes preparing.
  for (let frame = 0; frame < 100; frame++) {
    const shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    if (
      shown.visible &&
      shown.winnerNameplate?.textWidth &&
      shown.yaku.rows.length &&
      shown.yaku.rows.every((alpha) => alpha === 1)
    )
      return;
    await advanceSkadiTime(page, 200);
  }
  throw new Error('Winner page did not finish rendering its name and yaku');
}
