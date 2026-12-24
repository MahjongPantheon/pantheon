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
  connectionStatusQueue,
  ConnectionStatusQueueType,
  gameEgressQueue,
  gameIngressQueue,
  GameIngressQueueType,
  ingressMatchmakingQueue,
  IngressMatchmakingQueueType,
  lobbyEventsEgress,
  LobbyEventsEgressType,
  lobbyEventsQueue,
  LobbyEventsQueueType,
  gameEventsEgress,
  lobbyEventsIngress,
  gameEventsIngress,
  matchmakingEventsIngress,
  connectionStatusIngress,
} from '../../util/redisSchema';
import { IRedisClient } from '../../util/RedisClient';
import { huginLog } from '../../util/huginLog';
import * as console from 'node:console';

export class WorkerConnector {
  protected _connectedPlayers: Set<number> = new Set();
  protected _onActionReceived?: (playerId: number, gameId: string, action: EgressAction) => void;
  constructor(protected _redisClient: IRedisClient) {}

  public onActionReceived(
    cb: (playerId: number, gameId: string, action: EgressAction) => void
  ): void {
    this._onActionReceived = cb;
  }

  public pushAction(
    gameId: string,
    action: PlayerIngressReaction,
    inResponseTo: SocketResponseReference,
    retries = 5
  ) {
    // The historical generic worker needs a full action; live owners resolve IDs themselves.
    if (!inResponseTo || typeof inResponseTo !== 'object' || !('type' in inResponseTo)) return;
    if (retries === 0) {
      huginLog('server', new Error('Failed to push action'), 'WorkerConnector.pushAction');
      return;
    }

    this._redisClient
      .lPush<GameIngressQueueType>(gameIngressQueue(), {
        gameId,
        inResponseTo,
        action,
      })
      .then(() => this._redisClient.publish<number>(gameEventsIngress(), 1))
      .catch((e) => {
        console.error(e);
        this.pushAction(gameId, action, inResponseTo, retries - 1);
      });
  }

  public pushLobbyAction(
    playerId: number,
    lobbyId: number,
    action: LobbyAction,
    retries = 5,
    onFail?: () => void
  ) {
    if (retries === 0) {
      huginLog('server', new Error('Failed to push action'), 'WorkerConnector.pushLobbyAction');
      onFail?.();
      return;
    }

    this._redisClient
      .lPush<LobbyEventsQueueType>(lobbyEventsQueue(), { playerId, lobbyId, action })
      .then(() => this._redisClient.publish<number>(lobbyEventsIngress(), 1))
      .catch((e) => {
        console.error(e);
        this.pushLobbyAction(playerId, lobbyId, action, retries - 1);
      });
  }

  public pushMatchmakingEvent(
    playerId: number,
    lobbyId: number,
    withAi = false,
    retries = 5,
    onDone?: (success: boolean) => void,
    challengeId?: string
  ) {
    if (retries === 0) {
      huginLog(
        'server',
        new Error('Failed to push action'),
        'WorkerConnector.pushMatchmakingEvent'
      );
      onDone?.(false);
      return;
    }

    this._redisClient
      .lPush<IngressMatchmakingQueueType>(ingressMatchmakingQueue(), {
        playerId,
        lobbyId,
        withAi,
        ...(challengeId ? { challengeId } : {}),
        action: 'add',
      })
      .then(() => this._redisClient.publish<number>(matchmakingEventsIngress(), 1))
      .then(() => onDone?.(true))
      .catch((e) => {
        console.error(e);
        this.pushMatchmakingEvent(playerId, lobbyId, withAi, retries - 1, onDone, challengeId);
      });
  }

  public pushCancelMatchmakingEvent(
    playerId: number,
    lobbyId: number,
    retries = 5,
    onDone?: (success: boolean) => void
  ) {
    if (retries === 0) {
      huginLog(
        'server',
        new Error('Failed to push action'),
        'WorkerConnector.pushCancelMatchmakingEvent'
      );
      onDone?.(false);
      return;
    }

    this._redisClient
      .lPush<IngressMatchmakingQueueType>(ingressMatchmakingQueue(), {
        playerId,
        lobbyId,
        action: 'remove',
      })
      .then(() => this._redisClient.publish<number>(matchmakingEventsIngress(), 1))
      .then(() => onDone?.(true))
      .catch((e) => {
        console.error(e);
        this.pushCancelMatchmakingEvent(playerId, lobbyId, retries - 1, onDone);
      });
  }

  public pushStatusChange(
    playerId: number,
    status: 'reconnected' | 'disconnected',
    retries = 5,
    onFail?: () => void
  ) {
    if (retries === 0) {
      huginLog(
        'server',
        new Error('Failed to push status change'),
        'WorkerConnector.pushStatusChange'
      );
      onFail?.();
      return;
    }

    this._redisClient
      .lPush<ConnectionStatusQueueType>(connectionStatusQueue(), { playerId, status })
      .then(() => this._redisClient.publish<number>(connectionStatusIngress(), 1))
      .catch((e) => {
        console.error(e);
        this.pushStatusChange(playerId, status, retries - 1);
      });
  }

  public listenForEvents(playerId: number) {
    this._connectedPlayers.add(playerId);
  }

  public dropListener(playerId: number) {
    this._connectedPlayers.delete(playerId);
  }

  public async onLobbyEventReceived(cb: (event: LobbyEventsEgressType) => void) {
    return await this._redisClient.subscribe<LobbyEventsEgressType>(lobbyEventsEgress(), cb);
  }

  public onGameEventReceived(cb: (data: NotificationType) => void) {
    return this._redisClient.subscribe<NotificationType>(gameEventsEgress(), (data) => {
      if (
        data.event.type === 'egress_ronDeclared' ||
        data.event.type === 'egress_drawDeclared' ||
        data.event.type === 'egress_tsumoDeclared' ||
        data.event.type === 'egress_abortDeclared'
      ) {
        // these events should just pass to external context
        cb(data);
        return;
      }

      if (
        data.event.type === 'egress_gameQueueAppended' &&
        this._connectedPlayers.has(data.event.player)
      ) {
        const pId = data.event.player;
        const gId = data.gameId;
        this._redisClient
          .rPop<EgressAction>(gameEgressQueue(data.event.player))
          .then((value) => {
            this._onActionReceived?.(pId, gId, value);
          })
          .catch(() => {
            // no data in list, just skip and suppress error
          });
      }
    });
  }
}
