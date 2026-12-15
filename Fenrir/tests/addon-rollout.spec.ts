import { test, expect, type Page } from '@playwright/test';
import { createTestAccounts } from './utils/accounts';

async function deliverConfiguration(page: Page, enabled: boolean) {
  const url = new URL(`/runtime-env.js?rollout=${enabled}`, process.env.FORSETI_URL).href;
  await page.route(url, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `globalThis.__PANTHEON_ENV__ = {...globalThis.__PANTHEON_ENV__, VITE_ENABLE_PANTHEON_ADDON: '${enabled}'}; globalThis.dispatchEvent(new Event('pantheon:environment'));`,
    })
  );
  await page.addScriptTag({ url });
}

test('UI-006: optional online-game controls default off and follow late runtime configuration', async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const [account] = await createTestAccounts(request, 1);
  await page.goto(`${process.env.FORSETI_URL}/profile/login`);
  await page.getByTestId('forseti-login-email').fill(account.email);
  await page.getByTestId('forseti-login-password').fill(account.password);
  await page.getByTestId('forseti-login-submit').click();
  await expect(page.getByTestId('forseti-owned-events-page')).toBeVisible();

  await page.goto(`${process.env.FORSETI_URL}/profile/manage`);
  await expect(page.getByTestId('forseti-profile-manage-title')).toHaveValue(account.title);
  await expect(page.getByTestId('forseti-profile-manage-nickname')).toHaveCount(0);
  await page.goto(`${process.env.FORSETI_URL}/ownedEvents/new`);
  await expect(page.getByTestId('forseti-event-settings-save')).toBeEnabled();
  const gameType = page.getByTestId('forseti-event-settings-event-type-EVENT_TYPE_PANTHEON');
  const tournamentType = page.getByTestId(
    'forseti-event-settings-event-type-EVENT_TYPE_ONLINE_TOURNAMENT'
  );
  await expect(gameType).toHaveCount(0);
  await expect(tournamentType).toHaveCount(0);
  await expect(
    page.getByTestId('forseti-event-settings-event-type-EVENT_TYPE_LOCAL')
  ).toBeVisible();
  await expect(
    page.getByTestId('forseti-event-settings-event-type-EVENT_TYPE_ONLINE')
  ).toBeVisible();
  await expect(
    page.getByTestId('forseti-event-settings-event-type-EVENT_TYPE_TOURNAMENT')
  ).toBeVisible();

  const title = page.getByTestId('forseti-event-settings-basic-settings-event-title');
  await title.fill('TEST optional rollout draft');
  await deliverConfiguration(page, true);
  await expect(title).toHaveValue('TEST optional rollout draft');
  await expect(gameType).toBeVisible();
  await expect(tournamentType).toBeVisible();
  await gameType.check();
  await page.getByTestId('forseti-event-settings-tab-online').click();
  await expect(page.getByTestId('forseti-pantheon-turn-duration')).toBeVisible();
  await expect(page.getByTestId('forseti-pantheon-dora-highlights')).toBeVisible();

  await deliverConfiguration(page, false);
  await page.getByTestId('forseti-event-settings-tab-basic').click();
  await expect(gameType).toHaveCount(0);
  await expect(tournamentType).toHaveCount(0);
  await page.getByTestId('forseti-event-settings-event-type-EVENT_TYPE_LOCAL').check();
  await expect(page.getByTestId('forseti-event-settings-tab-ruleset')).toBeVisible();
});
