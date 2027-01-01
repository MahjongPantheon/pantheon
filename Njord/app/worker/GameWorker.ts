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

import type { Ruleset } from '../rulesets/Ruleset';
import { LiveMatch } from './LiveMatch/LiveMatch';
import {
  liveGameInfo,
  type LiveMatchInfo,
  connectionStatusQueue,
  gameData,
  gameLock,
  playerInGame,
  gameEgressQueue,
  gameIngressQueue,
  confirmations,
  mockedPlayers,
  mockedConnectionsQueue,
  ingressMatchmakingQueue,
  matchmakingLock,
  matchmakingData,
  playerInLobby,
  playerLobbyStatus,
  lobbyEventsQueue,
  GameIngressQueueType,
  ConnectionStatusQueueType,
  IngressMatchmakingQueueType,
  LobbyEventsQueueType,
  GameEgressQueueType,
  MockedConnectionsQueueType,
  lobbyEventsEgress,
  LobbyEventEgressMatchReady,
  LobbyEventEgressChat,
  LobbyEventEgressEntered,
  LobbyEventEgressExited,
  gameEventsEgress,
  gameEventsIngress,
  connectionStatusIngress,
  matchmakingEventsIngress,
  lobbyEventsIngress,
} from '../util/redisSchema';
import { CurrentState, deserializeState, serializeState } from './CurrentState';
import { IGameWorker } from './IGameWorker';
import { decideByActionPriority } from './actionsPriority';
import { IRedisClient } from '../util/RedisClient';
import { v4 } from 'uuid';
import { wait } from '../util/promises';
import { IGameStateManagerFactory } from './GameManager/factoryInterface';
import { huginLog } from '../util/huginLog';
import { createBotMatch } from '../mocked_worker/basic_bot';
import type { PantheonEvents } from '../services/mimir/PantheonClient';
import { EventSessions } from '../services/mimir/EventSessions';
import { eventRuleset } from '../services/mimir/eventRuleset';
import type { GamingSessions } from '../services/mimir/GamingSessions';
import type { ReplayFiles } from '../services/replay/ReplayFiles';
import { SpectatorFeed } from '../services/spectator/SpectatorFeed';
import type { SpectatorPlayer } from '../../../Common/spectator';
import type { PantheonTournamentTable } from 'tsclients/proto/mimir.pb';
import { RustBotWorker } from '../players/RustBotWorker';
import { startingSeats } from '../util/startingSeats';
import type { CharacterChallenges } from '../services/frey/CharacterChallenges';
import { BotPoolCoordinator } from './BotPoolCoordinator';
import { botPoolForRank, type BotPoolConfig, type PoolBot } from '../players/botPool';
import { publicPoolBot, isPracticeBotId, practiceBotName } from '../../../Common/botPool';
import { isLobbyChatMuted } from '../util/lobbyChat';
import {
  FriendlyRooms,
  friendlyPlayer,
  friendlyLaunchLease,
  friendlyLaunchQueue,
  friendlyLaunchRequests,
} from '../friendly/FriendlyRooms';

import { gameLaunchLease, gameLaunchSeconds, playerGame, releaseGame } from '../util/liveGames';

const WAIT_TIMEOUT_MS = 1000;

export class GameWorker implements IGameWorker {
  private readonly botPool?: BotPoolCoordinator;
  constructor(
    protected _redisClient: IRedisClient,
    protected _gmFactory: IGameStateManagerFactory,
    private readonly events?: PantheonEvents,
    private readonly sessions?: EventSessions,
    private readonly ratings?: GamingSessions,
    private readonly replays?: ReplayFiles,
    private readonly spectatorProfiles?: (ids: number[]) => Promise<SpectatorPlayer[]>,
    private readonly challenges?: CharacterChallenges,
    poolConfig?: BotPoolConfig
  ) {
    if (poolConfig?.enabled)
      this.botPool = new BotPoolCoordinator(
        _redisClient,
        poolConfig,
        async (id, players, bots) => {
          const seats = this._assignStartingSeats(players);
          await this._startNewGame(0, seats, undefined, { id, bots });
          this._onNewGameStarted?.(id);
        },
        Math.random,
        async (id) => (await ratings?.getRatings([id]))?.[0]?.rank ?? 'NOVICE'
      );
  }

  protected _onActionCompleted?: () => void;
  public onActionCompleted(cb: () => void) {
    this._onActionCompleted = cb;
  }

  protected _onNewGameStarted?: (gameId: string) => void;
  public onNewGameStarted(cb: (gameId: string) => void) {
    this._onNewGameStarted = cb;
  }

  public async _getGameData(gameId: string): Promise<{ gameId: string; gameState: CurrentState }> {
    return this._redisClient
      .get<string>(gameData(gameId))
      .then((val) => ({ gameId, gameState: deserializeState(val) }));
  }

  public async _storeGameData(gameId: string, state: CurrentState, retries = 5): Promise<void> {
    if (retries === 0) {
      return Promise.reject(new Error('Failed to store data'));
    }

    return this._redisClient
      .incr(gameLock(gameId))
      .then((val) => {
        if (val !== 1) {
          throw new Error();
        }
      })
      .then(() => this._redisClient.set(gameData(gameId), serializeState(state)))
      .then(async () => {
        await this._redisClient.decr(gameLock(gameId));
      })
      .catch(async () => {
        await this._redisClient.decr(gameLock(gameId));
        await wait(WAIT_TIMEOUT_MS);
        return this._storeGameData(gameId, state, retries - 1);
      });
  }

  //<editor-fold desc="Game events handling" defaultstate="collapsed">

  /**
   * Listen for incoming events
   * Note: reaction handlers are triggered and the flow continues until next request* is called
   */

  protected _processIncomingAction(
    gameId: string,
    inResponseTo: EgressActionRequiringResponse,
    action: PlayerIngressReaction
  ) {
    this._getGameData(gameId)
      .then((game) => {
        const gm = this._gmFactory(game.gameId, game.gameState, this.pushAction.bind(this));
        gm.onGameEnded(() => {
          Promise.all(
            game.gameState.players.map((playerId) =>
              this._redisClient.remove(playerInGame(playerId))
            )
          ).then(() => {
            // TODO other game end logic
          });
        });
        let promise: Promise<any> | undefined = undefined;

        switch (inResponseTo.type) {
          case 'meldDeclared':
            // discard event from only one player is expected
            if (action.type === 'discardTile' && action.player === inResponseTo.player) {
              gm.onMeldDeclaredReactionReceived(action);
            }
            break;
          case 'egress_tileTaken':
            // discard event, declare ankan event, tsumo event or kyushukyuhai event is expected from only one player
            if (
              action.player === inResponseTo.player &&
              (action.type === 'discardTile' ||
                action.type === 'declareMeld' ||
                action.type === 'declareTsumo' ||
                action.type === 'declareKyushukyuhai')
            ) {
              gm.onTileTakenReactionReceived(inResponseTo.status, action);
            }
            break;
          case 'egress_endOfRoundConfirmation':
            // confirmation event expected from every player
            promise = this._redisClient
              .hSetNX(confirmations(gameId, inResponseTo.type), action.player.toString(), '1')
              .then(() =>
                this._redisClient.hGetAll<PlayerIngressReaction>(
                  confirmations(gameId, inResponseTo.type)
                )
              )
              .then(async (result) => {
                if (Object.keys(result).length === 4) {
                  // Don't forget to delete confirmation hash
                  await this._redisClient.remove(confirmations(gameId, inResponseTo.type));
                  gm.onEndRoundConfirm();
                } else {
                  throw new Error('Still waiting for reactions...');
                }
              });
            break;
          case 'egress_ankanDeclared': // fallthrough intended
          case 'egress_shominkanDeclared':
            // pass or ron event expected from every player
            promise = this._redisClient
              .hSetNX<{
                action: PlayerIngressReaction;
                inResponseTo: ActionEgressAnkanDeclared | ActionEgressShominkanDeclared;
              }>(confirmations(gameId, inResponseTo.type), action.player.toString(), {
                action,
                inResponseTo,
              })
              .then(() =>
                this._redisClient.hGetAll<{
                  action: PlayerIngressReaction;
                  inResponseTo: ActionEgressAnkanDeclared | ActionEgressShominkanDeclared;
                }>(confirmations(gameId, inResponseTo.type))
              )
              .then((result) => {
                if (Object.keys(result).length !== 3) {
                  throw new Error('Still waiting for reactions...');
                }
                return Object.values(result);
              })
              .then(async (vals) => {
                await this._redisClient.remove(confirmations(gameId, inResponseTo.type));
                return vals;
              })
              .then((vals) => {
                const rons = vals.filter((v) => v.action.type === 'declareRon');
                const partials = game.gameState.players.map(
                  (playerId) => rons.find((v) => v.action.player === playerId)?.inResponseTo.status
                );
                // Need to reconstruct original status from partial statuses received
                const reconstructedStatus: ShominkanOrAnkanDeclaredStatus = {
                  meld: vals[0].inResponseTo.status.meld,
                  moveIdx: vals[0].inResponseTo.status.moveIdx,
                  player: vals[0].inResponseTo.status.player,
                  canRon: partials.map((p) => p?.canRon ?? false),
                  isFuriten: partials.map((p) => p?.isFuriten ?? false),
                };
                gm[
                  inResponseTo.type === 'egress_ankanDeclared'
                    ? 'onAnkanDeclaredReactionReceived'
                    : 'onShominkanDeclaredReactionReceived'
                ](
                  reconstructedStatus,
                  rons.length === 0
                    ? { type: 'pass' }
                    : {
                        type: 'declareRon',
                        players: rons.map((v) => v.action.player),
                      }
                );
              });
            break;
          case 'egress_tileDiscarded':
            // pass, meld or ron event expected from every player
            promise = this._redisClient
              .hSetNX<{
                action: PlayerIngressReaction;
                inResponseTo: ActionEgressTileDiscarded;
              }>(confirmations(gameId, inResponseTo.type), action.player.toString(), {
                action,
                inResponseTo,
              })
              .then(() =>
                this._redisClient.hGetAll<{
                  action: PlayerIngressReaction;
                  inResponseTo: ActionEgressTileDiscarded;
                }>(confirmations(gameId, inResponseTo.type))
              )
              .then((result) => {
                if (Object.keys(result).length === 3) {
                  return Object.values(result);
                } else {
                  throw new Error('Still waiting for reactions...');
                }
              })
              .then((vals) => {
                // Don't forget to delete confirmation hash
                this._redisClient.remove(confirmations(gameId, inResponseTo.type));
                return vals;
              })
              .then((vals) => {
                const partials = game.gameState.players.map(
                  (playerId) => vals.find((v) => v.action.player === playerId)?.inResponseTo.status
                );
                // Need to reconstruct original status from partial statuses received
                const reconstructedStatus: TileDiscardedStatus = {
                  canChi: partials.map((p) => p?.canChi ?? false),
                  canKan: partials.map((p) => p?.canKan ?? false),
                  canPon: partials.map((p) => p?.canPon ?? false),
                  canRon: partials.map((p) => p?.canRon ?? false),
                  discardedTile: vals[0].inResponseTo.status.discardedTile,
                  isFuriten: partials.map((p) => p?.isFuriten ?? false),
                  isRiichi: vals[0].inResponseTo.status.isRiichi,
                };
                gm.onTileDiscardedReactionReceived(
                  reconstructedStatus,
                  decideByActionPriority(vals.map((v) => v.action))
                );
              });
            break;
          default:
        }

        if (promise) {
          promise = promise.then(() => this._storeGameData(game.gameId, game.gameState, 5));
        } else {
          promise = Promise.resolve();
        }
        promise
          .then(() => this._onActionCompleted?.())
          .catch((e) => {
            console.info(e.message);
          });
      })
      .catch((e) => huginLog('worker', e, 'GameWorker.listenForEvents'));
  }

  public async listenForEvents() {
    return await this._redisClient.subscribe<number>(gameEventsIngress(), () => {
      this._redisClient
        .rPop<GameIngressQueueType>(gameIngressQueue())
        .then((value) => {
          this._processIncomingAction(value.gameId, value.inResponseTo, value.action);
        })
        .catch(() => {
          // no value in list, just suppress error and pass
        });
    });
  }

  public async pushAction(
    playerId: number,
    gameId: string,
    action: EgressAction,
    retries = 5
  ): Promise<void> {
    if (retries === 0) {
      return Promise.reject(new Error('Failed to push action'));
    }
    return this._redisClient
      .lPush<GameEgressQueueType>(gameEgressQueue(playerId), { playerId, gameId, action })
      .then(() => {
        if (
          action.type === 'egress_ronDeclared' ||
          action.type === 'egress_drawDeclared' ||
          action.type === 'egress_tsumoDeclared' ||
          action.type === 'egress_abortDeclared'
        ) {
          this._redisClient.publish<NotificationType>(gameEventsEgress(), {
            gameId,
            event: action,
          });
        } else {
          this._redisClient.publish<NotificationType>(gameEventsEgress(), {
            gameId,
            event: { type: 'egress_gameQueueAppended', player: playerId },
          });
        }
      })
      .catch(() => this.pushAction(playerId, gameId, action, retries - 1));
  }

  //</editor-fold>

  //<editor-fold desc="Disconnect/reconnect handling" defaultstate="collapsed">

  public async listenForStatusChanges() {
    return await this._redisClient.subscribe<number>(connectionStatusIngress(), () => {
      this._redisClient
        .rPop<ConnectionStatusQueueType>(connectionStatusQueue())
        .then((value) => {
          this._processIncomingStatusChange(value.playerId, value.status);
        })
        .catch(() => {
          // no value in list, just suppress error and pass
        });
    });
  }

  public async _processIncomingStatusChange(playerId: number, status: string) {
    const gameId = await this._redisClient.get<string>(playerInGame(playerId)).catch(() => null);
    if (gameId === null) {
      // Player not in game
      if (status === 'disconnected') {
        await this.removeFromLobbyTemporarily(playerId);
      } else if (status === 'reconnected') {
        await this.readdToLobby(playerId);
      }
    } else {
      const { gameState } = await this._getGameData(gameId);
      const gm = this._gmFactory(gameId, gameState, this.pushAction.bind(this));
      gm.onGameEnded(() => {}); // TODO
      // Note: disconnect is handled in server side;
      // Mocked worker should connect when disconnect is noticed
      if (status === 'disconnected') {
        await this.mockDisconnectedPlayer(gameId, playerId, 5);
      } else if (status === 'reconnected') {
        await this.unmockDisconnectedPlayer(gameId, playerId, 5);
        gm.playerReconnected(playerId); // TODO: what if player reconnects after game ended?
      }
    }

    this._onActionCompleted?.();
  }

  public async mockDisconnectedPlayer(gameId: string, player: number, retries = 5): Promise<void> {
    if (retries === 0) {
      return Promise.reject(new Error('Failed to mock disconnected player'));
    }

    return this._redisClient
      .hSet(mockedPlayers(gameId), player.toString(), '1')
      .then(() =>
        this._redisClient.lPush<MockedConnectionsQueueType>(mockedConnectionsQueue(gameId), {
          player,
          type: 'disconnected',
        })
      )
      .catch(() => this.mockDisconnectedPlayer(gameId, player, retries - 1));
  }

  public async unmockDisconnectedPlayer(
    gameId: string,
    player: number,
    retries = 5
  ): Promise<void> {
    if (retries === 0) {
      return Promise.reject(new Error('Failed to unmock reconnected player'));
    }

    return this._redisClient
      .hDel(mockedPlayers(gameId), player.toString())
      .then(() =>
        this._redisClient.lPush<MockedConnectionsQueueType>(mockedConnectionsQueue(gameId), {
          player,
          type: 'reconnected',
        })
      )
      .catch(() => this.unmockDisconnectedPlayer(gameId, player, retries - 1));
  }

  //</editor-fold>

  //<editor-fold desc="Matchmaking logic" defaultstate="collapsed">

  protected _assignStartingSeats(players: number[]) {
    return startingSeats(players);
  }

  protected _createLiveMatch(gameId: string, info: LiveMatchInfo, ruleset?: Ruleset) {
    return new LiveMatch(this._redisClient, gameId, info, {
      seed: process.env.NJORD_WALL_SEED,
      loadStickerProfiles: this.spectatorProfiles,
      ruleset,
      bots: info.botPlayers?.map((id) => {
        const profile = info.poolBots?.find((bot) => bot.id === id);
        return new RustBotWorker(id, profile?.policy, profile?.responseDelayMs);
      }),
      onDisconnected: this.sessions
        ? (playerId) =>
            this.sessions!.enqueueDisconnected({ eventId: info.lobbyId, matchId: gameId, playerId })
        : undefined,
      onCompleted: this.sessions
        ? async (data) => {
            await this.sessions!.enqueue(data);
            if (info.tournament) {
              const key = 'njord:tournament_result:' + gameId;
              if (await this._redisClient.setNX(key, true)) {
                try {
                  const profiles = (await this.spectatorProfiles?.(info.players)) ?? [];
                  const scores = data.rounds.at(-1)?.scoresAfter ?? {};
                  await this._redisClient.publish<LobbyEventEgressChat>(lobbyEventsEgress(), {
                    type: 'egress_lobbyChat',
                    from: 0,
                    lobbyId: info.lobbyId,
                    title: `Table #${info.tableIndex} has finished game`,
                    message: info.players
                      .map(
                        (id) =>
                          (profiles.find((p) => p.id === id)?.name ?? 'Player ' + id) +
                          ' — ' +
                          Number(scores[id] ?? 0).toLocaleString('en-US')
                      )
                      .join('\n'),
                  });
                  await this._redisClient.expire(key, 7 * 24 * 3600);
                } catch (error) {
                  await this._redisClient.remove(key);
                  throw error;
                }
              }
            }
          }
        : undefined,
      onRankedCompleted: this.ratings ? (data) => this.ratings!.record(data) : undefined,
      onReplayCompleted: this.replays ? (game) => this.replays!.enqueue(game) : undefined,
    });
  }

  protected async _startNewGame(
    lobbyId: number,
    players: number[],
    tournament?: PantheonTournamentTable,
    poolMatch?: { id: string; bots: PoolBot[] },
    friendly?: { id: string }
  ) {
    const newGameId = friendly?.id ?? tournament?.matchId ?? poolMatch?.id ?? v4();
    if (
      (tournament || friendly) &&
      (await this._redisClient.get<LiveMatchInfo | null>(liveGameInfo(newGameId), null))
    )
      return newGameId;
    await Promise.all(
      players
        .filter((id) => !friendly || !isPracticeBotId(id))
        .map((playerId) => this._redisClient.hDel(playerLobbyStatus(playerId), lobbyId.toString()))
    );
    const info: LiveMatchInfo = {
      ownerToken: v4(),
      lobbyId,
      players,
      ...(friendly ? { friendly: true, botPlayers: players.filter(isPracticeBotId) } : {}),
      ...(poolMatch
        ? {
            poolBots: structuredClone(poolMatch.bots),
            botPlayers: poolMatch.bots.map((bot) => bot.id),
          }
        : {}),
      ...(tournament
        ? {
            tournament: true,
            botPlayers: tournament.botPlayerIds,
            tableIndex: tournament.tableIndex,
          }
        : {}),
    };
    const ruleset =
      lobbyId !== 0 && this.events
        ? eventRuleset(await this.events.config(lobbyId, players))
        : undefined;
    const match = this._createLiveMatch(newGameId, info, ruleset);
    if (this.spectatorProfiles && players.length === 4) {
      const profiles = [
        ...(await this.spectatorProfiles(
          players.filter((id) => !info.poolBots?.some((bot) => bot.id === id))
        )),
        ...(info.poolBots ?? []).map((bot) => ({
          id: bot.id,
          name: bot.name,
          characterId: bot.characterId,
          bondUnlocked: bot.characterId.endsWith('_bond'),
          onlineRating: { personId: bot.id, rank: bot.rank, rating: bot.rating },
        })),
      ];
      match.setSpectatorFeed(
        new SpectatorFeed(
          this._redisClient,
          newGameId,
          lobbyId,
          players.map((id) => ({
            ...(profiles.find((player) => player.id === id) ?? { id, name: `Player ${id}` }),
            ...(friendly && isPracticeBotId(id)
              ? { name: practiceBotName(id)!, characterId: 'charbot' }
              : {}),
            ...(info.botPlayers?.includes(id) && !info.poolBots?.some((bot) => bot.id === id)
              ? { characterId: 'charbot' }
              : {}),
          })),
          300,
          lobbyId !== 0 && this.events?.spectatorDelay
            ? () => this.events!.spectatorDelay!(lobbyId, players)
            : undefined,
          info.friendly === true
        )
      );
    }
    const reservations = [];
    const launchToken = await this._redisClient.get<string | null>(
      gameLaunchLease(newGameId),
      null
    );
    const launch = launchToken ?? v4();
    reservations.push({
      key: gameLaunchLease(newGameId),
      before: launchToken,
      after: launch,
      ttl: gameLaunchSeconds,
    });
    // A worker whose launch lease expired while preparing profiles cannot overwrite its successor.
    reservations.push({ key: liveGameInfo(newGameId), before: null, after: info });
    for (const playerId of players) {
      if (info.botPlayers?.includes(playerId)) continue;
      const membership = await this._redisClient.get<string | null>(friendlyPlayer(playerId), null);
      if (!friendly && membership) throw new Error('Player is in a friendly room');
      reservations.push({ key: friendlyPlayer(playerId), before: membership, after: membership });
      const current = (await playerGame(this._redisClient, playerId)) ?? null;
      if (current && current !== newGameId) throw new Error('Player already has a game');
      reservations.push({ key: playerInGame(playerId), before: current, after: newGameId });
    }
    if (!(await this._redisClient.compareAndSet(reservations)))
      throw new Error('Player reservation changed');
    try {
      await this._storeGameData(newGameId, match.engine.state, 5);
      await match.connect();
      if (poolMatch)
        await this._redisClient.publish<LobbyEventEgressMatchReady>(lobbyEventsEgress(), {
          type: 'egress_lobbyMatchReady',
          lobbyId,
          gameId: newGameId,
          players,
          botPlayers: poolMatch.bots.map((bot) => bot.id),
          poolBots: poolMatch.bots.map(publicPoolBot),
        });
    } catch (error) {
      await match.close().catch(console.error);
      await releaseGame(this._redisClient, newGameId, info);
      throw error;
    } finally {
      await this._redisClient.compareAndSet([
        { key: gameLaunchLease(newGameId), before: launch, after: null },
      ]);
    }
    return newGameId;
  }

  public async startTournamentTable(eventId: number, table: PantheonTournamentTable) {
    if (await this._redisClient.get('njord:tournament_completed:' + table.matchId, false)) return;
    await this._startNewGame(eventId, table.playerIds, table);
    await this._redisClient.publish<LobbyEventEgressMatchReady>(lobbyEventsEgress(), {
      type: 'egress_lobbyMatchReady',
      lobbyId: eventId,
      gameId: table.matchId,
      players: table.playerIds,
      botPlayers: table.botPlayerIds,
      tournament: true,
    });
  }

  protected async _matchmakingHandler(
    playerId: number,
    lobbyId: number,
    action: 'add' | 'remove'
  ): Promise<void> {
    if (action === 'add' && lobbyId !== 0 && this.events)
      await this.events.config(lobbyId, [playerId]);
    if (
      action === 'add' &&
      lobbyId !== 0 &&
      (await this.events?.tournamentLobby?.({ eventId: lobbyId, playerId, seatingId: '' }))
        ?.isTournament
    )
      throw new Error('Online tournaments use seated Ready confirmations');
    let acquired = false;
    let ready: LobbyEventEgressMatchReady | undefined;
    try {
      if (lobbyId === 0 && action === 'add') await this.botPool?.queued(playerId);
      // Contention is not a failed request: retain it while the current seat claim finishes.
      for (let attempt = 0; attempt < 1200; attempt++) {
        if ((await this._redisClient.incr(matchmakingLock(lobbyId))) === 1) {
          acquired = true;
          break;
        }
        await this._redisClient.decr(matchmakingLock(lobbyId));
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 25);
        });
      }
      if (!acquired) throw new Error('Matchmaking queue lock timed out');
      let queue = await this._redisClient.get<number[]>(matchmakingData(lobbyId), []);
      const available = [];
      for (const id of queue) {
        if (
          !(await this._redisClient.get(friendlyPlayer(id), null)) &&
          !(await playerGame(this._redisClient, id))
        )
          available.push(id);
        else if (lobbyId === 0) await this.botPool?.removed(id);
      }
      if (available.length !== queue.length)
        await this._redisClient.set(matchmakingData(lobbyId), available);
      queue = available;
      if (action === 'remove') {
        queue = queue.filter((id) => id !== playerId);
        await this._redisClient.set(matchmakingData(lobbyId), queue);
        if (lobbyId === 0) await this.botPool?.removed(playerId);
        return;
      }
      if (queue.includes(playerId)) return;
      if (await this._redisClient.get(friendlyPlayer(playerId), null)) {
        if (lobbyId === 0) await this.botPool?.removed(playerId);
        await this._redisClient.publish(lobbyEventsEgress(), {
          type: 'egress_matchmakingFailed',
          playerId,
        });
        return;
      }
      if (await playerGame(this._redisClient, playerId)) {
        if (lobbyId === 0) await this.botPool?.removed(playerId);
        return;
      }
      queue.push(playerId);
      if (queue.length < 4) {
        await this._redisClient.set(matchmakingData(lobbyId), queue);
        return;
      }
      const players = this._assignStartingSeats(queue.slice(0, 4));
      const gameId = await this._startNewGame(lobbyId, players);
      await this._redisClient.set(matchmakingData(lobbyId), queue.slice(4));
      for (const participant of players) {
        if (lobbyId === 0) await this.botPool?.removed(participant);
      }
      ready = { type: 'egress_lobbyMatchReady', lobbyId, gameId, players };
    } catch (error) {
      if (lobbyId === 0 && action === 'add') await this.botPool?.removed(playerId);
      throw error;
    } finally {
      if (acquired) await this._redisClient.decr(matchmakingLock(lobbyId));
    }
    if (ready) {
      await this._redisClient.publish<LobbyEventEgressMatchReady>(lobbyEventsEgress(), ready);
      this._onNewGameStarted?.(ready.gameId);
    }
  }

  protected async _matchmakingHandlerWithAi(
    playerId: number,
    lobbyId: number,
    challengeId?: string
  ): Promise<void> {
    if (lobbyId !== 0 && this.events)
      throw new Error('Event games require four registered players');
    const currentLobby = await this._redisClient.hGet<number>(playerInLobby(), String(playerId));
    if (currentLobby !== lobbyId) throw new Error('Player is not in the requested lobby');
    if (challengeId && (!this.challenges || lobbyId !== 0 || playerId <= 0))
      throw new Error('Character challenges are unavailable');
    await createBotMatch(this._redisClient, playerId, lobbyId, {
      loadBotPolicy: challengeId
        ? undefined
        : async () => {
            const rank =
              playerId > 0 ? (await this.ratings?.getRatings([playerId]))?.[0]?.rank : undefined;
            return { lookahead: botPoolForRank(rank) === 'beginner' ? 1 : 2 };
          },
      ...(challengeId
        ? {
            challenge: {
              id: challengeId,
              claim: (matchId) => this.challenges!.claim(playerId, challengeId, matchId),
            },
            onChallengeCompleted: (payload) => this.challenges!.finish(payload),
            onChallengeHeartbeat: (lease) => this.challenges!.heartbeat(lease),
          }
        : {}),
      loadStickerProfiles: this.spectatorProfiles,
      onReplayCompleted: this.replays ? (game) => this.replays!.enqueue(game) : undefined,
      onRankedCompleted: this.ratings ? (data) => this.ratings!.record(data) : undefined,
    });
  }

  public async listenForMatchmakingRequests() {
    const unsubscribe = await this._redisClient.subscribe(matchmakingEventsIngress(), () => {
      this._redisClient
        .rPop<IngressMatchmakingQueueType>(ingressMatchmakingQueue())
        .then((value) => {
          if (value.withAi) {
            return this._matchmakingHandlerWithAi(
              value.playerId,
              value.lobbyId,
              value.challengeId
            ).catch(async (error: unknown) => {
              console.error('AI matchmaking failed', error);
              await this._redisClient.publish(lobbyEventsEgress(), {
                type: 'egress_matchmakingFailed',
                playerId: value.playerId,
              });
            });
          }
          return this._matchmakingHandler(value.playerId, value.lobbyId, value.action);
        })
        .catch(() => {
          // no elements in list, suppress error and continue
        });
    });
    const stopFriendly = await this._redisClient.subscribe(friendlyLaunchRequests, () => {
      void this._redisClient
        .rPop<string>(friendlyLaunchQueue)
        .then((id) => this.startFriendlyRoom(id))
        .catch((error: unknown) => console.error('Friendly session launch will be retried', error));
    });
    const stopPool = this.botPool?.start();
    return async () => {
      await stopPool?.();
      await stopFriendly();
      await unsubscribe();
    };
  }

  public async startFriendlyRoom(roomId: string) {
    const rooms = new FriendlyRooms(this._redisClient);
    const room = await rooms.get(roomId);
    if (!room || room.status !== 'starting' || !room.matchId) return;
    const lease = friendlyLaunchLease(room.matchId),
      token = v4();
    if (
      !(await this._redisClient.compareAndSet([
        { key: lease, before: null, after: token, ttl: 30 },
      ]))
    )
      return;
    try {
      const players = this._assignStartingSeats(room.players.map((player) => player!.id));
      await this._startNewGame(0, players, undefined, undefined, { id: room.matchId });
      const info = await this._redisClient.get<LiveMatchInfo>(liveGameInfo(room.matchId));
      await rooms.finishStarting(roomId, room.matchId, true);
      await this._redisClient.publish<LobbyEventEgressMatchReady>(lobbyEventsEgress(), {
        type: 'egress_lobbyMatchReady',
        lobbyId: 0,
        gameId: room.matchId,
        players: info.players,
        friendly: true,
      });
      this._onNewGameStarted?.(room.matchId);
    } catch (error) {
      if (!(await this._redisClient.get(liveGameInfo(room.matchId), null)))
        await rooms.finishStarting(roomId, room.matchId, false);
      throw error;
    } finally {
      await this._redisClient.compareAndSet([{ key: lease, before: token, after: null }]);
    }
  }

  //</editor-fold>

  //<editor-fold desc="Lobby management logic" defaultstate="collapsed">

  // On disconnect
  public async removeFromLobbyTemporarily(playerId: number) {
    return this._redisClient
      .hGet<number>(playerInLobby(), playerId.toString())
      .then(async (lobbyId) => {
        await this._matchmakingHandler(playerId, lobbyId, 'remove');
        return this._redisClient.hSet(
          playerLobbyStatus(playerId),
          lobbyId.toString(),
          'disconnected',
          360
        );
      })
      .then(() => this._redisClient.hDel(playerInLobby(), playerId.toString()))
      .catch((e) => huginLog('worker', e, 'GameWorker.removeFromLobbyTemporarily'));
  }

  // On reconnect after disconnect
  public async readdToLobby(playerId: number) {
    return this._redisClient
      .hGetAll<string>(playerLobbyStatus(playerId))
      .then(async (lobbies) => {
        for (const lobbyId in lobbies) {
          await Promise.all([
            this._redisClient.hSet(playerLobbyStatus(playerId), lobbyId.toString(), 'connected'),
            this._redisClient.hSet(playerInLobby(), playerId.toString(), lobbyId),
          ]);
        }
      })
      .catch((e) => huginLog('worker', e, 'GameWorker.readdToLobby'));
  }

  protected async _processIngressLobbyEvents(
    playerId: number,
    lobbyId: number,
    action: LobbyAction
  ) {
    switch (action.type) {
      case 'enter':
        if (lobbyId !== 0 && this.events) await this.events.config(lobbyId, [playerId], true);
        const previousLobby = await this._redisClient
          .hGet<number>(playerInLobby(), String(playerId))
          .catch(() => undefined);
        if (previousLobby !== undefined && previousLobby !== lobbyId) {
          await this._matchmakingHandler(playerId, previousLobby, 'remove');
          await this._redisClient.hDel(playerLobbyStatus(playerId), String(previousLobby));
        }
        console.log(new Date(), '[wrk] Lobby enter event received', lobbyId);
        await Promise.all([
          this._redisClient.hSet(playerLobbyStatus(playerId), lobbyId.toString(), 'connected'),
          this._redisClient.hSet(playerInLobby(), playerId.toString(), lobbyId),
        ]).then(() => {
          console.log(new Date(), '[wrk] Publishing lobby enter event', lobbyId);
          this._redisClient.publish<LobbyEventEgressEntered>(lobbyEventsEgress(), {
            type: 'egress_lobbyEntered',
            lobbyId: lobbyId,
            playerId: playerId,
          });
        });
        break;
      case 'exit':
        await Promise.all([
          this._redisClient.hDel(playerLobbyStatus(playerId), lobbyId.toString()),
          this._redisClient.hDel(playerInLobby(), playerId.toString()),
        ])
          .then(() => this._matchmakingHandler(playerId, lobbyId, 'remove'))
          .then(() => {
            this._redisClient.publish<LobbyEventEgressExited>(lobbyEventsEgress(), {
              type: 'egress_lobbyExited',
              lobbyId: lobbyId,
              playerId: playerId,
            });
          });
        break;
      case 'chat':
        if (await isLobbyChatMuted(this._redisClient, lobbyId, playerId)) {
          await this._redisClient.publish(lobbyEventsEgress(), {
            type: 'egress_lobbyChatRejected',
            lobbyId,
            playerId,
          });
          break;
        }
        await this._redisClient.publish<LobbyEventEgressChat>(lobbyEventsEgress(), {
          type: 'egress_lobbyChat',
          from: playerId,
          lobbyId: lobbyId,
          message: action.message,
        });
        break;
    }
    this._onActionCompleted?.();
  }

  public async listenForLobbyEvents() {
    return this._redisClient.subscribe(lobbyEventsIngress(), () => {
      this._redisClient
        .rPop<LobbyEventsQueueType>(lobbyEventsQueue())
        .then((value) => {
          return this._processIngressLobbyEvents(value.playerId, value.lobbyId, value.action);
        })
        .catch(() => {
          // No values in list, just suppress error and continue
        });
    });
  }

  //</editor-fold>
}
