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

import type { Page } from '@playwright/test';

/** Exercise scrolling beyond the complete current set without adding production assets. */
export async function stickerOverflow(page: Page) {
  await page.route('**/Common/stickerCatalog.ts*', async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    await route.fulfill({
      response,
      body:
        source +
        `
stickerCatalog.push(...stickerCatalog.flatMap(sticker => Array.from({length:5}, (_, copy) => ({...sticker,id:'overflow-'+copy+'-'+sticker.id}))));
`,
    });
  });
}
