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

import { sanitizeCosmetics } from '../../../../Common/cosmetics';
import { cosmetics, onCosmetics } from '../../gui/settings/cosmetics';
import { io, Socket } from 'socket.io-client';
import { responseReference } from '../../../../Common/socket/wire';
import * as parser from './socketParser';
import type { ConnectionStatus } from '../../types';
import { isGuestId } from '../../../../Common/guests';
import { initialAutomation } from '../util/automation';
import { saveGuestMatch } from '../util/guest';

export class WebSocketApi {
  constructor(private readonly url = import.meta.env.VITE_NJORD_URL) {}
  private requestedFriendly?: string;
  private friendlyTimer?: ReturnType<typeof setInterval>;
  private readonly sendFriendly = () => {
    if (!this._authenticated || this.matchId || !this.requestedFriendly) return;
    if (this.requestedFriendly === 'create') this.socket?.emit('createFriendlyRoom');
    else this.socket?.emit('joinFriendlyRoom', { roomId: this.requestedFriendly });
  };
  private retryFriendly() {
    clearInterval(this.friendlyTimer);
    this.friendlyTimer = setInterval(this.sendFriendly, 5000);
  }
  friendlyRoom(roomId?: string) {
    this.requestedFriendly = roomId ?? 'create';
    this.retryFriendly();
    this.sendFriendly();
  }
  leaveFriendlyRoom(roomId?: string) {
    this.requestedFriendly = undefined;
    clearInterval(this.friendlyTimer);
    if (roomId) this.socket?.emit('leaveFriendlyRoom', { roomId });
  }
  setFriendlyReady(roomId: string, ready: boolean) {
    if (this._authenticated) this.socket?.emit('setFriendlyReady', { roomId, ready });
  }
  startFriendlyRoom(roomId: string) {
    if (this._authenticated) this.socket?.emit('startFriendlyRoom', { roomId });
  }
  setFriendlyBot(data: ClientSideClientToServerPayloads['setFriendlyBot']) {
    if (this._authenticated) this.socket?.emit('setFriendlyBot', data);
  }
  sendSticker(stickerId: string) {
    if (this.matchId && this._authenticated && !this.recovering && !this.completed)
      this.socket?.emit('sendSticker', { stickerId });
  }
  setAutomation(key: keyof MatchAutomation, enabled: boolean) {
    if (
      !this.sharedAutomation ||
      !this.matchId ||
      !this._authenticated ||
      this.recovering ||
      this.completed
    )
      return false;
    this.socket?.emit('setAutomation', { key, enabled });
    return true;
  }
  private sharedAutomation = false;
  private cosmeticUnsubscribe?: () => void;
  private _playerId?: number;
  private _authToken?: string;
  private _authenticated = false;
  private _requestedLobby?: number;
  private _aiMatch = false;
  private matchId?: string;
  private completed = false;
  private inactive = false;
  private recovering = false;
  private recoverySequence = 0;
  private readonly recoveryPrefix = Math.random().toString(36).slice(2);
  private recoveryRequest?: string;
  private connection: ConnectionStatus = { connected: false };
  private readonly connectionListeners = new Set<(status: ConnectionStatus) => void>();
  private socket: Socket<
    ClientSideServerToClientListeners,
    ServerSideClientToServerListeners
  > | null = null;
  protected _lastAction?: EgressActionRequiringResponse;

  protected _listeners: ClientSideListenersSets = {
    friendlyRoom: new Set(),
    friendlyRoomLeft: new Set(),
    friendlyRoomFailed: new Set(),
    latencyProbe: new Set([
      ({ id }) => {
        this.socket?.emit('latencyReply', { id, clientReceivedAt: Date.now() });
      },
    ]),
    connectionQuality: new Set([
      (data) => {
        this.updateConnection({
          ...this.connection,
          rttMs: data.rttMs,
          serverOffsetMs: data.serverNow - data.clientReceivedAt - data.rttMs / 2,
          measuredAt: Date.now(),
        });
      },
    ]),
    playerSticker: new Set(),
    matchAutomation: new Set(),
    playerCosmetics: new Set(),
    gameSnapshot: new Set(),
    matchEnded: new Set(),
    ankanDeclared: new Set([({ action }) => (this._lastAction = action)]),
    chatLobbyFailed: new Set(),
    clientAuthResult: new Set(),
    deadWallReady: new Set(),
    endOfRoundConfirmation: new Set([({ action }) => (this._lastAction = action)]),
    enterLobbyFailed: new Set(),
    exitLobbyFailed: new Set(),
    finalDataReady: new Set(),
    handReady: new Set(),
    lobbyChangeStats: new Set(),
    lobbyChatMessage: new Set(),
    lobbyChatModeration: new Set(),
    lobbyOnlinePlayers: new Set(),
    lobbyPlayerMuteChanged: new Set(),
    lobbyModerationFailed: new Set(),
    lobbyEntered: new Set(),
    tournamentLobby: new Set(),
    lobbyExited: new Set(),
    matchReady: new Set(),
    matchmakingFailed: new Set(),
    matchmakingRequested: new Set(),
    matchmakingCancelled: new Set(),
    meldDeclared: new Set([({ action }) => (this._lastAction = action)]),
    playersReady: new Set(),
    shominkanDeclared: new Set([({ action }) => (this._lastAction = action)]),
    tableState: new Set(),
    tileDiscarded: new Set([({ action }) => (this._lastAction = action)]),
    tileTaken: new Set([({ action }) => (this._lastAction = action)]),
    tileTakenByOther: new Set(),
    ronDeclared: new Set(),
    tsumoDeclared: new Set(),
    abortDeclared: new Set(),
    drawDeclared: new Set(),
  };

  protected _internalListeners: ClientSideServerToClientListeners = {
    friendlyRoom: (data) => {
      if (
        !this.requestedFriendly ||
        (this.requestedFriendly !== 'create' && this.requestedFriendly !== data.id)
      )
        return;
      this.requestedFriendly = data.id;
      clearInterval(this.friendlyTimer);
      this._listeners.friendlyRoom.forEach((cb) => cb(data));
    },
    friendlyRoomLeft: () => {
      this.leaveFriendlyRoom();
      this._listeners.friendlyRoomLeft.forEach((cb) => cb());
    },
    friendlyRoomFailed: (data) => {
      if (data.reason !== 'unavailable') {
        this.requestedFriendly = undefined;
        clearInterval(this.friendlyTimer);
      } else if (this.requestedFriendly) this.retryFriendly();
      this._listeners.friendlyRoomFailed.forEach((cb) => cb(data));
    },
    latencyProbe: (data) => this._listeners.latencyProbe.forEach((cb) => cb(data)),
    connectionQuality: (data) => this._listeners.connectionQuality.forEach((cb) => cb(data)),
    playerSticker: (data) => {
      if (data.matchId === this.matchId && !this.recovering && !this.completed)
        this._listeners.playerSticker.forEach((cb) => cb(data));
    },
    matchAutomation: (data) => this._listeners.matchAutomation.forEach((cb) => cb(data)),
    playerCosmetics: (data) => this._listeners.playerCosmetics.forEach((cb) => cb(data)),
    gameSnapshot: (data) => {
      this.sharedAutomation = !!data.automation;
      if (this.recovering && data.syncId !== this.recoveryRequest) return;
      if (data.timing) {
        const clock = data.timing.clocks[this._playerId!];
        const request = this._lastAction;
        const requestId = request && 'requestId' in request ? request.requestId : undefined;
        if (!clock || clock.requestId !== requestId) this._lastAction = undefined;
      }
      this._listeners.gameSnapshot.forEach((cb) => cb(data));
      if (this.recovering && data.matchId === this.matchId) {
        this.recovering = false;
        this.updateConnection({
          ...this.connection,
          resynchronizing: false,
          presentationEpoch: (this.connection.presentationEpoch ?? 0) + 1,
        });
      }
    },
    matchEnded: (data) => {
      if (isGuestId(this._playerId!)) saveGuestMatch(this._playerId!);
      const recovering = this.recovering;
      this._aiMatch = false;
      this.matchId = undefined;
      this.completed = !!data.result && !recovering;
      this.recovering = false;
      this._lastAction = undefined;
      this._listeners.matchEnded.forEach((cb) => cb(data));
      this.updateConnection({
        ...this.connection,
        resynchronizing: false,
        ...(recovering ? { presentationEpoch: (this.connection.presentationEpoch ?? 0) + 1 } : {}),
      });
    },
    ankanDeclared: (data) => this._listeners.ankanDeclared.forEach((cb) => cb(data)),
    chatLobbyFailed: (data) => this._listeners.chatLobbyFailed.forEach((cb) => cb(data)),
    clientAuthResult: (data) => {
      this._authenticated = data.success;
      if (data.success) this.socket?.emit('updateCosmetics', sanitizeCosmetics(cosmetics()));
      this.updateConnection({ ...this.connection, connected: data.success });
      if (data.success && this._requestedLobby !== undefined) {
        this.socket?.emit('enterLobby', { lobby: this._requestedLobby });
      }
      if (data.success) this.sendFriendly();
      this._listeners.clientAuthResult.forEach((cb) => cb(data));
    },
    deadWallReady: (data) => this._listeners.deadWallReady.forEach((cb) => cb(data)),
    endOfRoundConfirmation: (data) =>
      this._listeners.endOfRoundConfirmation.forEach((cb) => cb(data)),
    enterLobbyFailed: (data) => this._listeners.enterLobbyFailed.forEach((cb) => cb(data)),
    exitLobbyFailed: (data) => this._listeners.exitLobbyFailed.forEach((cb) => cb(data)),
    finalDataReady: (data) => this._listeners.finalDataReady.forEach((cb) => cb(data)),
    handReady: (data) => this._listeners.handReady.forEach((cb) => cb(data)),
    lobbyChangeStats: (data) => this._listeners.lobbyChangeStats.forEach((cb) => cb(data)),
    lobbyChatMessage: (data) => this._listeners.lobbyChatMessage.forEach((cb) => cb(data)),
    lobbyChatModeration: (data) => this._listeners.lobbyChatModeration.forEach((cb) => cb(data)),
    lobbyOnlinePlayers: (data) => this._listeners.lobbyOnlinePlayers.forEach((cb) => cb(data)),
    lobbyPlayerMuteChanged: (data) =>
      this._listeners.lobbyPlayerMuteChanged.forEach((cb) => cb(data)),
    lobbyModerationFailed: (data) =>
      this._listeners.lobbyModerationFailed.forEach((cb) => cb(data)),
    tournamentLobby: (data) => this._listeners.tournamentLobby.forEach((cb) => cb(data)),
    lobbyEntered: (data) => this._listeners.lobbyEntered.forEach((cb) => cb(data)),
    lobbyExited: (data) => this._listeners.lobbyExited.forEach((cb) => cb(data)),
    matchReady: (data) => {
      this.leaveFriendlyRoom();
      if (isGuestId(this._playerId!)) saveGuestMatch(this._playerId!, data.matchId);
      this.completed = false;
      if (this.matchId !== data.matchId) this.sharedAutomation = false;
      this.matchId = data.matchId;
      this._aiMatch = data.withAi === true;
      this._listeners.matchReady.forEach((cb) => cb(data));
      const { drawDiscard, keepWin } = initialAutomation();
      if (this.recovering)
        this.socket?.emit('syncGame', {
          syncId: this.recoveryRequest!,
          drawDiscard,
          keepWin,
        });
      else this.socket?.emit('gameReady', { drawDiscard, keepWin });
    },
    matchmakingFailed: (data) => this._listeners.matchmakingFailed.forEach((cb) => cb(data)),
    matchmakingCancelled: (data) => this._listeners.matchmakingCancelled.forEach((cb) => cb(data)),
    matchmakingRequested: (data) => this._listeners.matchmakingRequested.forEach((cb) => cb(data)),
    meldDeclared: (data) => this._listeners.meldDeclared.forEach((cb) => cb(data)),
    playersReady: (data) => this._listeners.playersReady.forEach((cb) => cb(data)),
    shominkanDeclared: (data) => this._listeners.shominkanDeclared.forEach((cb) => cb(data)),
    tableState: (data) => this._listeners.tableState.forEach((cb) => cb(data)),
    tileDiscarded: (data) => {
      this._listeners.tileDiscarded.forEach((cb) => cb(data));
      // The owner immediately passes unavailable reactions; echoing them is redundant.
    },
    tileTaken: (data) => this._listeners.tileTaken.forEach((cb) => cb(data)),
    tileTakenByOther: (data) => this._listeners.tileTakenByOther.forEach((cb) => cb(data)),
    ronDeclared: (data) => this._listeners.ronDeclared.forEach((cb) => cb(data)),
    tsumoDeclared: (data) => this._listeners.tsumoDeclared.forEach((cb) => cb(data)),
    abortDeclared: (data) => this._listeners.abortDeclared.forEach((cb) => cb(data)),
    drawDeclared: (data) => this._listeners.drawDeclared.forEach((cb) => cb(data)),
  };

  setPlayerId(playerId: number) {
    this._playerId = playerId;
    return this;
  }

  setAuthToken(authToken: string) {
    this._authToken = authToken;
    return this;
  }

  private readonly _onConnect = () => {
    this._authenticated = false;
    this.socket?.emit('clientAuth', {
      personId: this._playerId!,
      authToken: this._authToken!,
      ...(this.matchId ? { matchId: this.matchId } : {}),
    });
  };

  private readonly _onDisconnect = () => {
    this._authenticated = false;
    if (this.matchId && !this.recovering) {
      this.recovering = true;
      this.recoveryRequest = `${this.recoveryPrefix}:${++this.recoverySequence}`;
    }
    this.updateConnection({
      ...this.connection,
      connected: false,
      resynchronizing: this.recovering,
    });
  };

  private readonly onInactive = () => {
    // A visible window keeps receiving and presenting live decisions. Refocusing
    // it must not disable the very click that brought the player back.
    if (document.hidden) this.inactive = true;
  };
  private readonly onFocus = () => {
    if (document.hidden || (!this.inactive && (!this.matchId || this._authenticated))) return;
    this.inactive = false;
    this.recoverGame();
  };
  private readonly onVisibility = () => {
    if (document.hidden) this.onInactive();
    else this.onFocus();
  };
  private readonly onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) this.recoverGame();
  };

  private recoverGame() {
    if (!this.matchId) {
      if (this.completed) {
        this.completed = false;
        this.updateConnection({
          ...this.connection,
          presentationEpoch: (this.connection.presentationEpoch ?? 0) + 1,
        });
      }
      return;
    }
    if (!this._authenticated) {
      if (!this.recovering)
        this.recoveryRequest = `${this.recoveryPrefix}:${++this.recoverySequence}`;
      this.recovering = true;
      this.updateConnection({ ...this.connection, resynchronizing: true });
      this.socket?.connect();
    } else if (!this.recovering) {
      this.recovering = true;
      this.recoveryRequest = `${this.recoveryPrefix}:${++this.recoverySequence}`;
      this.updateConnection({ ...this.connection, resynchronizing: true });
      // Ignore older broadcasts until the owner echoes this recovery request.
      this.socket?.emit('syncGame', { syncId: this.recoveryRequest });
    }
  }

  private updateConnection(status: ConnectionStatus) {
    this.connection = status;
    for (const listener of this.connectionListeners) listener(status);
  }

  onConnectionStatus(listener: (status: ConnectionStatus) => void) {
    this.connectionListeners.add(listener);
    listener(this.connection);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  connect() {
    if (!this._playerId || !this._authToken) {
      throw new Error('No credentials provided.');
    }

    if (!this.socket) {
      this.cosmeticUnsubscribe = onCosmetics(() => {
        if (this._authenticated)
          this.socket?.emit('updateCosmetics', sanitizeCosmetics(cosmetics()));
      });
      window.addEventListener('blur', this.onInactive);
      window.addEventListener('focus', this.onFocus);
      window.addEventListener('pageshow', this.onPageShow);
      document.addEventListener('visibilitychange', this.onVisibility);
      console.log('------ Creating new connection --------');
      this.socket = io(this.url, {
        parser,
        reconnectionDelayMax: 30000,
        autoConnect: false,
      });
      this.socket.on('connect', this._onConnect);
      this.socket.on('friendlyRoom', this._internalListeners.friendlyRoom);
      this.socket.on('friendlyRoomLeft', this._internalListeners.friendlyRoomLeft);
      this.socket.on('friendlyRoomFailed', this._internalListeners.friendlyRoomFailed);
      this.socket.on('latencyProbe', this._internalListeners.latencyProbe);
      this.socket.on('connectionQuality', this._internalListeners.connectionQuality);
      this.socket.on('matchAutomation', this._internalListeners.matchAutomation);
      this.socket.on('playerCosmetics', this._internalListeners.playerCosmetics);
      this.socket.on('playerSticker', this._internalListeners.playerSticker);
      this.socket.on('gameSnapshot', this._internalListeners.gameSnapshot);
      this.socket.on('matchEnded', this._internalListeners.matchEnded);

      this.socket.on('clientAuthResult', this._internalListeners.clientAuthResult);
      this.socket.on('lobbyChatMessage', this._internalListeners.lobbyChatMessage);
      this.socket.on('lobbyChatModeration', this._internalListeners.lobbyChatModeration);
      this.socket.on('lobbyOnlinePlayers', this._internalListeners.lobbyOnlinePlayers);
      this.socket.on('lobbyPlayerMuteChanged', this._internalListeners.lobbyPlayerMuteChanged);
      this.socket.on('lobbyModerationFailed', this._internalListeners.lobbyModerationFailed);
      this.socket.on('lobbyExited', this._internalListeners.lobbyExited);
      this.socket.on('tournamentLobby', this._internalListeners.tournamentLobby);
      this.socket.on('lobbyEntered', this._internalListeners.lobbyEntered);

      this.socket.on('chatLobbyFailed', this._internalListeners.chatLobbyFailed);
      this.socket.on('enterLobbyFailed', this._internalListeners.enterLobbyFailed);
      this.socket.on('exitLobbyFailed', this._internalListeners.exitLobbyFailed);

      this.socket.on('matchReady', this._internalListeners.matchReady);
      this.socket.on('matchmakingFailed', this._internalListeners.matchmakingFailed);
      this.socket.on('matchmakingRequested', this._internalListeners.matchmakingRequested);
      this.socket.on('matchmakingCancelled', this._internalListeners.matchmakingCancelled);

      this.socket.on('deadWallReady', this._internalListeners.deadWallReady);
      this.socket.on('handReady', this._internalListeners.handReady);
      this.socket.on('playersReady', this._internalListeners.playersReady);

      this.socket.on('ronDeclared', this._internalListeners.ronDeclared);
      this.socket.on('tsumoDeclared', this._internalListeners.tsumoDeclared);
      this.socket.on('drawDeclared', this._internalListeners.drawDeclared);
      this.socket.on('abortDeclared', this._internalListeners.abortDeclared);
      this.socket.on('endOfRoundConfirmation', this._internalListeners.endOfRoundConfirmation);
      this.socket.on('finalDataReady', this._internalListeners.finalDataReady);
      this.socket.on('tableState', this._internalListeners.tableState);

      this.socket.on('ankanDeclared', this._internalListeners.ankanDeclared);
      this.socket.on('meldDeclared', this._internalListeners.meldDeclared);
      this.socket.on('shominkanDeclared', this._internalListeners.shominkanDeclared);
      this.socket.on('tileTaken', this._internalListeners.tileTaken);
      this.socket.on('tileDiscarded', this._internalListeners.tileDiscarded);
      this.socket.on('tileTakenByOther', this._internalListeners.tileTakenByOther);

      this.socket.on('disconnect', this._onDisconnect);
      this.socket.connect();
    }
  }

  disconnect() {
    this.leaveFriendlyRoom(
      this.requestedFriendly === 'create' ? undefined : this.requestedFriendly
    );
    this.cosmeticUnsubscribe?.();
    this.cosmeticUnsubscribe = undefined;
    window.removeEventListener('blur', this.onInactive);
    window.removeEventListener('focus', this.onFocus);
    window.removeEventListener('pageshow', this.onPageShow);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.matchId = undefined;
    this.completed = false;
    this.recovering = false;
    this.recoveryRequest = undefined;
    this.inactive = false;
    this._authenticated = false;
    this.updateConnection({ ...this.connection, connected: false, resynchronizing: false });
    if (this.socket) {
      this.socket.off('connect', this._onConnect);
      this.socket.off('latencyProbe', this._internalListeners.latencyProbe);
      this.socket.off('connectionQuality', this._internalListeners.connectionQuality);
      this.socket.off('matchAutomation', this._internalListeners.matchAutomation);
      this.socket.off('playerCosmetics', this._internalListeners.playerCosmetics);
      this.socket.off('playerSticker', this._internalListeners.playerSticker);
      this.socket.off('gameSnapshot', this._internalListeners.gameSnapshot);
      this.socket.off('matchEnded', this._internalListeners.matchEnded);
      this.socket.off('disconnect', this._onDisconnect);
      this.socket.off('clientAuthResult', this._internalListeners.clientAuthResult);
      this.socket.off('lobbyChatMessage', this._internalListeners.lobbyChatMessage);
      this.socket.off('lobbyChatModeration', this._internalListeners.lobbyChatModeration);
      this.socket.off('lobbyOnlinePlayers', this._internalListeners.lobbyOnlinePlayers);
      this.socket.off('lobbyPlayerMuteChanged', this._internalListeners.lobbyPlayerMuteChanged);
      this.socket.off('lobbyModerationFailed', this._internalListeners.lobbyModerationFailed);
      this.socket.off('lobbyExited', this._internalListeners.lobbyExited);
      this.socket.off('tournamentLobby', this._internalListeners.tournamentLobby);
      this.socket.off('lobbyEntered', this._internalListeners.lobbyEntered);

      this.socket.off('chatLobbyFailed', this._internalListeners.chatLobbyFailed);
      this.socket.off('enterLobbyFailed', this._internalListeners.enterLobbyFailed);
      this.socket.off('exitLobbyFailed', this._internalListeners.exitLobbyFailed);

      this.socket.off('matchReady', this._internalListeners.matchReady);
      this.socket.off('matchmakingFailed', this._internalListeners.matchmakingFailed);
      this.socket.off('matchmakingCancelled', this._internalListeners.matchmakingCancelled);
      this.socket.off('matchmakingRequested', this._internalListeners.matchmakingRequested);

      this.socket.off('deadWallReady', this._internalListeners.deadWallReady);
      this.socket.off('handReady', this._internalListeners.handReady);
      this.socket.off('playersReady', this._internalListeners.playersReady);

      this.socket.off('endOfRoundConfirmation', this._internalListeners.endOfRoundConfirmation);
      this.socket.off('finalDataReady', this._internalListeners.finalDataReady);
      this.socket.off('tableState', this._internalListeners.tableState);

      this.socket.off('ankanDeclared', this._internalListeners.ankanDeclared);
      this.socket.off('meldDeclared', this._internalListeners.meldDeclared);
      this.socket.off('shominkanDeclared', this._internalListeners.shominkanDeclared);
      this.socket.off('tileTaken', this._internalListeners.tileTaken);
      this.socket.off('tileDiscarded', this._internalListeners.tileDiscarded);
      this.socket.off('tileTakenByOther', this._internalListeners.tileTakenByOther);
      this.socket.close();
      this.socket = null;
    }
  }

  on<T extends keyof ClientSideServerToClientListeners>(
    event: T,
    listener: ClientSideServerToClientListeners[T]
  ) {
    this._listeners[event].add(listener);
  }

  off<T extends keyof ClientSideServerToClientListeners>(
    event: T,
    listener: ClientSideServerToClientListeners[T]
  ) {
    this._listeners[event].delete(listener);
  }

  enterLobby(lobby: number) {
    this._requestedLobby = lobby;
    if (this._authenticated) {
      this.socket?.emit('enterLobby', { lobby });
    }
  }

  lobbyChat(lobby: number, message: string) {
    this.socket?.emit('lobbyChatMessage', {
      lobby,
      message,
    });
  }

  lobbyOnlinePlayers(lobby: number) {
    this.socket?.emit('getLobbyOnlinePlayers', { lobby });
  }
  setLobbyChatMute(lobby: number, personId: number, muted: boolean) {
    this.socket?.emit('setLobbyChatMute', { lobby, personId, muted });
  }

  tournamentReady(lobby: number, seatingId: string) {
    this.socket?.emit('tournamentReady', { lobby, seatingId });
  }
  tournamentUnready(lobby: number, seatingId: string) {
    this.socket?.emit('tournamentUnready', { lobby, seatingId });
  }

  requestMatchmaking(lobby: number, withAi?: boolean, challengeId?: string) {
    this.socket?.emit('requestMatchmaking', {
      lobby,
      ...(withAi ? { withAi: true } : {}),
      ...(challengeId ? { challengeId } : {}),
    });
  }
  leaveCharacterChallenge() {
    this.socket?.emit('leaveCharacterChallenge');
  }
  leaveAiMatch(matchId: string) {
    this.socket?.emit('leaveAiMatch', { matchId });
  }

  readyToPlay() {
    this.socket?.emit('readyToPlay');
  }

  decisionPresented(requestId: number) {
    this.socket?.emit('decisionPresented', { requestId });
  }

  expireDecision(requestId: number) {
    const action = this._lastAction;
    if (!action || !('requestId' in action) || action.requestId !== requestId || !this._playerId)
      return;
    if (action.type === 'egress_endOfRoundConfirmation') this.confirm();
    else if (action.type === 'egress_tileTaken') this.discard(action.status.takenTile, false);
    else if (action.type === 'meldDeclared') {
      const legal = action.discardableTiles;
      if (!legal?.length) return;
      this.discard(Math.max(...legal), false);
    } else this.pass();
    this._lastAction = undefined;
  }

  confirm() {
    if (this._lastAction?.type === 'egress_endOfRoundConfirmation' && this._playerId) {
      this.socket?.emit('confirm', {
        player: this._playerId,
        inResponseTo: responseReference(this._lastAction),
      });
    }
  }

  cancelMatchmaking(lobby: number) {
    this.socket?.emit('cancelMatchmaking', { lobby });
  }

  discard(tileIndex: number, riichi?: boolean) {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('discardTile', {
      player: this._playerId,
      tile: tileIndex,
      riichi: riichi ?? false,
      inResponseTo: responseReference(this._lastAction),
    });
  }

  pass() {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('pass', {
      player: this._playerId,
      inResponseTo: responseReference(this._lastAction),
    });
  }

  ron() {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('declareRon', {
      player: this._playerId,
      inResponseTo: responseReference(this._lastAction),
    });
  }

  tsumo() {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('declareTsumo', {
      player: this._playerId,
      inResponseTo: responseReference(this._lastAction),
    });
  }

  abort() {
    if (this._lastAction?.type !== 'egress_tileTaken' || !this._playerId) return;
    if (!this._lastAction.status.canAbort) return;

    this.socket?.emit('declareKyushukyuhai', {
      player: this._playerId,
      inResponseTo: responseReference(this._lastAction),
    });
  }

  chi(tileIds: number[], takenId: number, takenFrom: number) {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('declareMeld', {
      player: this._playerId,
      meld: {
        type: 'chi',
        tileIds,
        takenId,
        takenFrom,
      },
      inResponseTo: responseReference(this._lastAction),
    });
  }

  pon(tileIds: number[], takenId: number, takenFrom: number) {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('declareMeld', {
      player: this._playerId,
      meld: {
        type: 'pon',
        tileIds,
        takenId,
        takenFrom,
      },
      inResponseTo: responseReference(this._lastAction),
    });
  }

  daiminkan(tileIds: number[], takenId: number, takenFrom: number) {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('declareMeld', {
      player: this._playerId,
      meld: {
        type: 'daiminkan',
        tileIds,
        takenId,
        takenFrom,
      },
      inResponseTo: responseReference(this._lastAction),
    });
  }

  ankan(tileIds: number[]) {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('declareMeld', {
      player: this._playerId,
      meld: {
        type: 'ankan',
        tileIds,
      },
      inResponseTo: responseReference(this._lastAction),
    });
  }

  shominkan(tileIds: number[], takenId: number, takenFrom: number, upgradeTileId: number) {
    if (!this._lastAction || !this._playerId) {
      return;
    }

    this.socket?.emit('declareMeld', {
      player: this._playerId,
      meld: {
        type: 'shominkan',
        tileIds,
        takenId,
        takenFrom,
        upgradeTileId,
      },
      inResponseTo: responseReference(this._lastAction),
    });
  }
}
