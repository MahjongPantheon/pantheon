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

import { ClientStore } from '../backend/store';
import { WebSocketApi, TwirpApi } from '../backend/api';
import { MenuModel } from '../gui/application/MenuModel';
import { Storage } from '../../../Common/storage';
import { sceneObservers } from './sceneObservers';
import type { OnlineRank } from 'tsclients/proto/frey.pb';
import type { PlayerProfile } from '../types';
import {
  currentScene,
  inspectHud,
  inspectWallCount,
  inspectTiles,
  pointForTile,
} from './sceneInspection';
import {
  fixturePlayer,
  fixturePlayers,
  sceneFixture,
  sceneScenarios,
  roundResultFixture,
  type SceneScenario,
} from './sceneFixtures';
// Deterministic server transport. The actual Rust client renders and picks the fixture.
export function scenePreview() {
  const params = new URLSearchParams(location.search);
  const actions: Array<{ type: 'discard'; tile: number; riichi: boolean }> = [];
  let confirmations = 0,
    readyResponses = 0,
    waitForGreetingPlayers = false,
    timingSequence = 0;
  const automaticResponses: string[] = [];
  let current: SceneScenario = 'initial-deal';
  class FixtureApi extends WebSocketApi {
    store!: ClientStore;
    botReplies = false;
    private stickerSequence = 0;
    override sendSticker(stickerId: string) {
      this.store.dispatch({
        type: 'INGRESS_PLAYER_STICKER',
        payload: {
          matchId: this.store.redux.getState().currentMatchId!,
          sticker: {
            id: 'preview-sticker-' + ++this.stickerSequence,
            player: fixturePlayer,
            stickerId,
          },
        },
      });
    }
    override pass() {
      automaticResponses.push('pass');
    }
    override ron() {
      automaticResponses.push('ron');
    }
    override tsumo() {
      automaticResponses.push('tsumo');
    }
    override confirm() {
      confirmations++;
    }
    override expireDecision(requestId: number) {
      const clock = this.store.redux.getState().timing?.clocks[fixturePlayer];
      if (clock?.requestId !== requestId) return;
      if (clock.kind === 'roundResults') this.confirm();
      else automaticResponses.push('timeout');
    }
    override readyToPlay() {
      readyResponses++;
      queueMicrotask(() =>
        this.store.dispatch({
          type: 'INGRESS_GAME_SNAPSHOT',
          payload: {
            ...sceneFixture(current),
            ...(waitForGreetingPlayers ? { greeting: { readyPlayers: [fixturePlayer] } } : {}),
          },
        })
      );
    }
    override discard(tile: number, riichi = false) {
      const state = this.store.redux.getState();
      if (!state.currentRound.canDiscard || !state.currentRound.hand.includes(tile))
        throw new Error('Invalid fixture discard');
      actions.push({ type: 'discard', tile, riichi });
      // The fixture transport echoes through the real ingress reducer after the outgoing action.
      queueMicrotask(() => {
        this.store.dispatch({
          type: 'INGRESS_TILE_DISCARDED',
          payload: {
            action: {
              type: 'egress_tileDiscarded',
              player: fixturePlayer,
              status: {
                discardedTile: tile,
                isRiichi: false,
                isFuriten: false,
                canRon: false,
                canKan: false,
                canPon: false,
                canChi: false,
              },
            },
          },
        });
        if (this.botReplies) playBotReplies(this.store);
      });
    }
  }
  const api = new FixtureApi();
  class FixtureTwirpApi extends TwirpApi {
    override getOnlineAccount() {
      return Promise.resolve({
        coins: 3000,
        silverTickets: 0,
        goldTickets: 0,
        welcomeCompleted: true,
        rating: { personId: 1, rating: 0, rank: 'NOVICE' as const },
        nextCoinRefillAt: 0,
        canRefillCoins: false,
      });
    }
    override getOnlineCharacters() {
      return Promise.resolve({
        characters: [],
        ownedCharacterIds: ['female1', 'female2'],
        selectedCharacterId: 'female1',
        ticketOffers: [],
        gems: 0,
        outfitPrice: 20,
        unlockedBondCharacterIds: [],
        activeBondCharacterIds: [],
        outfitProgress: [],
      });
    }
    override getMyEvents() {
      return Promise.resolve({ events: [] });
    }
    override getPlayersInfo() {
      return Promise.resolve([]);
    }
  }
  const twirp = new FixtureTwirpApi();
  const store = new ClientStore(api, twirp);
  store.dispatch({
    type: 'UPDATE_PLAYER_CACHE',
    payload: {
      id: fixturePlayer,
      title: 'You',
      characterId: 'female5',
      hasAvatar: false,
      lastUpdate: '',
      onlineRating: { personId: fixturePlayer, rating: 0, rank: 'NOVICE' },
    } as PlayerProfile,
  });
  api.store = store;

  function playBotReplies(client: ClientStore) {
    const round = client.redux.getState().currentRound;
    const hand = [...round.hand];
    let tilesRemaining = round.tilesRemaining!;
    const discards = Object.fromEntries(
      fixturePlayers.map((player, index) => [player, [...round.discards[index]]])
    );
    const snapshot = (seat: number, drawn = false) => {
      client.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...sceneFixture('initial-deal'),
          hand: [...hand],
          drawnTile: drawn ? { player: fixturePlayers[seat], tile: -1 } : undefined,
          tilesRemaining,
          discards: { ...discards },
          currentPlayer: fixturePlayers[seat],
          handsLengths: Object.fromEntries(
            fixturePlayers.map((player, index) => [
              player,
              index === 0 ? hand.length : drawn && seat === index ? 14 : 13,
            ])
          ),
        },
      });
    };
    for (const [index, tile] of [20, 60, 96].entries()) {
      tilesRemaining--;
      snapshot(index + 1, true);
      snapshot(index + 1, true); // Repeated snapshots must not replay the river animation.
      discards[fixturePlayers[index + 1]] = [tile];
      snapshot(index + 1);
    }
    snapshot(0);
    client.dispatch({
      type: 'INGRESS_TILE_TAKEN',
      payload: {
        action: {
          type: 'egress_tileTaken',
          player: fixturePlayer,
          tilesRemaining: tilesRemaining - 1,
          status: {
            firstTake: false,
            takenTile: 24,
            canRiichi: false,
            canTsumo: false,
            canAnkan: false,
            canShominkan: false,
            canAbort: false,
          },
        },
      },
    });
  }
  function apply(name: SceneScenario) {
    const snapshot = sceneFixture(name);
    current = name;
    actions.length = 0;
    confirmations = 0;
    automaticResponses.length = 0;
    api.botReplies = false;
    store.dispatch({
      type: 'SET_CREDENTIALS',
      payload: { playerId: fixturePlayer, authToken: 'scene-fixture' },
    });
    store.dispatch({
      type: 'INGRESS_MATCH_READY',
      payload: {
        matchId: snapshot.matchId,
        players: fixturePlayers,
        withAi: !params.has('online'),
      },
    });
    store.dispatch({ type: 'INGRESS_HAND_READY', payload: { hand: snapshot.hand } });
    if (snapshot.hand.length === 14)
      store.dispatch({
        type: 'INGRESS_TILE_TAKEN',
        payload: {
          action: {
            type: 'egress_tileTaken',
            player: fixturePlayer,
            status: {
              firstTake: true,
              takenTile: snapshot.hand.at(-1)!,
              canRiichi: false,
              canTsumo: false,
              canAnkan: false,
              canShominkan: false,
              canAbort: false,
            },
          },
        },
      });
    store.dispatch({ type: 'INGRESS_GAME_SNAPSHOT', payload: snapshot });
  }

  async function whenIdle() {
    await Promise.resolve();
    for (;;) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
      const scene = currentScene();
      if (
        scene &&
        !scene.status().loading &&
        !scene.status().pending &&
        !scene.inspect().activity.presentation.busy &&
        scene.inspect().busyUntil <= performance.now()
      )
        break;
    }
    await document.fonts.ready;
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve());
      });
    });
  }
  const credentials = new Storage(),
    values = new Map<string, unknown>();
  credentials.setStrategy({
    get: (key) => values.get(key),
    set: (key, _type, value) => {
      values.set(key, value);
    },
    clear: () => values.clear(),
    delete: (key) => {
      values.delete(key);
    },
  });
  credentials.setPersonId(fixturePlayer);
  credentials.setAuthToken('scene-fixture');
  const model = new MenuModel(store, twirp, credentials);
  model.screen = 'lobby';
  const observers = sceneObservers();
  const harness = {
    ...observers,
    async previewDeal(dealer: number) {
      const stop = observers.beginDeal();
      const snapshot = sceneFixture('initial-deal');
      const round = store.redux.getState().currentRound.tableState;
      const hand = dealer === 0 ? snapshot.hand : snapshot.hand.slice(0, 13);
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...snapshot,
          hand,
          currentRound: dealer,
          honbaCount: round.honbaCount + 1,
          currentPlayer: fixturePlayers[dealer],
          drawnTile: { player: fixturePlayers[dealer], tile: dealer === 0 ? hand.at(-1)! : -1 },
          handsLengths: Object.fromEntries(
            fixturePlayers.map((id, seat) => [id, seat === dealer ? 14 : 13])
          ),
        },
      });
      void whenIdle().finally(stop);
    },
    customize(players: Record<number, PlayerCosmetics>) {
      store.dispatch({
        type: 'INGRESS_PLAYER_COSMETICS',
        payload: { matchId: store.redux.getState().currentMatchId!, cosmetics: players },
      });
    },
    previewCharacter(characterId: string) {
      const person = store.redux.getState().playersDataCache[fixturePlayer];
      store.dispatch({ type: 'UPDATE_PLAYER_CACHE', payload: { ...person, characterId } });
    },
    previewScores(scores: number[]) {
      const snapshot = sceneFixture(current);
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...snapshot,
          // Scores are captured at round boundaries, before any settlement animation.
          honbaCount: snapshot.honbaCount + 1,
          scores: Object.fromEntries(snapshot.players.map((id, seat) => [id, scores[seat]])),
        },
      });
    },
    previewRanks(ranks: OnlineRank[]) {
      const players = [fixturePlayer, 102, 103, 104];
      players.forEach((id, index) =>
        store.dispatch({
          type: 'UPDATE_PLAYER_CACHE',
          payload: {
            id,
            characterId: `female${index + 5}`,
            title: `Player ${id}`,
            hasAvatar: false,
            lastUpdate: '',
            onlineRating: { personId: id, rating: index * 1000, rank: ranks[index] },
          } as PlayerProfile,
        })
      );
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...sceneFixture('initial-deal'),
          players,
          scores: Object.fromEntries(players.map((id) => [id, 25000])),
          handsLengths: Object.fromEntries(players.map((id, index) => [id, index === 0 ? 14 : 13])),
        },
      });
    },
    previewNames(names: string[]) {
      const state = store.redux.getState();
      state.currentRound.tableState.players.forEach((id, index) => {
        store.dispatch({
          type: 'UPDATE_PLAYER_CACHE',
          payload: { ...state.playersDataCache[id], id, title: names[index] },
        });
      });
    },
    previewWaits(kokushi = false, canRiichi = false) {
      const drawn = kokushi ? 20 : 104;
      const kokushiTypes = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
      const hand = kokushi
        ? [...kokushiTypes.map((type) => type * 4), drawn]
        : [40, 44, 48, 52, 56, 60, 76, 80, 84, 88, 92, 96, 100, 104];
      const discardWaits = kokushi
        ? { [drawn]: kokushiTypes.map((tileType) => ({ tileType, han: 0, yakuman: 2 })) }
        : Object.fromEntries(
            [
              [76, [20, 23, 26]],
              [104, [19, 22, 25]],
              [80, [19]],
              [100, [26]],
              [88, [23, 26]],
              [92, [19, 22]],
            ].map(([id, waits]) => [
              id,
              (waits as number[]).map((tileType) => ({ tileType, han: id === 104 ? 1 : 0 })),
            ])
          );
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...sceneFixture('initial-deal'),
          hand,
          discardableTiles: hand,
          discardWaits,
          indicators: [],
          discards: kokushi ? {} : { [-1]: [77, 89] },
          melds: kokushi
            ? {}
            : { [-2]: [{ type: 'pon', tileIds: [89, 90, 91], takenId: 89, takenFrom: -1 }] },
          handsLengths: { [fixturePlayer]: 14, [-1]: 13, [-2]: kokushi ? 13 : 10, [-3]: 13 },
          drawnTile: { player: fixturePlayer, tile: drawn },
        },
      });
      store.dispatch({
        type: 'INGRESS_TILE_TAKEN',
        payload: {
          action: {
            type: 'egress_tileTaken',
            player: fixturePlayer,
            discardableTiles: hand,
            discardWaits,
            status: {
              takenTile: drawn,
              firstTake: false,
              canTsumo: false,
              canRiichi: canRiichi
                ? Object.fromEntries(Object.keys(discardWaits).map((id) => [id, []]))
                : false,
              canAnkan: false,
              canShominkan: false,
              canAbort: false,
            },
          },
        },
      });
    },
    previewDrawWaits(kokushi = false) {
      const action = roundResultFixture('draw');
      if (action.status.type !== 'draw') return;
      action.status.tenpaiIds = [...fixturePlayers];
      action.status.points = [];
      for (const row of Object.values(action.settlement.scores)) {
        row.change = 0;
        row.after = row.before;
      }
      const kokushiTypes = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
      const hand = kokushi
        ? kokushiTypes.map((type) => type * 4)
        : [40, 44, 48, 52, 56, 60, 76, 80, 84, 88, 92, 96, 100];
      action.revealedHands = Object.fromEntries(
        fixturePlayers.map((id, seat) => [
          id,
          {
            hand: hand.map((tile) => tile + seat),
            waits: kokushi
              ? kokushiTypes.map((tileType) => ({ tileType, han: 0, yakuman: 2 }))
              : [19, 22, 25].map((tileType) => ({ tileType, han: seat === 0 ? 2 : 1 })),
          },
        ])
      );
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...sceneFixture('initial-deal'),
          hand,
          drawnTile: undefined,
          indicators: [],
          tilesRemaining: 0,
          handsLengths: Object.fromEntries(fixturePlayers.map((id) => [id, 13])),
          roundResult: { action, confirmed: false },
        },
      });
    },
    previewGreeting(waitForOthers = false) {
      readyResponses = 0;
      waitForGreetingPlayers = waitForOthers;
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: { ...sceneFixture(current), greeting: { readyPlayers: [-1, -2, -3] } },
      });
    },
    previewTileMatches(red = false) {
      const snapshot = sceneFixture('initial-deal');
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...snapshot,
          indicators: [red ? 18 : 7],
          discards: { [-2]: [red ? 19 : 5] },
          melds: {
            [-1]: [
              {
                type: 'chi',
                tileIds: red ? [14, 17, 20] : [1, 6, 9],
                takenId: red ? 20 : 9,
                takenFrom: -2,
              },
            ],
          },
          handsLengths: { ...snapshot.handsLengths, [-1]: 10 },
        },
      });
    },
    previewChiLocks() {
      store.dispatch({
        type: 'INGRESS_MELD_DECLARED',
        payload: {
          action: {
            type: 'meldDeclared',
            player: fixturePlayer,
            moveIdx: 1,
            meld: { type: 'chi', tileIds: [3, 4, 8], takenId: 3, takenFrom: -3 },
            discardableTiles: sceneFixture('initial-deal').hand.filter(
              (id) => ![0, 1, 2, 3, 4, 8, 12, 13, 14, 15].includes(id)
            ),
          },
        },
      });
    },
    previewDora(indicators: number[], redDora = true) {
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: { ...sceneFixture(current), indicators, redDora },
      });
    },
    previewFuriten(isFuriten: boolean) {
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: { ...sceneFixture('initial-deal'), isFuriten },
      });
    },
    offerMelds(canRon = false, discardedTile = 32) {
      // Keep the synthetic setup pass out of the automation observations.
      const responsesBeforeSetup = automaticResponses.length;
      store.dispatch({ type: 'EGRESS_PASS' });
      automaticResponses.splice(responsesBeforeSetup);
      store.dispatch({
        type: 'INGRESS_TILE_DISCARDED',
        payload: {
          action: {
            type: 'egress_tileDiscarded',
            player: -1,
            status: {
              discardedTile,
              isRiichi: false,
              isFuriten: false,
              canRon,
              canPon: [[33, 34]],
              canKan: true,
              canChi: [[24, 28]],
            },
          },
        },
      });
    },
    finishSession(ranked = false, replayLink?: string, rankedPlayers?: number[]) {
      const sessionState = store.redux.getState();
      const players = ranked
        ? (rankedPlayers ?? [fixturePlayer, 102, 103, 104])
        : sessionState.currentRound.tableState.players;
      if (ranked)
        players.forEach((id, index) => {
          if (sessionState.playersDataCache[id]) return;
          store.dispatch({
            type: 'UPDATE_PLAYER_CACHE',
            payload: {
              id,
              title: `Player ${index + 1}`,
              characterId: 'female1',
            } as PlayerProfile,
          });
        });
      store.dispatch({
        type: 'INGRESS_MATCH_ENDED',
        payload: {
          matchId: 'scene-harness',
          result: {
            replayLink,
            players,
            scores: Object.fromEntries(
              players.map((id, index) => [id, [42000, 28000, 18000, 12000][index]])
            ),
            ...(ranked
              ? {
                  ratingChanges: players.map((personId, index) => ({
                    personId,
                    before: [90, 110, 80, 10][index],
                    after: [120, 100, 77.125, 0][index],
                    rankBefore: 'NOVICE' as const,
                    rankAfter: index === 0 ? ('ROOKIE' as const) : ('NOVICE' as const),
                    place: index + 1,
                    coinsBefore: 3000,
                    coinsAfter: [4350, 3150, 2650, 2350][index],
                  })),
                }
              : {}),
          },
        },
      });
    },
    previewTiming(
      kind: DecisionClock['kind'],
      options: { seat?: number; reserveMs?: number } = {}
    ) {
      const now = Date.now();
      const serverNow = now - 60_000;
      const turnMs = kind === 'decision' ? 5000 : 10_000;
      const bank = options.reserveMs ?? 20_000;
      const reserveMs = kind === 'decision' ? bank : 0;
      store.dispatch({
        type: 'SET_CONNECTION_STATUS',
        payload: {
          connected: true,
          rttMs: 80,
          serverOffsetMs: -60_000,
          measuredAt: now,
        },
      });
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...sceneFixture(current),
          timing: {
            serverNow,
            turnMs: 5000,
            reserveMs: { [fixturePlayer]: bank },
            clocks: {
              [fixturePlayers[options.seat ?? 0]]: {
                requestId: ++timingSequence,
                kind,
                startedAt: serverNow,
                turnMs,
                reserveMs,
                expiresAt: serverNow + 2 * (turnMs + reserveMs),
              },
            },
          },
        },
      });
    },
    setConnection(connected: boolean, rttMs = 80) {
      store.dispatch({
        type: 'SET_CONNECTION_STATUS',
        payload: {
          ...store.redux.getState().connection,
          connected,
          rttMs,
          measuredAt: Date.now(),
        },
      });
    },
    declareRiichi(seat: number) {
      store.dispatch({
        type: 'INGRESS_TILE_DISCARDED',
        payload: {
          action: {
            type: 'egress_tileDiscarded',
            player: fixturePlayers[seat],
            status: {
              discardedTile: [0, 20, 60, 96][seat],
              isRiichi: true,
              isFuriten: false,
              canRon: false,
              canKan: false,
              canPon: false,
              canChi: false,
            },
          },
        },
      });
    },
    roundResult(action: ActionEgressEndOfRoundConfirmation) {
      store.dispatch({ type: 'INGRESS_END_OF_ROUND_CONFIRMATION', payload: { action } });
    },
    async restoreRiichi() {
      await whenIdle();
      apply('after-discard');
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: { ...sceneFixture('after-discard'), riichi: { [fixturePlayer]: 1 } },
      });
      await whenIdle();
    },
    takeTile(
      tile: number,
      tilesRemaining: number,
      seat = 0,
      options: Partial<ActionEgressTileTaken['status']> = {}
    ) {
      if (seat !== 0) {
        store.dispatch({
          type: 'INGRESS_TILE_TAKEN_BY_OTHER',
          payload: { playerId: fixturePlayers[seat], takenTile: -1, tilesRemaining },
        });
        return;
      }
      store.dispatch({
        type: 'INGRESS_TILE_TAKEN',
        payload: {
          action: {
            type: 'egress_tileTaken',
            player: fixturePlayer,
            tilesRemaining,
            status: {
              takenTile: tile,
              firstTake: false,
              canRiichi: false,
              canTsumo: false,
              canAnkan: false,
              canShominkan: false,
              canAbort: false,
              ...options,
            },
          },
        },
      });
    },
    previewRoundResult(
      type: Round['type'],
      multipleRon: boolean | number = false,
      reveal: boolean | RoundHandReveal = false,
      melds: Meld[] = [],
      sessionEnded = false,
      deadWall?: ActionEgressEndOfRoundConfirmation['deadWall'],
      discards?: Record<number, number[]>,
      score?: Pick<RonItem, 'han' | 'fu' | 'yaku'>,
      winnerSeat = 0
    ) {
      const action = roundResultFixture(type, multipleRon, winnerSeat);
      action.status.riichi = fixturePlayers.filter(
        (_, seat) => store.redux.getState().currentRound.riichi[seat]
      );
      action.sessionEnded = sessionEnded;
      if (score) {
        if (action.status.type === 'ron') Object.assign(action.status.wins[0], score);
        else if (action.status.type === 'tsumo') Object.assign(action.status, score);
      }
      if (deadWall) {
        action.deadWall = deadWall;
        if (deadWall.ura) {
          const winner =
            action.status.type === 'ron'
              ? action.status.wins[0].winnerId
              : action.status.type === 'tsumo'
                ? action.status.winnerId
                : undefined;
          if (winner !== undefined && !action.status.riichi.includes(winner))
            action.status.riichi.push(winner);
        }
      }
      if (reveal) {
        const ids =
          action.status.type === 'ron'
            ? action.status.wins.map((win) => win.winnerId)
            : [action.status.type === 'tsumo' ? action.status.winnerId : fixturePlayer];
        action.revealedHands = Object.fromEntries(
          ids.map((id, index) => [
            id,
            index === 0 && typeof reveal === 'object'
              ? reveal
              : {
                  hand:
                    index === 0
                      ? store.redux
                          .getState()
                          .currentRound.hand.slice(
                            0,
                            (type === 'tsumo' || type === 'abortiveDraw' ? 14 : 13) -
                              melds.length * 3
                          )
                      : [1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49],
                  ...(type === 'ron' ? { winningTile: 20 } : {}),
                  ...(type === 'tsumo'
                    ? { drawnTile: store.redux.getState().currentRound.drawnTile?.tile }
                    : {}),
                },
          ])
        );
      }
      // A custom hand fixture arrives with its melds in one snapshot so the table
      // reveals the complete hand rather than an earlier state without the calls.
      if (typeof reveal !== 'object')
        store.dispatch({ type: 'INGRESS_END_OF_ROUND_CONFIRMATION', payload: { action } });
      store.dispatch({
        type: 'INGRESS_GAME_SNAPSHOT',
        payload: {
          ...sceneFixture('initial-deal'),
          ...(discards ? { discards } : {}),
          melds: { [fixturePlayer]: melds },
          timing: store.redux.getState().timing,
          scores: Object.fromEntries(
            Object.entries(action.settlement.scores).map(([id, row]) => [id, row.after])
          ),
          roundResult: { action, confirmed: false },
        },
      });
    },
    previewHud(
      actor:
        | 'self'
        | 'shimocha'
        | 'toimen'
        | 'kamicha'
        | Array<'self' | 'shimocha' | 'toimen' | 'kamicha'>,
      action: 'riichi' | 'ron' | 'tsumo' | 'pon' | 'chi' | 'kan' | 'draw'
    ) {
      store.dispatch({
        type: 'UPDATE_ACTING_PLAYERS',
        payload: {
          actingPlayer: Array.isArray(actor) ? actor : [actor],
          actingPlayerAction: (Array.isArray(actor) ? actor : [actor]).map(() => action),
        },
      });
    },
    declareWin(type: 'ron' | 'tsumo', seat = 0) {
      const player = fixturePlayers[seat];
      if (type === 'ron')
        store.dispatch({ type: 'INGRESS_RON_DECLARED', payload: { player: [player] } });
      else store.dispatch({ type: 'INGRESS_TSUMO_DECLARED', payload: { player } });
    },
    advanceRoundMetadata() {
      // Njord's completed-round snapshot already carries the next round/honba.
      const round = store.redux.getState().currentRound;
      store.dispatch({
        type: 'INGRESS_TABLE_STATE',
        payload: {
          ...sceneFixture('round-reset'),
          discards: Object.fromEntries(
            fixturePlayers.map((id, seat) => [id, round.discards[seat]])
          ),
          melds: Object.fromEntries(fixturePlayers.map((id, seat) => [id, round.melds[seat]])),
        },
      });
    },
    declareMeld(seat: number, meld: Meld) {
      const player = fixturePlayers[seat];
      store.dispatch({
        type: 'INGRESS_MELD_DECLARED',
        payload: { action: { type: 'meldDeclared', player, meld, moveIdx: 8 } },
      });
      // Kan robbery requests follow the public announcement and must not replay it.
      const status = { player, meld, moveIdx: 8, canRon: false, isFuriten: false };
      if (meld.type === 'ankan')
        store.dispatch({
          type: 'INGRESS_ANKAN_DECLARED',
          payload: { action: { type: 'egress_ankanDeclared', status } },
        });
      if (meld.type === 'shominkan')
        store.dispatch({
          type: 'INGRESS_SHOMINKAN_DECLARED',
          payload: { action: { type: 'egress_shominkanDeclared', status } },
        });
    },
    enableBotReplies() {
      api.botReplies = true;
    },
    scenarios: sceneScenarios,
    automaticResponses: () => [...automaticResponses],
    readyResponses: () => readyResponses,
    confirmations: () => confirmations,
    whenIdle,
    async load(name: SceneScenario) {
      if (!sceneScenarios.includes(name)) throw new Error('Unknown scene: ' + name);
      await whenIdle();
      apply(name);
      await whenIdle();
    },
    async roundResults() {
      return { ...sceneObservers().roundResults(), confirmations };
    },
    async hud() {
      return inspectHud();
    },
    async inspect() {
      await Promise.resolve();
      const scene = currentScene()!,
        view = scene.inspect();
      return {
        ...view,
        scenario: current,
        tiles: inspectTiles(scene),
        tilesRemaining: inspectWallCount(scene),
        receivedTilesRemaining: store.redux.getState().currentRound.tilesRemaining,
        latestCanDiscard: store.redux.getState().currentRound.canDiscard === true,
        hud: inspectHud(scene),
        actions: [...actions],
        activity: view.activity,
        rendering: {
          cameraView: view.view,
          shadows: view.shadows,
          meshes: view.tiles.length,
          uniqueMeshes: view.tiles.length,
        },
      };
    },
    async pausePresentation(paused: boolean) {
      currentScene()!.client.pause_presentation(paused);
    },
    declarationBackdrop() {
      return JSON.parse(currentScene()!.client.cut_in_blur_state());
    },
    async pointForTile(query: { tileId?: number; seat?: number; zone?: string }, wait = true) {
      if (wait) await whenIdle();
      return pointForTile(currentScene()!, query);
    },
  };
  Object.assign(window, { __skadiSceneTest: harness });
  apply(current);
  return model;
}
