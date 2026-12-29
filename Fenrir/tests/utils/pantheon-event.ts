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

import { expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import type { Account } from './game-flow';

/** Configure and register an online event through the organizer's ordinary UI. */
export async function createPantheonEvent(
  page: Page,
  people: Account[],
  customization?: {
    startPoints: number;
    withAkadora: boolean;
    turnDuration: string;
    tonpuusen?: boolean;
    doraHighlights?: boolean;
    waitPopups?: boolean;
    delayedKanDora?: boolean;
  },
  tournament = false,
  freeParticipation = false
) {
  const administrator = people[0];
  const title = `TEST Pantheon ${randomUUID()}`;
  await page.goto(process.env.FORSETI_URL!);
  await page.getByTestId('forseti-login-email').fill(administrator.email);
  await page.getByTestId('forseti-login-password').fill(administrator.password);
  await page.getByTestId('forseti-login-submit').click();
  await page.getByTestId('forseti-menu-sidebar-create-event').click();
  await expect(page.getByTestId('forseti-event-settings-save')).toBeEnabled();
  await page.getByTestId('forseti-event-settings-basic-settings-event-title').fill(title);
  await page
    .getByTestId(
      'forseti-event-settings-event-type-' +
        (tournament ? 'EVENT_TYPE_ONLINE_TOURNAMENT' : 'EVENT_TYPE_PANTHEON')
    )
    .check();
  const timezone = page.getByTestId('forseti-event-settings-basic-settings-event-timezone');
  await timezone.fill('Europe/Moscow');
  await page.getByRole('option', { name: 'Europe/Moscow', exact: true }).click();
  await page.getByTestId('forseti-event-settings-tab-online').click();
  await expect(page.getByTestId('forseti-event-settings-tab-ruleset')).toHaveCount(0);
  await expect(page.getByTestId('forseti-event-settings-tab-yaku')).toHaveCount(0);
  await expect(page.getByTestId('forseti-pantheon-start-points')).toHaveValue('25000');
  await expect(page.getByTestId('forseti-pantheon-withAkadora')).toBeChecked();
  await expect(page.getByTestId('forseti-pantheon-dora-highlights')).toBeChecked();
  await expect(page.getByTestId('forseti-pantheon-wait-popups')).toBeChecked();
  await expect(page.getByTestId('forseti-pantheon-delayed-kan-dora')).not.toBeChecked();
  await expect(page.getByTestId('forseti-pantheon-withKuitan')).toBeChecked();
  await expect(page.getByTestId('forseti-pantheon-withKazoe')).toBeChecked();
  await expect(page.getByTestId('forseti-pantheon-withTobi')).not.toBeChecked();
  await expect(page.getByTestId('forseti-pantheon-withLeadingDealerGameOver')).not.toBeChecked();
  await expect(page.getByTestId('forseti-pantheon-turn-duration')).toHaveValue('20+5');
  if (freeParticipation) await page.getByTestId('forseti-pantheon-free-participation').check();
  if (customization) {
    await page
      .getByTestId('forseti-pantheon-tonpuusen')
      .setChecked(customization.tonpuusen ?? false);
    await page.getByTestId('forseti-pantheon-start-points').fill(String(customization.startPoints));
    await page.getByTestId('forseti-pantheon-withAkadora').setChecked(customization.withAkadora);
    await page
      .getByTestId('forseti-pantheon-dora-highlights')
      .setChecked(customization.doraHighlights ?? true);
    await page
      .getByTestId('forseti-pantheon-wait-popups')
      .setChecked(customization.waitPopups ?? true);
    await page
      .getByTestId('forseti-pantheon-delayed-kan-dora')
      .setChecked(customization.delayedKanDora ?? false);
    await page.getByTestId('forseti-pantheon-turn-duration').click();
    await page.getByRole('option', { name: customization.turnDuration, exact: true }).click();
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/pantheon-event-settings.png', fullPage: true });
  await page.getByTestId('forseti-event-settings-save').click();
  const row = page.getByTestId(/^forseti-owned-event-row-\d+$/).filter({ hasText: title });
  await expect(row).toBeVisible();
  const id = Number((await row.getAttribute('data-testid'))!.split('-').pop());
  await page.goto(`${process.env.FORSETI_URL}/ownedEvents/edit/${id}`);
  if (freeParticipation) {
    await page.getByTestId('forseti-event-settings-tab-online').click();
    await expect(page.getByTestId('forseti-pantheon-free-participation')).toBeChecked();
  }
  if (customization) {
    await page.getByTestId('forseti-event-settings-tab-online').click();
    await expect(page.getByTestId('forseti-pantheon-dora-highlights')).toBeChecked({
      checked: customization.doraHighlights ?? true,
    });
    await expect(page.getByTestId('forseti-pantheon-wait-popups')).toBeChecked({
      checked: customization.waitPopups ?? true,
    });
    await expect(page.getByTestId('forseti-pantheon-delayed-kan-dora')).toBeChecked({
      checked: customization.delayedKanDora ?? false,
    });
    await expect(page.getByTestId('forseti-pantheon-start-points')).toHaveValue(
      String(customization.startPoints)
    );
    await expect(page.getByTestId('forseti-pantheon-turn-duration')).toHaveValue(
      customization.turnDuration
    );
    const preview = await page.context().newPage();
    await preview.goto(`${process.env.SIGRUN_URL}/event/${id}/rules`);
    await expect(preview.getByLabel('Initial points', { exact: true })).toHaveValue(
      String(customization.startPoints)
    );
    await expect(preview.getByLabel('Turn duration', { exact: true })).toHaveValue(
      customization.turnDuration
    );
    await expect(preview.getByLabel('Delayed kan-dora reveal', { exact: true })).toBeChecked({
      checked: customization.delayedKanDora ?? false,
    });
    await expect(preview.getByTestId('sigrun-rules-tab-yaku')).toHaveCount(0);
    await preview.screenshot({ path: 'test-results/pantheon-rules-preview.png', fullPage: true });
    await preview.close();
  }
  await page.getByTestId('forseti-menu-sidebar-event-players').click();
  const playersPage = page.getByTestId('forseti-players-page');
  await expect(playersPage).toBeVisible();
  // The online configuration changes the selector's search function. Filling
  // before it arrives cancels the debounced query while retaining its text.
  await expect(playersPage.locator('.mantine-LoadingOverlay-root')).toBeHidden();
  for (const person of freeParticipation ? [] : people) {
    await page.getByTestId('forseti-players-add-selector').fill(`#${person.id}`);
    const option = page.getByRole('option').filter({ hasText: `[#${person.id},` });
    await expect(option).toContainText(person.title);
    await option.click();
    await expect(page.getByTestId(`forseti-players-row-${person.id}`)).toContainText(person.title);
  }
  return { id, title };
}
