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

import { test } from './utils/addon-test';
import { authUi, chooseLogin, createReturningSkadiAccounts } from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import {
  OnlineAccount,
  OnlineCharacterCollection,
  OnlineTicketResult,
} from '../../Common/tsclients/proto/frey.pb';

for (const operation of ['buy', 'spend'] as const) {
  test(`ticket ${operation} keeps text in place with a corner spinner and blocks duplicate requests`, async ({
    page,
    request,
  }) => {
    const [person] = await createReturningSkadiAccounts(request, 1);
    const account = OnlineAccount.initialize({
      coins: 24000,
      silverTickets: 1,
      welcomeCompleted: true,
    });
    const collection = OnlineCharacterCollection.initialize({
      characters: [{ id: 'female1' }, { id: 'female2' }, { id: 'female3' }],
      selectedCharacterId: 'female1',
      ownedCharacterIds: ['female1', 'female2'],
      gems: 2,
      ticketOffers: [{ type: 'SILVER', price: 12000, successPercent: 15 }],
    });
    await page.route('**/common.Frey/GetOnlineAccount', (route) =>
      route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(OnlineAccount.encode(account)),
      })
    );
    await page.route('**/common.Frey/GetOnlineCharacters', (route) =>
      route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(OnlineCharacterCollection.encode(collection)),
      })
    );
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    await page.route(
      `**/common.Frey/${operation === 'buy' ? 'Buy' : 'Spend'}OnlineTicket`,
      async (route) => {
        calls++;
        await gate;
        if (operation === 'buy') {
          account.coins -= 12000;
          account.silverTickets++;
        } else {
          account.silverTickets--;
          collection.gems++;
        }
        await route.fulfill({
          contentType: 'application/protobuf',
          body: Buffer.from(
            OnlineTicketResult.encode(
              OnlineTicketResult.initialize({
                account,
                collection,
                awardedGems: operation === 'spend' ? 1 : 0,
              })
            )
          ),
        });
      }
    );
    try {
      await page.goto(process.env.SKADI_URL!);
      await chooseLogin(page);
      await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
      await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
      await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
      const ui = canvasUi(page);
      await ui.getByRole('button', { name: 'Silver tickets: 1', exact: true }).click();
      const action = ui.getByRole('button', {
        name: operation === 'buy' ? 'Buy silver ticket · 12,000 coins' : 'Fold ticket',
        exact: true,
      });
      const bounds = await action.boundingBox();
      const originalText = await action.textContent();
      const textLayout = async () =>
        (await action.getByRole('text').all()).map((control) => ({
          text: control.text,
          bounds: control.bounds,
        }));
      const originalLayout = await textLayout();
      expect(originalLayout.length).toBeGreaterThan(0);
      await action.click();
      await expect(action).toBeDisabled();
      await expect(action).toHaveText(originalText);
      expect(await textLayout()).toEqual(originalLayout);
      expect((await action.snapshot()).busy).toBe(true);
      expect(await action.boundingBox()).toEqual(bounds);
      const spinner = ui.getByRole('progressbar', { name: 'Loading…', exact: true });
      await expect(spinner).toHaveCount(1);
      const indicator = await spinner.boundingBox();
      expect(indicator.x).toBeGreaterThan(bounds.x + bounds.width * 0.75);
      expect(indicator.x + indicator.width).toBeLessThan(bounds.x + bounds.width);
      expect(indicator.y).toBeGreaterThan(bounds.y + bounds.height / 2);
      expect(indicator.y + indicator.height).toBeLessThan(bounds.y + bounds.height);
      expect(indicator.height).toBeLessThan(bounds.height / 3);
      expect((await ui.all()).some((control) => control.text === 'Loading…')).toBe(false);
      await page.screenshot({ path: test.info().outputPath('ticket-spinner.png') });
      await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      expect(calls).toBe(1);
      release();
      if (operation === 'buy') {
        await expect(action).toBeEnabled();
        expect((await action.snapshot()).busy).toBe(false);
        await expect(spinner).toHaveCount(0);
      } else
        await expect(
          ui.getByRole('heading', { name: 'A wishing crystal!', exact: true })
        ).toBeVisible();
    } finally {
      release();
    }
  });
}
