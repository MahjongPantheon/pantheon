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

import {
  authUi,
  chooseLogin,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { test } from './utils/addon-test';
import { randomUUID } from 'node:crypto';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';
import {
  OnlineAccount,
  OnlineCharacterCollection,
  OnlineTicketRequest,
  OnlineTicketResult,
} from '../../Common/tsclients/proto/frey.pb';

withScreenshotsOnTestFail();
test.use({ actionTimeout: 15000 });

test('SKADI-094: character cards stay painted during selection and hover changes', async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const app = await request.get(process.env.SKADI_URL!);
  await expect(app).toBeOK();
  test.skip(!(await app.text()).includes('/@vite/client'), 'Requires development GUI inspection');
  await page.setViewportSize({ width: 1280, height: 768 });
  const [person] = await createTestAccounts(request, 1);
  // Resolve this dependency before loading the app so Vite cannot re-optimize
  // Babylon after the application has already created its engine singleton.
  const inspection = await page.request.get(
    new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).toString()
  );
  const engineStore = (await inspection.text()).match(/from ["']([^"']+)["']/)![1];
  let release!: () => void;
  const saving = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/common.Frey/{GetOnlineCharacters,SelectOnlineCharacter}', async (route) => {
    if (route.request().url().endsWith('/SelectOnlineCharacter')) await saving;
    const response = await route.fetch();
    const collection = OnlineCharacterCollection.decode(await response.body());
    // Keep a scrollable collection for the hover regression.
    collection.ownedCharacterIds = collection.characters.map((character) => character.id);
    await route.fulfill({
      response,
      body: Buffer.from(OnlineCharacterCollection.encode(collection)),
    });
  });
  await page.goto(process.env.SKADI_URL!);
  const ui = canvasUi(page);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await ui.getByRole('button', { name: 'My team', exact: true }).click();
  await interfaceScreen(page, 'characters');
  const paintedCards = () =>
    page.evaluate(async (path) => {
      type Measure = { left: number; top: number; width: number; height: number };
      type GuiControl = { name: string; transformedMeasure: Measure };
      type Texture = {
        name: string;
        getControlByName(name: string): GuiControl & { verticalBar: { value: number } };
        getDescendants(): GuiControl[];
        getContext(): CanvasRenderingContext2D;
      };
      const { EngineStore } = await import(path);
      const texture: Texture = EngineStore.LastCreatedScene.textures.find(
        (entry: Texture) => entry.name === 'skadi_application_ui'
      );
      const viewer = texture.getControlByName('character-list');
      const viewport = viewer.transformedMeasure;
      const box = texture.getControlByName('select-female3').transformedMeasure;
      return {
        scroll: viewer.verticalBar.value,
        // This unrelated checkbox should keep its fill while another choice is saving.
        checkbox: Array.from(
          texture
            .getContext()
            .getImageData(box.left + box.width / 2, box.top + box.height / 2, 1, 1).data
        ),
        cards: texture
          .getDescendants()
          .filter((control) => /^view-[^-]+$/.test(control.name))
          .filter(
            ({ transformedMeasure: bounds }) =>
              bounds.top >= viewport.top + 4 &&
              bounds.top + bounds.height <= viewport.top + viewport.height - 4
          )
          .map(({ name, transformedMeasure: bounds }) => ({
            name,
            // Sample a stable point outside the selection tick. Some portraits reach
            // the card edge, so compare each card with its own pre-hover pixels.
            pixel: Array.from(
              texture
                .getContext()
                .getImageData(
                  Math.floor(bounds.left + 3),
                  Math.floor(bounds.top + bounds.height / 2),
                  1,
                  1
                ).data
            ),
          })),
      };
    }, engineStore);
  const initial = await paintedCards();
  await clickInterface(page, 'select-female2');
  try {
    await expect.poll(() => page.evaluate(() => window.__skadiUi.state().pending)).toBe(true);
    await page.evaluate(() => window.__skadiUi.frame());
    expect((await paintedCards()).checkbox).toEqual(initial.checkbox);
    expect(
      (await ui.all())
        .filter((item) => item.name.startsWith('select-') && item.pressed)
        .map((item) => item.name)
    ).toEqual(['select-female2']);
  } finally {
    release();
  }
  await expect.poll(() => page.evaluate(() => window.__skadiUi.state().selected)).toBe('female2');
  expect((await paintedCards()).checkbox).toEqual(initial.checkbox);
  await clickInterface(page, 'view-female1');
  await expect
    .poll(() => page.evaluate(() => window.__skadiUi.state()))
    .toMatchObject({
      viewed: 'female1',
      selected: 'female2',
      pending: false,
    });
  await clickInterface(page, 'view-female1');
  await expect.poll(() => page.evaluate(() => window.__skadiUi.state().selected)).toBe('female1');
  for (const scroll of [0.5, 1]) {
    await page.mouse.move(700, 150);
    await page.evaluate((value) => window.__skadiUi.scroll('character-list', value), scroll);
    await page.evaluate(() => window.__skadiUi.frame());
    await expect.poll(async () => (await paintedCards()).scroll).toBe(scroll);
    const cards = (await ui.all()).filter(
      (control) => /^view-[^-]+$/.test(control.name) && control.inViewport
    );
    expect(cards.length).toBeGreaterThan(3);
    const baseline = new Map((await paintedCards()).cards.map((card) => [card.name, card.pixel]));
    for (const card of cards) {
      await page.mouse.move(
        card.bounds.x + card.bounds.width / 2,
        card.bounds.y + card.bounds.height / 2
      );
      await page.evaluate(() => window.__skadiUi.frame());
      const painted = await paintedCards();
      expect(painted.cards.length).toBeGreaterThan(3);
      for (const entry of painted.cards)
        for (const [channel, expected] of baseline.get(entry.name)!.entries())
          expect(
            Math.abs(entry.pixel[channel] - expected),
            `${entry.name} after hovering ${card.name}: ${entry.pixel}`
          ).toBeLessThan(25);
    }
    await page.screenshot({ path: test.info().outputPath(`character-hover-${scroll}.png`) });
  }
});

test('SKADI-058: buys and spends real tickets, persists selection and restores counters after reload', async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1100, height: 800 });
  const people = await createTestAccounts(request, 4);
  const [person] = people;
  const frey = `${process.env.FREY_URL}/v2/common.Frey/`;
  const authResponse = await request.post(`${frey}Authorize`, {
    data: { email: person.email, password: person.password },
  });
  await expect(authResponse).toBeOK();
  const auth = await authResponse.json();
  const headers = { 'X-Current-Person-Id': String(person.id), 'X-Auth-Token': auth.authToken };
  const collectionResponse = await request.post(`${frey}GetOnlineCharacters`, {
    data: {},
    headers,
  });
  await expect(collectionResponse).toBeOK();
  const catalog: OnlineCharacterCollection = await collectionResponse.json();
  expect(catalog.ownedCharacterIds).toEqual(['female1', 'female2']);
  expect(catalog.selectedCharacterId).toBe('female1');
  expect(catalog.characters.slice(0, 2)).toEqual([{ id: 'female1' }, { id: 'female2' }]);
  const firstName = 'Haruka Saeki';
  const secondName = 'Midori Hayase';
  // Earn coins through the real trusted settlement contract, without adding a funding API.
  expect(
    process.env.INTERNAL_QUERY_SECRET,
    'Configure the shared development internal secret'
  ).toBeTruthy();
  for (let session = 0; session < 6; session++) {
    const settled = await request.post(`${frey}RecordOnlineSession`, {
      headers: { 'X-Internal-Query-Secret': process.env.INTERNAL_QUERY_SECRET! },
      data: {
        matchId: `character-test-${randomUUID()}`,
        lobbyId: 0,
        players: people.map((player, index) => ({
          personId: player.id,
          startingScore: 25000,
          finalScore: [125000, -5000, -10000, -10000][index],
        })),
      },
    });
    await expect(settled).toBeOK();
  }
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Silver tickets: 3', exact: true })
  ).toBeVisible();
  await canvasUi(page).getByRole('button', { name: 'My team', exact: true }).click();
  const characters = canvasUi(page).getByRole('dialog', {
    name: 'Your team',
    exact: true,
  });
  const checkPersistedSelection = async () => {
    await canvasUi(page).getByRole('button', { name: 'My team', exact: true }).click();
    await expect(
      characters.getByRole('button', { name: `Play as ${secondName}`, exact: true })
    ).toHaveAttribute('aria-pressed', 'true');
    await characters.getByRole('button', { name: 'Back', exact: true }).click();
  };
  await expect(characters.getByRole('button', { name: /^View (?!outfit$)/ })).toHaveCount(
    catalog.ownedCharacterIds.length
  );
  await expect(characters.getByText('charbot', { exact: true })).toHaveCount(0);
  await expect(characters.getByRole('button', { name: /^Play as /, pressed: true })).toHaveCount(1);
  await characters.getByRole('button', { name: `Play as ${secondName}`, exact: true }).click();
  await expect(
    characters.getByRole('button', { name: `Play as ${secondName}`, exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(characters.getByRole('button', { name: /^Play as /, pressed: true })).toHaveCount(1);
  await expect(characters.getByRole('heading', { name: secondName, exact: true })).toBeVisible();
  // Browsing another card does not change selection. Clicking the selected tick previews it again.
  await characters.getByRole('button', { name: `View ${firstName}`, exact: true }).click();
  await expect(characters.getByRole('heading', { name: firstName, exact: true })).toBeVisible();
  await expect(
    characters.getByRole('button', { name: `Play as ${secondName}`, exact: true })
  ).toHaveAttribute('aria-pressed', 'true');
  await characters.getByRole('button', { name: `Play as ${secondName}`, exact: true }).click();
  await expect(characters.getByRole('heading', { name: secondName, exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('character-collection.png') });
  await characters.getByRole('button', { name: 'Back', exact: true }).click();
  await page.reload();
  await checkPersistedSelection();
  await canvasUi(page).getByRole('button', { name: 'Gold tickets: 0', exact: true }).click();
  const golden = canvasUi(page).getByRole('dialog', {
    name: 'Gold lucky ticket',
    exact: true,
  });
  await expect(golden.getByRole('button', { name: 'Back', exact: true })).toBeInViewport();
  await expect(
    golden.getByText(/You can fold the ticket and whisper a magic phrase/)
  ).toBeVisible();
  await expect(golden.getByRole('button', { name: 'Fold ticket', exact: true })).toBeDisabled();
  await golden.getByRole('button', { name: 'Buy gold ticket · 18,000 coins', exact: true }).click();
  await expect(golden.getByRole('text', { name: 'Gold tickets: 1', exact: true })).toHaveText('1');
  await expect(golden.getByRole('status')).toHaveCount(0);
  await golden.getByRole('button', { name: 'Back', exact: true }).click();
  await canvasUi(page).getByRole('button', { name: 'Silver tickets: 3', exact: true }).click();
  const silver = canvasUi(page).getByRole('dialog', {
    name: 'Silver lucky ticket',
    exact: true,
  });
  await expect(
    silver.getByText(/You can fold the ticket and whisper a magic phrase/)
  ).toBeVisible();
  await silver
    .getByRole('button', { name: 'Buy silver ticket · 12,000 coins', exact: true })
    .click();
  await expect(silver.getByRole('status')).toHaveCount(0);
  await expect(silver.getByRole('button', { name: 'Fold ticket', exact: true })).toBeEnabled();
  await silver.getByRole('button', { name: 'Fold ticket', exact: true }).click();
  const reward = canvasUi(page).getByRole('dialog', {
    name: 'Invitation at Little Sparrow',
    exact: true,
  });
  await expect(reward).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('silver-ticket-result.png') });
  const decline = reward.getByRole('button', { name: 'Decline', exact: true });
  if (await decline.isVisible()) {
    await expect(reward.getByRole('heading')).toHaveText('New acquaintance!');
    await decline.click();
    await reward.getByRole('button', { name: 'Go back', exact: true }).click();
    await expect(reward.getByRole('heading')).toHaveText('Wishing crystals');
    await reward.getByRole('button', { name: 'Go back', exact: true }).click();
    await canvasUi(page).getByRole('button', { name: 'Silver tickets: 3', exact: true }).click();
  } else {
    await expect(reward.getByRole('heading')).toHaveText('A wishing crystal!');
    await reward.getByRole('button', { name: 'Go back', exact: true }).click();
    await expect(silver.getByRole('status')).toHaveCount(0);
  }
  await expect(silver.getByRole('text', { name: 'Silver tickets: 3', exact: true })).toHaveText(
    '3'
  );
  await silver.getByRole('button', { name: 'Back', exact: true }).click();
  await page.reload();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Silver tickets: 3', exact: true })
  ).toBeVisible();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Gold tickets: 1', exact: true })
  ).toBeVisible();
  await checkPersistedSelection();
  const balance = await request.post(`${frey}GetOnlineAccount`, { data: {}, headers });
  await expect(balance).toBeOK();
  expect(OnlineAccount.initialize(await balance.json())).toMatchObject({
    coins: 6000,
    silverTickets: 3,
    goldTickets: 1,
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await canvasUi(page).getByRole('button', { name: 'Gold tickets: 1', exact: true }).click();
  await expect(
    golden.getByRole('button', { name: 'Buy gold ticket · 18,000 coins', exact: true })
  ).toBeDisabled();
  await expect(golden.getByRole('button', { name: 'Fold ticket', exact: true })).toBeEnabled();
  await golden.getByRole('button', { name: 'Fold ticket', exact: true }).scrollIntoViewIfNeeded();
  await expect(golden.getByRole('button', { name: 'Fold ticket', exact: true })).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('gold-ticket-small-landscape.png') });
});

test('a full team converts a ticket into two wishing crystals without offering a match', async ({
  page,
  request,
}) => {
  const app = await request.get(process.env.SKADI_URL!);
  test.skip(!(await app.text()).includes('/@vite/client'), 'Requires the full-team preview');
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=gold&portrait=female1', process.env.SKADI_URL).href
  );
  const ui = canvasUi(page);
  const ticket = ui.getByRole('dialog', { name: 'Gold lucky ticket', exact: true });
  await expect(
    ticket.getByText(/You can fold the ticket and whisper a magic phrase/)
  ).toBeVisible();
  await expect(ticket.getByText(/chance/)).toHaveCount(0);
  await ticket.getByRole('button', { name: 'Use ticket · +2 crystals', exact: true }).click();
  const reward = ui.getByRole('dialog', { name: 'Invitation at Little Sparrow', exact: true });
  await expect(reward.getByRole('heading')).toHaveText('Wishing crystals');
  await expect(reward.getByRole('status')).toHaveText('2');
  await expect(reward.getByRole('button', { name: 'Play challenge' })).toHaveCount(0);
  await reward.getByRole('button', { name: 'Go back', exact: true }).click();
  await expect(ticket.getByRole('text', { name: 'Gold tickets: 0', exact: true })).toHaveText('0');
  await expect(ticket.getByRole('status')).toHaveCount(0);
  await expect(
    ticket.getByRole('button', { name: 'Use ticket · +2 crystals', exact: true })
  ).toBeDisabled();
});

test('SKADI-059: ticket success, failure and a lost response recover without a second draw', async ({
  page,
  request,
}) => {
  const [person] = await createTestAccounts(request, 1);
  let account = OnlineAccount.initialize({
    coins: 3000,
    silverTickets: 2,
    goldTickets: 1,
    welcomeCompleted: true,
  });
  let collection = OnlineCharacterCollection.initialize();
  const authResponse = await request.post(`${process.env.FREY_URL}/v2/common.Frey/Authorize`, {
    data: { email: person.email, password: person.password },
  });
  await expect(authResponse).toBeOK();
  const auth = await authResponse.json();
  const catalog = await request.post(`${process.env.FREY_URL}/v2/common.Frey/GetOnlineCharacters`, {
    data: {},
    headers: { 'X-Current-Person-Id': String(person.id), 'X-Auth-Token': auth.authToken },
  });
  collection = await catalog.json();
  account = { ...account, rating: { personId: person.id, rank: 'NOVICE', rating: 0 } };
  const replyAccount = () => ({
    contentType: 'application/protobuf',
    body: Buffer.from(OnlineAccount.encode(account)),
  });
  const replyCollection = () => ({
    contentType: 'application/protobuf',
    body: Buffer.from(OnlineCharacterCollection.encode(collection)),
  });
  await page.route('**/common.Frey/GetOnlineAccount', (route) => route.fulfill(replyAccount()));
  await page.route('**/common.Frey/GetOnlineCharacters', (route) =>
    route.fulfill(replyCollection())
  );
  let requests = 0;
  let requestId = '';
  await page.route('**/common.Frey/SpendOnlineTicket', async (route) => {
    const payload = OnlineTicketRequest.decode(route.request().postDataBuffer()!);
    requests++;
    if (requests <= 9) {
      if (requests === 1) {
        requestId = payload.requestId;
        account = { ...account, silverTickets: 1 };
        collection = { ...collection, gems: 1 };
      } else expect(payload.requestId).toBe(requestId);
      await route.abort('failed'); // Transaction completed, but its acknowledgement was lost.
      return;
    }
    if (requests === 10) expect(payload.requestId).toBe(requestId);
    if (requests === 11) {
      account = { ...account, silverTickets: 0 };
      collection = {
        ...collection,
        ownedCharacterIds: [...collection.ownedCharacterIds, 'female3'],
      };
    }
    const result = OnlineTicketResult.initialize({
      account,
      collection,
      acquiredCharacterId: requests === 11 ? 'female3' : undefined,
      awardedGems: requests === 11 ? 0 : 1,
    });
    await route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(OnlineTicketResult.encode(result)),
    });
  });
  await page.clock.install();
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await canvasUi(page).getByRole('button', { name: 'Silver tickets: 2', exact: true }).click();
  const dialog = canvasUi(page).getByRole('dialog', {
    name: 'Silver lucky ticket',
    exact: true,
  });
  await pauseSkadiTime(page);
  await dialog.getByRole('button', { name: 'Fold ticket', exact: true }).click();
  await expect
    .poll(
      async () => {
        // Exercise all eight backoff deadlines without spending 12.75 real seconds.
        await advanceSkadiTime(page, 6400);
        return dialog.getByRole('alert').textContent();
      },
      { timeout: 20_000 }
    )
    .toContain('Retry to recover');
  expect(requests).toBe(9);
  await page.clock.resume();
  await page.reload();
  await canvasUi(page).getByRole('button', { name: 'Recover ticket result', exact: true }).click();
  const reward = canvasUi(page).getByRole('dialog', {
    name: 'Invitation at Little Sparrow',
    exact: true,
  });
  await expect(reward.getByRole('heading')).toHaveText('A wishing crystal!');
  await expect(reward.getByRole('status')).toHaveText('1');
  await expect
    .poll(async () => (await interfaceControls(page)).find((c) => c.name === 'reward-art')?.alpha)
    .toBe(1);
  await page.screenshot({ path: test.info().outputPath('gem-reveal.png') });
  await reward.getByRole('button', { name: 'Go back', exact: true }).click();
  await expect(dialog.getByRole('text', { name: 'Silver tickets: 1', exact: true })).toHaveText(
    '1'
  );
  await expect(dialog.getByRole('status')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Fold ticket', exact: true }).click();
  await expect(reward.getByRole('heading')).toHaveText('A new teammate!');
  await expect
    .poll(async () => (await interfaceControls(page)).find((c) => c.name === 'reward-art')?.source)
    .toContain('female3.avif');
  await expect
    .poll(async () => (await interfaceControls(page)).find((c) => c.name === 'reward-art')?.alpha)
    .toBe(1);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(reward.getByRole('button', { name: 'Go back', exact: true })).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('character-reveal-small-landscape.png') });
  await reward.getByRole('button', { name: 'Go back', exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('joined your team!');
  await dialog.getByRole('button', { name: 'Meet your teammate', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('dialog', { name: 'Your team', exact: true })
  ).toBeVisible();
  await expect(
    canvasUi(page).getByRole('button', {
      name: 'Play as Hiyori Umezawa',
      exact: true,
    })
  ).toBeEnabled();
  expect(requests).toBe(11);
});

test('SKADI-060: character portraits retain framing, animation and local biographies', async ({
  page,
  request,
}, info) => {
  test.setTimeout(90000);
  const app = await request.get(process.env.SKADI_URL!);
  await expect(app).toBeOK();
  test.skip(!(await app.text()).includes('/@vite/client'), 'Requires development GUI inspection');
  await page.setViewportSize({ width: 1100, height: 800 });
  const [person] = await createTestAccounts(request, 1);
  const authorization = await request.post(process.env.FREY_URL + '/v2/common.Frey/Authorize', {
    data: { email: person.email, password: person.password },
  });
  await expect(authorization).toBeOK();
  const auth = await authorization.json();
  const response = await request.post(
    process.env.FREY_URL + '/v2/common.Frey/GetOnlineCharacters',
    {
      data: {},
      headers: { 'X-Current-Person-Id': String(person.id), 'X-Auth-Token': auth.authToken },
    }
  );
  await expect(response).toBeOK();
  const collection: OnlineCharacterCollection = await response.json();
  // Inspect every catalog portrait with an account that owns the full collection.
  collection.ownedCharacterIds = collection.characters.map((character) => character.id);
  await page.route('**/common.Frey/GetOnlineCharacters', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(OnlineCharacterCollection.encode(collection)),
    })
  );
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await canvasUi(page).getByRole('button', { name: 'My team', exact: true }).click();
  await interfaceScreen(page, 'characters');
  const dialog = canvasUi(page).getByRole('dialog', { name: 'Your team', exact: true });
  await expect(dialog.getByRole('button', { name: /^View (?!outfit$)/ })).toHaveCount(18);
  await expect(dialog.getByRole('button', { name: /^Play as /, pressed: true })).toHaveCount(1);
  const portrait = async () =>
    (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')!;
  const checkFraming = async (id: string) => {
    await expect.poll(async () => (await portrait()).source).toContain(id + '.avif');
    await expect.poll(async () => (await portrait()).alpha).toBe(1);
    const control = await portrait();
    const viewport = (await page.locator('.applicationCanvas').boundingBox())!;
    const head = control.bounds.width / control.metadata!.widthPerHead!;
    expect(
      Math.abs(
        control.bounds.x +
          head * control.metadata!.headCenter! -
          (viewport.x + viewport.width * 0.75)
      )
    ).toBeLessThan(2);
    expect(Math.abs(head - viewport.height * 0.19 * 1.25)).toBeLessThan(2);
    const headTop = await page.evaluate(async (character) => {
      const path = '/app/gui/overlay/characters/portraitFraming.ts';
      const { characterFraming } = await import(path);
      return characterFraming(character).headTop ?? 0;
    }, id);
    expect(
      Math.abs(
        control.bounds.y +
          (headTop * control.bounds.width) / control.naturalWidth! -
          viewport.y -
          viewport.height * 0.1
      )
    ).toBeLessThan(2);
    expect(
      Math.abs(
        control.bounds.width -
          (control.bounds.height * control.naturalWidth!) / control.naturalHeight!
      )
    ).toBeLessThan(2);
    expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(
      false
    );
  };
  await checkFraming('female1');
  await page.screenshot({ path: info.outputPath('character-biography-desktop.png') });
  await clickInterface(page, 'view-female3');
  await expect(dialog.getByText('Hiyori Umezawa', { exact: true })).toBeVisible();
  const history = dialog.getByRole('textbox', { name: 'Character story', exact: true });
  await expect(history).toHaveValue(/^Hiyori’s cat ears/);
  const original = (await history.snapshot()).value!;
  await history.focus();
  await page.keyboard.press('ControlOrMeta+Home');
  await page.keyboard.down('Shift');
  for (let index = 0; index < 4; index++) await page.keyboard.press('ArrowRight');
  await page.keyboard.up('Shift');
  await page.evaluate(() => {
    window.addEventListener(
      'copy',
      (event) => {
        document.documentElement.dataset.copiedBiography =
          event.clipboardData?.getData('text/plain') ?? '';
      },
      { once: true }
    );
  });
  await page.keyboard.press('ControlOrMeta+c');
  await expect(page.locator('html')).toHaveAttribute('data-copied-biography', original.slice(0, 4));
  await page.keyboard.press('Backspace');
  await expect(history).toHaveValue(original);

  await expect(
    dialog.getByRole('button', { name: 'Play as Hiyori Umezawa', exact: true })
  ).toBeEnabled();
  expect((await portrait()).metadata?.duration).toBe(400);
  const stories = new Set<string>();
  const names = new Set<string>();
  for (const [index, character] of collection.characters.entries()) {
    await page.evaluate((value) => window.__skadiUi.scroll('character-list', value), index / 17);
    await page.evaluate(() => window.__skadiUi.frame());
    await clickInterface(page, 'view-' + character.id);
    const name = (await dialog.getByRole('heading').snapshot()).label;
    expect(name).not.toBe(character.id);
    const story = (await history.snapshot()).value!;
    expect(story).toContain(name.split(' ')[0]);
    expect(story.length).toBeGreaterThan(120);
    expect(story.length).toBeLessThan(450);
    names.add(name);
    stories.add(story);
    await checkFraming(character.id);
  }
  expect(names.size).toBe(18);
  expect(stories.size).toBe(18);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => window.__skadiUi.frame());
  await checkFraming('male4');
  const controls = await interfaceControls(page);
  const list = controls.find((control) => control.name === 'character-list')!.bounds;
  const back = controls.find((control) => control.name === 'menu-back')!.bounds;
  const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
  expect(Math.abs(list.y - back.y - back.height - (16 * canvas.width) / 1280)).toBeLessThanOrEqual(
    2
  );
  await page.screenshot({ path: info.outputPath('character-biography-small-landscape.png') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'home');
  await page.setViewportSize({ width: 390, height: 844 });
  await interfaceScreen(page, 'home');
  await expect(
    canvasUi(page).getByRole('dialog', { name: 'Landscape orientation required' })
  ).toHaveCount(0);
});
