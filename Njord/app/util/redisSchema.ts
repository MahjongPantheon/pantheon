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

export const tournamentChanges = () => 'njord:tournaments:changed';

// Queues:
export const aiGameInfo = (gameId: string) => `njord:ai_game:${gameId}`;
export const aiGameIngress = (gameId: string) => `njord:channel_ingress:ai_game:${gameId}`;
export const aiGameEgress = (gameId: string) => `njord:channel_egress:ai_game:${gameId}`;
export type LiveMatchInfo = {
  ownerToken?: string;
  friendly?: boolean;
  poolBots?: import('../players/botPool').PoolBot[];
  characterChallenge?: CharacterChallengeMatch;
  human?: number;
  lobbyId: number;
  players: number[];
  botPlayers?: number[];
  tournament?: boolean;
  tableIndex?: number;
};
export type LiveMatchCommand =
  | { type: 'automation'; player: number; key: keyof MatchAutomation; enabled: boolean }
  | { type: 'leaveChallenge'; player: number }
  | { type: 'leaveAi'; player: number }
  | { type: 'sticker'; player: number; stickerId: string }
  | {
      type: 'connected' | 'ready' | 'disconnected';
      player: number;
      connectionId: string;
      syncId?: string;
      initialDrawDiscard?: boolean;
      initialKeepWin?: boolean;
      cosmetics?: PlayerCosmetics;
    }
  | { type: 'cosmetics'; player: number; cosmetics: PlayerCosmetics }
  | { type: 'latency'; player: number; rttMs: number }
  | { type: 'presented'; player: number; requestId: number; receivedAt: number }
  | {
      type: 'reaction';
      player: number;
      reaction: PlayerIngressReaction;
      requestId: number;
      receivedAt?: number;
    };
export type LiveMatchUpdate =
  | { type: 'automation'; player: number; automation: MatchAutomation }
  | { type: 'sticker'; sticker: import('../../../Common/stickers').PlayerSticker }
  | { type: 'cosmetics'; cosmetics: Record<number, PlayerCosmetics> }
  | { type: 'action'; player?: number; action: EgressAction & { requestId?: number } }
  | {
      type: 'snapshot';
      player?: number;
      snapshot: ServerSideServerToClientPayloads['gameSnapshot'];
    }
  | { type: 'ended'; result?: SessionResult };

// Historical AI key names are retained so existing practice matches use the same transport.
export const liveGameInfo = aiGameInfo;
export const liveGameIngress = aiGameIngress;
export const liveGameEgress = aiGameEgress;
export type AiMatchInfo = LiveMatchInfo;
export type AiMatchCommand = LiveMatchCommand;
export type AiMatchUpdate = LiveMatchUpdate;

// Connection events from servers to workers

export const connectionStatusQueue = () => 'njord:queue:connection_status';
// Events coming from servers to workers
export const gameIngressQueue = () => `njord:queue_ingress:games`;
// Events coming from workers to servers
export const gameEgressQueue = (playerId: number) => `njord:queue_egress:games_of:${playerId}`;
// queue targeting mocked workers to replace disconnected player with automated tool
export const mockedConnectionsQueue = (gameId: string) => `njord:mocked_connections:${gameId}`;
// queue for ingress matchmaking requests
export const ingressMatchmakingQueue = () => 'njord:queue_ingress:matchmaking';
// queue for lobby events (enter/exit, chats)
export const lobbyEventsQueue = () => 'njord:queue_ingress:lobby';

// Channels:

// Chat channels
export const lobbyChatChannelEgress = (lobbyId: number) =>
  `njord:channel_egress:lobby_chat:${lobbyId}`;
export const lobbyChatChannelIngress = (lobbyId: number) =>
  `njord:channel_ingress:lobby_chat:${lobbyId}`;
// Lobby events channels
export const lobbyEventsEgress = () => `njord:channel_egress:lobby_events`;
export const lobbyEventsIngress = () => `njord:channel_ingress:lobby_events`;
// Game events channels
export const gameEventsEgress = () => `njord:channel_egress:game_events`;
export const gameEventsIngress = () => `njord:channel_ingress:game_events`;
// Matchmaking events channels
export const matchmakingEventsEgress = () => `njord:channel_egress:matchmaking_events`;
export const matchmakingEventsIngress = () => `njord:channel_ingress:matchmaking_events`;
// Connection status channels
export const connectionStatusEgress = () => `njord:channel_egress:connection_status`;
export const connectionStatusIngress = () => `njord:channel_ingress:connection_status`;

// Shared data:

export const playerInGame = (playerId: number) => `njord:players_in_game:${playerId}`;
export const gameData = (gameId: string) => `njord:data:game:${gameId}`;
export const gameLock = (gameId: string) => `njord:locks:game:${gameId}`;
export const confirmations = (gameId: string, event: string) =>
  `njord:confirmations:${gameId}:${event}`;
export const mockedPlayers = (gameId: string) => `njord:mocked_players:${gameId}`;
export const matchmakingData = (lobbyId: number) => `njord:data:matchmaking:${lobbyId}`;
export const matchmakingLock = (lobbyId: number) => `njord:locks:matchmaking:${lobbyId}`;
export const playerInLobby = () => `njord:players_in_lobby`;
export const lobbyMutedPlayers = (lobbyId: number) => `njord:lobby_muted_players:${lobbyId}`;
export const playerLobbyStatus = (playerId: number) => `njord:player_lobby_status:${playerId}`;

// Types

export type LobbyEventEgressEntered = {
  type: 'egress_lobbyEntered';
  lobbyId: number;
  playerId: number;
};
export type LobbyEventEgressExited = {
  type: 'egress_lobbyExited';
  lobbyId: number;
  playerId: number;
};
export type LobbyEventEgressChat = {
  type: 'egress_lobbyChat';
  lobbyId: number;
  from: number;
  message: string;
  title?: string;
};
export type LobbyEventEgressMatchReady = {
  friendly?: boolean;
  poolBots?: import('../../../Common/botPool').PoolBotProfile[];
  characterChallenge?: CharacterChallengeMatch;
  type: 'egress_lobbyMatchReady';
  lobbyId: number;
  gameId: string;
  players: number[];
  withAi?: boolean;
  botPlayers?: number[];
  tournament?: boolean;
};

export type LobbyEventEgressMatchmakingFailed = {
  type: 'egress_matchmakingFailed';
  playerId: number;
};

export type LobbyEventsEgressType =
  | { type: 'egress_lobbyMuteChanged'; lobbyId: number; playerId: number }
  | { type: 'egress_lobbyChatRejected'; lobbyId: number; playerId: number }
  | {
      type: 'egress_tournamentLobby';
      playerId: number;
      lobbyId: number;
      state: import('../../../Common/pantheonTournament').TournamentLobby;
    }
  | LobbyEventEgressMatchmakingFailed
  | LobbyEventEgressEntered
  | LobbyEventEgressExited
  | LobbyEventEgressChat
  | LobbyEventEgressMatchReady;

export type GameIngressQueueType = {
  gameId: string;
  inResponseTo: EgressActionRequiringResponse;
  action: PlayerIngressReaction;
};

export type ConnectionStatusQueueType = { playerId: number; status: string };

export type IngressMatchmakingQueueType = {
  challengeId?: string;
  playerId: number;
  lobbyId: number;
  action: 'add' | 'remove';
  withAi?: boolean;
};

export type LobbyEventsQueueType = { playerId: number; lobbyId: number; action: LobbyAction };

export type GameEgressQueueType = {
  playerId: number;
  gameId: string;
  action: EgressAction;
};

export type MockedConnectionsQueueType = {
  player: number;
  type: 'disconnected' | 'reconnected';
};
