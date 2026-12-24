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

import { io, type Socket } from 'socket.io-client';
import * as parser from '../util/socketParser';
import { ThoughtfulPlayer } from '../players/ThoughtfulPlayer';
import { chooseReaction } from '../players/strategy';
import type { Account, Config } from './config';
import { Metrics } from './metrics';
import { responseReference } from '../../../Common/socket/wire';

type Request = EgressActionRequiringResponse & { requestId: number };
type Snapshot = ServerSideServerToClientPayloads['gameSnapshot'];

/** A regular authenticated participant; no engine, Redis or privileged APIs. */
export class BotClient {
  readonly socket: Socket<ClientSideServerToClientListeners, ServerSideClientToServerListeners>;
  matchId?: string;
  waitingForMatch = false;
  lastProgress = Date.now();
  private readonly player: ThoughtfulPlayer;
  private snapshot?: Snapshot;
  private request?: Request;
  private replied?: number;
  private scheduled?: number;
  private timer?: ReturnType<typeof setTimeout>;
  private sent?: { requestId: number; at: number };
  private authStarted = 0;
  private queuedAt = 0;
  private stopped = false;

  constructor(
    private readonly account: Account,
    private readonly config: Config,
    private readonly metrics: Metrics,
    private readonly mayQueue: () => boolean,
    private readonly fail: (message: string) => void
  ) {
    this.player = new ThoughtfulPlayer(account.personId);
    this.socket = io(config.url, {
      parser,
      autoConnect: false,
      reconnection: false,
      forceNew: true,
    });
    this.socket.on('connect', () => {
      this.authStarted = performance.now();
      this.socket.emit('clientAuth', account);
    });
    this.socket.on('clientAuthResult', ({ success }) => {
      if (!success) {
        this.fail('Authentication failed');
        return;
      }
      this.metrics.authMs.add(performance.now() - this.authStarted);
      this.lastProgress = Date.now();
      this.socket.emit('enterLobby', { lobby: config.lobby });
    });
    this.socket.on('lobbyEntered', () => this.queue());
    this.socket.on('matchmakingCancelled', () => {
      this.waitingForMatch = false;
    });
    this.socket.on('latencyProbe', ({ id }) => {
      this.socket.emit('latencyReply', { id, clientReceivedAt: Date.now() });
    });
    this.socket.on('connectionQuality', ({ rttMs }) => this.metrics.rttMs.add(rttMs));
    this.socket.on('connect_error', () => this.fail('Socket connection failed'));
    this.socket.on('disconnect', () => {
      if (!this.stopped) this.fail('Unexpected socket disconnect');
    });
    this.socket.on('enterLobbyFailed', () => this.fail('Lobby entry failed'));
    this.socket.on('matchmakingFailed', () => this.fail('Matchmaking failed'));
    this.socket.on('matchReady', ({ matchId, players, withAi }) => {
      if (this.matchId === matchId) return;
      if (!this.queuedAt) {
        this.fail(
          `Account ${account.personId} already has an active session. Wait for its previous session to finish or use fresh benchmark accounts.`
        );
        this.stop();
        return;
      }
      if (this.matchId || withAi || players.length !== 4 || !players.includes(account.personId)) {
        this.fail('Unexpected match assignment');
        return;
      }
      this.resetDecision();
      this.matchId = matchId;
      this.waitingForMatch = false;
      this.metrics.startSession(matchId);
      if (this.queuedAt) this.metrics.matchmakingMs.add(performance.now() - this.queuedAt);
      this.lastProgress = Date.now();
      this.socket.emit('gameReady');
      this.socket.emit('readyToPlay');
    });
    this.socket.on('gameSnapshot', (snapshot) => {
      if (snapshot.matchId !== this.matchId) return;
      this.metrics.snapshots++;
      this.lastProgress = Date.now();
      this.snapshot = snapshot;
      this.player.snapshot(snapshot);
      const clock = snapshot.timing?.clocks[account.personId];
      if (this.sent && clock?.requestId !== this.sent.requestId) {
        this.metrics.decisionAdvanceMs.add(performance.now() - this.sent.at);
        this.sent = undefined;
      }
      if (this.scheduled !== undefined && clock?.requestId !== this.scheduled) {
        clearTimeout(this.timer);
        this.scheduled = undefined;
      }
      this.schedule();
    });
    const receive = ({
      action,
    }: {
      action: EgressActionRequiringResponse & { requestId?: number };
    }) => {
      if (action.requestId !== undefined) {
        this.request = action as Request;
        this.schedule();
      }
    };
    this.socket.on('tileTaken', receive);
    this.socket.on('tileDiscarded', receive);
    this.socket.on('meldDeclared', receive);
    this.socket.on('ankanDeclared', receive);
    this.socket.on('shominkanDeclared', receive);
    this.socket.on('endOfRoundConfirmation', (data) => {
      // One recipient per table counts rounds; each recipient still confirms.
      if (this.snapshot?.players[0] === account.personId) this.metrics.roundsCompleted++;
      receive(data);
    });
    this.socket.on('matchEnded', ({ matchId, result }) => {
      if (matchId !== this.matchId) return;
      this.metrics.endSession(matchId, !!result);
      this.resetDecision();
      this.matchId = undefined;
      this.lastProgress = Date.now();
      if (!result) {
        this.fail('Session ended without a result');
        return;
      }
      // The server releases reservations after publishing matchEnded.
      this.timer = setTimeout(() => this.queue(), 100);
    });
  }

  start() {
    this.lastProgress = Date.now();
    this.socket.connect();
  }

  private queue() {
    if (this.stopped || !this.mayQueue() || this.matchId || this.waitingForMatch) return;
    this.queuedAt = performance.now();
    this.waitingForMatch = true;
    this.lastProgress = Date.now();
    this.socket.emit('requestMatchmaking', { lobby: this.config.lobby });
  }

  private schedule() {
    const request = this.request;
    const snapshot = this.snapshot;
    const clock = snapshot?.timing?.clocks[this.account.personId];
    // Actions precede their snapshots. Unavailable reactions are passed by the
    // server without a clock; sending those would measure unnecessary traffic.
    if (
      this.stopped ||
      !request ||
      !snapshot ||
      clock?.requestId !== request.requestId ||
      this.replied === request.requestId ||
      this.scheduled === request.requestId
    )
      return;
    clearTimeout(this.timer);
    this.scheduled = request.requestId;
    this.socket.emit('decisionPresented', { requestId: request.requestId });
    const delay =
      this.config.thinkMinMs + Math.random() * (this.config.thinkMaxMs - this.config.thinkMinMs);
    this.timer = setTimeout(() => {
      this.scheduled = undefined;
      if (
        this.stopped ||
        this.snapshot?.timing?.clocks[this.account.personId]?.requestId !== request.requestId
      )
        return;
      try {
        const action = structuredClone(request);
        if ('status' in action && 'canRon' in action.status && this.snapshot.isFuriten)
          action.status.canRon = false;
        let reaction = chooseReaction(this.account.personId, this.player.view, action);
        const legal = this.snapshot.discardableTiles;
        if (reaction.type === 'discardTile' && legal?.length && !legal.includes(reaction.tile))
          reaction = { ...reaction, tile: legal[0], riichi: false };
        this.send(reaction, request);
      } catch {
        this.fail('Bot policy failed');
      }
    }, delay);
  }

  private send(reaction: PlayerIngressReaction, inResponseTo: Request) {
    this.replied = inResponseTo.requestId;
    this.sent = { requestId: inResponseTo.requestId, at: performance.now() };
    this.metrics.actionsSent++;
    const player = this.account.personId;
    const reference = responseReference(inResponseTo);
    switch (reaction.type) {
      case 'discardTile':
        this.socket.emit('discardTile', {
          player,
          tile: reaction.tile,
          riichi: !!reaction.riichi,
          inResponseTo: reference,
        });
        break;
      case 'declareMeld':
        this.socket.emit('declareMeld', { player, meld: reaction.meld, inResponseTo: reference });
        break;
      case 'pass':
      case 'confirm':
      case 'declareRon':
      case 'declareTsumo':
      case 'declareKyushukyuhai':
        this.socket.emit(reaction.type, { player, inResponseTo: reference });
        break;
    }
  }

  private resetDecision() {
    clearTimeout(this.timer);
    this.request = undefined;
    this.snapshot = undefined;
    this.replied = undefined;
    this.scheduled = undefined;
    this.sent = undefined;
  }

  stop() {
    this.stopped = true;
    this.resetDecision();
    if (!this.matchId && this.socket.connected)
      this.socket.emit('cancelMatchmaking', { lobby: this.config.lobby });
    this.socket.disconnect();
  }

  cancelQueue() {
    if (this.waitingForMatch && this.socket.connected)
      this.socket.emit('cancelMatchmaking', { lobby: this.config.lobby });
  }
}
