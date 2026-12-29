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

import { authUi, createReturningSkadiAccounts as createTestAccounts } from './utils/skadi-auth';
import { interfaceControls, interfaceScreen } from './utils/skadi-interface';
import {
  OnlineShopCollection,
  SelectOnlineShopItemsPayload,
} from '../../Common/tsclients/proto/frey.pb';
import { canvasUi, expect } from './utils/skadi-canvas';
import { test } from './utils/addon-test';
import { type Page } from '@playwright/test';
import { clickHud, clickSceneTile, hudControls, type HudControl } from './utils/skadi-hud';
import { assertDrawSequence, type DrawEvent } from './utils/skadi-animation';

const clockedTest = test.extend({
  page: async ({ page }, use) => {
    // Renderer timestamps and timer handles must all come from the installed clock.
    await page.clock.install();
    await use(page);
  },
});

type TileDescription = {
  tileId: number;
  seat: number;
  zone: string;
  visible: boolean;
  shadow: boolean;
  interactive: boolean;
  dora: boolean;
  shimmer?: { count: number; active: boolean; pickable: boolean };
  locked: boolean;
  matched: boolean;
  hoverOffset: number;
  position: number[];
  worldPosition: number[];
  rotation: number[];
  materials: Array<string | null>;
  backCrop?: number[];
  faceColor?: string;
  opacity: number[];
  animations: Record<string, number>;
  meshPositions: number[][];
};
type TileMotionFrame = {
  position: number[];
  rotation: number[];
  scale: number[];
  visibility: number[];
  backCrop?: number[];
  flying: boolean;
  shadows: { present: boolean; uploads: number; maps: number };
};
type RiichiStickDescription = {
  cosmetic: string;
  seat: number;
  position: number[];
  visibility: number[];
  slot: { inside: boolean; floorHeight: number; bottom: number; top: number };
};
type SceneDescription = {
  tilesRemaining?: number;
  scores: number[];
  scoreColors: string[];
  hud: HudControl[];
  scenario: string;
  turnIndicators: number[];
  centerSurface: {
    top: number;
    samples: Array<{ height?: number; normalY?: number }>;
  };
  turnGlows: Array<{
    seat: number;
    center: number[];
    scoreCenter: number[];
    scoreRotation: number[];
    windRotation: number[];
    stickCenter: number[];
    trackVisible: boolean;
    length: number;
    width: number;
    vertices: number;
    pickable: boolean;
    opacity: number;
    pulseAlpha: number;
    height: number;
    surfaceHeight: number;
  }>;
  latestCanDiscard: boolean;
  tiles: TileDescription[];
  activity: {
    queued: number;
    active: number;
    animations: number;
    errors: string[];
    disposed: boolean;
    presentation: {
      busy: boolean;
      pending: number;
      turn: number;
      history: Array<{ phase: string; turn: number; discards: number[] }>;
    };
  };
  actions: Array<{ type: string; tile: number; riichi: boolean }>;
  declarationTitles: Array<{ row: number; opacity: number }>;
  rendering: {
    meshes: number;
    uniqueMeshes: number;
    cameraView: number[];
    shadows: {
      center: boolean;
      maps: number;
      renderTargets: string[];
      batches: number;
      contacts: number;
      uploads: number;
      zones: { hand: number; discard: number; meld: number };
    };
  };
};
declare global {
  interface Window {
    __skadiSceneTest: {
      declarationBackdrop(): {
        captures: number;
        draws: number;
        size: { width: number; height: number } | null;
      };
      yakuInkHeights(): Promise<Record<string, number>>;
      tileBounds(): Promise<Array<{ seat: number; zone: string; right: number }>>;
      watchAnnouncements(): Promise<void>;
      announcementFrames(): Array<{ actors: string[]; alpha: number[] }>;
      customize(players: Record<number, PlayerCosmetics>): void;
      customization(): Promise<{
        preferences: PlayerCosmetics & { tileBack: string };
        shared?: Record<number, PlayerCosmetics>;
        back: {
          id: string;
          color: string;
          texture?: string;
          rotation?: number;
          placements: Array<{ id: number; crop: number[] }>;
        };
        effects: Array<{
          cosmeticEffect: string;
          anchor: number[];
          tileWidth: number;
          diameter: number;
        }>;
        effectLayers: number;
        models: string[];
      }>;
      watchWinningHands(): Promise<void>;
      winningHandFrames(): Array<{
        at: number;
        effects: number;
        effectAnchors: Array<{ cosmeticEffect: string; anchor: number[] }>;
        hands: Array<{ seat: number; tilt: number; drawn?: { tilt: number; world: number[] } }>;
      }>;
      tableSurface(): Promise<{ source: string; scale: number[] }>;
      surfaceColors(): Promise<{ source: number[]; rendered: number[][] }>;
      holdLoadingProgress(progress: { completed: number; total: number }): Promise<void>;
      restoreLoadingProgress(): void;
      loading(): Promise<{
        visible: boolean;
        layerEnabled: boolean;
        pickingEnabled: boolean;
        blocksInput: boolean;
        background: { source: string; loaded: boolean };
        bounds: { x: number; y: number; width: number; height: number };
      }>;
      automaticResponses: () => string[];
      previewCharacter: (characterId: string) => void;
      previewScores: (scores: number[]) => void;
      characterAssignments: () => Promise<Array<{ actor: string; character: string }>>;
      previewDora: (indicators: number[], redDora?: boolean) => void;
      previewChiLocks: () => void;
      avatars: () => Promise<Array<{ id: number; source: string }>>;
      avatarShadows: () => Promise<Array<{ blur: number; offsetY: number; clipped: boolean }>>;
      previewGreeting: (waitForOthers?: boolean) => void;
      greeting: () => Promise<{
        visible: boolean;
        picking: boolean;
        statusUnderneath: boolean;
        panels: Array<{
          x: number;
          y: number;
          background: string;
          outline: number[][];
          portrait: {
            source: string;
            loaded: boolean;
            height: number;
            headSize: number;
            shadow: { color: string; blur: number; x: number; y: number };
          };
        }>;
      }>;
      previewRanks: (
        ranks: Array<'NOVICE' | 'ROOKIE' | 'ADVANCED' | 'EXPERT' | 'MASTER' | 'GRANDMASTER'>
      ) => void;
      rankBadges: () => Promise<
        Array<{
          stars: number;
          loaded: boolean;
          visible: boolean;
          background: string;
          right: number;
          top: number;
          avatarRight: number;
          avatarTop: number;
        }>
      >;
      previewNames: (names: string[]) => void;
      nameplates: () => Promise<
        Array<{
          name: string;
          width: number;
          labelWidth: number;
          textWidth: number;
          left: number;
          right: number;
          shadowLeft: number;
          shadowRight: number;
          canvasWidth: number;
        }>
      >;
      previewWaits: (kokushi?: boolean, canRiichi?: boolean) => void;
      previewDrawWaits: (kokushi?: boolean) => void;
      readyResponses: () => number;
      previewTileMatches: (red?: boolean) => void;
      drawAnnouncement: () => Promise<{
        color: string;
        blur: number;
        x: number;
        y: number;
        clipped: boolean;
      }>;
      doraHighlights: () => Promise<
        Array<{
          border: number;
          background: string;
          content?: { left: number; top: number; width: number; height: number };
        }>
      >;
      previewFuriten: (isFuriten: boolean) => void;
      offerMelds: (canRon?: boolean) => void;
      finishSession: (ranked?: boolean, replayLink?: string, rankedPlayers?: number[]) => void;
      previewTiming: (
        kind: DecisionClock['kind'],
        options?: { seat?: number; reserveMs?: number }
      ) => void;
      setConnection: (connected: boolean, rttMs?: number) => void;
      gameStatus: () => Promise<{
        signalBars: number;
        connection: string;
        timer?: string;
        furiten: { background: string; centerX: number; bottom: number };
        clock: {
          background: string;
          border: number;
          visible: boolean;
          fontSize: number;
          shadowBlur: number;
          color: string;
          alpha: number;
          top: number;
          bottom: number;
          left: number;
          right: number;
        };
        bars: Array<{ height: number; color: string }>;
      }>;
      riichiSticks: () => Promise<RiichiStickDescription[]>;
      declareRiichi: (seat: number) => void;
      roundResult: (action: ActionEgressEndOfRoundConfirmation) => void;
      watchDraws: () => Promise<void>;
      drawEvents: () => DrawEvent[];
      restoreRiichi: () => Promise<void>;
      takeTile: (
        tile: number,
        tilesRemaining: number,
        seat?: number,
        options?: Partial<ActionEgressTileTaken['status']>
      ) => void;
      load: (name: string) => Promise<void>;
      whenIdle: () => Promise<void>;
      previewDeal: (dealer: number) => Promise<void>;
      pausePresentation: (paused: boolean) => Promise<void>;
      dealFrames: () => Array<{
        counts: number[];
        localOrder: number[];
        at: number;
        busy: boolean;
        interactive: boolean;
      }>;
      inspect: () => Promise<SceneDescription>;
      hud: () => Promise<HudControl[]>;
      actionAppearance: () => Promise<
        Array<{ id: string; background: string; ink: string; fontSize: number }>
      >;
      automationText: () => Promise<
        Array<{
          text: string;
          fontSize: number;
          textWidth: number;
          availableWidth: number;
          ratio: number;
        }>
      >;
      interfaceBlocks: () => Promise<
        Array<{
          name: string;
          background: string;
          nested: boolean;
          shadow: number;
          overflowingText: string[];
          corners: Array<{ dx: number; dy: number }>;
        }>
      >;
      watchTile: (id: number) => Promise<void>;
      tileMotion: () => TileMotionFrame[];
      enableBotReplies: () => void;
      declareMeld: (seat: number, meld: Meld) => void;
      declareWin: (type: 'ron' | 'tsumo', seat?: number) => void;
      advanceRoundMetadata: () => void;
      previewHud: (
        actor:
          | 'self'
          | 'shimocha'
          | 'toimen'
          | 'kamicha'
          | Array<'self' | 'shimocha' | 'toimen' | 'kamicha'>,
        action: 'riichi' | 'ron' | 'tsumo' | 'pon' | 'chi' | 'kan' | 'draw'
      ) => void;
      hudPaints: () => Promise<Record<string, number>>;
      announcements: () => Promise<
        Array<{
          actor: string;
          alpha: number;
          x: number;
          y: number;
          portraitLoaded: boolean;
          portraitCenterX?: number;
          popupCenterX: number;
          textureSize: { width: number; height: number };
          renderedSize: { width: number; height: number };
        }>
      >;
      previewRoundResult: (
        type: 'ron' | 'tsumo' | 'draw' | 'abortiveDraw',
        multipleRon?: boolean | number,
        reveal?: boolean | RoundHandReveal,
        melds?: Meld[],
        sessionEnded?: boolean,
        deadWall?: ActionEgressEndOfRoundConfirmation['deadWall'],
        discards?: Record<number, number[]>,
        score?: Pick<RonItem, 'han' | 'fu' | 'yaku'>,
        winnerSeat?: number
      ) => void;
      resultTileColors: () => Promise<
        Array<{ name: string; id: number; red: number; tint: number; ink: number }>
      >;
      roundResults: () => Promise<{
        portrait?: string | null;
        visible: boolean;
        alpha: number;
        sessionAlpha?: number;
        sessionRows: Array<{ name: string; alpha: number }>;
        texts: Record<string, string>;
        confirmations: number;
        page: number;
        payments: boolean;
        panel?: { left: number; top: number };
        roundFontSize?: number;
        windFontSizes: number[];
        winnerNameplate?: {
          name: string;
          width: number;
          labelWidth: number;
          textWidth: number;
          left: number;
          right: number;
          canvasWidth: number;
        };
        indicators: Array<{ row: string; id?: number; closed: boolean; top: number }>;
        arrows: number;
        arrowheads: number;
        tableAvatars: number;
        tiles: Array<{
          name: string;
          id: number;
          sideways: boolean;
          left: number;
          top: number;
          bounds: { left: number; right: number; top: number; bottom: number };
        }>;
        yaku: {
          fontSizes: Record<string, number>;
          rows: number[];
          visible: boolean;
          scrollable: boolean;
          scroll: number;
          x: number;
          y: number;
        };
      }>;
      pointForTile: (
        query: {
          tileId: number;
          seat: number;
          zone: string;
        },
        waitForIdle?: boolean
      ) => Promise<{ x: number; y: number }>;
    };
  }
}

const initialHand = [4, 8, 12, 16, 40, 44, 48, 72, 76, 80, 108, 112, 124, 0];
const resetHand = [1, 5, 9, 36, 52, 56, 64, 68, 84, 88, 116, 120, 128, 132];
const visibleHand = (scene: SceneDescription, seat = 0) =>
  scene.tiles
    .filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === seat)
    .sort((a, b) => a.position[2] - b.position[2]);

async function pauseWithTurnLight(page: Page) {
  // Installing the clock resets performance.now() after the turn light has started.
  // Skip whole pulses so the initial fade has ended even on slower page loads.
  const pulseMs = 2400;
  const elapsed = await page.evaluate(() => performance.now());
  const nextPulse = Math.ceil(elapsed / pulseMs) * pulseMs;
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + nextPulse + 1000));
}

async function finishWinnerAnimations(page: Page) {
  for (let frame = 0; frame < 30; frame++) {
    const shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    if (
      shown.winnerNameplate?.textWidth &&
      shown.yaku.rows.length &&
      shown.yaku.rows.every((alpha) => alpha === 1)
    )
      return;
    await page.clock.runFor(100);
  }
  throw new Error('Winner page did not finish rendering its name and yaku');
}

async function waitForDrawPanels(page: Page) {
  const panels = canvasUi(page).getByRole('tooltip', { name: / waits$/ });
  for (let frame = 0; frame < 30 && (await panels.count()) !== 4; frame++)
    await page.clock.runFor(200);
  await expect(panels).toHaveCount(4);
  return panels;
}

async function expectDrawAnnouncementArtwork(page: Page) {
  expect(
    (await canvasUi(page).all()).find((control) => control.name === 'hud-draw-announcement-art')
  ).toMatchObject({
    role: 'img',
    visible: true,
    naturalWidth: 720,
    naturalHeight: 400,
    asset: 'draw_announcement.svg',
    source: expect.stringMatching(/\.png$/),
  });
  const artwork = await page.request.get(
    new URL('/assets/draw_announcement.svg', process.env.SKADI_URL).href
  );
  expect(await artwork.text()).toContain('<title>流局</title>');
}

async function settlePresentation(page: Page, step = 32) {
  await expect
    .poll(
      async () => {
        await page.clock.runFor(step);
        return (await page.evaluate(() => window.__skadiSceneTest.inspect())).activity.presentation
          .busy;
      },
      { timeout: 15_000, intervals: [0] }
    )
    .toBe(false);
}

async function expectPaymentNoticesBesidePlayer(page: Page) {
  const dialog = canvasUi(page).getByRole('dialog');
  const [button, status, countdown, canvas] = await Promise.all([
    dialog.getByRole('button', { name: 'Continue to next round', exact: true }).boundingBox(),
    dialog.getByRole('status').boundingBox(),
    dialog.getByRole('timer', { name: 'Results confirmation time' }).boundingBox(),
    page.locator('.applicationCanvas').boundingBox(),
  ]);
  expect(status.x).toBeGreaterThan(button.x + button.width);
  expect(countdown.x).toBeGreaterThan(button.x + button.width);
  expect(countdown.y).toBeGreaterThanOrEqual(status.y + status.height);
  expect(countdown.y + countdown.height).toBeLessThan(button.y);
  expect(status.x + status.width).toBeLessThan(canvas!.x + canvas!.width);
  expect(countdown.x + countdown.width).toBeLessThan(canvas!.x + canvas!.width);
  return status;
}

test.describe('Skadi deterministic scene', () => {
  test.use({ viewport: { width: 960, height: 720 }, deviceScaleFactor: 1 });
  test.setTimeout(90_000);
  const errors = new WeakMap<object, string[]>();

  test.beforeEach(async ({ page, request }) => {
    const url = new URL('/__scene-tests__', process.env.SKADI_URL);
    const response = await request.get(url.toString());
    await expect(response).toBeOK();
    test.skip(
      !(await response.text()).includes('/@vite/client'),
      'The scene harness is excluded from production builds'
    );
    const failures: string[] = [];
    errors.set(page, failures);
    page.on('pageerror', (error) => failures.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') failures.push(message.text());
    });
    page.on('websocket', (socket) => {
      if (
        new URL(page.url()).pathname === '/__scene-tests__' &&
        new URL(socket.url()).pathname.startsWith('/socket.io')
      )
        failures.push('The scene fixture opened a game socket');
    });
    await page.goto(url.toString());
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(canvasUi(page).getByText('Eidolon 1', { exact: true })).toBeVisible();
  });

  test('the watch link icon stays beside Settings and clear of right-hand melds', async ({
    page,
  }, info) => {
    const ui = canvasUi(page);
    const copy = ui.getByRole('button', { name: 'Copy watch link', exact: true });
    await expect(copy).toBeHidden();
    await page.setViewportSize({ width: 1280, height: 816 });
    await page.goto(new URL('/__scene-tests__?online&audio', process.env.SKADI_URL).href);
    await expect(copy).toBeVisible();
    expect((await ui.all()).some((item) => item.name === 'watch-link-caption')).toBe(false);
    await expect
      .poll(() =>
        page
          .locator('.applicationCanvas')
          .evaluate(
            (canvas: any) =>
              canvas.skadiControls().find((item: any) => item.name === 'copy-watch-icon')?.asset
          )
      )
      .toBe('watch-link.svg');
    await page.evaluate(async () => {
      const scene = window.__skadiSceneTest;
      await scene.load('after-discard');
      scene.declareMeld(1, { type: 'pon', tileIds: [0, 1, 2], takenId: 0, takenFrom: 101 });
      await scene.whenIdle();
    });
    const settings = ui.getByRole('button', { name: 'Settings', exact: true });
    for (const viewport of [
      { width: 1280, height: 816 },
      { width: 844, height: 390 },
    ]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const button = await copy.boundingBox();
      const gear = await settings.boundingBox();
      expect(button).toMatchObject({ y: gear.y, width: gear.width, height: gear.height });
      expect(button.x + button.width).toBeLessThan(gear.x);
      const icon = (await ui.all()).find((item) => item.name === 'copy-watch-icon')!.bounds;
      expect(Math.abs(icon.x + icon.width / 2 - button.x - button.width / 2)).toBeLessThanOrEqual(
        1
      );
      expect(Math.abs(icon.y + icon.height / 2 - button.y - button.height / 2)).toBeLessThanOrEqual(
        1
      );
      const tiles = await page.evaluate(() => window.__skadiSceneTest.tileBounds());
      const meld = tiles.filter((tile) => tile.seat === 1 && tile.zone === 'meld');
      expect(meld).toHaveLength(3);
      for (const tile of meld) expect(tile.right).toBeLessThan(button.x);
      await page.screenshot({ path: info.outputPath(`watch-link-${viewport.width}.png`) });
    }
    await page.evaluate(() => {
      let copied = '';
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (value: string) => {
            copied = value;
          },
          readText: async () => copied,
        },
      });
    });
    await copy.click();
    const success = ui.getByRole('status', { name: 'Watch link copied' });
    await expect(success).toBeVisible();
    await page.screenshot({ path: info.outputPath('watch-link-copied.png') });
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      new URL('/watch/scene-harness?lobby=0', process.env.SKADI_URL).href
    );
    await expect(success).toBeHidden();
    expect((await ui.all()).some((item) => item.name === 'watch-link-caption')).toBe(false);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined });
      document.execCommand = () => false;
    });
    await copy.click();
    const failure = ui.getByRole('status', { name: 'Copy unavailable' });
    await expect(failure).toBeVisible();
    await expect(failure).toBeHidden();
    await expect(copy).toBeVisible();
  });

  test('SKADI-071: table surface preserves source image colors under changing lights', async ({
    page,
  }) => {
    expect((await page.evaluate(() => window.__skadiSceneTest.tableSurface())).scale).toEqual([
      4, 4,
    ]);
    const colors = await page.evaluate(() => window.__skadiSceneTest.surfaceColors());
    await test
      .info()
      .attach('surface-colors', { body: JSON.stringify(colors), contentType: 'application/json' });
    for (const sample of colors.rendered)
      for (let channel = 0; channel < 3; channel++)
        expect(Math.abs(sample[channel] - colors.source[channel])).toBeLessThan(6);
    await page.screenshot({ path: test.info().outputPath('original-surface-color.png') });
  });

  test('SKADI-100: six fabric previews persist from menus and update the active table', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const [person] = await createTestAccounts(request, 1);
    const items = [
      { id: 'stick:classic', kind: 'riichiStick', price: 0 },
      { id: 'back:cedar', kind: 'tileBack', price: 0 },
      ...['1', '2', '3', '4', '5', '6'].map((id) => ({
        id: 'surface:' + id,
        kind: 'tableSurface',
        price: id === '1' ? 0 : 5,
      })),
    ];
    let shop = OnlineShopCollection.initialize({
      items,
      ownedItemIds: items.map((item) => item.id),
      selectedItemIds: ['stick:classic', 'surface:1', 'back:cedar'],
    });
    await page.route('**/common.Frey/GetOnlineShop', (route) =>
      route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(OnlineShopCollection.encode(shop)),
      })
    );
    await page.route('**/common.Frey/SelectOnlineShopItems', async (route) => {
      const payload = SelectOnlineShopItemsPayload.decode(route.request().postDataBuffer()!);
      expect(payload.kind).toBe('tableSurface');
      expect(payload.itemIds).toHaveLength(1);
      shop = {
        ...shop,
        selectedItemIds: [
          ...shop.selectedItemIds.filter((id) => !id.startsWith('surface:')),
          ...payload.itemIds,
        ],
      };
      await route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(OnlineShopCollection.encode(shop)),
      });
    });
    const ui = canvasUi(page);
    await page.goto(process.env.SKADI_URL!);
    await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
    await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
    await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
    await interfaceScreen(page, 'home');
    const openSurfaces = async () => {
      await ui.getByRole('button', { name: /^Wishing crystals:/ }).click();
      await interfaceScreen(page, 'shop');
      await ui.getByRole('tab', { name: 'Table surfaces', exact: true }).click();
    };
    await openSurfaces();
    const fabrics = [
      'Teal weave',
      'Linen',
      'Brown felt',
      'Herringbone',
      'Jade velvet',
      'Blue felt',
    ];
    for (const [index, name] of fabrics.entries()) {
      const id = String(index + 1);
      const preview = (await interfaceControls(page)).find(
        (control) => control.name === 'shop-image-surface:' + id
      )!;
      expect(preview.source).toContain('/surface/' + id + '.avif');
      const selected = ui.getByRole('button', { name: 'Use ' + name, exact: true });
      await selected.click();
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      expect(await page.evaluate(() => localStorage.getItem('skadi.tableSurface'))).toBe(id);
      await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
      await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const surface = await page.evaluate(() => window.__skadiSceneTest.tableSurface());
      expect(surface.source).toContain('/surface/' + id + '.avif');
      expect(surface.scale).toEqual([4, 4]);
      await page.reload();
      await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      expect((await page.evaluate(() => window.__skadiSceneTest.tableSurface())).source).toContain(
        '/surface/' + id + '.avif'
      );
      if (index === fabrics.length - 1)
        await page.screenshot({ path: test.info().outputPath('blue-table.png') });
      else {
        await page.goto(process.env.SKADI_URL!);
        await interfaceScreen(page, 'home');
        await openSurfaces();
      }
    }
  });

  test('SKADI-088: the center compares scores briefly and a second click restores them', async ({
    page,
  }) => {
    await page.evaluate(() =>
      window.__skadiSceneTest.previewScores([25000, -100000, 150000, 99999])
    );
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const scores = (await page.evaluate(() => window.__skadiSceneTest.inspect())).scores;
    expect(scores).toEqual([25000, -100000, 150000, 99999]);
    const ui = canvasUi(page);
    await pauseWithTurnLight(page);
    await ui.getByRole('button', { name: 'Show score differences', exact: true }).click();
    await page.clock.runFor(64);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).scores).toEqual(
      scores.map((score) => score - scores[0])
    );
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).scoreColors).toEqual([
      '#F6EED8',
      '#F0A5A8',
      '#B0D8AD',
      '#B0D8AD',
    ]);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('score-comparisons.png');
    await ui.getByRole('button', { name: 'Show scores', exact: true }).click();
    await page.clock.runFor(64);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).scores).toEqual(scores);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).scoreColors).toEqual(
      Array(4).fill('#F6EED8')
    );
    await ui.getByRole('button', { name: 'Show score differences', exact: true }).click();
    await page.clock.runFor(5100);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).scores).toEqual(scores);
    await page.clock.resume();
  });

  test('SKADI-089: simultaneous ron portraits place the viewed player below the opposite player', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewHud(['self', 'toimen'], 'ron'));
    await page.clock.runFor(350);
    const announcements = await page.evaluate(() => window.__skadiSceneTest.announcements());
    expect(announcements).toHaveLength(2);
    const own = announcements.find((item) => item.actor === 'self')!;
    const opposite = announcements.find((item) => item.actor === 'toimen')!;
    // The local portrait includes the authored 12% downward offset in the 768px layout.
    expect(own.y - opposite.y).toBeCloseTo(220 + 768 * 0.12, 0);
    await page.screenshot({ path: test.info().outputPath('simultaneous-ron.png') });
    await page.clock.resume();
  });

  test('SKADI-049: nameplates fit long usernames, resize after renaming and stay inside the canvas', async ({
    page,
  }) => {
    const names = [
      'Li',
      'Alexandria the Mahjong Champion',
      'Christopher Montgomery Wellington',
      'A surprisingly long player name on the left',
    ];
    const waitForFit = () =>
      expect
        .poll(async () =>
          (await page.evaluate(() => window.__skadiSceneTest.nameplates())).filter(
            (plate) =>
              plate.textWidth > plate.labelWidth + 1 ||
              plate.left < 0 ||
              plate.right > plate.canvasWidth ||
              plate.shadowLeft > plate.left + 1 ||
              plate.shadowRight < plate.right - 1
          )
        )
        .toEqual([]);
    await page.evaluate(() =>
      window.__skadiSceneTest.previewRanks(['NOVICE', 'ROOKIE', 'ADVANCED', 'EXPERT'])
    );
    await page.evaluate((values) => window.__skadiSceneTest.previewNames(values), names);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await waitForFit();
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).scores).toEqual([
      25000, 25000, 25000, 25000,
    ]);
    const long = await page.evaluate(() => window.__skadiSceneTest.nameplates());
    expect(long.map((plate) => plate.name)).toEqual(names);
    expect(long[1].width).toBeGreaterThan(long[0].width);
    const checkFit = (plates: typeof long) =>
      plates.forEach((plate) => {
        expect(plate.textWidth, JSON.stringify(plates)).toBeLessThanOrEqual(plate.labelWidth + 1);
        expect(plate.left).toBeGreaterThanOrEqual(0);
        expect(plate.right).toBeLessThanOrEqual(plate.canvasWidth);
        expect(plate.shadowLeft).toBeLessThanOrEqual(plate.left + 1);
        expect(plate.shadowRight).toBeGreaterThanOrEqual(plate.right - 1);
      });
    checkFit(long);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('player-nameplates-long.png');
    await page.evaluate(() => window.__skadiSceneTest.previewNames(['Li', 'Ed', 'Jo', 'Yu']));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await waitForFit();
    const short = await page.evaluate(() => window.__skadiSceneTest.nameplates());
    expect(short[1].width).toBeLessThan(long[1].width);
    checkFit(short);
    await page.evaluate((values) => window.__skadiSceneTest.previewNames(values), names);
    await page.setViewportSize({ width: 640, height: 480 });
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await waitForFit();
    checkFit(await page.evaluate(() => window.__skadiSceneTest.nameplates()));
    await page.evaluate(() =>
      window.__skadiSceneTest.previewNames(Array(4).fill('Mahjong champion '.repeat(24).trim()))
    );
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await waitForFit();
    const veryLong = await page.evaluate(() => window.__skadiSceneTest.nameplates());
    checkFit(veryLong);
    expect(veryLong[0].width).toBeGreaterThan(veryLong[0].canvasWidth * 0.9);
  });

  test('SKADI-048: floating avatar stars show every rank and fit six Grandmaster stars', async ({
    page,
  }, info) => {
    expect(
      (await page.evaluate(() => window.__skadiSceneTest.rankBadges())).map(
        (badge) => badge.visible
      )
    ).toEqual([true, false, false, false]);
    for (const ranks of [
      ['NOVICE', 'ROOKIE', 'ADVANCED', 'EXPERT'],
      ['MASTER', 'GRANDMASTER', 'NOVICE', 'ROOKIE'],
    ] as const) {
      await page.evaluate((values) => window.__skadiSceneTest.previewRanks([...values]), ranks);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      await expect
        .poll(async () =>
          (await page.evaluate(() => window.__skadiSceneTest.rankBadges())).every(
            (badge) => badge.loaded && badge.visible
          )
        )
        .toBe(true);
      const badges = await page.evaluate(() => window.__skadiSceneTest.rankBadges());
      expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).scores).toEqual([
        25000, 25000, 25000, 25000,
      ]);
      const counts = ranks[0] === 'NOVICE' ? [1, 2, 3, 4] : [5, 6, 1, 2];
      badges.forEach((badge, index) => {
        expect(badge.stars).toBe(counts[index]);
        expect(badge.background).toBe('');
        expect(badge.right).toBeGreaterThan(badge.avatarRight);
        expect(badge.top).toBeLessThan(badge.avatarTop);
      });
      await expect(page.getByTestId('game-table')).toHaveScreenshot(
        `rank-badges-${counts[0] === 1 ? 'novice-expert' : 'master-grandmaster'}.png`
      );
    }
    await expect(
      canvasUi(page).getByRole('group', { name: 'Game HUD', exact: true })
    ).toContainText('Grandmaster');
    await page.screenshot({ path: info.outputPath('rank-badges.png') });
    await info.attach('rank-badges', { body: await page.screenshot(), contentType: 'image/png' });
    await page.evaluate(() => window.__skadiSceneTest.finishSession(true));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect
      .poll(async () =>
        (await page.evaluate(() => window.__skadiSceneTest.roundResults())).sessionRows.every(
          (row) => row.alpha === 1
        )
      )
      .toBe(true);
    await expect(canvasUi(page).getByRole('dialog', { name: 'Game results' })).toContainText(
      'Rookie · 120 (+30)'
    );
    await page.screenshot({ path: info.outputPath('rating-result.png') });
  });

  test('SKADI-046: each tenpai discard has one popup with counts and only missing-yaku labels', async ({
    page,
  }, info) => {
    await page.evaluate(() => window.__skadiSceneTest.previewWaits());
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const tooltip = canvasUi(page).getByRole('tooltip', { name: 'Ron waits' });
    const expected: Record<number, string[]> = {
      76: ['3 sou: No yaku', '6 sou: No yaku', '9 sou: No yaku'],
      104: [],
      80: ['2 sou: No yaku'],
      100: ['9 sou: No yaku'],
      88: ['6 sou: No yaku', '9 sou: No yaku'],
      92: ['2 sou: No yaku', '5 sou: No yaku'],
    };
    for (const tile of [40, 44, 48, 52, 56, 60, 76, 80, 84, 88, 92, 96, 100, 104]) {
      const point = await page.evaluate(
        (tileId) => window.__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' }),
        tile
      );
      await page.mouse.move(point.x, point.y);
      if (expected[tile]) {
        await expect(tooltip).toHaveCount(1);
        for (const value of expected[tile])
          await expect(tooltip).toContainText(value.split(': ')[1]);
        await expect(tooltip.getByText('No yaku', { exact: true })).toHaveCount(
          expected[tile].length
        );
        await expect(tooltip.getByText(/han|Yakuman|Riichi/)).toHaveCount(0);
      } else await expect(tooltip).toBeHidden();
    }
    await info.attach('three-wait-popup', {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
    await page.screenshot({ path: info.outputPath('three-wait-popup.png') });
    await page.mouse.move(2, 2);
    await expect(tooltip).toBeHidden();
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 104, seat: 0, zone: 'hand' })
    );
    await page.mouse.move(point.x, point.y);
    await expect(tooltip).toBeVisible();
    for (const [name, count] of [
      ['2 sou', 2],
      ['5 sou', 0],
      ['8 sou', 3],
    ] as const) {
      const card = tooltip.getByRole('group', { name: `${name} wait`, exact: true });
      await expect(card).toContainText(`${count} left`);
      await expect(card.getByText('No yaku', { exact: true })).toHaveCount(0);
    }
    await page.mouse.click(point.x, point.y);
    await expect(tooltip).toBeHidden();
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([
      { type: 'discard', tile: 104, riichi: false },
    ]);
  });

  test('SKADI-066: exhaustive draws show waits between every revealed hand and the table center', async ({
    page,
  }, info) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewDrawWaits());
    const panels = await waitForDrawPanels(page);
    const frame = (await page.getByTestId('game-table').boundingBox())!;
    const center = { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 };
    const draw = canvasUi(page).getByRole('img', { name: 'Draw', exact: true });
    await expect(draw).toBeVisible();
    await expectDrawAnnouncementArtwork(page);
    expect(await page.evaluate(() => window.__skadiSceneTest.drawAnnouncement())).toEqual({
      color: 'rgba(0, 0, 0, 1)',
      blur: 30,
      x: 5,
      y: 5,
      clipped: false,
    });
    const artwork = await draw.boundingBox();
    expect(artwork.x + artwork.width / 2).toBeCloseTo(center.x, 0);
    expect(artwork.y + artwork.height / 2).toBeCloseTo(center.y, 0);
    for (const [seat, id] of [101, -1, -2, -3].entries()) {
      const panel = (await panels.all()).find((entry) => entry.name === `hud-draw-waits-${id}`)!;
      expect(panel.visible).toBe(true);
      expect(panel.bounds.x).toBeGreaterThanOrEqual(frame.x);
      expect(panel.bounds.y).toBeGreaterThanOrEqual(frame.y);
      expect(panel.bounds.x + panel.bounds.width).toBeLessThanOrEqual(frame.x + frame.width);
      expect(panel.bounds.y + panel.bounds.height).toBeLessThanOrEqual(frame.y + frame.height);
      const x = panel.bounds.x + panel.bounds.width / 2;
      const y = panel.bounds.y + panel.bounds.height / 2;
      if (seat === 0) expect(y).toBeGreaterThan(center.y);
      if (seat === 1) expect(x).toBeGreaterThan(center.x);
      if (seat === 2) expect(y).toBeLessThan(center.y);
      if (seat === 3) expect(x).toBeLessThan(center.x);
    }
    await expect(panels.getByRole('group', { name: '2 sou wait', exact: true })).toHaveCount(4);
    for (const panel of (await panels.all()).filter((entry) => entry.visible)) {
      const waits = canvasUi(page).getByRole('tooltip', { name: panel.label, exact: true });
      expect(await waits.textContent()).toBe('');
    }
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(false);
    await page.screenshot({ path: info.outputPath('exhaustive-draw-waits.png') });
    await page.clock.runFor(3500);
    await page.clock.resume();
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(panels).toBeHidden();
    await expect(draw).toBeHidden();
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
    await expect(panels).toBeHidden();
  });

  for (const declaration of [false, true]) {
    test(`SKADI-105: ${declaration ? 'Kyushukyuhai' : 'abortive'} draws show 流局 after hand opening and clear it before results`, async ({
      page,
    }) => {
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      if (declaration) {
        await page.evaluate(() => window.__skadiSceneTest.previewHud('self', 'draw'));
        await page.clock.runFor(64);
        const { declarationTitles } = await page.evaluate(() => window.__skadiSceneTest.inspect());
        expect(declarationTitles).toEqual([
          expect.objectContaining({ row: 6, opacity: expect.any(Number) }),
        ]);
        expect(declarationTitles[0].opacity).toBeGreaterThan(0);
        const title = await page.request.get(
          new URL('/assets/action_draw.svg', process.env.SKADI_URL).href
        );
        expect(await title.text()).toContain('<title>九種九牌</title>');
        await expect(canvasUi(page).getByRole('img', { name: 'Draw', exact: true })).toBeHidden();
        await page.screenshot({ path: test.info().outputPath('kyushukyuhai-declaration.png') });
      }
      await page.evaluate(() =>
        window.__skadiSceneTest.previewRoundResult('abortiveDraw', false, true)
      );
      if (declaration) {
        await page.clock.runFor(400);
        await expect(canvasUi(page).getByRole('img', { name: 'Draw', exact: true })).toBeHidden();
        await page.clock.runFor(1200);
        expect(await page.evaluate(() => window.__skadiSceneTest.announcements())).toEqual([]);
      }
      await page.clock.runFor(1000);
      const draw = canvasUi(page).getByRole('img', { name: 'Draw', exact: true });
      await expect(draw).toBeVisible();
      await expectDrawAnnouncementArtwork(page);
      expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(
        false
      );
      await page.screenshot({ path: test.info().outputPath('abortive-draw-announcement.png') });
      await page.clock.runFor(3500);
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      await expect(draw).toBeHidden();
      expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(
        true
      );
    });
  }

  test('SKADI-067: thirteen-sided live waits grow left while revealed waits wrap without clipping', async ({
    page,
  }, info) => {
    const checkGrid = async (label: string) => {
      const popup = canvasUi(page).getByRole('tooltip', { name: label, exact: true });
      await expect(popup).toBeVisible();
      const panel = await popup.boundingBox();
      const cards = await popup.getByRole('group', { name: / wait$/ }).all();
      expect(cards).toHaveLength(13);
      const rows = new Map<number, number>();
      for (const card of cards) {
        expect(card.visible).toBe(true);
        const { x, y, width, height } = card.bounds;
        expect(x).toBeGreaterThanOrEqual(panel.x);
        expect(y).toBeGreaterThanOrEqual(panel.y);
        expect(x + width).toBeLessThanOrEqual(panel.x + panel.width + 1);
        expect(y + height).toBeLessThanOrEqual(panel.y + panel.height + 1);
        rows.set(Math.round(y), (rows.get(Math.round(y)) ?? 0) + 1);
      }
      expect([...rows.values()]).toEqual(label === 'Ron waits' ? [13] : [3, 3, 3, 3, 1]);
      if (label !== 'Ron waits') {
        const last = cards.at(-1)!.bounds;
        expect(Math.abs(last.x + last.width / 2 - panel.x - panel.width / 2)).toBeLessThanOrEqual(
          1
        );
      }
      const text = await popup.textContent();
      expect(text).not.toContain('Waits');
      expect(text).not.toContain('Ron waits');
      return popup;
    };
    await page.evaluate(() => window.__skadiSceneTest.previewWaits(true));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 20, seat: 0, zone: 'hand' })
    );
    await page.mouse.move(point.x, point.y);
    const hover = await checkGrid('Ron waits');
    await expect(hover.getByText(/han|Yakuman|No yaku/)).toHaveCount(0);
    await expect(hover).toContainText('3 left');
    await page.screenshot({ path: info.outputPath('kokushi-hover-waits.png') });
    await page.mouse.move(2, 2);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewDrawWaits(true));
    const panels = await waitForDrawPanels(page);
    const frame = (await page.getByTestId('game-table').boundingBox())!;
    const bounds = [];
    for (const panel of (await panels.all()).filter((entry) => entry.visible)) {
      const popup = await checkGrid(panel.label);
      expect(await popup.textContent()).toBe('');
      expect(panel.bounds.x).toBeGreaterThanOrEqual(frame.x);
      expect(panel.bounds.y).toBeGreaterThanOrEqual(frame.y);
      expect(panel.bounds.x + panel.bounds.width).toBeLessThanOrEqual(frame.x + frame.width);
      expect(panel.bounds.y + panel.bounds.height).toBeLessThanOrEqual(frame.y + frame.height);
      bounds.push(panel.bounds);
    }
    for (const [index, a] of bounds.entries())
      for (const b of bounds.slice(index + 1)) {
        expect(
          a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y
        ).toBe(true);
      }
    for (const [seat, id] of [
      [0, 101],
      [2, -2],
    ]) {
      const panel = (await panels.all()).find((entry) => entry.name === `hud-draw-waits-${id}`)!;
      const hand = await page.evaluate(
        (actorSeat) =>
          window.__skadiSceneTest.pointForTile(
            {
              tileId: 108 + actorSeat,
              seat: actorSeat,
              zone: 'reveal',
            },
            false
          ),
        seat
      );
      if (seat === 0) expect(panel.bounds.y + panel.bounds.height).toBeLessThan(hand.y - 15);
      else expect(panel.bounds.y).toBeGreaterThan(hand.y + 15);
    }
    await page.screenshot({ path: info.outputPath('kokushi-draw-waits.png') });
    await page.clock.resume();
  });

  test.afterEach(async ({ page }, info) => {
    const failures = errors.get(page) ?? [];
    if ((info.status !== info.expectedStatus || failures.length > 0) && !page.isClosed()) {
      await info.attach('scene-description', {
        body: JSON.stringify(
          (await page.evaluate(() => window.__skadiSceneTest?.inspect())) ?? {
            error: 'Scene bridge unavailable',
          }
        ),
        contentType: 'application/json',
      });
      await info.attach('scene-image', { body: await page.screenshot(), contentType: 'image/png' });
    }
    expect(failures).toEqual([]);
  });

  test('SKADI-023: Riichi selection toggles its rendered border and retains keyboard focus', async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.__skadiSceneTest.takeTile(0, 69, 0, { canRiichi: { 0: [1], 4: [1] } });
      return window.__skadiSceneTest.whenIdle();
    });
    const button = canvasUi(page).getByRole('button', { name: 'Riichi', exact: true });
    const border = async () =>
      (await hudControls(page)).find((control) => control.id === 'riichi')!.border;
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(await border()).toBe(2);
    await clickHud(page, 'Expand automatic play controls');
    await clickHud(page, 'Riichi');
    await expect(
      canvasUi(page).getByRole('button', { name: 'Expand automatic play controls', exact: true })
    ).toBeVisible();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await border()).toBe(6);
    const selected = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(
      visibleHand(selected)
        .filter((tile) => !tile.locked)
        .map((tile) => tile.tileId)
    ).toEqual([4, 0]);
    expect(
      visibleHand(selected)
        .filter((tile) => tile.locked)
        .every((tile) => !tile.interactive)
    ).toBe(true);
    await clickSceneTile(page, 8);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
    await page.screenshot({ path: test.info().outputPath('riichi-selection-locks.png') });
    await clickHud(page, 'Riichi');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(
      visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect())).every(
        (tile) => !tile.locked
      )
    ).toBe(true);
    expect(await border()).toBe(2);
    await button.focus();
    await button.press('Enter');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(button).toBeFocused();
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
    await clickHud(page, 'Riichi');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await clickSceneTile(page, 4);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([
      { type: 'discard', tile: 4, riichi: true },
    ]);
  });

  test('SKADI-030: final standings stay open until returning to the lobby', async ({ page }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.finishSession());
    await page.clock.runFor(80);
    const fading = (await page.evaluate(() => window.__skadiSceneTest.roundResults())).sessionAlpha;
    expect(fading).toBeGreaterThan(0);
    expect(fading).toBeLessThan(1);
    await page.clock.runFor(160);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).sessionAlpha).toBe(
      1
    );
    await page.clock.runFor(35);
    for (let index = 0; index < 4; index++) {
      const rows = (await page.evaluate(() => window.__skadiSceneTest.roundResults())).sessionRows;
      expect(rows.map((row) => row.name)).toEqual([
        'session-result-101',
        'session-result--1',
        'session-result--2',
        'session-result--3',
      ]);
      for (let row = 0; row < 4; row++) {
        if (row < index) expect(rows[row].alpha).toBe(1);
        else if (row > index) expect(rows[row].alpha).toBe(0);
        else {
          expect(rows[row].alpha).toBeGreaterThan(0.4);
          expect(rows[row].alpha).toBeLessThan(0.65);
        }
      }
      // Duplicate end notifications must not restart rows that are already revealed.
      if (index === 1) await page.evaluate(() => window.__skadiSceneTest.finishSession());
      if (index < 3) await page.clock.runFor(500);
    }
    await page.clock.runFor(275);
    expect(
      (await page.evaluate(() => window.__skadiSceneTest.roundResults())).sessionRows.map(
        (row) => row.alpha
      )
    ).toEqual([1, 1, 1, 1]);
    const dialog = canvasUi(page).getByRole('dialog', { name: 'Game results' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('row')).toHaveCount(4);
    await expect(dialog).toContainText('42,000');
    await expect(dialog).toContainText('Eidolon 1');
    await expect(dialog.getByText('Coins: +0', { exact: true })).toHaveCount(4);
    await expect(dialog.getByText('Rating: +0', { exact: true })).toHaveCount(3);
    await expect(dialog).toContainText('Rating: Novice · 0 (+0)');
    await page.clock.fastForward(30_000);
    await expect(dialog).toBeVisible();
    await page.screenshot({ path: 'test-results/skadi-final-results.png' });
    await clickHud(page, 'Return to lobby');
    await expect(page.getByRole('button', { name: 'Play with AI' })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect(page.locator('canvas')).toBeHidden();
  });

  test('SKADI-030: copy the replay link immediately and open it as soon as the file is ready', async ({
    page,
  }, info) => {
    const ui = canvasUi(page);
    const id = '00000000-0000-4000-8000-000000000123';
    const link = new URL('/replay/' + id, page.url()).href;
    const requests: string[] = [];
    let publish!: () => void;
    const published = new Promise<void>((resolve) => {
      publish = resolve;
    });
    await page.route('**/replays/' + id + '.json', async (route) => {
      requests.push(route.request().method());
      await published;
      await route.fulfill({ status: 200, contentType: 'application/json' });
    });
    await page.evaluate((replayLink) => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (value: string) => {
            document.body.dataset.copiedReplay = value;
          },
        },
      });
      window.__skadiSceneTest.finishSession(true, replayLink);
    }, link);
    const open = ui.getByRole('button', { name: 'Open replay', exact: true });
    const copy = ui.getByRole('button', { name: 'Copy link', exact: true });
    await expect(open).toBeDisabled();
    await expect(ui.getByText('Replay saving…', { exact: true })).toBeHidden();
    await expect(copy).toBeEnabled();
    await copy.click();
    expect(await page.evaluate(() => document.body.dataset.copiedReplay)).toBe(link);
    await expect(ui.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
    await expect(ui.getByText('Replay link copied', { exact: true })).toBeHidden();
    expect(requests).toEqual(['HEAD']);
    publish();
    await expect(open).toBeEnabled();
    await expect(copy).toBeEnabled();
    await page.screenshot({ path: info.outputPath('published-replay.png') });
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
      document.execCommand = () => false;
    });
    await copy.click();
    await expect(ui.getByRole('button', { name: 'Copy unavailable', exact: true })).toBeVisible();
    await expect(copy).toBeEnabled();
  });

  test('SKADI-030: final standings show settled rating and coin gains and losses', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.finishSession(true));
    await page.clock.runFor(2200);
    const dialog = canvasUi(page).getByRole('dialog', { name: 'Game results' });
    const winner = dialog.getByRole('row', { name: 'You', exact: true });
    await expect(winner).toContainText('Rookie · 120 (+30)');
    await expect(winner).toContainText('Coins: +1,350');
    const second = dialog.getByRole('row', { name: 'Player 2', exact: true });
    await expect(second).toContainText('Novice · 100 (-10)');
    await expect(second).toContainText('Coins: +150');
    const third = dialog.getByRole('row', { name: 'Player 3', exact: true });
    await expect(third).toContainText('Novice · 77 (-3)');
    await expect(third).toContainText('Coins: -350');
    await expect(dialog.getByRole('row', { name: 'Player 4', exact: true })).toContainText(
      'Coins: -650'
    );
    expect(
      (await page.evaluate(() => window.__skadiSceneTest.roundResults())).sessionRows.map(
        (row) => row.alpha
      )
    ).toEqual([1, 1, 1, 1]);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('session-results-ranked.png');
    await page.clock.resume();
    await page.setViewportSize({ width: 640, height: 480 });
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(page.getByTestId('game-table')).toHaveScreenshot(
      'session-results-ranked-compact.png'
    );
  });

  test('SKADI-041: complete player blocks cast soft shadows behind portraits, names and ranks', async ({
    page,
  }) => {
    const shadows = await page.evaluate(() => window.__skadiSceneTest.avatarShadows());
    expect(shadows).toHaveLength(4);
    expect(
      shadows.every((shadow) => shadow.blur > 0 && shadow.offsetY > 0 && !shadow.clipped)
    ).toBe(true);
    await page.screenshot({ path: test.info().outputPath('player-block-shadows.png') });
  });

  test('SKADI-040: diagonal welcome portraits slide out on countdown and manual readiness', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => {
      window.__skadiSceneTest.setConnection(true, 80);
      window.__skadiSceneTest.previewGreeting();
    });
    await page.clock.runFor(200);
    await expect(canvasUi(page).getByRole('timer', { name: 'Welcome countdown' })).toHaveText('7');
    await expect(canvasUi(page).getByRole('dialog', { name: 'Welcome to the table' })).toHaveText(
      'Ready to play 7'
    );
    const opening = await page.evaluate(() => window.__skadiSceneTest.greeting());
    expect(opening.statusUnderneath).toBe(true);
    expect(opening.panels).toHaveLength(4);
    expect(new Set(opening.panels.map((panel) => panel.background)).size).toBe(4);
    expect(opening.panels.map((panel) => panel.background)).toEqual([
      '#572B34',
      '#57491F',
      '#234A3A',
      '#273D5C',
    ]);
    expect(opening.panels.every((panel) => panel.x === 0 && panel.y === 0)).toBe(true);
    expect(opening.panels.every((panel) => panel.outline.length >= 3)).toBe(true);
    const shared = (a: number[][], b: number[][]) =>
      a.filter(([x, y]) =>
        b.some(([bx, by]) => Math.abs(bx - x) < 1e-8 && Math.abs(by - y) < 1e-8)
      );
    expect(shared(opening.panels[0].outline, opening.panels[2].outline)).toHaveLength(2);
    expect(shared(opening.panels[1].outline, opening.panels[3].outline)).toHaveLength(0);
    for (const index of [0, 1]) {
      const opposite = opening.panels[index + 2].outline;
      expect(opposite).toHaveLength(opening.panels[index].outline.length);
      for (const [x, y] of opening.panels[index].outline)
        expect(
          opposite.some(([ox, oy]) => Math.abs(ox + x - 1) < 1e-8 && Math.abs(oy + y - 1) < 1e-8)
        ).toBe(true);
    }
    for (const panel of opening.panels)
      expect(panel.portrait.shadow).toEqual({ color: 'rgba(0, 0, 0, 1)', blur: 30, x: 5, y: 5 });
    await expect
      .poll(async () =>
        (await page.evaluate(() => window.__skadiSceneTest.greeting())).panels.every(
          (panel) =>
            panel.portrait.loaded &&
            panel.portrait.height > 300 &&
            !panel.portrait.source.includes('Avatar')
        )
      )
      .toBe(true);
    const button = await canvasUi(page)
      .getByRole('button', { name: 'Ready to play', exact: true })
      .boundingBox();
    const timer = await canvasUi(page)
      .getByRole('timer', { name: 'Welcome countdown' })
      .boundingBox();
    const table = (await page.getByTestId('game-table').boundingBox())!;
    for (const panel of opening.panels)
      expect(Math.abs(panel.portrait.headSize - table.height * 0.19 * 1.25)).toBeLessThan(1);
    expect(button.x).toBeGreaterThan(table.x + table.width * 0.7);
    expect(button.y).toBeGreaterThan(table.y + table.height * 0.85);
    expect(timer.x).toBeGreaterThan(button.x + button.width * 0.85);
    expect(timer.y).toBeLessThan(button.y + button.height * 0.25);
    await page
      .getByTestId('game-table')
      .screenshot({ path: test.info().outputPath('welcome-countdown.png') });
    await page.clock.fastForward(6600);
    expect(await page.evaluate(() => window.__skadiSceneTest.readyResponses())).toBe(0);
    await page.clock.runFor(250);
    expect(await page.evaluate(() => window.__skadiSceneTest.readyResponses())).toBe(1);
    await page.clock.runFor(150);
    const moving = await page.evaluate(() => window.__skadiSceneTest.greeting());
    expect(moving.visible).toBe(true);
    expect(moving.panels[0].y).toBeGreaterThan(0);
    expect(moving.panels[1].x).toBeGreaterThan(0);
    expect(moving.panels[2].y).toBeLessThan(0);
    expect(moving.panels[3].x).toBeLessThan(0);
    await page
      .getByTestId('game-table')
      .screenshot({ path: test.info().outputPath('welcome-exit.png') });
    await page.clock.runFor(500);
    await expect(canvasUi(page).getByRole('dialog', { name: 'Welcome to the table' })).toBeHidden();
    expect((await page.evaluate(() => window.__skadiSceneTest.greeting())).picking).toBe(false);
    await page.clock.runFor(1000);
    await page.evaluate(() => window.__skadiSceneTest.previewGreeting(true));
    await page.clock.runFor(400);
    await clickHud(page, 'Ready to play');
    await page.clock.runFor(300);
    expect(
      (await page.evaluate(() => window.__skadiSceneTest.greeting())).panels[0].y
    ).toBeGreaterThan(0);
    await page.clock.runFor(400);
    await expect(canvasUi(page).getByRole('dialog', { name: 'Welcome to the table' })).toBeHidden();
    await page.clock.fastForward(8000);
    expect(await page.evaluate(() => window.__skadiSceneTest.readyResponses())).toBe(1);
    await page.clock.resume();
    await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
    await page.evaluate(() => window.__skadiSceneTest.previewGreeting());
    await page.clock.runFor(400);
    await clickHud(page, 'Ready to play');
    await page.clock.runFor(16);
    await expect(canvasUi(page).getByRole('dialog', { name: 'Welcome to the table' })).toBeHidden();
    expect((await page.evaluate(() => window.__skadiSceneTest.greeting())).picking).toBe(false);
    await page.clock.resume();
  });

  test('SKADI-039: compact automatic controls expand and collapse together with animation', async ({
    page,
  }) => {
    const toggles = async () =>
      (await hudControls(page)).filter(
        (button) => button.id.startsWith('auto-') && button.id !== 'auto-expand'
      );
    const checkPopup = async () => {
      const rows = await toggles();
      const tab = (await hudControls(page)).find((button) => button.id === 'auto-expand')!;
      const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
      expect(rows).toHaveLength(4);
      for (const [index, row] of rows.entries()) {
        expect(row.border).toBe(0);
        expect(Math.abs(row.x - row.width / 2 - canvas.x)).toBeLessThan(1);
        expect(Math.abs(row.x + row.width / 2 - (tab.x - tab.width / 2))).toBeLessThan(1);
        // A 54-unit row spans 40.5 device pixels at the default test size.
        if (index) expect(Math.abs(row.y - rows[index - 1].y - row.height)).toBeLessThanOrEqual(1);
      }
      expect(tab.border).toBe(0);
      expect(Math.abs(tab.y - (rows[0].y + rows[3].y) / 2)).toBeLessThan(1);
      return rows;
    };
    const compact = await checkPopup();
    const icons = async () =>
      (await canvasUi(page).all()).filter((control) => /^hud-auto-.*-icon$/.test(control.name));
    const compactIcons = await icons();
    expect(compactIcons).toHaveLength(4);
    expect(compactIcons.every((icon) => icon.visible)).toBe(true);
    await page.screenshot({ path: test.info().outputPath('automatic-compact.png') });
    const labels = () => page.evaluate(() => window.__skadiSceneTest.automationText());
    const compactText = await labels();
    expect(new Set(compact.map((button) => button.width)).size).toBe(1);
    expect(compact[0].width).toBeLessThan(50);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await clickHud(page, 'Expand automatic play controls');
    await page.clock.runFor(96);
    const growing = await toggles();
    expect(growing[0].width).toBeGreaterThan(compact[0].width);
    await page.clock.runFor(160);
    const expanded = await checkPopup();
    expect((await icons()).filter((icon) => icon.visible).map((icon) => icon.name)).toEqual(
      compactIcons.map((icon) => icon.name)
    );
    expect((await labels()).map((label) => label.text)).toEqual(compact.map((row) => row.label));
    for (const label of await labels()) {
      expect(label.fontSize).toBeLessThanOrEqual(Math.ceil(20 * label.ratio));
      expect(label.textWidth).toBeLessThanOrEqual(label.availableWidth + 1);
    }
    expect(new Set(expanded.map((button) => button.width)).size).toBe(1);
    expect(expanded[0].width).toBeGreaterThan(growing[0].width);
    await expect(
      canvasUi(page).getByRole('button', { name: 'Collapse automatic play controls', exact: true })
    ).toHaveAttribute('aria-expanded', 'true');
    await page.screenshot({ path: test.info().outputPath('automatic-expanded.png') });
    await clickHud(page, 'Automatic winning');
    await expect(
      canvasUi(page).getByRole('button', { name: 'Automatic winning', exact: true })
    ).toHaveAttribute('aria-pressed', 'true');
    await clickHud(page, 'Automatic winning');
    await clickHud(page, 'Collapse automatic play controls');
    await page.clock.runFor(96);
    expect((await toggles())[0].width).toBeLessThan(expanded[0].width);
    await page.clock.runFor(160);
    expect((await checkPopup()).map((button) => button.width)).toEqual(
      compact.map((button) => button.width)
    );
    expect((await labels()).map((label) => label.fontSize)).toEqual(
      compactText.map((label) => label.fontSize)
    );
    for (const [width, height] of [
      [1920, 1200],
      [640, 480],
      [960, 720],
    ]) {
      // ResizeObserver/GUI layout must settle on real frames before taking the
      // baseline or picking controls; advancing only the mocked clock can race it.
      await page.clock.resume();
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      const before = await labels();
      if (width === 1920) expect(before[3].ratio).toBeGreaterThan(1);
      for (let repeat = 0; repeat < 2; repeat++) {
        await clickHud(page, 'Expand automatic play controls');
        await page.clock.runFor(350);
        for (const label of await labels()) {
          expect(label.fontSize).toBeLessThanOrEqual(Math.ceil(20 * label.ratio));
          expect(label.textWidth).toBeLessThanOrEqual(label.availableWidth + 1);
        }
        await clickHud(page, 'Collapse automatic play controls');
        await page.clock.runFor(350);
        const collapsed = await labels();
        expect((await icons()).filter((icon) => icon.visible)).toHaveLength(4);
        expect(
          (await canvasUi(page).all())
            .filter((control) => /^hud-auto-.*-long$/.test(control.name))
            .every((control) => !control.visible)
        ).toBe(true);
        for (const label of collapsed) {
          expect(label.fontSize).toBeLessThanOrEqual(Math.ceil(20 * label.ratio));
          expect(label.textWidth, JSON.stringify({ width, label })).toBeLessThanOrEqual(
            label.availableWidth + 1
          );
        }
        expect(collapsed[3].fontSize).toBe(before[3].fontSize);
      }
    }
    await page.clock.resume();
  });

  test('SKADI-057: a late character selection updates game avatars, declarations and the winner portrait', async ({
    page,
  }) => {
    await page.evaluate(() => window.__skadiSceneTest.previewCharacter('female2_bond'));
    await expect
      .poll(async () => await page.evaluate(() => window.__skadiSceneTest.characterAssignments()))
      .toContainEqual({ actor: 'self', character: 'female2_bond' });
    await expect
      .poll(async () => (await page.evaluate(() => window.__skadiSceneTest.avatars()))[0].source)
      .toContain('female2_bondAvatar.avif');
    const bots = (await page.evaluate(() => window.__skadiSceneTest.avatars())).slice(1);
    expect(bots.every((avatar) => avatar.source.includes('charbotAvatar'))).toBe(true);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewHud('self', 'ron'));
    await page.clock.runFor(400);
    expect((await page.evaluate(() => window.__skadiSceneTest.announcements()))[0]).toMatchObject({
      actor: 'self',
      character: 'female2_bond',
      portraitLoaded: true,
    });
    await page.clock.runFor(900);
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron', false, true));
    await page.clock.runFor(5000);
    await finishWinnerAnimations(page);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).portrait).toContain(
      'female2_bond.avif'
    );
    await page.clock.resume();
  });

  test('SKADI-107: hover stays lifted and follows the pointer during another player draw', async ({
    page,
  }, info) => {
    await page.clock.install();
    await page.evaluate(() => window.__skadiSceneTest.previewTileMatches());
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await clickSceneTile(page, 0);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const first = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 4, seat: 0, zone: 'hand' })
    );
    const latest = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 8, seat: 0, zone: 'hand' })
    );
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const inspect = () => page.evaluate(() => window.__skadiSceneTest.inspect());
    const ownTile = (scene: SceneDescription, id: number) =>
      visibleHand(scene).find((tile) => tile.tileId === id)!;
    const matches = (scene: SceneDescription) =>
      scene.tiles
        .filter((tile) => tile.visible && tile.matched)
        .map((tile) => tile.tileId)
        .sort((a, b) => a - b);
    await page.mouse.move(first.x, first.y);
    await page.clock.runFor(800);
    let scene = await inspect();
    expect(ownTile(scene, 4).hoverOffset).toBeCloseTo(-0.6);
    expect(ownTile(scene, 4).position[0]).toBe(0);
    expect(matches(scene)).toEqual([5, 6]);
    await page.evaluate(() => window.__skadiSceneTest.takeTile(-1, 60, 1));
    await page.clock.runFor(32);
    scene = await inspect();
    expect(scene.activity.presentation.busy).toBe(true);
    expect(visibleHand(scene).every((tile) => !tile.interactive)).toBe(true);
    await page.mouse.move(latest.x, latest.y);
    await page.clock.runFor(100);
    scene = await inspect();
    expect(scene.activity.presentation.busy).toBe(true);
    expect(ownTile(scene, 8).hoverOffset).toBeCloseTo(-0.6);
    expect(matches(scene)).toEqual([9]);
    expect((await page.evaluate(() => window.__skadiSceneTest.doraHighlights()))[0].border).toBe(0);
    await page.mouse.click(latest.x, latest.y);
    expect((await inspect()).actions).toEqual([{ type: 'discard', tile: 0, riichi: false }]);
    await page.screenshot({ path: info.outputPath('hover-during-draw.png') });
    try {
      await settlePresentation(page, 128);
    } catch (error) {
      await info.attach('hover-state.json', {
        body: JSON.stringify(await inspect()),
        contentType: 'application/json',
      });
      throw error;
    }
    await page.clock.runFor(800);
    scene = await inspect();
    expect(ownTile(scene, 4).hoverOffset).toBeCloseTo(0);
    expect(ownTile(scene, 8).hoverOffset).toBeCloseTo(-0.6);
    expect(matches(scene)).toEqual([9]);
    expect(scene.activity.errors).toEqual([]);
    await page.mouse.move(0, 0);
    await page.clock.runFor(200);
    scene = await inspect();
    expect(ownTile(scene, 8).hoverOffset).toBeCloseTo(0);
    expect(matches(scene)).toEqual([]);
    await page.clock.resume();
  });

  test('SKADI-038: bot avatars and action portraits use the welcome screen character', async ({
    page,
  }) => {
    const avatars = await page.evaluate(() => window.__skadiSceneTest.avatars());
    expect(avatars[0].source).toContain('female5Avatar');
    expect(avatars.slice(1).every((avatar) => avatar.source.includes('charbotAvatar'))).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.previewHud('shimocha', 'pon'));
    await expect
      .poll(async () => (await page.evaluate(() => window.__skadiSceneTest.announcements()))[0])
      .toMatchObject({
        actor: 'shimocha',
        character: 'charbot',
        portraitLoaded: true,
      });
  });

  test('SKADI-037: hand hover highlights matching public tiles and indicators, including red fives', async ({
    page,
  }) => {
    for (const red of [false, true]) {
      await page.evaluate((aka) => window.__skadiSceneTest.previewTileMatches(aka), red);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const before = await page.evaluate(() => window.__skadiSceneTest.doraHighlights());
      expect(before[0].content?.width).toBeGreaterThan(0);
      const point = await page.evaluate(
        (tileId) => window.__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' }),
        red ? 16 : 4
      );
      await page.mouse.move(point.x, point.y);
      await expect
        .poll(async () =>
          (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles
            .filter((tile) => tile.visible && tile.matched)
            .map((tile) => tile.tileId)
            .sort((a, b) => a - b)
        )
        .toEqual(red ? [17, 19] : [5, 6]);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const highlights = await page.evaluate(() => window.__skadiSceneTest.doraHighlights());
      expect(highlights[0]).toMatchObject({ border: 3, background: '#94bfee' });
      expect(highlights.map((face) => face.content)).toEqual(before.map((face) => face.content));
      expect(highlights.slice(1).every((face) => face.border === 0)).toBe(true);
      await page.screenshot({
        path: test.info().outputPath(red ? 'matching-red.png' : 'matching-tiles.png'),
      });
      await page.mouse.move(450, red ? 60 : 500);
      await expect
        .poll(async () =>
          (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.some(
            (tile) => tile.matched
          )
        )
        .toBe(false);
      expect((await page.evaluate(() => window.__skadiSceneTest.doraHighlights()))[0].border).toBe(
        0
      );
    }
    await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 80, seat: 0, zone: 'hand' })
    );
    await page.mouse.move(point.x, point.y);
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.find(
            (tile) => tile.visible && tile.tileId === 80 && tile.zone === 'hand'
          )?.hoverOffset
      )
      .toBeLessThan(0);
    await page.mouse.click(point.x, point.y);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
  });

  test('SKADI-036: locked riichi and post-chi tiles are dimmed and ignore pointer input', async ({
    page,
  }) => {
    await page.evaluate(() => window.__skadiSceneTest.restoreRiichi());
    await page.evaluate(() => window.__skadiSceneTest.takeTile(24, 65, 0, { canTsumo: true }));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    let current = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(visibleHand(current).filter((tile) => tile.locked)).toHaveLength(13);
    expect(visibleHand(current).find((tile) => tile.tileId === 24)?.interactive).toBe(true);
    expect(
      visibleHand(current)
        .filter((tile) => tile.locked)
        .every((tile) => !tile.interactive)
    ).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
    await page.evaluate(() => window.__skadiSceneTest.previewChiLocks());
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    current = await page.evaluate(() => window.__skadiSceneTest.inspect());
    const locked = visibleHand(current).filter((tile) => tile.locked);
    expect(locked.map((tile) => tile.tileId).sort((a, b) => a - b)).toEqual([0, 12]);
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 12, seat: 0, zone: 'hand' })
    );
    await page.mouse.move(point.x, point.y);
    await page.waitForTimeout(200);
    await page.mouse.click(point.x, point.y);
    const ignored = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(ignored.actions).toEqual([]);
    expect(visibleHand(ignored).find((tile) => tile.tileId === 12)?.position).toEqual(
      locked.find((tile) => tile.tileId === 12)!.position
    );
    await page.screenshot({ path: test.info().outputPath('locked-chi.png') });
    await clickSceneTile(page, 16);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    current = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(current.actions).toEqual([{ type: 'discard', tile: 16, riichi: false }]);
    expect(current.tiles.find((tile) => tile.visible && tile.tileId === 16)?.locked).toBe(false);
  });

  test('SKADI-035: animated dora follows indicators across hand, rivers and melds', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewDora([0]));
    await page.clock.runFor(64);
    let current = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(current.tiles.find((tile) => tile.visible && tile.tileId === 4)?.dora).toBe(true);
    expect(current.tiles.find((tile) => tile.visible && tile.tileId === 8)?.dora).toBe(false);
    const shimmer = async () =>
      (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.find(
        (tile) => tile.visible && tile.tileId === 4
      )?.shimmer;
    expect(await shimmer()).toEqual({ count: 1, active: true, pickable: false });
    await page.clock.runFor(150);
    await page.screenshot({ path: test.info().outputPath('dora-hand.png') });
    await page.clock.runFor(300);
    expect((await shimmer())?.active).toBe(true);
    await page.clock.runFor(600);
    expect((await shimmer())?.active).toBe(false);
    await page.clock.runFor(1800);
    expect((await shimmer())?.active).toBe(false);
    await page.clock.runFor(150);
    expect((await shimmer())?.active).toBe(true);
    await page.clock.resume();
    await clickSceneTile(page, 4);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    current = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(
      current.tiles.find((tile) => tile.visible && tile.tileId === 4 && tile.zone === 'discard')
        ?.dora
    ).toBe(true);
    await page.evaluate(() =>
      window.__skadiSceneTest.declareMeld(1, {
        type: 'pon',
        tileIds: [4, 5, 6],
        takenId: 4,
        takenFrom: 101,
      })
    );
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    current = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(
      current.tiles
        .filter((tile) => tile.visible && tile.zone === 'meld' && [4, 5, 6].includes(tile.tileId))
        .every((tile) => tile.dora)
    ).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.previewDora([4]));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    current = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(current.tiles.find((tile) => tile.visible && tile.tileId === 8)?.dora).toBe(true);
    expect(
      current.tiles
        .filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat !== 0)
        .every((tile) => !tile.dora)
    ).toBe(true);
  });

  test('dora shimmer crosses the full face rim and printed value', async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewDora([], false));
    await page.clock.runFor(64);
    const sample = () =>
      page.evaluate(async () => {
        void window.__skadiUi.frame();
        const canvas = document.querySelector<
          HTMLCanvasElement & {
            skadiScene(): {
              projection: number[];
              tileModel: string;
              tiles: Array<{ id: number; seat: number; zone: string; matrix: number[] }>;
            };
          }
        >('.applicationCanvas')!;
        const scene = canvas.skadiScene();
        const gl = canvas.getContext('webgl2')!;
        const transform = (m: number[], p: number[]) =>
          [0, 1, 2, 3].map((row) =>
            p.reduce((sum, value, col) => sum + m[col * 4 + row] * value, 0)
          );
        const length = (26 / 19) * 3.6,
          width = 3.6,
          top = ((15 / 19) * 3.6) / 2;
        const radius = scene.tileModel === 'rounded' ? width * 0.1 : (1.25 / 19) * width;
        const rimY = top - radius * (1 - Math.sqrt(0.75));
        const points = [
          [-length / 2 + radius / 2, rimY, 0],
          [length / 2 - radius / 2, rimY, 0],
          [0, rimY, -width / 2 + radius / 2],
          [0, rimY, width / 2 - radius / 2],
          ...[-0.8, 0, 0.8].flatMap((x) => [-0.6, 0, 0.6].map((z) => [x, top + 0.002, z])),
        ];
        return [4, 8].map((id) => {
          const tile = scene.tiles.find(
            (candidate: any) =>
              candidate.id === id && candidate.seat === 0 && candidate.zone === 'hand'
          );
          return points.map((point) => {
            const clip = transform(scene.projection, transform(tile!.matrix, [...point, 1]));
            const pixel = new Uint8Array(4);
            gl.readPixels(
              Math.floor(((clip[0] / clip[3] + 1) / 2) * canvas.width),
              Math.floor(((clip[1] / clip[3] + 1) / 2) * canvas.height),
              1,
              1,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              pixel
            );
            return (pixel[0] + pixel[1] + pixel[2]) / 3;
          });
        });
      });
    const baseline = await sample();
    await page.evaluate(() => window.__skadiSceneTest.previewDora([0], false));
    const frames: number[][][] = [];
    for (let step = 0; step < 26; step++) {
      await page.clock.runFor(40);
      frames.push(await sample());
      if (step === 12)
        await page.screenshot({ path: info.outputPath('full-face-dora-shimmer.png') });
    }
    await info.attach('dora-sweep-probes.json', {
      body: JSON.stringify({ baseline, frames }),
      contentType: 'application/json',
    });
    // The four rim probes lie outside the inset value rectangle. The darkest
    // inner probe checks the printed ink, which is submitted as a separate decal.
    for (let edge = 0; edge < 4; edge++) {
      expect(
        Math.max(...frames.map((frame) => frame[0][edge])) - baseline[0][edge]
      ).toBeGreaterThan(3);
    }
    const ink = baseline[0].slice(4);
    const darkest = ink.indexOf(Math.min(...ink)) + 4;
    expect(baseline[0][darkest]).toBeLessThan(180);
    expect(
      Math.max(...frames.map((frame) => frame[0][darkest])) - baseline[0][darkest]
    ).toBeGreaterThan(20);
    for (const frame of frames) {
      expect(
        Math.max(...frame[1].map((value, i) => Math.abs(value - baseline[1][i])))
      ).toBeLessThanOrEqual(1);
    }
    await page.clock.resume();
  });

  test('SKADI-034: private furiten status appears at the bottom and clears with the hand', async ({
    page,
  }) => {
    const status = canvasUi(page).getByRole('status').filter({ hasText: 'Furiten' });
    await expect(status).toBeHidden();
    await page.evaluate(() => window.__skadiSceneTest.previewFuriten(true));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(status).toBeVisible();
    const canvas = (await page.locator('canvas').boundingBox())!;
    const furiten = (await page.evaluate(() => window.__skadiSceneTest.gameStatus())).furiten;
    expect(furiten.background).toBe('#803b47');
    expect(Math.abs(furiten.centerX - (canvas.x + (163 / 1280) * canvas.width))).toBeLessThan(2);
    expect(
      Math.abs(furiten.bottom - (canvas.y + canvas.height - (16 / 1280) * canvas.width))
    ).toBeLessThan(2);
    await page.screenshot({ path: test.info().outputPath('furiten.png') });
    await page.evaluate(() => window.__skadiSceneTest.previewFuriten(false));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(status).toBeHidden();
    await page.evaluate(() => window.__skadiSceneTest.previewFuriten(true));
    await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
    await expect(status).toBeHidden();
  });

  test('automatic controls respond during declarations without interrupting table playback', async ({
    page,
  }) => {
    await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() =>
      window.__skadiSceneTest.declareMeld(1, {
        type: 'pon',
        tileIds: [0, 1, 2],
        takenId: 0,
        takenFrom: 101,
      })
    );
    await page.clock.runFor(64);
    const toggle = canvasUi(page).getByRole('button', { name: 'Automatic winning', exact: true });
    for (const pressed of [true, false, true]) {
      await clickHud(page, 'Automatic winning');
      await page.clock.runFor(32);
      await expect(toggle).toHaveAttribute('aria-pressed', String(pressed));
      expect((await page.evaluate(() => window.__skadiSceneTest.announcements())).length).toBe(1);
    }
    await page.clock.runFor(2400);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await page.clock.resume();
  });

  test('a hand click discards while the local chi is still being placed', async ({ page }) => {
    await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() =>
      window.__skadiSceneTest.declareMeld(0, {
        type: 'chi',
        tileIds: [0, 4, 8],
        takenId: 0,
        takenFrom: -1,
      })
    );
    await page.clock.runFor(1264);
    const before = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(before.activity.presentation.busy).toBe(true);
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 12, seat: 0, zone: 'hand' }, false)
    );
    await page.mouse.click(point.x, point.y);
    await page.clock.runFor(32);
    const moving = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(moving.actions).toEqual([{ type: 'discard', tile: 12, riichi: false }]);
    const discard = moving.tiles.find((tile) => tile.tileId === 12 && tile.zone === 'discard');
    expect(discard?.animations.discard).toBe(1);
    expect(discard?.visible).toBe(true);
    expect(discard?.matched).toBe(false);
    expect(moving.activity.presentation.busy).toBe(true);
    await page.clock.runFor(1600);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toHaveLength(1);
    await page.clock.resume();
  });

  test('SKADI-033: automatic controls preserve hand order and reset only round-scoped settings', async ({
    page,
  }) => {
    const toggles = () =>
      Promise.all(
        [
          'Automatic sorting',
          'Automatic winning',
          'Automatic pass of melds',
          'Automatic draw and discard',
        ].map(
          async (name) =>
            (await canvasUi(page).getByRole('button', { name, exact: true }).snapshot()).pressed
        )
      );
    expect(await toggles()).toEqual([true, false, false, false]);
    await clickHud(page, 'Expand automatic play controls');
    await clickHud(page, 'Automatic sorting');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(
      canvasUi(page).getByRole('button', { name: 'Collapse automatic play controls', exact: true })
    ).toBeVisible();
    await clickSceneTile(page, 4);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(
      canvasUi(page).getByRole('button', { name: 'Expand automatic play controls', exact: true })
    ).toBeVisible();
    expect(
      visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect())).at(-1)?.tileId
    ).toBe(0);
    await clickHud(page, 'Automatic sorting');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(
      visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect()))[0].tileId
    ).toBe(0);
    await clickHud(page, 'Automatic winning');
    await clickHud(page, 'Automatic pass of melds');
    await clickHud(page, 'Automatic draw and discard');
    await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
    expect(await toggles()).toEqual([true, false, false, true]);
    await clickHud(page, 'Automatic draw and discard');
    await expect(
      canvasUi(page).getByRole('button', { name: 'Automatic draw and discard', exact: true })
    ).toHaveAttribute('aria-pressed', 'false');
    await page.screenshot({ path: test.info().outputPath('automatic-controls.png') });
  });

  test('SKADI-033: automatic play delays discards and prioritizes winning over draw-and-discard', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await clickHud(page, 'Automatic draw and discard');
    await page.clock.runFor(500);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
    await page.clock.runFor(1800);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([
      { type: 'discard', tile: 0, riichi: false },
    ]);
    await clickHud(page, 'Automatic winning');
    await page.evaluate(() => window.__skadiSceneTest.takeTile(24, 65, 0, { canTsumo: true }));
    await page.clock.runFor(2400);
    expect(await page.evaluate(() => window.__skadiSceneTest.automaticResponses())).toEqual([
      'tsumo',
    ]);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toHaveLength(1);
    await page.clock.resume();
  });

  test('SKADI-033: automatic meld passing hides choices while keeping a ron available', async ({
    page,
  }) => {
    await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
    await clickHud(page, 'Automatic pass of melds');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    // A reaction window follows another player's discard.
    await page.evaluate(() => window.__skadiSceneTest.offerMelds());
    await page.clock.runFor(500);
    expect(
      (await hudControls(page)).filter((button) => ['chi', 'pon', 'kan'].includes(button.id))
    ).toEqual([]);
    expect(await page.evaluate(() => window.__skadiSceneTest.automaticResponses())).toEqual([]);
    await page.clock.runFor(1800);
    expect(await page.evaluate(() => window.__skadiSceneTest.automaticResponses())).toEqual([
      'pass',
    ]);
    await page.evaluate(() => window.__skadiSceneTest.offerMelds(true));
    await page.clock.runFor(2000);
    expect((await hudControls(page)).some((button) => button.id === 'ron')).toBe(true);
    expect(await page.evaluate(() => window.__skadiSceneTest.automaticResponses())).toEqual([
      'pass',
    ]);
    await page.clock.resume();
  });

  clockedTest(
    'SKADI-042: decision timer appears after the incoming tile finishes moving',
    async ({ page }) => {
      await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate(() => {
        window.__skadiSceneTest.previewTiming('decision');
        window.__skadiSceneTest.takeTile(24, 65);
      });
      await page.clock.runFor(80);
      expect(
        (await page.evaluate(() => window.__skadiSceneTest.inspect())).activity.presentation.busy
      ).toBe(true);
      expect((await page.evaluate(() => window.__skadiSceneTest.gameStatus())).clock.visible).toBe(
        false
      );
      await expect(canvasUi(page).getByRole('timer', { name: 'Decision time' })).toBeHidden();
      await settlePresentation(page);
      await page.clock.runFor(32);
      expect(
        (await page.evaluate(() => window.__skadiSceneTest.inspect())).activity.presentation.busy
      ).toBe(false);
      expect((await page.evaluate(() => window.__skadiSceneTest.gameStatus())).clock.visible).toBe(
        true
      );
      await expect(canvasUi(page).getByRole('timer', { name: 'Decision time' })).toBeVisible();
      await page.clock.resume();
    }
  );

  test('SKADI-027: decision clocks keep counting offline and signal bars reflect measured latency', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewTiming('decision'));
    await page.clock.runFor(100);
    const statusWidget = () => page.evaluate(() => window.__skadiSceneTest.gameStatus());
    expect(await statusWidget()).toMatchObject({
      timer: '20+5',
      signalBars: 4,
      connection: '80 ms',
    });
    const fresh = await statusWidget();
    expect(fresh.clock.fontSize).toBeGreaterThan(30);
    expect(fresh.clock.shadowBlur).toBeGreaterThan(0);
    await page.screenshot({ path: 'test-results/skadi-timer-fresh.png' });
    await page.clock.fastForward(5000);
    expect((await statusWidget()).timer).toBe('20+0');
    await page.clock.fastForward(2000);
    expect((await statusWidget()).timer).toBe('18+0');
    await page.evaluate(() => window.__skadiSceneTest.setConnection(false));
    await page.clock.fastForward(3000);
    expect(await statusWidget()).toMatchObject({
      timer: '15+0',
      signalBars: 0,
      connection: 'Disconnected',
    });
    await page.evaluate(() => window.__skadiSceneTest.setConnection(true, 450));
    await page.clock.runFor(100);
    const restored = await statusWidget();
    expect(restored).toMatchObject({ timer: '15+0', signalBars: 2, connection: '450 ms' });
    expect(restored.clock.color).not.toBe(fresh.clock.color);
    expect(restored.bars[0].height).toBeGreaterThan(0);
    for (let index = 1; index < restored.bars.length; index++)
      expect(restored.bars[index].height).toBeGreaterThan(restored.bars[index - 1].height);
    expect(restored.bars[0].color).toBe(restored.bars[1].color);
    expect(restored.bars[1].color).not.toBe(restored.bars[2].color);
    await page.screenshot({ path: 'test-results/skadi-timers.png' });
    await page.evaluate(() =>
      window.__skadiSceneTest.previewTiming('decision', { seat: 1, reserveMs: 15_000 })
    );
    await page.clock.runFor(100);
    const idle = await statusWidget();
    expect(idle.timer).toBeUndefined();
    expect(idle.clock.visible).toBe(false);
    await expect(canvasUi(page).getByRole('timer', { name: 'Decision time' })).toBeHidden();
    await page.clock.fastForward(6000);
    expect((await statusWidget()).clock.visible).toBe(false);
    // A new local decision follows its draw, restoring permission cleared by the opponent turn.
    await page.evaluate(() => window.__skadiSceneTest.takeTile(0, 69));
    await settlePresentation(page);
    await page.evaluate(() =>
      window.__skadiSceneTest.previewTiming('decision', { reserveMs: 15_000 })
    );
    await page.clock.runFor(100);
    expect(await statusWidget()).toMatchObject({ timer: '15+5', clock: { visible: true } });
    await page.clock.fastForward(21_000);
    expect((await statusWidget()).timer).toBe('0+0');
    expect(await page.evaluate(() => window.__skadiSceneTest.automaticResponses())).toContain(
      'timeout'
    );
    expect((await statusWidget()).clock.color).not.toBe(restored.clock.color);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
    await page.evaluate(() => window.__skadiSceneTest.previewTiming('roundResults'));
    await page.clock.runFor(100);
    expect((await statusWidget()).timer).toBe('Next round in 10s');
    await page.clock.fastForward(10_000);
    expect((await statusWidget()).timer).toBe('Next round in 0s');
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      0
    );
    await page.clock.resume();
  });

  test('SKADI-044: each results countdown starts after the reveal and payment animation', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.watchWinningHands());
    await page.evaluate(() => {
      window.__skadiSceneTest.previewTiming('roundResults');
      window.__skadiSceneTest.previewRoundResult('tsumo', false, true);
    });
    await page.clock.runFor(600);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(false);
    expect((await page.evaluate(() => window.__skadiSceneTest.gameStatus())).clock.visible).toBe(
      false
    );
    await page.clock.runFor(3300);
    await expect(
      canvasUi(page).getByRole('timer', { name: 'Results confirmation time' })
    ).toBeHidden();
    await page.clock.runFor(1300);
    let shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    await expect
      .poll(async () => {
        if (!shown.texts['round-results-countdown']) {
          await page.clock.runFor(100);
          shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
        }
        return shown.texts['round-results-countdown'];
      })
      .toBe('Confirm in 5s · Winning hand 1 of 1');
    expect(
      (await page.evaluate(() => window.__skadiSceneTest.winningHandFrames())).at(-1)?.effects
    ).toBe(0);
    expect(shown.payments).toBe(false);
    await page.clock.fastForward(5000);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.payments).toBe(true);
    expect(shown.confirmations).toBe(0);
    await page.clock.runFor(1300);
    expect(
      (await page.evaluate(() => window.__skadiSceneTest.roundResults())).texts[
        'round-results-countdown'
      ]
    ).toBe('Confirm in 5s');
    await page.clock.fastForward(5000);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      1
    );
    await page.clock.fastForward(1000);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      1
    );
    await page.clock.resume();
  });

  test('SKADI-027: timer stays above the right end of the hand through choices and resizing', async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.__skadiSceneTest.previewTiming('decision');
      window.__skadiSceneTest.takeTile(0, 69, 0, {
        canAnkan: [
          [4, 5, 6, 7],
          [8, 9, 10, 11],
        ],
      });
      return window.__skadiSceneTest.whenIdle();
    });
    const statusWidget = () => page.evaluate(() => window.__skadiSceneTest.gameStatus());
    const original = (await statusWidget()).clock;
    expect(original.background).toBe('transparent');
    expect(original.border).toBe(0);
    expect(original.shadowBlur).toBeGreaterThan(0);
    const assertPosition = async () => {
      const canvas = (await page.locator('canvas').boundingBox())!;
      const clock = (await statusWidget()).clock;
      expect((clock.left - canvas.x) / canvas.width).toBeCloseTo(1110 / 1280, 2);
      expect((clock.top - canvas.y) / canvas.height).toBeCloseTo(600 / 768, 2);
      expect((clock.right - canvas.x) / canvas.width).toBeCloseTo(1262 / 1280, 2);
      expect(clock.bottom).toBeLessThan(canvas.y + (654 / 768) * canvas.height);
      for (const button of await hudControls(page)) {
        if (button.id === 'kan' || button.id === 'pass')
          expect(button.x + button.width / 2).toBeLessThan(clock.left);
        if (button.id.startsWith('choice-'))
          expect(button.y + button.height / 2).toBeLessThan(clock.top);
      }
    };
    await assertPosition();
    await page.screenshot({ path: 'test-results/skadi-timer-actions.png' });
    await clickHud(page, 'Kan');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const choices = (await hudControls(page)).filter((control) => control.id.startsWith('choice-'));
    expect(choices).toHaveLength(2);
    expect((await statusWidget()).clock.top).toBe(original.top);
    expect((await statusWidget()).clock.left).toBe(original.left);
    await assertPosition();
    await page.screenshot({ path: 'test-results/skadi-timer-choices.png' });
    for (const viewport of [
      { width: 640, height: 480 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      await assertPosition();
      expect((await statusWidget()).clock.fontSize).toBeGreaterThan(20);
    }
  });

  for (const [index, type] of (
    ['chi', 'pon', 'daiminkan', 'ankan', 'shominkan'] as const
  ).entries()) {
    test(`SKADI-026: opponent ${type} cut-in finishes before meld tiles move`, async ({ page }) => {
      await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
      const seat = (index % 3) + 1;
      const actor = ['self', 'shimocha', 'toimen', 'kamicha'][seat];
      const pon: MeldPon = { type: 'pon', tileIds: [0, 1, 2], takenId: 0, takenFrom: 101 };
      const meld: Meld =
        type === 'chi'
          ? { ...pon, type, tileIds: [0, 5, 9] }
          : type === 'pon'
            ? pon
            : type === 'ankan'
              ? { type, tileIds: [24, 25, 26, 27] }
              : type === 'shominkan'
                ? { ...pon, type, tileIds: [0, 1, 2, 3], upgradeTileId: 3 }
                : { ...pon, type, tileIds: [0, 1, 2, 3] };
      if (type === 'shominkan') {
        await page.evaluate((call) => window.__skadiSceneTest.declareMeld(call.seat, call.pon), {
          seat,
          pon,
        });
        await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      }
      const before = await page.evaluate(() => window.__skadiSceneTest.inspect());
      const visibleMelds = (state: SceneDescription) =>
        state.tiles.filter((tile) => tile.visible && tile.zone === 'meld' && tile.seat === seat);
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate((call) => window.__skadiSceneTest.declareMeld(call.seat, call.meld), {
        seat,
        meld,
      });
      for (const elapsed of [350, 800]) {
        await page.clock.runFor(elapsed);
        expect(await page.evaluate(() => window.__skadiSceneTest.announcements())).toMatchObject([
          { actor, portraitLoaded: true },
        ]);
        const held = await page.evaluate(() => window.__skadiSceneTest.inspect());
        expect(held.activity.presentation.busy).toBe(true);
        expect(visibleMelds(held)).toEqual(visibleMelds(before));
        expect(visibleHand(held, seat)).toEqual(visibleHand(before, seat));
        expect(held.tiles.filter((tile) => tile.visible && tile.zone === 'discard')).toEqual(
          before.tiles.filter((tile) => tile.visible && tile.zone === 'discard')
        );
      }
      await page.clock.resume();
      const entry = await page.evaluate(
        async (tileId) => {
          const bridge = window.__skadiSceneTest;
          const frames: Array<{
            z: number;
            shadow: boolean;
            opacity: number[];
            announcing: boolean;
            busy: boolean;
          }> = [];
          const playback = { settled: false };
          const idle = bridge.whenIdle().then(() => {
            playback.settled = true;
          });
          do {
            const current = await bridge.inspect();
            const tile = current.tiles.find(
              (candidate) => candidate.tileId === tileId && candidate.zone === 'meld'
            );
            if (tile)
              frames.push({
                z: tile.position[2],
                shadow: tile.shadow,
                opacity: tile.opacity,
                announcing: (await bridge.announcements()).length > 0,
                busy: current.activity.presentation.busy,
              });
            await new Promise(requestAnimationFrame);
          } while (!playback.settled && frames.length < 240);
          await idle;
          return frames;
        },
        meld.type === 'shominkan' ? meld.upgradeTileId : meld.tileIds[0]
      );
      const entering = entry.find(
        (frame) =>
          frame.opacity.length > 0 && frame.opacity.every((alpha) => alpha > 0 && alpha < 1)
      );
      expect(entering).toBeDefined();
      expect(entering!.announcing).toBe(false);
      expect(entering!.busy).toBe(true);
      expect(
        entry
          .filter((frame) => frame.opacity.some((alpha) => alpha < 1))
          .every((frame) => !frame.shadow)
      ).toBe(true);
      expect(entering!.z).toBeLessThan(entry.at(-1)!.z);
      expect(await page.evaluate(() => window.__skadiSceneTest.announcements())).toEqual([]);
      const after = await page.evaluate(() => window.__skadiSceneTest.inspect());
      expect(visibleMelds(after).every((tile) => tile.shadow)).toBe(true);
      expect(
        visibleMelds(after)
          .map((tile) => tile.tileId)
          .sort((a, b) => a - b)
      ).toEqual([...meld.tileIds].sort((a, b) => a - b));
      expect(after.activity.errors).toEqual([]);
    });
  }

  test('opponent discard keeps the same back texture placement throughout its flight', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    for (const seat of [1, 2, 3]) {
      const before = await page.evaluate(() => window.__skadiSceneTest.inspect());
      const source = visibleHand(before, seat)
        .sort((a, b) => a.position[2] - b.position[2])
        .at(-1)!;
      expect(source.backCrop).toHaveLength(4);
      await page.evaluate((id) => window.__skadiSceneTest.watchTile(id), [0, 20, 60, 96][seat]);
      await page.evaluate((value) => window.__skadiSceneTest.declareRiichi(value), seat);
      await settlePresentation(page);
      const motion = await page.evaluate(() => window.__skadiSceneTest.tileMotion());
      const flight = motion.filter((frame) => frame.flying);
      expect(flight.length).toBeGreaterThan(5);
      for (const frame of [...flight, motion.at(-1)!])
        expect(frame.backCrop).toEqual(source.backCrop);
    }
  });

  test('SKADI-025: server riichi declarations place fading sticks at all four seats once', async ({
    page,
  }) => {
    const sticks = () => page.evaluate(() => window.__skadiSceneTest.riichiSticks());
    const resting = await sticks();
    expect(resting).toHaveLength(4);
    for (const stick of resting) {
      expect(stick.slot.inside).toBe(true);
      expect(stick.slot.bottom).toBeGreaterThan(stick.slot.floorHeight);
      expect(stick.slot.top - stick.slot.floorHeight).toBeLessThan(0.5);
    }
    expect(resting.every((stick) => stick.visibility.length === 2)).toBe(true);
    expect(resting.every((stick) => stick.visibility.every((alpha) => alpha === 0))).toBe(true);
    for (let seat = 0; seat < 4; seat++) {
      const frames = await page.evaluate(async (declaringSeat) => {
        const bridge = window.__skadiSceneTest;
        bridge.declareRiichi(declaringSeat);
        const playback = { settled: false };
        const idle = bridge.whenIdle().then(() => (playback.settled = true));
        const samples: RiichiStickDescription[][] = [];
        do {
          samples.push(await bridge.riichiSticks());
          await new Promise(requestAnimationFrame);
        } while (!playback.settled && samples.length < 240);
        await idle;
        return samples;
      }, seat);
      expect(
        frames.some(
          (frame) =>
            frame[seat].position[1] > resting[seat].position[1] &&
            frame[seat].visibility.every((alpha) => alpha > 0 && alpha < 1)
        )
      ).toBe(true);
      const placed = await sticks();
      expect(placed[seat].position).toEqual(resting[seat].position);
      expect(
        placed.every((stick) =>
          stick.visibility.every((alpha) => alpha === (stick.seat <= seat ? 1 : 0))
        )
      ).toBe(true);
      // A duplicate server notification must neither lift nor fade the existing stick.
      await page.evaluate(
        (declaringSeat) => window.__skadiSceneTest.declareRiichi(declaringSeat),
        seat
      );
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      expect(await sticks()).toEqual(placed);
    }
    await test.info().attach('riichi-sticks', {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
    // Cover the console and every stick without coupling this check to tile models or rivers.
    const canvasBounds = await page.locator('.applicationCanvas').boundingBox();
    if (!canvasBounds) throw new Error('The game canvas is not visible');
    await expect(page).toHaveScreenshot('riichi-sticks.png', {
      clip: {
        x: Math.round(canvasBounds.x + canvasBounds.width * 0.39),
        y: Math.round(canvasBounds.y + canvasBounds.height * 0.25),
        width: Math.round(canvasBounds.width * 0.23),
        height: Math.round(canvasBounds.height * 0.34),
      },
      timeout: 20_000,
    });
    const declared = await sticks();
    await page.evaluate(() => {
      window.__skadiSceneTest.previewRoundResult('draw');
      return window.__skadiSceneTest.whenIdle();
    });
    expect(await sticks()).toEqual(declared);
    await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
    expect((await sticks()).every((stick) => stick.visibility.every((alpha) => alpha === 0))).toBe(
      true
    );
  });

  test('a declaration-discard Ron removes only the cancelled riichi stick', async ({ page }) => {
    const sticks = () => page.evaluate(() => window.__skadiSceneTest.riichiSticks());
    for (const seat of [0, 1]) {
      await page.evaluate((value) => window.__skadiSceneTest.declareRiichi(value), seat);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    }
    expect((await sticks()).map((stick) => stick.visibility.every((alpha) => alpha === 1))).toEqual(
      [true, true, false, false]
    );
    await page.evaluate(async () => {
      const fixtureSource = '/app/testing/sceneFixtures.ts';
      const { roundResultFixture } = await import(fixtureSource);
      const action = roundResultFixture('ron');
      action.status.riichi = [101]; // Earlier declaration stands; the losing declaration is cancelled.
      window.__skadiSceneTest.roundResult(action);
      await window.__skadiSceneTest.whenIdle();
    });
    await expect
      .poll(async () =>
        (await sticks()).map((stick) => stick.visibility.every((alpha) => alpha === 1))
      )
      .toEqual([true, false, false, false]);
    await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
    expect((await sticks()).every((stick) => stick.visibility.every((alpha) => alpha === 0))).toBe(
      true
    );
  });

  clockedTest(
    'SKADI-024: riichi auto-discard waits for the draw animation and another 500 ms',
    async ({ page }) => {
      await page.evaluate(() => window.__skadiSceneTest.restoreRiichi());
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate(() => window.__skadiSceneTest.takeTile(24, 65));
      await page.clock.runFor(80);
      const drawing = await page.evaluate(() => window.__skadiSceneTest.inspect());
      expect(drawing.activity.presentation.busy).toBe(true);
      expect(drawing.actions).toEqual([]);
      await settlePresentation(page, 16);
      await page.clock.runFor(480);
      expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
      await page.clock.runFor(32);
      expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([
        { type: 'discard', tile: 24, riichi: false },
      ]);
      await page.clock.runFor(1500);
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const after = await page.evaluate(() => window.__skadiSceneTest.inspect());
      expect(after.actions).toHaveLength(1);
      expect(visibleHand(after)).toHaveLength(13);
      expect(
        after.tiles.some((tile) => tile.visible && tile.tileId === 24 && tile.zone === 'discard')
      ).toBe(true);
    }
  );

  clockedTest(
    'SKADI-024: riichi keeps kan and tsumo choices available instead of auto-discarding',
    async ({ page }) => {
      test.setTimeout(150_000);
      for (const choice of ['kan', 'tsumo'] as const) {
        await page.evaluate(() => window.__skadiSceneTest.restoreRiichi());
        await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
        await page.evaluate((action) => {
          window.__skadiSceneTest.takeTile(
            24,
            65,
            0,
            action === 'kan' ? { canAnkan: [[24, 25, 26, 27]] } : { canTsumo: true }
          );
        }, choice);
        await page.clock.runFor(800);
        await page.clock.fastForward(1500);
        const state = await page.evaluate(() => window.__skadiSceneTest.inspect());
        expect(state.activity.presentation.busy).toBe(false);
        expect(state.actions).toEqual([]);
        expect(state.hud.find((control) => control.id === choice)?.enabled).toBe(true);
        expect(visibleHand(state)).toHaveLength(14);
        await page.clock.resume();
      }
    }
  );

  clockedTest(
    'SKADI-078: starting hands arrive in dealer-first 100 ms batches',
    async ({ page }) => {
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      for (const dealer of [0, 1, 2, 3]) {
        await page.evaluate((seat) => window.__skadiSceneTest.previewDeal(seat), dealer);
        // Record every animation frame while reducing browser round trips per poll.
        try {
          await settlePresentation(page, 32);
        } catch (error) {
          await test.info().attach('unfinished-deal', {
            body: JSON.stringify(
              await page.evaluate(async () => ({
                at: performance.now(),
                scene: await window.__skadiSceneTest.inspect(),
              }))
            ),
            contentType: 'application/json',
          });
          throw error;
        }
        const frames = await page.evaluate(() => window.__skadiSceneTest.dealFrames());
        const expected: number[][] = [];
        const counts = [0, 0, 0, 0];
        for (let pass = 0; pass < 4; pass++) {
          for (let offset = 0; offset < 4; offset++) {
            const seat = (dealer + offset) % 4;
            counts[seat] += pass < 3 ? 4 : seat === dealer ? 2 : 1;
            expected.push([...counts]);
          }
        }
        const steps = frames.slice(-16);
        expect(steps.map((frame) => frame.counts)).toEqual(expected);
        expect(steps.every((frame) => frame.busy && !frame.interactive)).toBe(true);
        const received = [80, 4, 108, 40, 8, 112, 72, 12, 124, 44, 76, 16, 48];
        for (const count of [4, 8, 12])
          expect(steps.find((frame) => frame.localOrder.length === count)?.localOrder).toEqual(
            received.slice(0, count)
          );
        expect(steps.at(-1)?.localOrder).toEqual(dealer === 0 ? [...received, 0] : received);
        for (let index = 1; index < steps.length; index++) {
          // Existing positions stay fixed while dealing, so their sort is a
          // no-op. Each new batch uses the authored 100 ms entrance animation.
          const elapsed = steps[index].at - steps[index - 1].at;
          expect(elapsed).toBeGreaterThanOrEqual(90);
          expect(elapsed).toBeLessThan(200);
        }
        const settled = await page.evaluate(() => window.__skadiSceneTest.inspect());
        expect(settled.activity.presentation.busy).toBe(false);
        expect(visibleHand(settled).map((tile) => tile.tileId)).toEqual(
          dealer === 0 ? initialHand : initialHand.slice(0, 13)
        );
        for (const seat of [0, 1, 2, 3])
          expect(visibleHand(settled, seat)).toHaveLength(seat === dealer ? 14 : 13);
        await test.info().attach(`dealing-seat-${dealer}`, {
          body: JSON.stringify(steps),
          contentType: 'application/json',
        });
      }
      await page.clock.resume();
    }
  );

  test('SKADI-002: Initial deal has the expected visible and concealed tiles', async ({ page }) => {
    const scene = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(scene.centerSurface.samples).toHaveLength(20);
    for (const sample of scene.centerSurface.samples) {
      expect(sample.height).toBeCloseTo(scene.centerSurface.top, 3);
      expect(sample.normalY).toBeGreaterThan(0.99);
    }
    expect(scene.turnGlows).toHaveLength(4);
    for (const glow of scene.turnGlows) {
      expect(glow.windRotation).toEqual(glow.scoreRotation);
      for (const axis of [0, 2]) {
        expect(glow.center[axis]).toBeGreaterThanOrEqual(
          Math.min(glow.scoreCenter[axis], glow.stickCenter[axis])
        );
        expect(glow.center[axis]).toBeLessThanOrEqual(
          Math.max(glow.scoreCenter[axis], glow.stickCenter[axis])
        );
      }
      expect(glow.length).toBeGreaterThan(6);
      expect(glow.width).toBeLessThan(1);
      expect(glow.trackVisible).toBe(true);
      expect(glow.vertices).toBe(4);
      expect(glow.pickable).toBe(false);
      expect(glow.height).toBeGreaterThan(glow.surfaceHeight);
    }
    expect(scene.turnIndicators).toEqual([0]);
    expect(visibleHand(scene).map((tile) => tile.tileId)).toEqual(initialHand);
    expect(visibleHand(scene).every((tile) => tile.interactive)).toBe(true);
    for (const seat of [1, 2, 3]) {
      expect(visibleHand(scene, seat)).toHaveLength(13);
      expect(
        visibleHand(scene, seat).every((tile) => tile.tileId === -1 && !tile.interactive)
      ).toBe(true);
    }
    expect(scene.tiles.filter((tile) => tile.zone === 'discard' && tile.visible)).toEqual([]);
    expect(scene.rendering.shadows).toMatchObject({
      maps: 0,
      renderTargets: [],
      batches: 1,
      center: true,
    });
    expect(scene.rendering.shadows.zones.hand).toBeGreaterThan(0);
    expect(scene.activity).toMatchObject({
      queued: 0,
      active: 0,
      animations: 0,
      errors: [],
      disposed: false,
    });
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const breathing: number[] = [];
    for (let frame = 0; frame < 4; frame++) {
      await page.clock.runFor(600);
      const current = await page.evaluate(() => window.__skadiSceneTest.inspect());
      breathing.push(current.turnGlows[0].pulseAlpha);
      expect(current.activity.animations).toBe(0);
      expect(visibleHand(current).every((tile) => tile.interactive)).toBe(true);
    }
    expect(Math.max(...breathing) - Math.min(...breathing)).toBeGreaterThan(0.15);
    await page.mouse.move(0, 0);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('initial-deal.png', {
      timeout: 20_000,
    });
    await page.clock.resume();
  });

  test('SKADI-003: Selecting a drawn tile in the canvas discards its physical ID', async ({
    page,
  }) => {
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 0, seat: 0, zone: 'hand' })
    );
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.mouse.move(point.x, point.y);
    await page.clock.runFor(160);
    await page.evaluate(() => window.__skadiSceneTest.watchTile(0));
    await page.mouse.click(point.x, point.y);
    await expect
      .poll(async () => (await page.evaluate(() => window.__skadiSceneTest.inspect())).actions)
      .toEqual([{ type: 'discard', tile: 0, riichi: false }]);
    await page.clock.runFor(224);
    expect((await page.evaluate(() => window.__skadiSceneTest.tileMotion())).at(-1)!.flying).toBe(
      true
    );
    await test.info().attach('discard-flight-middle', {
      body: await page.getByTestId('game-table').screenshot(),
      contentType: 'image/png',
    });
    await page.clock.runFor(700);
    await page.clock.resume();
    await page.mouse.move(0, 0);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const motion = await page.evaluate(() => window.__skadiSceneTest.tileMotion());
    await test.info().attach('discard-motion', {
      body: JSON.stringify(motion),
      contentType: 'application/json',
    });
    const flight = motion.filter((frame) => frame.flying);
    expect(flight.length).toBeGreaterThan(10);
    expect(motion.every((frame) => frame.shadows.maps === 0)).toBe(true);
    expect(flight.every((frame) => !frame.shadows.present)).toBe(true);
    expect(new Set(flight.map((frame) => frame.shadows.uploads)).size).toBe(1);
    expect(motion.at(-1)!.flying).toBe(false);
    expect(
      motion.every(
        (frame) => frame.visibility.length === 3 && frame.visibility.every((value) => value === 1)
      )
    ).toBe(true);
    const distance = (a: number[], b: number[]) =>
      Math.hypot(...a.map((value, index) => value - b[index]));
    const total = distance(motion[0].position, motion.at(-1)!.position);
    for (let index = 1; index < motion.length; index++) {
      expect(distance(motion[index - 1].position, motion[index].position)).toBeLessThan(
        total * 0.15
      );
      const dot = motion[index].rotation.reduce(
        (sum, value, axis) => sum + value * motion[index - 1].rotation[axis],
        0
      );
      expect(Math.abs(dot)).toBeGreaterThan(0.95);
    }
    const scene = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(visibleHand(scene).map((tile) => tile.tileId)).toEqual(initialHand.slice(0, 13));
    expect(scene.rendering.shadows).toMatchObject({
      maps: 0,
      renderTargets: [],
      batches: 1,
      zones: { discard: 1 },
    });
    expect(
      scene.tiles
        .filter((tile) => tile.zone === 'discard' && tile.visible)
        .map((tile) => tile.tileId)
    ).toEqual([0]);
    await expect(canvasUi(page).getByRole('button', { name: 'Discard drawn tile' })).toHaveCount(0);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('canvas-discard.png', {
      timeout: 20_000,
    });
  });

  test('SKADI-004: A new deal replaces the previous hand and clears every discard', async ({
    page,
  }) => {
    await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
    const previous = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(
      previous.tiles
        .filter((tile) => tile.zone === 'discard' && tile.visible)
        .map((tile) => tile.tileId)
        .sort((a, b) => a - b)
    ).toEqual([0, 20, 60, 96]);
    await page.getByLabel('Scene scenario').selectOption('round-reset');
    await expect
      .poll(async () => (await page.evaluate(() => window.__skadiSceneTest.inspect())).scenario)
      .toBe('round-reset');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const scene = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(visibleHand(scene).map((tile) => tile.tileId)).toEqual(resetHand);
    for (const seat of [1, 2, 3]) expect(visibleHand(scene, seat)).toHaveLength(13);
    expect(scene.tiles.filter((tile) => tile.zone === 'discard' && tile.visible)).toEqual([]);
    expect(scene.tiles.filter((tile) => tile.visible && tile.tileId >= 0)).toHaveLength(14);
    expect(scene.rendering.shadows.zones.discard).toBe(0);
    await page.mouse.move(0, 0);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('round-reset.png', {
      timeout: 20_000,
    });
  });

  test('SKADI-005: Controls and turn indicators follow rapid bot animations without replay or hover drift', async ({
    page,
  }) => {
    await page.evaluate(() => window.__skadiSceneTest.enableBotReplies());
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 4, seat: 0, zone: 'hand' })
    );
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.mouse.move(point.x, point.y);
    await page.mouse.click(point.x, point.y);
    await expect
      .poll(
        async () => (await page.evaluate(() => window.__skadiSceneTest.inspect())).latestCanDiscard
      )
      .toBe(true);
    // Step frames so a fast playback cannot finish between polling samples.
    for (let frame = 0; frame < 80; frame++) {
      await page.clock.runFor(64);
      const current = await page.evaluate(() => window.__skadiSceneTest.inspect());
      if (current.turnIndicators.join() === '1') break;
    }
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).turnIndicators).toEqual([
      1,
    ]);
    const playing = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(playing.activity.presentation.busy).toBe(true);
    expect(visibleHand(playing).every((tile) => !tile.interactive)).toBe(true);
    await expect(canvasUi(page).getByRole('button', { name: 'Discard drawn tile' })).toBeHidden();
    expect(playing.hud.filter((button) => !button.id.startsWith('auto-'))).toEqual([]);
    await page.mouse.move(0, 0);
    await page.clock.resume();
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const done = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(done.rendering.meshes).toBe(done.rendering.uniqueMeshes);
    expect(done.actions).toEqual([{ type: 'discard', tile: 4, riichi: false }]);
    expect(done.turnIndicators).toEqual([0]);
    for (const seat of [1, 2, 3]) expect(visibleHand(done, seat)).toHaveLength(13);
    const turns = done.activity.presentation.history
      .filter((entry) => entry.phase === 'start')
      .map((entry) => entry.turn)
      .filter((turn, index, values) => index === 0 || turn !== values[index - 1]);
    expect(turns).toEqual([0, 1, 2, 3, 0]);
    expect(visibleHand(done).map((tile) => tile.tileId)).toEqual([
      0, 8, 12, 16, 40, 44, 48, 72, 76, 80, 108, 112, 124, 24,
    ]);
    const discards = done.tiles.filter((tile) => tile.visible && tile.zone === 'discard');
    expect(discards.map((tile) => tile.tileId).sort((a, b) => a - b)).toEqual([4, 20, 60, 96]);
    for (const tile of discards) {
      expect(tile.interactive).toBe(false);
      expect(tile.position[1]).toBe(0);
      expect(tile.animations.discard).toBe(1);
    }
    expect(discards.every((tile) => tile.animations.discard_tile === undefined)).toBe(true);
    expect(visibleHand(done).every((tile) => tile.interactive)).toBe(true);
    const discardedPoint = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 4, seat: 0, zone: 'discard' })
    );
    await page.mouse.move(discardedPoint.x, discardedPoint.y);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const hovered = (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.find(
      (tile) => tile.visible && tile.zone === 'discard' && tile.tileId === 4
    )!;
    expect(hovered.position).toEqual(discards.find((tile) => tile.tileId === 4)!.position);
    expect(hovered.meshPositions).toEqual(
      discards.find((tile) => tile.tileId === 4)!.meshPositions
    );
  });

  for (const pointer of ['mouse', 'touch'] as const) {
    test(`SKADI-120: ${pointer} dragging rearranges own tiles and disables sorting without discarding`, async ({
      page,
    }) => {
      const before = await page.evaluate(() => window.__skadiSceneTest.inspect());
      const ids = visibleHand(before).map((tile) => tile.tileId);
      const points = await page.evaluate(() =>
        Promise.all(
          [0, 40].map((tileId) =>
            window.__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' })
          )
        )
      );
      const [from, to] = points;
      if (pointer === 'mouse') {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y, { steps: 12 });
        await page.mouse.up();
      } else {
        const session = await page.context().newCDPSession(page);
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: from.x, y: from.y, id: 1 }],
        });
        for (let step = 1; step <= 12; step++)
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [
              {
                x: from.x + ((to.x - from.x) * step) / 12,
                y: from.y + ((to.y - from.y) * step) / 12,
                id: 1,
              },
            ],
          });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await session.detach();
      }
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const moved = await page.evaluate(() => window.__skadiSceneTest.inspect());
      expect(moved.actions).toEqual([]);
      const expected = ids.filter((id) => id !== 0);
      expected.splice(ids.indexOf(40), 0, 0);
      expect(visibleHand(moved).map((tile) => tile.tileId)).toEqual(expected);
      expect(
        (
          await canvasUi(page)
            .getByRole('button', { name: 'Automatic sorting', exact: true })
            .snapshot()
        ).pressed
      ).toBe(false);
      // A fresh click must still discard the chosen physical tile after dragging.
      await clickSceneTile(page, 0);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([
        { type: 'discard', tile: 0, riichi: false },
      ]);
    });
  }

  test('SKADI-125: tiles slide into drag gaps while hover stays frozen until release', async ({
    page,
  }) => {
    const before = visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect()));
    const original = before.find((tile) => tile.tileId === 40)!.position[2];
    const [from, to] = await page.evaluate(() =>
      Promise.all(
        [0, 40].map((tileId) =>
          window.__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' })
        )
      )
    );
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.mouse.move(from.x, from.y);
    await page.clock.runFor(25);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y);
    const frozen = visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect()));
    expect(frozen.find((tile) => tile.tileId === 40)!.position[2]).toBe(original);
    await page.clock.runFor(48);
    const sliding = visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect()));
    const middle = sliding.find((tile) => tile.tileId === 40)!.position[2];
    expect(middle).toBeGreaterThan(original);
    await page.clock.runFor(200);
    const settled = visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect()));
    expect(settled.find((tile) => tile.tileId === 40)!.position[2]).toBeGreaterThan(middle);
    const hover = (tiles: TileDescription[]) =>
      tiles
        .slice()
        .sort((a, b) => a.tileId - b.tileId)
        .map((tile) => tile.hoverOffset);
    expect(hover(sliding)).toEqual(hover(frozen));
    expect(hover(settled)).toEqual(hover(frozen));
    const further = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 80, seat: 0, zone: 'hand' }, false)
    );
    await page.mouse.move(further.x, further.y);
    await page.clock.runFor(200);
    expect(
      hover(visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect())))
    ).toEqual(hover(frozen));
    await page.mouse.up();
    await page.clock.resume();
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
    await page.mouse.move(0, 0);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 40, seat: 0, zone: 'hand' })
    );
    await page.mouse.move(point.x, point.y);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(
      visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect())).find(
        (tile) => tile.tileId === 40
      )!.hoverOffset
    ).toBeCloseTo(-0.6);
  });

  test('SKADI-124: manual order survives the next draw and automatic sorting can be restored', async ({
    page,
  }) => {
    const [from, to] = await page.evaluate(() =>
      Promise.all(
        [4, 40].map((tileId) =>
          window.__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' })
        )
      )
    );
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const arranged = visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect())).map(
      (tile) => tile.tileId
    );
    expect(arranged).toEqual([8, 12, 16, 40, 4, 44, 48, 72, 76, 80, 108, 112, 124, 0]);
    await page.evaluate(() => window.__skadiSceneTest.enableBotReplies());
    await clickSceneTile(page, 0);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const after = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(visibleHand(after).map((tile) => tile.tileId)).toEqual([
      ...arranged.filter((id) => id !== 0),
      24,
    ]);
    expect(after.actions).toEqual([{ type: 'discard', tile: 0, riichi: false }]);
    await clickHud(page, 'Automatic sorting');
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(
      visibleHand(await page.evaluate(() => window.__skadiSceneTest.inspect())).map(
        (tile) => tile.tileId
      )
    ).toEqual([4, 8, 12, 16, 40, 44, 48, 72, 76, 80, 108, 112, 124, 24]);
  });

  test('SKADI-122: canceling a hand drag restores the draw gap and leaves sorting enabled', async ({
    page,
  }) => {
    const before = await page.evaluate(() => window.__skadiSceneTest.inspect());
    const [from, to] = await page.evaluate(() =>
      Promise.all(
        [0, 40].map((tileId) =>
          window.__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' })
        )
      )
    );
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const after = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(visibleHand(after).map((tile) => tile.tileId)).toEqual(
      visibleHand(before).map((tile) => tile.tileId)
    );
    expect(visibleHand(after).map((tile) => tile.position[2])).toEqual(
      visibleHand(before).map((tile) => tile.position[2])
    );
    expect(after.actions).toEqual([]);
    expect(
      (
        await canvasUi(page)
          .getByRole('button', { name: 'Automatic sorting', exact: true })
          .snapshot()
      ).pressed
    ).toBe(true);
  });

  test('SKADI-121: double-click uses the table shortcut and both input preferences work', async ({
    page,
  }) => {
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
    const ui = canvasUi(page);
    await expect(ui.getByRole('checkbox', { name: 'Right-click' })).toBeVisible();
    await expect(ui.getByRole('checkbox', { name: 'Double-click' })).toBeVisible();
    await ui.getByRole('checkbox', { name: 'Right-click' }).click();
    await ui.getByRole('checkbox', { name: 'Double-click' }).click();
    await canvasUi(page).getByRole('button', { name: 'Close settings', exact: true }).click();
    await page.mouse.click(460, 420, { button: 'right' });
    await page.mouse.dblclick(460, 420);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
    await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
    await ui.getByRole('checkbox', { name: 'Double-click' }).click();
    await canvasUi(page).getByRole('button', { name: 'Close settings', exact: true }).click();
    await page.mouse.dblclick(460, 420);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([
      { type: 'discard', tile: 0, riichi: false },
    ]);
  });

  for (const outcome of ['ron', 'tsumo'] as const) {
    test(`SKADI-123: ${outcome} winning tile effects begin with the hand opening`, async ({
      page,
    }) => {
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate(() => window.__skadiSceneTest.watchWinningHands());
      await page.evaluate(
        (type) =>
          window.__skadiSceneTest.previewRoundResult(
            type,
            type === 'ron',
            type === 'ron'
              ? { hand: [4, 8, 12], winningTile: 20 }
              : { hand: [4, 8, 12, 0], drawnTile: 0 },
            [],
            false,
            undefined,
            { '-1': [20] }
          ),
        outcome
      );
      await page.clock.runFor(2000);
      const frames = await page.evaluate(() => window.__skadiSceneTest.winningHandFrames());
      const firstEffect = frames.find((frame) => frame.effects > 0);
      expect(firstEffect).toBeDefined();
      for (const seat of outcome === 'ron' ? [0, 2] : [0]) {
        const firstFlip = frames.find((frame) =>
          frame.hands.some((hand) => hand.seat === seat && hand.tilt > 0)
        );
        expect(firstFlip).toBeDefined();
        expect(Math.abs(firstFlip!.at - firstEffect!.at)).toBeLessThanOrEqual(34);
        expect(
          frames.some(
            (frame) =>
              frame.effects > 0 &&
              frame.hands.some(
                (hand) => hand.seat === seat && hand.tilt > 0 && hand.tilt < Math.PI / 2
              )
          )
        ).toBe(true);
      }
      if (outcome === 'tsumo') {
        const firstDraw = frames.find((frame) =>
          frame.hands.some((hand) => hand.seat === 0 && (hand.drawn?.tilt ?? 0) > 0)
        );
        expect(firstDraw).toBeDefined();
        expect(firstEffect!.at - firstDraw!.at).toBeGreaterThanOrEqual(166);
        expect(firstEffect!.at - firstDraw!.at).toBeLessThanOrEqual(234);
        const beforeEffect = frames.filter(
          (frame) => frame.at < firstEffect!.at && frame.hands.some((hand) => hand.drawn)
        );
        expect(
          beforeEffect.some((frame) =>
            frame.hands.some(
              (hand) => (hand.drawn?.tilt ?? 0) > 0 && hand.drawn!.tilt < Math.PI / 2
            )
          )
        ).toBe(true);
        expect(
          beforeEffect.every(
            (frame) => frame.effects === 0 && frame.hands.every((hand) => hand.tilt === 0)
          )
        ).toBe(true);
        const flat = firstEffect!.hands.find((hand) => hand.seat === 0)!.drawn!.world;
        for (const sample of frames.filter((frame) => frame.at >= firstEffect!.at)) {
          const drawn = sample.hands.find((hand) => hand.seat === 0)?.drawn;
          if (drawn)
            drawn.world.forEach((value, index) => expect(value).toBeCloseTo(flat[index], 4));
        }
      }
      expect(Math.max(...frames.map((frame) => frame.effects))).toBe(outcome === 'ron' ? 2 : 1);
      await page.clock.runFor(8000);
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      expect((await page.evaluate(() => window.__skadiSceneTest.customization())).effects).toEqual(
        []
      );
    });
  }

  for (const outcome of ['ron', 'tsumo'] as const) {
    test(`${outcome} announcement and settlement share one tile effect per winner`, async ({
      page,
    }) => {
      if (outcome === 'ron') {
        await page.evaluate(() => window.__skadiSceneTest.declareRiichi(1));
        await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      }
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate(() => window.__skadiSceneTest.watchWinningHands());
      await page.evaluate(
        (type) =>
          window.__skadiSceneTest.previewHud(type === 'ron' ? ['self', 'toimen'] : 'self', type),
        outcome
      );
      await page.clock.runFor(2000);
      const announcedFrames = await page.evaluate(() =>
        window.__skadiSceneTest.winningHandFrames()
      );
      expect(Math.max(...announcedFrames.map((frame) => frame.effects))).toBe(
        outcome === 'ron' ? 2 : 0
      );
      await page.evaluate(
        (type) =>
          window.__skadiSceneTest.previewRoundResult(
            type,
            type === 'ron',
            type === 'ron'
              ? { hand: [4, 8, 12], winningTile: 20 }
              : { hand: [4, 8, 12, 0], drawnTile: 0 },
            [],
            false,
            undefined,
            { '-1': [20] }
          ),
        outcome
      );
      await page.clock.runFor(1000);
      const frames = await page.evaluate(() => window.__skadiSceneTest.winningHandFrames());
      expect(Math.max(...frames.map((frame) => frame.effects))).toBe(outcome === 'ron' ? 2 : 1);
      const effects = (await page.evaluate(() => window.__skadiSceneTest.customization())).effects;
      expect(effects.map((effect) => effect.cosmeticEffect).sort()).toEqual(
        outcome === 'ron' ? ['aurora', 'gravity'] : ['aurora']
      );
      await page.screenshot({ path: test.info().outputPath(`single-${outcome}-effects.png`) });
      await page.clock.runFor(6500);
      const allFrames = await page.evaluate(() => window.__skadiSceneTest.winningHandFrames());
      expect(allFrames.some((frame) => frame.hands.length > 0)).toBe(true);
      expect(Math.max(...allFrames.map((frame) => frame.effects))).toBe(outcome === 'ron' ? 2 : 1);
      const anchors = new Map<string, number[]>();
      for (const frame of allFrames) {
        for (const effect of frame.effectAnchors) {
          const first = anchors.get(effect.cosmeticEffect);
          if (first)
            effect.anchor.forEach((value, index) => expect(value).toBeCloseTo(first[index], 5));
          else anchors.set(effect.cosmeticEffect, effect.anchor);
        }
      }
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      expect((await page.evaluate(() => window.__skadiSceneTest.customization())).effects).toEqual(
        []
      );
    });
  }

  test('SKADI-016: the table camera stays fixed during mouse dragging and scrolling', async ({
    page,
  }) => {
    const before = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(before.rendering.meshes).toBe(before.rendering.uniqueMeshes);
    const canvas = page.locator('canvas');
    const bounds = (await canvas.boundingBox())!;
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width / 2 + 100, bounds.y + bounds.height / 2 + 60, {
      steps: 8,
    });
    await page.mouse.up();
    await page.mouse.wheel(0, 300);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const after = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(after.rendering.cameraView).toEqual(before.rendering.cameraView);
    expect(after.actions).toEqual([]);
    // Detaching camera inputs must leave canvas tile picking intact.
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 0, seat: 0, zone: 'hand' })
    );
    await page.mouse.click(point.x, point.y);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([
      { type: 'discard', tile: 0, riichi: false },
    ]);
  });

  test('SKADI-020: authoritative wall counts arrive with each local and opponent draw animation', async ({
    page,
  }) => {
    await page.clock.install();
    for (const seat of [0, 1]) {
      await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      // An arbitrary server count proves this is not a client-side decrement.
      await page.evaluate(() => window.__skadiSceneTest.watchDraws());
      await page.evaluate((actor) => window.__skadiSceneTest.takeTile(24, 31, actor), seat);
      await page.clock.runFor(80);
      const drawing = await page.evaluate(() => window.__skadiSceneTest.inspect());
      expect(drawing.tilesRemaining).toBe(31);
      expect(drawing.activity.presentation.busy).toBe(true);
      const drawnTile = drawing.tiles.find(
        (tile) =>
          tile.visible && tile.zone === 'hand' && tile.seat === seat && tile.animations.draw === 1
      )!;
      expect(drawnTile).toBeDefined();
      expect(drawnTile.position[0]).toBeLessThan(0);
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      assertDrawSequence(await page.evaluate(() => window.__skadiSceneTest.drawEvents()), 31);
    }
  });

  for (const outcome of ['ron', 'tsumo'] as const) {
    test(`SKADI-019: ${outcome} results wait for the complete character cut-in`, async ({
      page,
    }) => {
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate((action) => window.__skadiSceneTest.previewHud('self', action), outcome);
      await page.clock.runFor(64);
      expect(await page.evaluate(() => window.__skadiSceneTest.announcements())).toHaveLength(1);
      await page.evaluate((type) => window.__skadiSceneTest.previewRoundResult(type), outcome);
      await page.clock.runFor(800);
      expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(
        false
      );
      expect(await page.evaluate(() => window.__skadiSceneTest.announcements())).toHaveLength(1);
      await page.clock.runFor(600);
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      expect(await page.evaluate(() => window.__skadiSceneTest.announcements())).toEqual([]);
      expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(
        true
      );
      await expect(
        canvasUi(page).getByRole('button', { name: 'Continue', exact: true })
      ).toBeEnabled();
    });
  }

  test('SKADI-043: tsumo draw stays separated on the right of the revealed hand', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('tsumo', false, true));
    await page.clock.runFor(800);
    const tiles = (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles
      .filter((tile) => tile.visible && tile.zone === 'reveal' && tile.seat === 0)
      .sort((a, b) => a.position[2] - b.position[2]);
    expect(tiles).toHaveLength(14);
    expect(tiles.every((tile) => tile.shadow)).toBe(true);
    expect(tiles.at(-1)?.tileId).toBe(0);
    expect(tiles.filter((tile) => tile.tileId === 0)).toHaveLength(1);
    const spacing = tiles[1].position[2] - tiles[0].position[2];
    expect(tiles[13].position[2] - tiles[12].position[2]).toBeGreaterThan(spacing * 1.5);
    await page.screenshot({ path: test.info().outputPath('tsumo-hand.png') });
    await page.clock.runFor(3400);
    await page.clock.resume();
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  });

  test('SKADI-032: winning hands open on the table for three seconds before results', async ({
    page,
  }) => {
    const before = (await page.evaluate(() => window.__skadiSceneTest.inspect())).scores;
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron', true, true));
    await page.clock.runFor(800);
    let revealed = await page.evaluate(() => window.__skadiSceneTest.inspect());
    for (
      let frame = 0;
      frame < 10 &&
      revealed.tiles.some((tile) => tile.visible && tile.zone === 'reveal' && !tile.shadow);
      frame++
    ) {
      await page.clock.runFor(100);
      revealed = await page.evaluate(() => window.__skadiSceneTest.inspect());
    }
    const openHands = revealed.tiles.filter((tile) => tile.visible && tile.zone === 'reveal');
    expect(revealed.scores).toEqual(before);
    expect(openHands.every((tile) => tile.shadow)).toBe(true);
    expect(openHands.filter((tile) => tile.tileId === 20)).toEqual([]);
    expect(openHands.filter((tile) => tile.seat === 0)).toHaveLength(13);
    expect(openHands.filter((tile) => tile.seat === 2)).toHaveLength(13);
    expect(
      revealed.tiles
        .filter((tile) => tile.visible && tile.zone === 'reveal')
        .map((tile) => tile.seat)
    ).toEqual(expect.arrayContaining([0, 2]));
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(false);
    await page.screenshot({ path: test.info().outputPath('winning-hands.png') });
    await page.clock.runFor(2400);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(false);
    await page.clock.runFor(1000);
    await page.clock.resume();
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(true);
    const cleared = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(cleared.scores).toEqual(before);
    expect(cleared.tiles.filter((tile) => tile.visible && tile.zone === 'reveal')).toEqual([]);
  });

  test('SKADI-053: winning hand moves to the border before opening clear of three discard rows', async ({
    page,
  }) => {
    await pauseWithTurnLight(page);
    await page.evaluate(() => {
      const hand = Array.from({ length: 14 }, (_, index) => 76 + index * 4);
      window.__skadiSceneTest.previewRoundResult(
        'tsumo',
        false,
        { hand, drawnTile: hand.at(-1) },
        [],
        false,
        undefined,
        { 101: Array.from({ length: 18 }, (_, index) => index * 4 + 2) }
      );
    });
    await page.clock.runFor(800);
    const scene = await page.evaluate(() => window.__skadiSceneTest.inspect());
    const hand = scene.tiles.filter(
      (tile) => tile.visible && tile.seat === 0 && tile.zone === 'reveal'
    );
    const river = scene.tiles.filter(
      (tile) => tile.visible && tile.seat === 0 && tile.zone === 'discard'
    );
    expect(hand).toHaveLength(14);
    expect(river).toHaveLength(18);
    expect(hand.every((tile) => tile.shadow)).toBe(true);
    expect(Math.min(...hand.map((tile) => tile.worldPosition[0]))).toBeGreaterThan(
      Math.max(...river.map((tile) => tile.worldPosition[0])) + (26 / 19) * 3.6 * 0.925
    );
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(false);
    await expect(page.getByTestId('game-table')).toHaveScreenshot(
      'three-discard-rows-opened-hand.png'
    );
    await page.clock.runFor(3200);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(true);
  });

  test('SKADI-017: payment gradients follow the flow and share endpoint colors', async ({
    page,
  }) => {
    const result = await page.evaluate(async () => {
      const arrowModule = '/app/gui/overlay/components/paymentArrow.ts';
      const themeModule = '/app/gui/kit/theme.ts';
      const { paymentArrows, paymentLayout, drawPaymentArrows } = await import(arrowModule);
      const { colors } = await import(themeModule);
      type Point = readonly [number, number];
      type Card = { x: number; y: number; width: number; height: number };
      type Geometry = {
        tip: Point;
        join: Point;
        bodies: Array<{ points: Point[]; sourceJoin: Point }>;
      };
      const cards = paymentLayout.cards as Card[];
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 768;
      const context = canvas.getContext('2d')!;
      const pixel = ([x, y]: Point) =>
        [...context.getImageData(Math.floor(x), Math.floor(y), 1, 1).data].slice(0, 3);
      const rgb = (hex: string) =>
        [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
      const singles: Array<{ source: number[]; middle: number[]; head: number[] }> = [];
      for (const to of cards)
        for (const from of cards.filter((card) => card !== to)) {
          const geometry = paymentArrows([from], to) as Geometry;
          const body = geometry.bodies[0];
          context.clearRect(0, 0, canvas.width, canvas.height);
          drawPaymentArrows(context, geometry);
          const start = body.points[0];
          const dx = geometry.join[0] - start[0],
            dy = geometry.join[1] - start[1];
          const progress = (point: Point) =>
            ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / (dx * dx + dy * dy);
          const middle = body.points.reduce((best, point) =>
            Math.abs(progress(point) - 0.5) < Math.abs(progress(best) - 0.5) ? point : best
          );
          singles.push({
            source: pixel(body.sourceJoin),
            middle: pixel(middle),
            head: pixel([
              (geometry.tip[0] + geometry.join[0]) / 2,
              (geometry.tip[1] + geometry.join[1]) / 2,
            ]),
          });
        }
      const sharedSources: number[][] = [],
        sharedHeads: number[][] = [];
      cards.forEach((card, seat) => {
        context.clearRect(0, 0, canvas.width, canvas.height);
        let source: Point = [0, 0];
        cards
          .filter((_, recipient) => recipient !== seat)
          .forEach((to) => {
            const geometry = paymentArrows([card], to) as Geometry;
            source = geometry.bodies[0].sourceJoin;
            drawPaymentArrows(context, geometry);
          });
        sharedSources.push(pixel(source));
        context.clearRect(0, 0, canvas.width, canvas.height);
        const geometry = paymentArrows(
          cards.filter((_, payer) => payer !== seat),
          card
        ) as Geometry;
        drawPaymentArrows(context, geometry);
        sharedHeads.push(
          pixel([
            (geometry.tip[0] + geometry.join[0]) / 2,
            (geometry.tip[1] + geometry.join[1]) / 2,
          ])
        );
      });
      return {
        singles,
        sharedSources,
        sharedHeads,
        source: rgb(colors.accent),
        head: rgb(colors.heading),
      };
    });
    expect(result.singles).toHaveLength(12);
    for (const sample of result.singles) {
      expect(sample.source).toEqual(result.source);
      expect(sample.head).toEqual(result.head);
      sample.middle.forEach((channel, index) => {
        expect(channel).toBeGreaterThan(result.source[index]);
        expect(channel).toBeLessThan(result.head[index]);
      });
    }
    for (const source of result.sharedSources) expect(source).toEqual(result.source);
    for (const head of result.sharedHeads) expect(head).toEqual(result.head);
  });

  test('SKADI-017: fullscreen winners lead to animated payments and confirm the round once', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.clock.install();
    for (const type of ['ron', 'tsumo', 'draw', 'abortiveDraw'] as const) {
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate(
        (outcome) => window.__skadiSceneTest.previewRoundResult(outcome, false, true),
        type
      );
      await page.clock.runFor(type === 'ron' || type === 'tsumo' ? 4800 : 4000);
      if (type === 'ron' || type === 'tsumo') await finishWinnerAnimations(page);
      let shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
      expect(shown.visible).toBe(true);
      expect(shown.tableAvatars).toBe(0);
      const winner = type === 'ron' || type === 'tsumo';
      expect(shown.payments).toBe(!winner);
      expect(shown.panel).toBeDefined();
      if (winner) expect(shown.panel!.top).toBeGreaterThan(shown.panel!.left);
      else expect(shown.panel!.left).toBe(shown.panel!.top);
      if (winner) {
        expect(shown.yaku.rows.every((alpha) => alpha === 1)).toBe(true);
        expect(shown.texts['round-results-title']).toBe(type === 'ron' ? 'Ron' : 'Tsumo');
        expect(shown.texts['round-results-payment']).toBe(type === 'ron' ? '8,000' : '6,000');
        expect(shown.tiles.filter((tile) => tile.name.startsWith('round-hand-'))).toHaveLength(13);
        const winningTile = shown.tiles.find((tile) => tile.name === 'round-winning-tile')!;
        expect(winningTile.id).toBe(type === 'ron' ? 20 : 0);
        expect(winningTile.left).toBeGreaterThan(
          Math.max(
            ...shown.tiles
              .filter((tile) => tile.name.startsWith('round-hand-'))
              .map((tile) => tile.left)
          ) + 50
        );
        await expect(
          canvasUi(page).getByRole('button', { name: 'Continue', exact: true })
        ).toBeFocused();
        await expect(page.getByTestId('game-table')).toHaveScreenshot(`round-results-${type}.png`);
        await clickHud(page, 'Continue');
        await page.clock.runFor(32);
        shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
        expect(shown.confirmations).toBe(0);
        expect(shown.payments).toBe(true);
        expect(shown.texts['round-result-score-101']).toBe('25,000');
        expect(shown.texts['round-result-place-101']).toBe('#1');
        await page.clock.runFor(450);
        expect(
          (await page.evaluate(() => window.__skadiSceneTest.roundResults())).texts[
            'round-result-score-101'
          ]
        ).toBe('25,000');
        await page.clock.runFor(400);
        const middle = (await page.evaluate(() => window.__skadiSceneTest.roundResults())).texts[
          'round-result-score-101'
        ];
        expect(Number(middle.replaceAll(',', ''))).toBeGreaterThan(25000);
        expect(Number(middle.replaceAll(',', ''))).toBeLessThan(type === 'ron' ? 35600 : 33600);
        await page.clock.runFor(500);
      } else {
        await page.clock.runFor(1400);
      }
      await page.clock.runFor(2000);
      shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
      expect(shown.texts['round-results-title']).toBe(
        type === 'ron'
          ? 'Ron'
          : type === 'tsumo'
            ? 'Tsumo'
            : type === 'draw'
              ? 'Exhaustive draw'
              : 'Abortive draw'
      );
      expect(shown.texts['round-results-subtitle']).toBe('東1局');
      expect(shown.panel!.left).toBe(shown.panel!.top);
      expect(shown.windFontSizes).toHaveLength(4);
      expect(new Set(shown.windFontSizes)).toEqual(new Set([shown.roundFontSize]));
      expect(shown.texts['round-results-pool-caption']).toBeUndefined();
      expect(shown.texts['round-results-honba-caption']).toBeUndefined();
      expect(shown.texts['round-results-honba']).toBe('2');
      expect(shown.texts['round-result-score-101']).toBe(
        type === 'ron'
          ? '35,600'
          : type === 'tsumo'
            ? '33,600'
            : type === 'draw'
              ? '28,000'
              : '25,000'
      );
      expect(shown.arrows).toBe(
        type === 'ron' ? 1 : type === 'tsumo' ? 3 : type === 'draw' ? 3 : 0
      );
      expect(shown.arrowheads).toBe(type === 'abortiveDraw' ? 0 : 1);
      expect(shown.texts['round-result-wind-101']).toBe('東');
      expect(shown.texts['round-result-wind--1']).toBe('南');
      expect(shown.texts['round-result-wind--2']).toBe('西');
      expect(shown.texts['round-result-wind--3']).toBe('北');
      expect(shown.texts['round-result-place-101']).toBe('#1');
      const placements = await canvasUi(page).all();
      const placeLabels = placements.filter((control) =>
        control.name.startsWith('round-result-place-')
      );
      expect(placeLabels).toHaveLength(4);
      expect(new Set(placeLabels.map((control) => control.text))).toEqual(
        new Set(['#1', '#2', '#3', '#4'])
      );
      const cardDetails = await interfaceControls(page);
      for (const badge of cardDetails.filter((control) =>
        control.name.startsWith('round-result-place-')
      )) {
        const id = badge.name.slice('round-result-place-'.length);
        const score = cardDetails.find((control) => control.name === `round-result-score-${id}`)!;
        const change = cardDetails.find((control) => control.name === `round-result-${id}-2`)!;
        const wind = cardDetails.find((control) => control.name === `round-result-wind-${id}`)!;
        const scale = badge.bounds.height / 48;
        expect(badge.alpha).toBe(1);
        expect(badge.fontSize).toBeGreaterThanOrEqual(43);
        expect(badge.textAlign).toBe('right');
        expect(badge.bounds.x).toBeGreaterThan(change.bounds.x + change.bounds.width + 4 * scale);
        expect(badge.bounds.y).toBeGreaterThanOrEqual(
          score.bounds.y + score.bounds.height - 3 * scale
        );
        expect(badge.bounds.y + badge.bounds.height).toBeCloseTo(
          wind.bounds.y + wind.bounds.height,
          0
        );
        expect(score.textAlign).toBe('right');
        expect(change.textAlign).toBe('right');
        expect(change.bounds.y).toBeGreaterThanOrEqual(score.bounds.y + score.bounds.height);
        expect(change.bounds.y - score.bounds.y - score.bounds.height).toBeLessThan(3 * scale);
        expect(change.bounds.x + change.bounds.width).toBeCloseTo(
          score.bounds.x + score.bounds.width,
          0
        );
      }
      await expect(page.getByTestId('game-table')).toHaveScreenshot(
        winner ? `round-payments-${type}.png` : `round-results-${type}.png`
      );
      const confirm = canvasUi(page).getByRole('button', {
        name: 'Continue to next round',
        exact: true,
      });
      await expect(confirm).toBeEnabled();
      await expect(confirm).toBeFocused();
      const noticeBounds = await expectPaymentNoticesBesidePlayer(page);
      await confirm.focus();
      await page.keyboard.press('Tab');
      await expect(
        canvasUi(page).getByRole('button', { name: 'Exit game', exact: true })
      ).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(confirm).toBeFocused();
      await clickHud(page, 'Continue to next round');
      await page.clock.runFor(32);
      await expect(confirm).toBeDisabled();
      expect(
        (await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations
      ).toBe(1);
      await expect(canvasUi(page).getByRole('dialog').getByRole('status')).toHaveText(
        'Waiting for other players…'
      );
      expect(await canvasUi(page).getByRole('dialog').getByRole('status').boundingBox()).toEqual(
        noticeBounds
      );
      await expect(
        canvasUi(page).getByRole('timer', { name: 'Results confirmation time' })
      ).toBeHidden();
    }
  });

  test('SKADI-017: multiple ron pages advance in sequence and timeout only after payments', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron', 3, true));
    await page.clock.runFor(4000);
    expect(
      (await page.evaluate(() => window.__skadiSceneTest.roundResults())).texts[
        'round-results-winner'
      ]
    ).toBe('You');
    await clickHud(page, 'Continue');
    await page.clock.runFor(3400);
    let shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.texts['round-results-winner']).toBe('Eidolon 2');
    expect(shown.confirmations).toBe(0);
    expect(shown.yaku.scrollable).toBe(false);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('round-results-multiple-ron.png');
    await page.keyboard.press('End');
    await page.clock.runFor(64);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).yaku.scroll).toBe(0);
    await page.setViewportSize({ width: 640, height: 480 });
    await page.clock.runFor(200);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('round-results-yaku-small.png');
    await page.setViewportSize({ width: 960, height: 720 });
    await page.clock.fastForward(4800);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.texts['round-results-winner']).toBe('Eidolon 3');
    expect(shown.confirmations).toBe(0);
    await page.clock.fastForward(5800);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.payments).toBe(true);
    expect(shown.confirmations).toBe(0);
    expect(shown.arrows).toBe(3);
    expect(shown.arrowheads).toBe(3);
    await page.clock.runFor(3400);
    await expect(page.getByTestId('game-table')).toHaveScreenshot(
      'round-payments-multiple-ron.png'
    );
    await page.setViewportSize({ width: 640, height: 480 });
    await page.clock.runFor(200);
    await expectPaymentNoticesBesidePlayer(page);
    await expect(page.getByTestId('game-table')).toHaveScreenshot(
      'round-payments-multiple-ron-compact.png'
    );
    await page.setViewportSize({ width: 960, height: 720 });
    await page.clock.runFor(200);
    await page.clock.fastForward(6350);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      1
    );
    await page.clock.fastForward(5000);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      1
    );
  });

  test('SKADI-085: a longer result after resizing paints the entire last yaku', async ({
    page,
  }, info) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const showWinner = async (rows: number) => {
      await expect
        .poll(async () => {
          await page.clock.runFor(40);
          return (await page.evaluate(() => window.__skadiSceneTest.roundResults())).yaku.rows
            .length;
        })
        .toBe(rows);
      await page.clock.fastForward(1800);
      await page.clock.runFor(64);
    };
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron'));
    await showWinner(2);
    // Let the smaller result finish layout at the new scale before replacing it.
    await page.setViewportSize({ width: 2048, height: 1277 });
    await expect
      .poll(async () => {
        await page.clock.runFor(64);
        return page
          .locator('.applicationCanvas')
          .evaluate((canvas: HTMLCanvasElement) => canvas.width);
      })
      .toBe(2048);
    await page.clock.runFor(64);
    await page.evaluate(() =>
      window.__skadiSceneTest.previewRoundResult(
        'ron',
        false,
        false,
        [],
        false,
        undefined,
        undefined,
        { han: 4, fu: 40, yaku: { 18: 2, 53: 1, 55: 1 } }
      )
    );
    await showWinner(3);
    const ink = await page.evaluate(() => window.__skadiSceneTest.yakuInkHeights());
    // Dora and Aka dora have identical "1 han" labels. Both must paint in full.
    const doraHeight = ink['round-yaku-101-53-value'];
    expect(doraHeight).toBeGreaterThan(0);
    expect(ink['round-yaku-101-55-value']).toBe(doraHeight);
    expect(ink['round-yaku-101-55-name']).toBeGreaterThanOrEqual(ink['round-yaku-101-53-name']);
    const viewer = (await canvasUi(page).all()).find((item) => item.name === 'round-results-yaku')!;
    await page.screenshot({
      path: info.outputPath('yaku-after-resize.png'),
      clip: { ...viewer.bounds, width: viewer.bounds.width / 2 },
    });
  });

  for (const count of [1, 3, 6, 7, 12, 13, 18]) {
    test(`SKADI-085: ${count} yaku fill columns from top to bottom`, async ({ page }) => {
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate((total) => {
        // Synthetic lists exercise both column boundaries and unusually long names/values.
        const yaku = Object.fromEntries(Array.from({ length: total }, (_, id) => [id, 26]));
        window.__skadiSceneTest.previewRoundResult(
          'ron',
          false,
          false,
          [],
          false,
          undefined,
          undefined,
          { han: 0, fu: 0, yaku }
        );
      }, count);
      for (let frame = 0; frame < 100; frame++) {
        if ((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible) break;
        await page.clock.runFor(16);
      }
      await page.clock.runFor(count * 500 + 100);
      const ui = canvasUi(page);
      const rowsPerColumn = Math.max(6, Math.ceil(count / 2));
      const checkLayout = async () => {
        const controls = await ui.all();
        const viewer = controls.find((control) => control.name === 'round-results-yaku')!;
        const names = controls
          .filter((control) => /^round-yaku-101-\d+-name$/.test(control.name))
          .sort((a, b) => Number(a.name.split('-')[3]) - Number(b.name.split('-')[3]));
        expect(names).toHaveLength(count);
        expect(new Set(names.map((control) => Math.round(control.bounds.x))).size).toBe(
          count > 6 ? 2 : 1
        );
        if (count <= 6) {
          const value = controls.find(
            (control) => control.name === names[0].name.replace(/-name$/, '-value')
          )!;
          const groupCenter = (names[0].bounds.x + value.bounds.x + value.bounds.width) / 2;
          expect(Math.abs(groupCenter - viewer.bounds.x - viewer.bounds.width / 2)).toBeLessThan(3);
        }
        for (const [index, name] of names.entries()) {
          const first = names[index < rowsPerColumn ? 0 : rowsPerColumn].bounds;
          expect(name.bounds.x).toBeCloseTo(first.x, 0);
          expect(name.bounds.width).toBeLessThan(viewer.bounds.width * 0.4);
          if (index !== 0 && index !== rowsPerColumn)
            expect(name.bounds.y).toBeGreaterThan(names[index - 1].bounds.y);
          const value = controls.find(
            (control) => control.name === name.name.replace(/-name$/, '-value')
          )!;
          expect(value.bounds.x - name.bounds.x - name.bounds.width).toBeGreaterThan(-0.5);
          expect(value.bounds.x + value.bounds.width).toBeLessThan(
            viewer.bounds.x + viewer.bounds.width
          );
          expect(name.bounds.y).toBeGreaterThanOrEqual(viewer.bounds.y);
          expect(name.bounds.y + name.bounds.height).toBeLessThan(
            viewer.bounds.y + viewer.bounds.height
          );
        }
        const shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
        expect(Object.keys(shown.yaku.fontSizes)).toHaveLength(count * 2);
        if (count > 6) {
          const fontHeight =
            (Math.max(...names.map((name) => shown.yaku.fontSizes[name.name])) *
              viewer.bounds.height) /
            270;
          const offset = names[rowsPerColumn].bounds.y - names[0].bounds.y;
          expect(Math.abs(offset - fontHeight / 2)).toBeLessThanOrEqual(1.5);
          expect(names[rowsPerColumn].bounds.x).toBeGreaterThan(
            names[0].bounds.x + names[0].bounds.width
          );
        }
        expect(shown.yaku.rows.every((alpha) => alpha === 1)).toBe(true);
        expect(shown.yaku.scrollable).toBe(false);
        if (count > 12)
          for (const [name, size] of Object.entries(shown.yaku.fontSizes))
            expect(size).toBeLessThan(name.endsWith('-name') ? 25 : 23);
      };
      await checkLayout();
      await page.keyboard.press('End');
      await page.clock.runFor(64);
      expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).yaku.scroll).toBe(
        0
      );
      await page.setViewportSize({ width: 640, height: 480 });
      await page.clock.runFor(200);
      await checkLayout();
      if (count === 18)
        await expect(page.getByTestId('game-table')).toHaveScreenshot(
          'round-results-yaku-dense.png'
        );
      else await page.screenshot({ path: test.info().outputPath(`yaku-${count}-small.png`) });
    });
  }

  test('SKADI-085: yaku reveal in priority order with dora bonuses last', async ({ page }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => {
      window.__skadiSceneTest.previewRoundResult(
        'ron',
        false,
        false,
        [],
        false,
        undefined,
        undefined,
        {
          han: 16,
          fu: 30,
          yaku: {
            31: 2,
            32: 1,
            33: 1,
            34: 1,
            35: 1,
            36: 1,
            37: 1,
            42: 1,
            46: 1,
            50: 1,
            53: 2,
            54: 1,
            55: 1,
          },
        }
      );
    });
    let shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    for (let frame = 0; !shown.visible && frame < 100; frame++) {
      await page.clock.runFor(16);
      shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    }
    expect(shown.visible).toBe(true);
    await page.clock.runFor(150);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.yaku.rows[0]).toBeGreaterThan(0);
    expect(shown.yaku.rows.slice(1).every((alpha) => alpha === 0)).toBe(true);
    const names = (await canvasUi(page).all()).filter((control) =>
      /^round-yaku-101-\d+-name$/.test(control.name)
    );
    const order = [36, 37, 35, 32, 33, 34, 42, 46, 50, 31, 53, 54, 55];
    expect(names.map((control) => Number(control.name.split('-')[3]))).toEqual(order);
    await page.clock.runFor(6400);
    const positions = (await canvasUi(page).all())
      .filter((control) => /^round-yaku-101-\d+-name$/.test(control.name))
      .sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y);
    expect(positions.map((control) => Number(control.name.split('-')[3]))).toEqual(order);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).yaku.rows).toEqual(
      order.map(() => 1)
    );
  });

  test('SKADI-050: yaku fade one by one before the timer and confirmation skips ongoing reveals', async ({
    page,
  }) => {
    const fade = async () => {
      const metadata = (await interfaceControls(page)).find(
        (control) => control.name === 'interface-transition'
      )!.metadata as { duration: number; progress: number };
      expect(metadata.duration).toBe(200);
      return metadata.progress;
    };
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron', 3, true, [], true));
    let shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    for (let frame = 0; !shown.visible && frame < 300; frame++) {
      await page.clock.runFor(16);
      shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    }
    expect(shown.visible).toBe(true);
    expect(await fade()).toBeLessThan(1);
    expect(shown.yaku.rows[1]).toBe(0);
    const timer = canvasUi(page).getByRole('timer', { name: 'Results confirmation time' });
    await expect(timer).toBeHidden();
    await page.clock.runFor(150);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.yaku.rows[0]).toBeGreaterThan(0);
    expect(shown.yaku.rows[0]).toBeLessThan(1);
    expect(shown.yaku.rows[1]).toBe(0);
    await page.clock.runFor(200);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(await fade()).toBe(1);
    expect(shown.yaku.rows).toEqual([1, 0]);
    await page.clock.runFor(300);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.yaku.rows[1]).toBeGreaterThan(0);
    expect(shown.yaku.rows[1]).toBeLessThan(1);
    await expect(timer).toBeHidden();
    await page.clock.runFor(200);
    await expect(timer).toHaveText('Confirm in 5s · Winning hand 1 of 3');
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).yaku.rows).toEqual([
      1, 1,
    ]);
    await canvasUi(page).getByRole('button', { name: 'Continue', exact: true }).press('Enter');
    await page.clock.runFor(100);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.page).toBe(1);
    expect(await fade()).toBe(1);
    expect(shown.yaku.rows.at(-1)).toBe(0);
    await canvasUi(page).getByRole('button', { name: 'Continue', exact: true }).press('Enter');
    await page.clock.runFor(32);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).page).toBe(2);
    await canvasUi(page).getByRole('button', { name: 'Continue', exact: true }).press('Enter');
    await page.clock.runFor(100);
    shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.payments).toBe(true);
    expect(await fade()).toBe(1);
    expect(shown.confirmations).toBe(0);
    const confirm = canvasUi(page).getByRole('button', {
      name: 'Continue to results',
      exact: true,
    });
    await expect(confirm).toBeDisabled();
    await page.clock.runFor(1300);
    await expect(confirm).toBeEnabled();
    await confirm.press('Enter');
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      1
    );
  });

  test('SKADI-051: winner indicators keep five slots per row and reveal ura only on riichi wins', async ({
    page,
  }) => {
    await page.clock.install();
    for (const opened of [1, 5]) {
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      const dora = [100, 104, 108, 112, 116].slice(0, opened);
      const ura = [101, 105, 109, 113, 117].slice(0, opened);
      await page.evaluate(
        (deadWall) =>
          window.__skadiSceneTest.previewRoundResult('ron', false, true, [], false, deadWall),
        { dora, ura }
      );
      await page.clock.runFor(4800);
      let shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
      for (let frame = 0; shown.yaku.rows.some((alpha) => alpha < 1) && frame < 10; frame++) {
        await page.clock.runFor(100);
        shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
      }
      expect(shown.yaku.rows.every((alpha) => alpha === 1)).toBe(true);
      await expect(
        canvasUi(page).getByRole('timer', { name: 'Results confirmation time' })
      ).toBeVisible();
      for (const [row, expected] of [
        ['dora', dora],
        ['ura', ura],
      ] as const) {
        const indicators = shown.indicators.filter((tile) => tile.row === row);
        expect(indicators).toHaveLength(5);
        expect(indicators.filter((tile) => !tile.closed).map((tile) => tile.id)).toEqual(expected);
        expect(indicators.filter((tile) => tile.closed)).toHaveLength(5 - opened);
      }
      expect(shown.indicators.find((tile) => tile.row === 'ura')!.top).toBeGreaterThan(
        shown.indicators.find((tile) => tile.row === 'dora')!.top
      );
      await expect(page.getByTestId('game-table')).toHaveScreenshot(
        `winner-indicators-${opened}.png`
      );
    }
    await page.clock.resume();
    await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('tsumo', false, true));
    await page.clock.runFor(4800);
    const shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.indicators.filter((tile) => tile.row === 'dora')).toHaveLength(5);
    expect(shown.indicators.filter((tile) => tile.row === 'ura')).toHaveLength(0);
  });

  test('SKADI-017: winning hands render sideways calls, stacked kan and a separated winning tile', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() =>
      window.__skadiSceneTest.previewRoundResult('ron', false, true, [
        { type: 'chi', tileIds: [20, 24, 28], takenId: 24, takenFrom: -3 },
        {
          type: 'shominkan',
          tileIds: [88, 89, 90, 91],
          takenId: 89,
          takenFrom: -2,
          upgradeTileId: 91,
        },
        { type: 'ankan', tileIds: [116, 117, 118, 119] },
      ])
    );
    await page.clock.runFor(5000);
    const shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
    expect(shown.yaku.rows.every((alpha) => alpha === 1)).toBe(true);
    expect(shown.tiles.filter((tile) => tile.name.startsWith('round-hand-'))).toHaveLength(4);
    expect(shown.tiles.filter((tile) => tile.sideways)).toHaveLength(3);
    const kan = shown.tiles.filter(
      (tile) => tile.name.startsWith('round-meld-1-') && tile.sideways
    );
    expect(kan[0].left).toBe(kan[1].left);
    expect(kan[0].top).not.toBe(kan[1].top);
    const concealed = shown.tiles.filter((tile) => tile.name.startsWith('round-hand-'));
    const winning = shown.tiles.find((tile) => tile.name === 'round-winning-tile')!;
    const melds = shown.tiles.filter((tile) => tile.name.startsWith('round-meld-'));
    expect(winning.bounds.left).toBeGreaterThan(
      Math.max(...concealed.map((tile) => tile.bounds.right))
    );
    expect(Math.min(...melds.map((tile) => tile.bounds.left))).toBeGreaterThan(
      winning.bounds.right
    );
    await expect(page.getByTestId('game-table')).toHaveScreenshot('round-results-melds.png');
  });

  test('SKADI-052: four daiminkans fit on the table and winner page at normal and compact sizes', async ({
    page,
  }) => {
    await page.clock.install();
    for (const outcome of ['ron', 'tsumo'] as const) {
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate(
        (type) =>
          window.__skadiSceneTest.previewRoundResult(
            type,
            false,
            type === 'ron' ? { hand: [21], winningTile: 20 } : { hand: [20, 21], drawnTile: 20 },
            [24, 56, 88, 120].map((id, index) => ({
              type: 'daiminkan',
              tileIds: [id, id + 1, id + 2, id + 3],
              takenId: id + 1,
              takenFrom: [-3, -2, -1, -3][index],
            })),
            false,
            { dora: [100, 104, 108, 112, 116] }
          ),
        outcome
      );
      await page.clock.runFor(1600);
      const table = await page.evaluate(() => window.__skadiSceneTest.inspect());
      expect(
        table.tiles.filter((tile) => tile.seat === 0 && tile.zone === 'meld' && tile.visible)
      ).toHaveLength(16);
      expect(
        table.tiles.filter((tile) => tile.seat === 0 && tile.zone === 'reveal' && tile.visible)
      ).toHaveLength(outcome === 'ron' ? 1 : 2);
      expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(
        false
      );
      await page.screenshot({
        path: test.info().outputPath(`four-daiminkans-table-${outcome}.png`),
      });
      await page.clock.runFor(4600);
      for (const viewport of [
        { width: 960, height: 720 },
        { width: 640, height: 480 },
      ]) {
        await page.setViewportSize(viewport);
        // ResizeObserver runs outside the paused clock. Wait for the drawing
        // buffer to resize before rendering and capturing the next frame.
        await expect
          .poll(() =>
            page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
              const rect = canvas.getBoundingClientRect();
              return (
                canvas.width === Math.round(rect.width * devicePixelRatio) &&
                canvas.height === Math.round(rect.height * devicePixelRatio)
              );
            })
          )
          .toBe(true);
        await page.clock.runFor(300);
        const shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
        expect(shown.visible).toBe(true);
        expect(shown.payments).toBe(false);
        const hand = shown.tiles.filter((tile) =>
          /^round-(hand-|meld-|winning-tile)/.test(tile.name)
        );
        expect(hand).toHaveLength(18);
        expect(hand.filter((tile) => tile.sideways)).toHaveLength(4);
        const canvas = (await page.locator('canvas').boundingBox())!;
        for (const tile of hand) {
          expect(tile.bounds.left).toBeGreaterThanOrEqual(canvas.x);
          expect(tile.bounds.right).toBeLessThan(canvas.x + (canvas.width * 842) / 1280);
          expect(tile.bounds.top).toBeGreaterThanOrEqual(canvas.y);
          expect(tile.bounds.bottom).toBeLessThan(canvas.y + canvas.height);
        }
        const winning = hand.find((tile) => tile.name === 'round-winning-tile')!;
        const closedRight = Math.max(
          ...hand
            .filter((tile) => tile.name.startsWith('round-hand-'))
            .map((tile) => tile.bounds.right)
        );
        expect(winning.bounds.left - closedRight).toBeGreaterThan(
          (winning.bounds.right - winning.bounds.left) * 0.4
        );
        const meldLeft = Math.min(
          ...hand
            .filter((tile) => tile.name.startsWith('round-meld-'))
            .map((tile) => tile.bounds.left)
        );
        expect(meldLeft - winning.bounds.right).toBeGreaterThan(
          (winning.bounds.right - winning.bounds.left) * 0.3
        );
        await expect(page.getByTestId('game-table')).toHaveScreenshot(
          `four-daiminkans-${outcome}-${viewport.width}.png`
        );
      }
    }
  });

  test('SKADI-056: kit panels use shared plum fills and physical 45-degree cuts', async ({
    page,
  }) => {
    await page.clock.install();
    const checkPanels = async (expected: string) => {
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const panels = await page.evaluate(() => window.__skadiSceneTest.interfaceBlocks());
      expect(panels.some((panel) => panel.name === expected)).toBe(true);
      for (const panel of panels) {
        expect(panel.background, panel.name).toBe(panel.nested ? '#1C1724' : '#241D2E');
        expect(panel.shadow, panel.name).toBe(0);
        expect(panel.overflowingText, panel.name).toEqual([]);
        expect(panel.corners, panel.name).toHaveLength(2);
        for (const corner of panel.corners)
          expect(Math.abs(corner.dx - corner.dy), panel.name).toBeLessThan(0.1);
      }
    };
    await checkPanels('hud-dora');
    await page.evaluate(() =>
      window.__skadiSceneTest.previewNames(Array(4).fill('Christopher Montgomery Wellington'))
    );
    await page.evaluate(() => window.__skadiSceneTest.previewGreeting());
    // Greeting portraits use full-screen diagonal masks rather than kit card outlines.
    await checkPanels('hud-dora');
    await page.clock.pauseAt(new Date(Date.now() + 100));
    await page.clock.runFor(200);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('interface-welcome.png');
    await page.setViewportSize({ width: 640, height: 480 });
    await page.clock.runFor(100);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('interface-welcome-compact.png');
    await page.setViewportSize({ width: 960, height: 720 });
    await page.clock.resume();
    await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('draw'));
    await checkPanels('round-results-summary');
    await page.evaluate(() => window.__skadiSceneTest.finishSession());
    await checkPanels('session-results-panel');
    await page.clock.pauseAt(new Date(Date.now() + 100));
    await page.clock.runFor(2200);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('interface-session-results.png');
    await page.clock.resume();
    await page.setViewportSize({ width: 640, height: 480 });
    await checkPanels('session-results-panel');
  });

  test('SKADI-055: winner nameplates fit short and long names at normal and compact sizes', async ({
    page,
  }) => {
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => {
      window.__skadiSceneTest.previewNames(['Li', 'Ed', 'Jo', 'Yu']);
      window.__skadiSceneTest.previewRoundResult('ron', false, true);
    });
    await page.clock.runFor(5000);
    await finishWinnerAnimations(page);
    const checkFit = async (name: string) => {
      await page.clock.runFor(100);
      const plate = (await page.evaluate(() => window.__skadiSceneTest.roundResults()))
        .winnerNameplate!;
      expect(plate.name).toBe(name);
      expect(plate.textWidth).toBeGreaterThan(0);
      expect(plate.textWidth).toBeLessThanOrEqual(plate.labelWidth + 1);
      expect(plate.left).toBeGreaterThanOrEqual(0);
      expect(plate.right).toBeLessThanOrEqual(plate.canvasWidth);
      return plate;
    };
    const short = await checkFit('Li');
    const longName = 'Christopher Montgomery Wellington';
    await page.evaluate(
      (name) => window.__skadiSceneTest.previewNames([name, 'Ed', 'Jo', 'Yu']),
      longName
    );
    const long = await checkFit(longName);
    expect(long.width).toBeGreaterThan(short.width);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('winner-nameplate-long.png');
    await page.setViewportSize({ width: 640, height: 480 });
    await checkFit(longName);
    await expect(page.getByTestId('game-table')).toHaveScreenshot('winner-nameplate-compact.png');
    await page.evaluate(() => window.__skadiSceneTest.previewNames(['Li', 'Ed', 'Jo', 'Yu']));
    const renamed = await checkFit('Li');
    expect(renamed.width).toBeLessThan(long.width);
    await clickHud(page, 'Continue');
    await page.clock.runFor(250);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).payments).toBe(true);
  });

  test('SKADI-054: winner pages show all red-five faces and the matching Aka dora count', async ({
    page,
  }) => {
    await page.clock.install();
    for (const outcome of ['ron', 'tsumo'] as const) {
      await page.clock.resume();
      await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
      await page.clock.pauseAt(new Date(Date.now() + 1000));
      await page.evaluate((type) => {
        const hand = [8, 12, 19, 17, 20, 24, 44, 48, 112, 113];
        window.__skadiSceneTest.previewRoundResult(
          type,
          false,
          type === 'ron' ? { hand, winningTile: 55 } : { hand: [...hand, 55], drawnTile: 55 },
          [{ type: 'ankan', tileIds: [88, 89, 90, 91] }],
          false,
          { dora: [100, 104], ura: [101, 105] },
          undefined,
          {
            han: type === 'ron' ? 4 : 5,
            fu: type === 'ron' ? 50 : 40,
            yaku: { 36: 1, 55: 3, ...(type === 'tsumo' ? { 35: 1 } : {}) },
          }
        );
      }, outcome);
      await page.clock.runFor(1200);
      const table = await page.evaluate(() => window.__skadiSceneTest.inspect());
      const redKan = table.tiles.find(
        (tile) => tile.visible && tile.zone === 'meld' && tile.tileId === 91
      )!;
      expect(redKan.rotation[0]).toBeCloseTo(0);
      expect(redKan.faceColor).toBe('#A83232');
      expect(
        table.tiles.find((tile) => tile.visible && tile.zone === 'reveal' && tile.tileId === 19)!
          .faceColor
      ).toBe('#A83232');
      await page.clock.runFor(4400);
      const shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
      expect(shown.visible).toBe(true);
      expect(shown.payments).toBe(false);
      expect(shown.texts['round-yaku-101-55-name']).toBe('Aka dora');
      expect(shown.texts['round-yaku-101-55-value']).toBe('3 han');
      expect(shown.tiles.find((tile) => tile.name === 'round-winning-tile')!.id).toBe(55);
      const colors = await page.evaluate(() => window.__skadiSceneTest.resultTileColors());
      for (const id of [19, 55, 91]) {
        const face = colors.find((tile) => tile.id === id)!;
        expect(face.ink).toBeGreaterThan(1000);
        expect(face.red).toBeGreaterThan(0.99);
        expect(face.tint).toBeGreaterThan(0.99);
      }
      expect(colors.find((tile) => tile.id === 17)!.red).toBeLessThan(0.95);
      await expect(page.getByTestId('game-table')).toHaveScreenshot(
        `winner-red-fives-${outcome}.png`
      );
    }
  });

  test('SKADI-101: five enlarged, colored calls fit above the hand on every landscape size', async ({
    page,
  }) => {
    const ui = canvasUi(page);
    await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
    await page.evaluate(() =>
      window.__skadiSceneTest.previewNames([
        'Christopher Montgomery Wellington',
        'Eidolon 1',
        'Eidolon 2',
        'Eidolon 3',
      ])
    );
    await page.clock.setFixedTime(Date.now());
    await page.evaluate(() => {
      window.__skadiSceneTest.previewTiming('decision');
      window.__skadiSceneTest.offerMelds(true);
    });
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    for (const viewport of [
      { width: 1280, height: 768 },
      { width: 960, height: 720 },
      { width: 640, height: 480 },
      { width: 844, height: 390 },
    ]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const controls = (await hudControls(page)).filter((button) =>
        ['pon', 'chi', 'ron', 'kan', 'pass'].includes(button.id)
      );
      expect(controls.map((button) => button.id)).toEqual(['pon', 'chi', 'ron', 'kan', 'pass']);
      const { clock } = await page.evaluate(() => window.__skadiSceneTest.gameStatus());
      expect(clock.visible).toBe(true);
      const avatar = (await ui.all()).find((control) => control.name === 'hud-player-0')!.bounds;
      const nameplate = (await ui.all()).find(
        (control) => control.name === 'hud-player-nameplate-0'
      )!.bounds;
      for (const [index, button] of controls.entries()) {
        expect(button.enabled).toBe(true);
        expect(button.y + button.height / 2).toBeLessThan(clock.top);
        expect(button.x - button.width / 2).toBeGreaterThan(avatar.x + avatar.width);
        expect(button.x - button.width / 2).toBeGreaterThan(nameplate.x + nameplate.width);
        expect(button.x + button.width / 2).toBeLessThan(viewport.width);
        expect(button.y - button.height / 2).toBeGreaterThan(0);
        expect(button.y + button.height / 2).toBeLessThan(viewport.height);
        if (index === 1 || index > 2) {
          const previous = controls[index - 1];
          expect(button.x - button.width / 2).toBeGreaterThan(previous.x + previous.width / 2);
        }
      }
      expect(controls[0].y).toBeCloseTo(controls[1].y);
      expect(controls[2].y).toBeCloseTo(controls[3].y);
      expect(controls[4].y).toBeCloseTo(controls[3].y);
      expect(controls[2].y).toBeGreaterThan(controls[1].y);
      const styles = await page.evaluate(() => window.__skadiSceneTest.actionAppearance());
      expect(styles.map((style) => style.background)).toEqual([
        '#24582e',
        '#21427c',
        '#8d361e',
        '#73632b',
        '#514b59',
      ]);
      expect(styles.every((style) => style.ink === '#ffffff')).toBe(true);
      expect(styles.every((style) => style.fontSize >= 26)).toBe(true);
      await page.screenshot({
        path: test.info().outputPath(`five-actions-${viewport.width}x${viewport.height}.png`),
      });
    }
    const previousResponses = await page.evaluate(() =>
      window.__skadiSceneTest.automaticResponses()
    );
    await ui.getByRole('button', { name: 'Pass', exact: true }).click();
    expect(await page.evaluate(() => window.__skadiSceneTest.automaticResponses())).toEqual([
      ...previousResponses,
      'pass',
    ]);
    await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
    await page.evaluate(() =>
      window.__skadiSceneTest.takeTile(0, 68, 0, { canTsumo: true, canAbort: true })
    );
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(ui.getByRole('button', { name: 'Tsumo', exact: true })).toBeVisible();
    await expect(ui.getByRole('button', { name: 'Draw', exact: true })).toBeVisible();
    const styles = await page.evaluate(() => window.__skadiSceneTest.actionAppearance());
    expect(styles.find((style) => style.id === 'tsumo')?.background).toBe('#756116');
    expect(styles.find((style) => style.id === 'draw')?.background).toBe('#48454d');
    expect(styles.every((style) => style.ink === '#ffffff')).toBe(true);
    await page.screenshot({ path: test.info().outputPath('tsumo-draw-actions.png') });
  });

  test('SKADI-012: canvas HUD scales and accepts pointer and keyboard actions exactly once', async ({
    page,
  }) => {
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(page.getByTestId('game-table').locator('svg')).toHaveCount(0);
    await expect(page.locator('.hudAccessibility, .semanticControl')).toHaveCount(0);
    let resultsNow = Date.now();
    await page.clock.setFixedTime(resultsNow);
    const showResult = async () => {
      await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
      await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('draw'));
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      resultsNow += 1400;
      await page.clock.setFixedTime(resultsNow);
      await expect(
        canvasUi(page).getByRole('button', { name: 'Continue to next round', exact: true })
      ).toBeEnabled();
    };
    await showResult();
    for (const viewport of [
      { width: 640, height: 480 },
      { width: 1280, height: 768 },
      { width: 960, height: 720 },
    ]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const confirm = (await hudControls(page)).find((control) => control.id === 'confirm')!;
      expect(confirm.enabled).toBe(true);
      expect(confirm.x).toBeGreaterThan(0);
      expect(confirm.x).toBeLessThan(viewport.width);
      expect(confirm.y).toBeGreaterThan(0);
      expect(confirm.y).toBeLessThan(viewport.height);
    }
    const confirm = (await hudControls(page)).find((control) => control.id === 'confirm')!;
    await page.mouse.click(confirm.x, confirm.y, { button: 'right' });
    await page.keyboard.press('Escape');
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      0
    );
    await clickHud(page, 'Continue to next round');
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      1
    );
    await showResult();
    const button = canvasUi(page).getByRole('button', {
      name: 'Continue to next round',
      exact: true,
    });
    await button.press('Enter');
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      1
    );
    await showResult();
    await page.locator('canvas').focus();
    const focusable = (await canvasUi(page).getByRole('button').all()).filter(
      (control) => control.visible && control.enabled
    ).length;
    for (let attempt = 0; attempt < focusable; attempt++) {
      await page.keyboard.press('Tab');
      if ((await button.snapshot())?.focused) break;
    }
    await expect(button).toBeFocused();
    await page.keyboard.press('Space');
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).confirmations).toBe(
      1
    );
  });

  test('SKADI-084: next-round controls wait until the results window closes', async ({ page }) => {
    const ui = canvasUi(page);
    const results = ui.getByRole('dialog', { name: 'Round results', exact: true });
    const automatic = ui.getByRole('button', { name: 'Automatic sorting', exact: true });
    const furiten = ui.getByRole('status', { name: 'Furiten', exact: true });
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('draw', false, true));
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );
    expect((await automatic.all())[0].visible).toBe(false);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(results).toBeVisible();
    await expect(automatic).toBeHidden();
    await page.evaluate(() => window.__skadiSceneTest.pausePresentation(true));
    try {
      // Receive the new deal while the old results are still being presented.
      await page.evaluate(() => window.__skadiSceneTest.previewDeal(0));
      await page.evaluate(() => window.__skadiSceneTest.previewFuriten(true));
      await expect
        .poll(
          async () =>
            (await page.evaluate(() => window.__skadiSceneTest.inspect())).activity.presentation
              .pending
        )
        .toBeGreaterThan(0);
      await expect(results).toBeVisible();
      await expect(automatic).toBeHidden();
      await expect(furiten).toBeHidden();
      const avatar = (await ui.all()).find((control) => control.name === 'hud-player-0')!;
      expect(avatar.visible).toBe(false);
      await page.screenshot({ path: test.info().outputPath('results-before-next-round.png') });
    } finally {
      await page.evaluate(() => window.__skadiSceneTest.pausePresentation(false));
    }
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect(results).toBeHidden();
    await expect(automatic).toBeVisible();
    await expect(furiten).toBeVisible();
    const avatar = (await ui.all()).find((control) => control.name === 'hud-player-0')!;
    expect(avatar.visible).toBe(true);
  });

  test('SKADI-015: decorated character cut-ins enter and leave from each player side', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const artworkRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.endsWith('.avif')) artworkRequests.push(request.url());
    });
    await page.evaluate(() => window.__skadiSceneTest.hudPaints());
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const previews = [
      { actor: 'self', action: 'riichi', axis: 'y', direction: 1 },
      { actor: 'shimocha', action: 'ron', axis: 'x', direction: 1 },
      { actor: 'toimen', action: 'tsumo', axis: 'y', direction: -1 },
      { actor: 'kamicha', action: 'pon', axis: 'x', direction: -1 },
    ] as const;
    const avatarBlocks = async () =>
      (await canvasUi(page).all()).filter((control) => /^hud-player-\d$/.test(control.name));
    const normalAvatars = await avatarBlocks();
    for (const { actor, action, axis, direction } of previews) {
      const avatarName = 'hud-player-' + previews.findIndex((preview) => preview.actor === actor);
      const normalAvatar = normalAvatars.find((control) => control.name === avatarName)!;
      await page.evaluate(
        (preview) => window.__skadiSceneTest.previewHud(preview.actor, preview.action),
        { actor, action }
      );
      await page.clock.runFor(50);
      const [entering] = await page.evaluate(() => window.__skadiSceneTest.announcements());
      const painted = (await page.evaluate(() => window.__skadiSceneTest.hudPaints()))[
        `skadi_cut_in_${actor}`
      ];
      expect(entering.actor).toBe(actor);
      expect(entering.alpha).toBeLessThan(1);
      const shrinking = (await avatarBlocks()).find((control) => control.name === avatarName)!;
      expect(shrinking.bounds.width).toBeLessThan(normalAvatar.bounds.width);
      expect(shrinking.bounds.width).toBeGreaterThan(normalAvatar.bounds.width * 0.25);
      expect(
        Math.abs(
          shrinking.bounds.x +
            shrinking.bounds.width / 2 -
            normalAvatar.bounds.x -
            normalAvatar.bounds.width / 2
        )
      ).toBeLessThan(1);
      await page.clock.runFor(300);
      const [held] = await page.evaluate(() => window.__skadiSceneTest.announcements());
      expect(
        (await page.evaluate(() => window.__skadiSceneTest.hudPaints()))[`skadi_cut_in_${actor}`]
      ).toBe(painted);
      expect(held.alpha).toBe(1);
      const hidden = (await avatarBlocks()).find((control) => control.name === avatarName)!;
      expect(hidden.visible).toBe(false);
      expect(hidden.bounds.width).toBeLessThan(normalAvatar.bounds.width * 0.05);
      expect(
        (await avatarBlocks())
          .filter((control) => control.name !== avatarName)
          .every((control) => control.visible)
      ).toBe(true);
      // Fractional cutout heights round to whole pixels in the cached texture.
      if (actor === 'self') {
        expect(held.x).toBeCloseTo(343.2, 0);
        expect(held.y).toBeCloseTo(312.16, 0);
      }
      expect(held.portraitLoaded).toBe(true);
      expect(held.textureSize.width).toBeGreaterThanOrEqual(1328);
      expect(held.textureSize.width).toBeGreaterThanOrEqual(held.renderedSize.width);
      expect(held.textureSize.height).toBeGreaterThanOrEqual(held.renderedSize.height);
      // Center on the visible backdrop, whose slanted outline is inset within the popup texture.
      expect(Math.abs(held.portraitCenterX! - held.popupCenterX)).toBeLessThanOrEqual(1);
      expect((entering[axis] - held[axis]) * direction).toBeGreaterThan(0);
      await expect(page.getByTestId('game-table')).toHaveScreenshot(`character-${actor}.png`, {
        timeout: 20_000,
      });
      await page.clock.fastForward(625);
      const [leaving] = await page.evaluate(() => window.__skadiSceneTest.announcements());
      expect(
        (await page.evaluate(() => window.__skadiSceneTest.hudPaints()))[`skadi_cut_in_${actor}`]
      ).toBe(painted);
      expect(leaving.alpha).toBeLessThan(1);
      const growing = (await avatarBlocks()).find((control) => control.name === avatarName)!;
      expect(growing.visible).toBe(true);
      expect(growing.bounds.width).toBeGreaterThan(hidden.bounds.width);
      expect(growing.bounds.width).toBeLessThan(normalAvatar.bounds.width);
      expect((leaving[axis] - held[axis]) * direction).toBeGreaterThan(0);
      await page.clock.fastForward(300);
      expect(await page.evaluate(() => window.__skadiSceneTest.announcements())).toEqual([]);
      // Allow the restored GPU avatar transform to reach a completed frame.
      await page.clock.runFor(32);
      const restored = (await avatarBlocks()).find((control) => control.name === avatarName)!;
      expect(restored.visible).toBe(true);
      expect(restored.bounds.width).toBeCloseTo(normalAvatar.bounds.width);
      // The win effect can outlast the portrait and delay the next declaration.
      await settlePresentation(page);
    }
    expect(artworkRequests).toEqual([]);
    // Decorative layers leave the real canvas controls reachable after the popup.
    await page.clock.resume();
    await clickSceneTile(page, 0);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([
      { type: 'discard', tile: 0, riichi: false },
    ]);
  });

  for (const deviceScaleFactor of [1, 2]) {
    test.describe(`Declaration blur at pixel ratio ${deviceScaleFactor}`, () => {
      test.use({ deviceScaleFactor });
      test('declaration blur affects only panel backgrounds and captures the table once for overlapping cut-ins', async ({
        page,
      }) => {
        test.setTimeout(180_000);
        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 1000));
        const state = () =>
          page.evaluate(async () => {
            const path = '/app/testing/cutInBlurInspection.ts';
            const { cutInBlurState } = await import(path);
            return cutInBlurState(document.querySelector('canvas.applicationCanvas'));
          });
        await expect.poll(async () => (await state()).ready).toBe(true);
        const idle = await state();
        await page.clock.runFor(64);
        expect(await state()).toEqual(idle);
        await page.evaluate(() => window.__skadiSceneTest.previewHud(['self', 'shimocha'], 'ron'));
        await page.clock.runFor(350);
        await expect.poll(async () => (await state()).ready).toBe(true);
        const result = await page.evaluate(async () => {
          const path = '/app/testing/cutInBlurInspection.ts';
          const { compareCutInBlur } = await import(path);
          return compareCutInBlur(document.querySelector('canvas.applicationCanvas'));
        });
        expect(result.glError).toBe(0);
        expect(result.captures).toBe(1);
        expect(result.draws).toBe(2);
        expect(result.changedBackground).toBeGreaterThan(100);
        expect(result.peakDelta).toBeGreaterThan(4);
        expect(result.changedOutside).toBe(0);
        expect(result.opaquePixels).toBeGreaterThan(1000);
        expect(result.changedOpaque).toBe(0);
        expect(result.size).toEqual({ width: result.width, height: result.height });
        await page.setViewportSize({ width: 1600, height: 960 });
        await page.clock.runFor(32);
        await expect.poll(async () => (await state()).size?.width).toBeGreaterThan(result.width);
        const resized = await page.evaluate(async () => {
          const path = '/app/testing/cutInBlurInspection.ts';
          const { compareCutInBlur } = await import(path);
          return compareCutInBlur(document.querySelector('canvas.applicationCanvas'));
        });
        expect(resized.glError).toBe(0);
        expect(resized.captures).toBe(1);
        expect(resized.draws).toBe(2);
        expect(resized.size).toEqual({ width: resized.width, height: resized.height });
        expect(resized.changedBackground).toBeGreaterThan(100);
        expect(resized.changedOutside).toBe(0);
        expect(resized.changedOpaque).toBe(0);
        await test.info().attach('blur-pixels.json', {
          body: JSON.stringify({ initial: result, resized }),
          contentType: 'application/json',
        });
        await page.clock.runFor(1100);
        expect(await page.evaluate(() => window.__skadiSceneTest.announcements())).toEqual([]);
        const finished = await state();
        await page.clock.runFor(64);
        expect(await state()).toEqual(finished);
      });
    });
  }

  for (const deviceScaleFactor of [1, 2]) {
    test.describe(`Declaration portraits at pixel ratio ${deviceScaleFactor}`, () => {
      test.use({ deviceScaleFactor });
      test('declaration textures stay sharp when resizing the canvas', async ({ page }) => {
        test.setTimeout(120_000);
        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 1000));
        await page.evaluate(() => window.__skadiSceneTest.previewHud('self', 'riichi'));
        await page.clock.runFor(350);
        const [before] = await page.evaluate(() => window.__skadiSceneTest.announcements());
        expect(before.textureSize.width).toBeGreaterThanOrEqual(1328);
        expect(before.textureSize.height).toBeGreaterThanOrEqual(1125);
        await page.setViewportSize({ width: 1600, height: 960 });
        await expect
          .poll(async () => {
            const [current] = await page.evaluate(() => window.__skadiSceneTest.announcements());
            return current.renderedSize.width;
          })
          .toBeGreaterThan(before.renderedSize.width);
        await page.clock.runFor(100);
        const [after] = await page.evaluate(() => window.__skadiSceneTest.announcements());
        expect(after.portraitLoaded).toBe(true);
        expect(after.textureSize.width).toBeGreaterThanOrEqual(after.renderedSize.width);
        expect(after.textureSize.height).toBeGreaterThanOrEqual(after.renderedSize.height);
        expect(Math.abs(after.portraitCenterX! - after.popupCenterX)).toBeLessThanOrEqual(1);
        expect(after.textureSize.width).toBeGreaterThan(before.textureSize.width);
        await page.screenshot({ path: test.info().outputPath('sharp-declaration-portrait.png') });
        await page.clock.runFor(1000);
        await page.clock.resume();
      });
    });
  }
});

test.describe('Skadi touch HUD', () => {
  test.use({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 2, hasTouch: true });
  test('SKADI-013: a touch on the scaled GUI sends one discard', async ({ page, request }) => {
    test.setTimeout(90_000);
    const url = new URL('/__scene-tests__', process.env.SKADI_URL);
    const response = await request.get(url.toString());
    test.skip(
      !(await response.text()).includes('/@vite/client'),
      'Requires the development scene harness'
    );
    await page.goto(url.toString());
    await page.waitForFunction(() => !!window.__skadiSceneTest);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 0, seat: 0, zone: 'hand' })
    );
    await page.touchscreen.tap(point.x, point.y);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const scene = await page.evaluate(() => window.__skadiSceneTest.inspect());
    expect(scene.actions).toEqual([{ type: 'discard', tile: 0, riichi: false }]);
    expect(
      scene.tiles.filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === 0)
    ).toHaveLength(13);
  });
});

test('SKADI-014: missing optional portrait artwork does not block the dealt table', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const url = new URL('/__scene-tests__', process.env.SKADI_URL);
  const response = await request.get(url.toString());
  test.skip(
    !(await response.text()).includes('/@vite/client'),
    'Requires the development scene harness'
  );
  await page.route('**/female5.avif*', (route) =>
    route.request().resourceType() === 'image' ? route.abort() : route.continue()
  );
  await page.goto(url.toString());
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Discard drawn tile', exact: true })
  ).toHaveCount(0);
  const scene = await page.evaluate(() => window.__skadiSceneTest.inspect());
  expect(
    scene.tiles.filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === 0)
  ).toHaveLength(14);
  expect(scene.activity.errors).toEqual([]);
});

test('SKADI-021: loading covers the fitted, centered canvas without page scrolling', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const url = new URL('/__scene-tests__', process.env.SKADI_URL).toString();
  const response = await request.get(url);
  await expect(response).toBeOK();
  test.skip(
    !(await response.text()).includes('/@vite/client'),
    'Requires the development scene harness'
  );
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/assets/models/tile-rounded.glb*', async (route) => {
    if (route.request().resourceType() === 'script') return route.continue();
    await held;
    await route.continue();
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeVisible();
  await page.locator('.applicationCanvas').focus();
  await page.keyboard.press('Tab');
  expect(
    (await canvasUi(page).all()).filter((control) => control.visible && control.focused)
  ).toEqual([]);
  // This case samples artwork geometry, so hold progress below the eligibility
  // threshold even when every required resource except the model has finished.
  await page.evaluate(() =>
    window.__skadiSceneTest.holdLoadingProgress({ completed: 20, total: 100 })
  );
  await expect
    .poll(
      async () => (await page.evaluate(() => window.__skadiSceneTest.loading())).background.loaded
    )
    .toBe(true);
  expect(
    (await page.evaluate(() => window.__skadiSceneTest.loading())).background.source
  ).toContain('mahjong-cafe-anime.avif');
  const checkLayout = async (loading: boolean) => {
    const geometry = await page.evaluate(async () => {
      const canvas = document.querySelector('canvas')!;
      const box = canvas.getBoundingClientRect();
      const screen = document.querySelector('.gameScreen')!.getBoundingClientRect();
      const overlay = await window.__skadiSceneTest.loading();
      const splash = overlay.bounds;
      return {
        box: { x: box.x, y: box.y, width: box.width, height: box.height },
        screen: { x: screen.x, y: screen.y, width: screen.width, height: screen.height },
        splash: { x: splash.x, y: splash.y, width: splash.width, height: splash.height },
        covered: overlay.visible && overlay.blocksInput,
        layerEnabled: overlay.layerEnabled,
        pickingEnabled: overlay.pickingEnabled,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        width: innerWidth,
        height: innerHeight,
        renderRatio: canvas.width / canvas.height,
      };
    });
    const { box, screen } = geometry;
    expect(box.width).toBeGreaterThan(0);
    expect(box.width / box.height).toBeCloseTo(1280 / 768, 3);
    expect(box.width).toBeLessThanOrEqual(screen.width + 1);
    expect(box.height).toBeLessThanOrEqual(screen.height + 1);
    expect(Math.abs(box.x + box.width / 2 - screen.x - screen.width / 2)).toBeLessThan(1);
    expect(Math.abs(box.y + box.height / 2 - screen.y - screen.height / 2)).toBeLessThan(1);
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width);
    expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.height);
    expect(geometry.layerEnabled).toBe(loading);
    expect(geometry.pickingEnabled).toBe(loading);
    if (loading) {
      for (const key of ['x', 'y', 'width', 'height'] as const)
        expect(Math.abs(geometry.splash[key] - box[key])).toBeLessThan(1);
      expect(geometry.covered).toBe(true);
    } else expect(geometry.renderRatio).toBeCloseTo(1280 / 768, 2);
  };
  try {
    for (const viewport of [
      { width: 1280, height: 600 },
      { width: 900, height: 480 },
      { width: 960, height: 720 },
    ]) {
      await page.setViewportSize(viewport);
      await checkLayout(true);
    }
    // Sample the artwork from edge to edge, clear of the changing progress bar.
    const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
    await expect(page).toHaveScreenshot('loading-vignette.png', {
      clip: { x: canvas.x, y: canvas.y + canvas.height / 2 - 16, width: canvas.width, height: 32 },
    });
    await page.screenshot({ path: info.outputPath('loading-fit.png') });
  } finally {
    await page.evaluate(() => window.__skadiSceneTest.restoreLoadingProgress());
    release();
  }
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  for (const viewport of [
    { width: 1280, height: 600 },
    { width: 900, height: 480 },
  ]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await checkLayout(false);
  }
  await page.screenshot({ path: info.outputPath('landscape-fit.png') });
});
