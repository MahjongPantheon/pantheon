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

/// <reference path="../../../Common/njord.d.ts" />
import { expect, type Browser, type Page, type APIRequestContext } from '@playwright/test';
import { clickHud, type HudControl } from './skadi-hud';
import type { DrawEvent } from './skadi-animation';
import type { OnlineRating } from '../../../Common/tsclients/proto/frey.pb';

type Tile = {
  tileId: number;
  seat: number;
  zone: string;
  visible: boolean;
  position: number[];
  worldPosition: number[];
  rotation: number[];
};
type Status = {
  state: {
    automation?: MatchAutomation;
    isAiMatch?: boolean;
    currentBotPlayers?: number[];
    playersDataCache: Record<
      number,
      { title: string; characterId?: string; onlineRating?: OnlineRating }
    >;
    stickers?: Array<{ id: string; player: number; stickerId: string }>;
    cosmetics?: Record<number, PlayerCosmetics>;
    currentMatchId?: string;
    timing?: GameTimingState;
    connection?: {
      connected: boolean;
      rttMs?: number;
      resynchronizing?: boolean;
      presentationEpoch?: number;
    };
    currentRound: {
      playerIndex: number;
      tilesRemaining?: number;
      canDiscard?: boolean;
      isFuriten?: boolean;
      hand: number[];
      doraIndicators: number[];
      melds: Meld[][];
      discards: number[][];
      actions: { canDoChi?: number[][]; canDoPon?: number[][] };
    };
    currentGame: {
      scores: Record<number, number>;
      roundConfirmationScreen?: {
        deadWall?: ActionEgressEndOfRoundConfirmation['deadWall'];
        status: Round;
        settlement: RoundScoreSettlement;
        confirmed?: boolean;
      };
    };
  };
  request?: EgressActionRequiringResponse & { requestId?: number };
  snapshot?: ServerSideServerToClientPayloads['gameSnapshot'];
  ended: boolean;
  events: Array<{ name: string; data: unknown }>;
};
type Bridge = {
  hud(): HudControl[];
  stickers(): Array<{
    name: string;
    alpha: number;
    left: number;
    top: number;
    width: number;
    shadow: number;
  }>;
  stickerPicker():
    | {
        scroll: number;
        height: number;
        itemSize: number;
        selected: boolean;
        bordered: boolean;
        fullRedraw: boolean;
        images: Array<{ name: string; colors: number }>;
      }
    | undefined;
  customize(value: Partial<PlayerCosmetics> & { tileBack?: string }): void;
  cosmetics(): { back: string; sticks: string[]; effects: string[] };
  activity(): {
    generation: number;
    animations: number;
    errors: string[];
    presentation: { busy: boolean; pending: number };
  };
  watchDraws(): void;
  drawEvents(): DrawEvent[];
  state(): Status;
  pauseRendering(paused: boolean): void;
  pauseAnimations(paused: boolean): void;
  whenIdle(): Promise<void>;
  inspect(): Promise<Tile[]>;
  play(reaction: PlayerIngressReaction): void;
  point(query: { tileId: number; seat: number; zone: string }): Promise<{ x: number; y: number }>;
};
declare global {
  interface Window {
    __skadiMultiplayer: Bridge;
  }
}
export const status = (page: Page) => page.evaluate(() => window.__skadiMultiplayer.state());
export const idle = async (page: Page) => {
  await page.bringToFront();
  await page.evaluate(() => window.__skadiMultiplayer.whenIdle());
};
export const inspect = async (page: Page) => {
  await page.bringToFront();
  return page.evaluate(() => window.__skadiMultiplayer.inspect());
};
export const play = (page: Page, reaction: PlayerIngressReaction) =>
  page.evaluate((command) => window.__skadiMultiplayer.play(command), reaction);

export async function table(
  browser: Browser,
  request: APIRequestContext,
  scenario?: string,
  seed = 'multiplayer-2026',
  fastPlayback = false,
  timing?: { turnMs?: number; reserveMs?: number; roundResultsMs?: number },
  spectatorDelay?: number,
  hasTouch = false,
  beforeNavigation?: (page: Page) => Promise<void>
) {
  const server = process.env.NJORD_MULTIPLAYER_URL!;
  const lobby = Math.floor(Math.random() * 1_000_000) + 1_000_000;
  const setup = await request.post(`${server}/setup`, {
    data: { lobby, scenario, seed, timing, spectatorDelay },
  });
  expect(setup.ok()).toBe(true);
  const contexts = await Promise.all(
    Array.from({ length: 4 }, () =>
      browser.newContext({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 1, hasTouch })
    )
  );
  const pages = await Promise.all(contexts.map((context) => context.newPage()));
  if (beforeNavigation) await Promise.all(pages.map(beforeNavigation));
  const errors: string[] = [];
  for (const page of pages) page.on('pageerror', (error) => errors.push(error.message));
  const players = pages.map((_, index) => lobby * 4 + index);
  for (let index = 0; index < 4; index++) {
    const params = new URLSearchParams({
      server,
      player: String(players[index]),
      lobby: String(lobby),
      ...(fastPlayback ? { fastPlayback: '1' } : {}),
    });
    await pages[index].goto(`${process.env.SKADI_URL!}/__multiplayer-tests__?${params}`);
    await pages[index].waitForFunction(() => !!window.__skadiMultiplayer);
    await expect(pages[index].locator('#skadi-bootstrap')).toHaveCount(0);
    await expect
      .poll(async () =>
        (await status(pages[index])).events.some((event) => event.name === 'lobbyEntered')
      )
      .toBe(true);
    await pages[index].getByRole('button', { name: 'Join match', exact: true }).click();
  }
  for (const page of pages) {
    await expect(page.locator('canvas')).toBeVisible();
    await expect.poll(async () => !!(await status(page)).snapshot, { timeout: 30_000 }).toBe(true);
    await idle(page);
  }
  const states = await Promise.all(pages.map(status));
  expect(new Set(states.map((current) => current.state.currentMatchId)).size).toBe(1);
  const hands = states.flatMap((current) => current.snapshot!.hand);
  expect(new Set(hands).size).toBe(hands.length);
  for (const [index, current] of states.entries()) {
    expect(current.state.currentRound.playerIndex).toBe(index);
    const meldCount = current.snapshot!.melds[players[index]]?.length ?? 0;
    expect(current.snapshot!.hand.length + 3 * meldCount).toBe(index === 0 ? 14 : 13);
  }
  expect(errors).toEqual([]);
  return {
    pages,
    players,
    errors,
    close: async () => {
      await Promise.all(contexts.map((context) => context.close()));
      // Started sessions now outlive sockets; explicitly clean up this fixture's owner.
      const closed = await request.post(`${server}/close`, {
        data: { matchId: states[0].state.currentMatchId },
      });
      expect(closed.ok()).toBe(true);
    },
  };
}

export async function discard(page: Page, tile: number, riichi = false) {
  await idle(page);
  if (riichi) await clickHud(page, 'Riichi');
  const current = await status(page);
  const point = await page.evaluate((query) => window.__skadiMultiplayer.point(query), {
    tileId: tile,
    seat: current.state.currentRound.playerIndex,
    zone: 'hand',
  });
  await page.mouse.click(point.x, point.y);
  await expect
    .poll(async () => (await status(page)).state.currentRound.hand.includes(tile), {
      timeout: 15000,
    })
    .toBe(false);
}

export async function answerOthers(pages: Page[], except: number) {
  for (let index = 0; index < pages.length; index++) {
    if (index === except) continue;
    const current = await status(pages[index]);
    if (
      current.request?.type === 'egress_tileDiscarded' &&
      current.request.player !== current.snapshot!.players[index]
    )
      await play(pages[index], { type: 'pass', player: current.snapshot!.players[index] });
  }
}

export function assertRivers(tiles: Tile[], discards: number[][]) {
  for (let seat = 0; seat < 4; seat++) {
    const river = tiles.filter(
      (tile) => tile.visible && tile.zone === 'discard' && tile.seat === seat
    );
    expect(river.map((tile) => tile.tileId).sort((a, b) => a - b)).toEqual(
      [...discards[seat]].sort((a, b) => a - b)
    );
    for (const [index, id] of discards[seat].entries()) {
      const tile = river.find((candidate) => candidate.tileId === id)!;
      const row = Math.min(2, Math.floor(index / 6));
      // x is the row, z the column in each river's local coordinates. Riichi is sideways.
      expect(Math.abs(tile.position[0] - (2.4 + row * 4.8 + 0.03))).toBeLessThan(1.3);
      const column = row < 2 ? index % 6 : index - 12;
      expect(Math.abs(tile.position[2] - (1.8 + column * 3.6 + 0.03))).toBeLessThan(2.0);
      expect(tile.worldPosition.every(Number.isFinite)).toBe(true);
    }
  }
}
