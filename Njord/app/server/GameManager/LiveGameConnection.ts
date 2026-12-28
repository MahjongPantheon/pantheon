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

import { publicPoolBot } from '../../../../Common/botPool';
import { sanitizeCosmetics } from '../../../../Common/cosmetics';
import { Connection } from '../Connection/Connection';
import { IRedisClient } from '../../util/RedisClient';
import {
  LiveMatchCommand,
  LiveMatchInfo,
  LiveMatchUpdate,
  liveGameInfo,
  liveGameIngress,
  liveGameEgress,
} from '../../util/redisSchema';
import { emitGameAction } from './emitGameAction';
import { ConnectionMonitor } from '../Connection/ConnectionMonitor';

import { gameLaunchLease, playerGame, releasePlayerGame } from '../../util/liveGames';

/** The socket/Redis adapter; all game logic stays in the consumer process. */
export class LiveGameConnection {
  private cosmetics = sanitizeCosmetics(undefined);
  private personId?: number;
  private gameId?: string;
  private stop?: () => Promise<void>;
  private readonly monitor: ConnectionMonitor;
  private rttMs?: number;
  private launchRetry?: ReturnType<typeof setTimeout>;
  private resumeRetry?: ReturnType<typeof setTimeout>;
  private readonly pendingReadiness = new Map<string, LiveMatchCommand>();

  constructor(
    private readonly socket: Connection,
    private readonly redis: IRedisClient,
    private readonly connectionId: string
  ) {
    this.monitor = new ConnectionMonitor(socket, (rttMs) => {
      this.rttMs = rttMs;
      void this.send({ type: 'latency', player: this.personId!, rttMs }).catch(console.error);
    });
    socket.on('setAutomation', (data) => {
      if (
        !this.personId ||
        !data ||
        !['sortHand', 'win', 'passMelds', 'drawDiscard', 'keepWin'].includes(data.key) ||
        typeof data.enabled !== 'boolean'
      )
        return;
      void this.send({
        type: 'automation',
        player: this.personId,
        key: data.key,
        enabled: data.enabled,
      }).catch(console.error);
    });
    socket.on('sendSticker', (data) => {
      if (
        this.personId === undefined ||
        typeof data?.stickerId !== 'string' ||
        data.stickerId.length > 120
      )
        return;
      void this.send({ type: 'sticker', player: this.personId, stickerId: data.stickerId });
    });
    socket.on('updateCosmetics', (data) => {
      if (!this.personId) return;
      this.cosmetics = sanitizeCosmetics(data);
      void this.send({ type: 'cosmetics', player: this.personId, cosmetics: this.cosmetics }).catch(
        console.error
      );
    });
    socket.on('gameReady', (data) => {
      void this.ready('connected', undefined, data?.drawDiscard, data?.keepWin).catch(
        console.error
      );
    });
    socket.on('syncGame', ({ syncId, drawDiscard, keepWin }) => {
      if (typeof syncId !== 'string' || !syncId.length || syncId.length > 128) return;
      void this.ready('connected', syncId, drawDiscard, keepWin).catch(console.error);
    });
    socket.on('readyToPlay', () => {
      void this.ready('ready').catch(console.error);
    });
    socket.on('leaveCharacterChallenge', () => {
      if (this.personId)
        void this.send({ type: 'leaveChallenge', player: this.personId }).catch(console.error);
    });
    socket.on('leaveAiMatch', (data) => {
      if (this.personId && this.gameId && data?.matchId === this.gameId)
        void this.send({ type: 'leaveAi', player: this.personId }).catch(console.error);
    });
    socket.on('decisionPresented', ({ requestId }) => {
      if (!Number.isSafeInteger(requestId)) return;
      void this.send({
        type: 'presented',
        player: this.personId!,
        requestId,
        receivedAt: Date.now(),
      }).catch(console.error);
    });
    socket.on('pass', ({ inResponseTo }) =>
      this.react({ type: 'pass', player: this.personId! }, inResponseTo)
    );
    socket.on('confirm', ({ inResponseTo }) =>
      this.react({ type: 'confirm', player: this.personId! }, inResponseTo)
    );
    socket.on('discardTile', ({ tile, riichi, inResponseTo }) =>
      this.react({ type: 'discardTile', player: this.personId!, tile, riichi }, inResponseTo)
    );
    socket.on('declareMeld', ({ meld, inResponseTo }) =>
      this.react({ type: 'declareMeld', player: this.personId!, meld }, inResponseTo)
    );
    socket.on('declareRon', ({ inResponseTo }) =>
      this.react({ type: 'declareRon', player: this.personId! }, inResponseTo)
    );
    socket.on('declareTsumo', ({ inResponseTo }) =>
      this.react({ type: 'declareTsumo', player: this.personId! }, inResponseTo)
    );
    socket.on('declareKyushukyuhai', ({ inResponseTo }) =>
      this.react({ type: 'declareKyushukyuhai', player: this.personId! }, inResponseTo)
    );
    socket.onDisconnected(() => {
      this.monitor.stop();
      void this.disconnect().catch(console.error);
    });
  }

  setPersonId(personId: number) {
    this.personId = personId;
    this.monitor.start();
  }

  async join(gameId: string) {
    if (!this.personId) return;
    const info = await this.redis.get<LiveMatchInfo>(liveGameInfo(gameId));
    if (!info.players.includes(this.personId) || info.botPlayers?.includes(this.personId))
      throw new Error('Match belongs to another player');
    if (this.gameId === gameId) return;
    await this.disconnect();
    this.gameId = gameId;
    this.stop = await this.redis.subscribe<LiveMatchUpdate>(liveGameEgress(gameId), (update) => {
      if (
        this.gameId !== gameId ||
        (update.type !== 'ended' &&
          update.type !== 'sticker' &&
          update.type !== 'cosmetics' &&
          update.player !== undefined &&
          update.player !== this.personId)
      )
        return;
      switch (update.type) {
        case 'automation':
          this.socket.emit('matchAutomation', { matchId: gameId, automation: update.automation });
          break;
        case 'sticker':
          this.socket.emit('playerSticker', { matchId: gameId, sticker: update.sticker });
          break;
        case 'cosmetics':
          void this.socket.emit('playerCosmetics', {
            matchId: gameId,
            cosmetics: update.cosmetics,
          });
          break;
        case 'action':
          emitGameAction(this.socket, this.personId!, update.action);
          break;
        case 'snapshot':
          void this.socket.emit('gameSnapshot', update.snapshot);
          break;
        case 'ended':
          void this.socket.emit('matchEnded', { matchId: gameId, result: update.result });
          void this.disconnect().catch(console.error);
          break;
      }
    });
  }

  async resume(expectedMatchId?: string) {
    clearTimeout(this.resumeRetry);
    this.resumeRetry = undefined;
    if (!this.personId) return;
    const id = await playerGame(this.redis, this.personId);
    if (!id) {
      if (expectedMatchId) await this.socket.emit('matchEnded', { matchId: expectedMatchId });
      return;
    }
    const info = await this.redis.get<LiveMatchInfo | null>(liveGameInfo(id), null);
    if (
      !info ||
      !info.players.includes(this.personId) ||
      info.botPlayers?.includes(this.personId)
    ) {
      // Reservations can precede metadata while a challenge claim or profile
      // lookup is still loading. Retry on this socket instead of losing entry.
      clearTimeout(this.resumeRetry);
      this.resumeRetry = setTimeout(() => {
        this.resumeRetry = undefined;
        void this.resume(expectedMatchId ?? id).catch(console.error);
      }, 50);
      this.resumeRetry.unref?.();
      return;
    }
    await this.join(id);
    await this.socket.emit('matchReady', {
      matchId: id,
      players: info.players,
      ...(info.poolBots ? { poolBots: info.poolBots.map(publicPoolBot) } : {}),
      ...(info.botPlayers ? { botPlayers: info.botPlayers, tournament: info.tournament } : {}),
      ...(info.human ? { withAi: true } : {}),
      ...(info.characterChallenge ? { characterChallenge: info.characterChallenge } : {}),
    });
  }

  private async ready(
    type: 'connected' | 'ready',
    syncId?: string,
    initialDrawDiscard?: boolean,
    initialKeepWin?: boolean
  ) {
    if (this.rttMs !== undefined)
      await this.send({ type: 'latency', player: this.personId!, rttMs: this.rttMs });
    return this.send({
      type,
      player: this.personId!,
      connectionId: this.connectionId,
      cosmetics: this.cosmetics,
      ...(typeof initialDrawDiscard === 'boolean' ? { initialDrawDiscard } : {}),
      ...(typeof initialKeepWin === 'boolean' ? { initialKeepWin } : {}),
      ...(syncId === undefined ? {} : { syncId }),
    });
  }

  private react(reaction: PlayerIngressReaction, request: SocketResponseReference) {
    if (
      !request ||
      typeof request !== 'object' ||
      !('requestId' in request) ||
      typeof request.requestId !== 'number' ||
      !Number.isSafeInteger(request.requestId)
    )
      return;
    void this.send({
      type: 'reaction',
      player: this.personId!,
      reaction,
      requestId: request.requestId,
      receivedAt: Date.now(),
    }).catch(console.error);
  }

  private async send(command: LiveMatchCommand) {
    const gameId = this.gameId;
    const personId = this.personId;
    if (!personId || !gameId) return;
    const owners = await this.redis.publish(liveGameIngress(gameId), command);
    // Match reservations survive a consumer restart, but its in-memory owner does not.
    if (owners !== 0 || command.type === 'disconnected' || this.gameId !== gameId) return;
    if (await this.redis.get(gameLaunchLease(gameId), null)) {
      if (this.gameId !== gameId) return;
      if (command.type === 'connected' || command.type === 'ready') {
        this.pendingReadiness.set(command.type, command);
        this.retryReadiness(gameId);
      }
      return;
    }
    await releasePlayerGame(this.redis, personId, gameId);
    await this.socket.emit('matchEnded', { matchId: gameId });
    if (this.gameId === gameId) await this.disconnect();
  }

  private retryReadiness(gameId: string) {
    if (this.launchRetry) return;
    this.launchRetry = setTimeout(() => {
      this.launchRetry = undefined;
      void (async () => {
        for (const [type, command] of [...this.pendingReadiness]) {
          if (this.gameId !== gameId) return;
          this.pendingReadiness.delete(type);
          await this.send(command);
        }
      })().catch(console.error);
    }, 50);
    this.launchRetry.unref?.();
  }

  async disconnect() {
    clearTimeout(this.resumeRetry);
    this.resumeRetry = undefined;
    clearTimeout(this.launchRetry);
    this.launchRetry = undefined;
    this.pendingReadiness.clear();
    if (this.gameId) {
      await this.send({
        type: 'disconnected',
        player: this.personId!,
        connectionId: this.connectionId,
      });
    }
    this.gameId = undefined;
    await this.stop?.();
    this.stop = undefined;
  }
}
