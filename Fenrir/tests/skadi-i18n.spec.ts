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

import { authUi, chooseLogin } from './utils/skadi-auth';
import { test } from './utils/addon-test';
import { readFileSync } from 'node:fs';
import { canvasUi, expect } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 1280, height: 768 } });

test('the login language popup updates Forseti, blocks the form and keeps the selected language after reload', async ({
  page,
  context,
}, info) => {
  await context.addCookies([
    { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
  ]);
  await page.goto(process.env.SKADI_URL!);
  const ui = canvasUi(page);
  await chooseLogin(page);
  const email = authUi(page).getByLabel('Email', { exact: true });
  await expect(email).toBeVisible({ timeout: 30_000 });
  await email.fill('visitor@example.com');
  const language = ui.getByRole('button', { name: 'Language', exact: true });
  await expect(language).toBeVisible();
  const bounds = await language.boundingBox();
  expect(bounds.x).toBeGreaterThan(1000);
  expect(bounds.y).toBeLessThan(30);
  await expect(ui.getByRole('button', { name: 'Settings', exact: true })).toBeHidden();
  await language.click();
  await expect(ui.getByRole('dialog', { name: 'Language', exact: true })).toBeVisible();
  await expect(ui.getByRole('radio')).toHaveCount(8);
  await expect(email).toBeHidden();
  await page.screenshot({ path: info.outputPath('login-language-popup.png') });
  await ui.getByRole('radio', { name: 'Русский', exact: true }).click();
  await expect(ui.getByRole('dialog')).toHaveCount(0);
  await expect(authUi(page).getByLabel('Пароль', { exact: true })).toBeVisible();
  await expect(email).toHaveValue('visitor@example.com');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  expect(
    (await context.cookies(process.env.SKADI_URL)).find((cookie) => cookie.name === 'lng')?.value
  ).toBe('ru');
  await page.reload();
  await chooseLogin(page);
  await expect(authUi(page).getByLabel('Пароль', { exact: true })).toBeVisible({ timeout: 30_000 });
  await ui.getByRole('button', { name: 'Язык', exact: true }).click();
  await expect(ui.getByRole('radio', { name: 'Русский', exact: true })).toHaveAttribute(
    'aria-checked',
    'true'
  );
  // Keyboard selection stays in the popup until confirmed or dismissed.
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(ui.getByRole('dialog', { name: 'Sprache', exact: true })).toBeVisible();
  await expect(ui.getByRole('radio', { name: 'Deutsch', exact: true })).toHaveAttribute(
    'aria-checked',
    'true'
  );
  await page.keyboard.press('Escape');
  await expect(ui.getByRole('dialog')).toHaveCount(0);
  await expect(authUi(page).getByLabel('Passwort', { exact: true })).toBeVisible();
  await ui.getByRole('button', { name: 'Sprache', exact: true }).click();
  await ui.getByRole('radio', { name: 'English', exact: true }).click();
  await expect(authUi(page).getByLabel('Password', { exact: true })).toBeVisible();
});

test('Skadi lobby language cards update the canvas and share preferences with Sigrun', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await context.addCookies([
    { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
  ]);
  await page.goto(process.env.SKADI_URL!);
  const ui = canvasUi(page);
  const guest = authUi(page).getByRole('radio', {
    name: "I'd like to play anonymously",
    exact: true,
  });
  await expect(guest).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Settings', exact: true })).toBeHidden();
  await chooseLogin(page, 'guest');
  const message = ui.getByLabel('Message', { exact: true });
  await expect(message).toHaveCount(0);
  const canvas = await page.locator('.applicationCanvas').elementHandle();
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  const radios = async () =>
    (await ui.getByRole('radio').all()).filter((choice) => choice.groups?.includes('language'));
  await expect.poll(async () => (await radios()).length).toBe(8);
  const choices = await radios();
  expect(new Set(choices.map((choice) => choice.bounds.y)).size).toBe(1);
  const controls = await ui.all();
  const codes = ['EN', 'RU', 'DE', 'KO', 'JP', 'CN', 'EMA', 'BE'];
  for (const [index, choice] of choices.entries()) {
    expect(choice.visible && choice.inViewport).toBe(true);
    expect(choice.bounds.width / choice.bounds.height).toBeCloseTo(16 / 9, 1);
    const id = codes[index].toLowerCase();
    const flag = controls.find((control) => control.name === 'language-image-' + id)!;
    const caption = controls.find((control) => control.name === 'language-name-' + id)!;
    const border = choice.pressed ? 3 : 1;
    expect(choice.bounds.width - flag.bounds.width).toBe(2 * border);
    expect(choice.bounds.height - flag.bounds.height).toBe(2 * border);
    expect(caption.text).toBe(codes[index]);
    expect(caption.bounds.y).toBeGreaterThan(choice.bounds.y + choice.bounds.height);
  }
  expect(choices.filter((choice) => choice.pressed).map((choice) => choice.label)).toEqual([
    'English',
  ]);
  // Tile backs are purchased in the shop rather than selected in Settings.
  expect(
    (await ui.getByRole('checkbox').all()).filter(
      (choice) => choice.name.startsWith('select-') && choice.visible
    ).length
  ).toBe(0);
  const flags = await page.evaluate(async (path) => {
    const { imageSources } = await import(path);
    const sources = Object.values(imageSources).filter((source) =>
      String(source).includes('/flags/')
    ) as string[];
    return Promise.all(
      sources.map(async (source) => {
        const image = new Image();
        image.src = source;
        await image.decode();
        const buffer = document.createElement('canvas');
        buffer.width = image.naturalWidth;
        buffer.height = image.naturalHeight;
        const drawing = buffer.getContext('2d')!;
        drawing.drawImage(image, 0, 0);
        const pixels = drawing.getImageData(0, 0, buffer.width, buffer.height).data;
        let opaque = 0;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 128) opaque++;
        return { source, width: image.naturalWidth, height: image.naturalHeight, opaque };
      })
    );
  }, '/app/gui/helpers/graphicsSources.ts');
  expect(flags).toHaveLength(8);
  expect(
    flags.every((flag) => flag.width === 192 && flag.height === 192 && flag.opaque > 18000)
  ).toBe(true);
  await page.screenshot({ path: info.outputPath('skadi-settings-en.png') });
  for (const [language, title, code] of [
    ['Русский', 'Настройки игры', 'ru'],
    ['Deutsch', 'Spieleinstellungen', 'de'],
    ['한국어', '게임 설정', 'ko'],
    ['日本語', 'ゲーム設定', 'ja'],
    ['中文', '游戏设置', 'zh-CN'],
    ['EMA', 'Game settings', 'en-150'],
    ['Беларуская', 'Налады гульні', 'be'],
  ]) {
    await ui.getByRole('radio', { name: language, exact: true }).click();
    await expect(ui.getByText(title, { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    expect(
      (await radios()).filter((choice) => choice.pressed).map((choice) => choice.label)
    ).toEqual([language]);
  }
  await page.screenshot({ path: info.outputPath('skadi-language-settings.png') });
  await ui.getByRole('radio', { name: 'Русский', exact: true }).click();
  const other = await context.newPage();
  await other.setViewportSize({ width: 1440, height: 1000 });
  await other.goto(process.env.SIGRUN_URL!);
  await expect(other).not.toHaveTitle(/Event list/);
  await other.getByTestId('sigrun-menu-sidebar-language').click();
  await other.getByTestId('sigrun-menu-sidebar-language-en').click();
  await expect(other).toHaveTitle(/Event list.*Sigrun/);
  await page.bringToFront();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(ui.getByText('Game settings', { exact: true })).toBeVisible();
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await expect(message).toHaveCount(0);
  expect(
    await page
      .locator('.applicationCanvas')
      .evaluate((element, original) => element === original, canvas)
  ).toBe(true);
  expect(
    (await context.cookies(process.env.SKADI_URL)).find((cookie) => cookie.name === 'lng')?.value
  ).toBe('en');
  await page.reload();
  await expect(message).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Little Sparrow shows localized lucky tickets and character stories', async ({
  context,
  page,
  request,
}) => {
  test.setTimeout(90000);
  const app = await request.get(process.env.SKADI_URL!);
  test.skip(
    !(await app.text()).includes('/@vite/client'),
    'Requires the development screen preview'
  );
  const ui = canvasUi(page);
  for (const [
    language,
    ticket,
    action,
    starter,
    story,
    opening,
    viewMidori,
    midoriStory,
    speech,
    challengeTitle,
  ] of [
    [
      'ru',
      'Серебряный счастливый билет',
      'Сложить билет',
      'Харука Саэки',
      'История персонажа',
      'Харука разливает чай в «Воробушке»',
      'Просмотреть Мидори Хаясэ',
      'Мидори позвала вас с собой развозить заказы',
      'Я заварила свой лучший чай. Посмотрим, кто из нас забудет его выпить.',
      'Новое знакомство!',
    ],
    [
      'be',
      'Сярэбраны шчаслівы білет',
      'Скласці білет',
      'Харука Саэкі',
      'Гісторыя персанажа',
      'Харука разлівае гарбату ў «Верабейцы»',
      'Прагледзець Мідоры Хаясэ',
      'Мідоры паклікала вас з сабою развозіць замовы',
      'Я заварыла найлепшую гарбату. Паглядзім, хто з нас забудзецца яе выпіць.',
      'Новае знаёмства!',
    ],
    [
      'de',
      'Silbernes Glücksticket',
      'Ticket falten',
      'Haruka Saeki',
      'Charaktergeschichte',
      'schenkt Haruka im Little Sparrow Tee aus',
      'Midori Hayase ansehen',
      'nahm Midori dich mit auf ihre Liefertour',
      'Ich hab den guten Tee aufgebrüht. Mal sehen, wer von uns vergisst, ihn zu trinken.',
      'Neue Bekanntschaft!',
    ],
  ]) {
    await context.addCookies([
      { name: 'lng', value: language, domain: process.env.COOKIE_DOMAIN!, path: '/' },
    ]);
    const preview = new URL(
      '/screen-preview?embedded=1&screen=silver&portrait=female1',
      process.env.SKADI_URL
    );
    await page.goto(preview.href);
    await expect(ui.getByRole('heading', { name: ticket, exact: true })).toBeVisible({
      timeout: 30000,
    });
    await expect(ui.getByRole('button', { name: action, exact: true })).toBeVisible();
    preview.searchParams.set('screen', 'characters');
    await page.goto(preview.href);
    await expect(ui.getByRole('heading', { name: starter, exact: true })).toBeVisible({
      timeout: 30000,
    });
    const biography = ui.getByRole('textbox', { name: story, exact: true });
    await expect(biography).toHaveValue(new RegExp(opening));
    await ui.getByRole('button', { name: viewMidori, exact: true }).click();
    await expect(biography).toHaveValue(new RegExp(midoriStory));
    if (language === 'ru' || language === 'be') {
      const viewHiyori =
        language === 'ru' ? 'Просмотреть Хиёри Умэдзава' : 'Прагледзець Хіёры Умэдзава';
      await ui.getByRole('button', { name: viewHiyori, exact: true }).click();
      await expect(biography).toHaveValue(/ тайл,/);
    }
    preview.searchParams.set('screen', 'challenge-offer');
    preview.searchParams.set('portrait', 'female3');
    await page.goto(preview.href);
    await expect(ui.getByText(speech, { exact: true })).toBeVisible({ timeout: 30000 });
    await expect(ui.getByRole('heading', { name: challengeTitle, exact: true })).toBeVisible();
  }
});

test('Little Sparrow uses local English text for missing entries and rejected catalogues', async ({
  page,
  request,
}) => {
  const app = await request.get(process.env.SKADI_URL!);
  test.skip(!(await app.text()).includes('/@vite/client'), 'Requires development modules');
  // Keep the translated name but omit the story. The next locale cannot be activated.
  await page.route('**/app/i18n/ru.json*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `export default {
        meta: { language: 'ru', pluralForms: 'nplurals=2; plural=(n != 1);' },
        items: [{ type: 'single', entry: 'Haruka Saeki', translation: 'Харука Саэки' }]
      }`,
    })
  );
  await page.route('**/app/i18n/de.json*', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'export default {}' })
  );
  // Use the running application's module, including Vite's refresh timestamp.
  const languageModule = page.waitForRequest(
    (req) => new URL(req.url()).pathname === '/app/i18n.ts'
  );
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=characters&portrait=female1', process.env.SKADI_URL)
      .href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const source = (await languageModule).url();
  const ui = canvasUi(page);
  const biography = ui.getByRole('textbox', { name: 'Character story', exact: true });
  for (const [language, name] of [
    ['ru', 'Харука Саэки'],
    ['de', 'Haruka Saeki'],
  ]) {
    await page.evaluate(
      async (selection) => {
        (await import(selection.source)).i18n.select(selection.language);
        window.dispatchEvent(new Event('focus'));
      },
      { source, language }
    );
    await expect(ui.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(biography).toHaveValue(/you were a regular/);
  }
});

test('replay language changes retain position, viewpoint and playback controls', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000);
  await context.addCookies([
    { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
  ]);
  const file = JSON.parse(
    readFileSync(new URL('../../Common/replay/testdata/usual.json', import.meta.url), 'utf8')
  );
  const source = new URL('/__i18n-replay__.json', process.env.SKADI_URL);
  await page.route(source.href, (route) =>
    route.fulfill({ body: JSON.stringify(file), contentType: 'application/json' })
  );
  await page.goto(
    new URL('/replay?url=' + encodeURIComponent(source.href), process.env.SKADI_URL).href
  );
  const ui = canvasUi(page);
  await expect(ui.getByRole('button', { name: 'Next turn', exact: true })).toBeEnabled({
    timeout: 30000,
  });
  await ui.getByRole('button', { name: 'Next turn', exact: true }).click();
  const position = () =>
    page.evaluate(() => {
      const replay = (
        window as unknown as {
          __skadiReplay: { state(): { round: number; cursor: number; seat: number } };
        }
      ).__skadiReplay.state();
      return { round: replay.round, cursor: replay.cursor, seat: replay.seat };
    });
  const before = await position();
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('radio', { name: '日本語', exact: true }).click();
  await expect(ui.getByText('ゲーム設定', { exact: true })).toBeVisible();
  await ui.getByRole('button', { name: '設定を閉じる', exact: true }).click();
  await expect(ui.getByRole('button', { name: '次の手順', exact: true })).toBeEnabled({
    timeout: 30000,
  });
  expect(await position()).toEqual(before);
  await page.screenshot({ path: info.outputPath('skadi-replay-japanese.png') });
});

test('changing language during a practice game retains the authenticated match', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(90000);
  const { createReturningSkadiAccounts: createTestAccounts } = await import('./utils/skadi-auth');
  const { skadiStoreModule } = await import('./utils/skadi-hud');
  const [person] = await createTestAccounts(request, 1);
  await context.addCookies([
    { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
  ]);
  let connections = 0;
  page.on('websocket', (socket) => {
    if (socket.url().includes('/socket.io/')) connections++;
  });
  await page.goto(process.env.SKADI_URL!);
  const ui = canvasUi(page);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await ui.getByRole('button', { name: 'Common lobby', exact: true }).click();
  await ui.getByRole('button', { name: 'Play with AI', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Ready to play', exact: true })).toBeEnabled({
    timeout: 30000,
  });
  await ui.getByRole('button', { name: 'Ready to play', exact: true }).click();
  const module = await skadiStoreModule(page);
  const match = () =>
    page.evaluate(async (path) => {
      const { store } = await import(path);
      const state = store.redux.getState();
      return {
        matchId: state.currentMatchId,
        playerId: state.auth?.playerId,
        greeted: !state.currentGame.greeting,
      };
    }, module);
  await expect.poll(match).toMatchObject({ greeted: true });
  const before = await match();
  const socketCount = connections;
  await test.info().attach('controls-before-language', {
    body: JSON.stringify(await ui.all(), null, 2),
    contentType: 'application/json',
  });
  await expect(ui.getByRole('button', { name: 'Settings', exact: true })).toBeVisible({
    timeout: 20000,
  });
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('radio', { name: 'Русский', exact: true }).click();
  await expect(ui.getByText('Настройки игры', { exact: true })).toBeVisible();
  await ui.getByRole('button', { name: 'Закрыть настройки', exact: true }).click();
  for (const name of ['Eidolon 1', 'Eidolon 2', 'Eidolon 3'])
    await expect(ui.getByText(name, { exact: true })).toBeVisible();
  expect(await match()).toEqual(before);
  expect(connections).toBe(socketCount);
  await expect(page.locator('.applicationCanvas')).toBeVisible();
});
