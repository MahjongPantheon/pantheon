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

import type { PlayerProfile } from '../../types';

const INGRESS_ANKAN_DECLARED = 'INGRESS_ANKAN_DECLARED';
const INGRESS_CHAT_LOBBY_FAILED = 'INGRESS_CHAT_LOBBY_FAILED';
const INGRESS_CLIENT_AUTH_RESULT = 'INGRESS_CLIENT_AUTH_RESULT';
const INGRESS_DEAD_WALL_READY = 'INGRESS_DEAD_WALL_READY';
const INGRESS_END_OF_ROUND_CONFIRMATION = 'INGRESS_END_OF_ROUND_CONFIRMATION';
const INGRESS_ENTER_LOBBY_FAILED = 'INGRESS_ENTER_LOBBY_FAILED';
const INGRESS_EXIT_LOBBY_FAILED = 'INGRESS_EXIT_LOBBY_FAILED';
const INGRESS_FINAL_DATA_READY = 'INGRESS_FINAL_DATA_READY';
const INGRESS_HAND_READY = 'INGRESS_HAND_READY';
const INGRESS_LOBBY_CHANGE_STATS = 'INGRESS_LOBBY_CHANGE_STATS';
const INGRESS_LOBBY_CHAT_MESSAGE = 'INGRESS_LOBBY_CHAT_MESSAGE';
const INGRESS_LOBBY_ENTERED = 'INGRESS_LOBBY_ENTERED';
const INGRESS_LOBBY_EXITED = 'INGRESS_LOBBY_EXITED';
const INGRESS_MATCH_READY = 'INGRESS_MATCH_READY';
const INGRESS_MATCHMAKING_FAILED = 'INGRESS_MATCHMAKING_FAILED';
const INGRESS_MATCHMAKING_REQUESTED = 'INGRESS_MATCHMAKING_REQUESTED';
const INGRESS_MATCHMAKING_CANCELLED = 'INGRESS_MATCHMAKING_CANCELLED';
const INGRESS_MELD_DECLARED = 'INGRESS_MELD_DECLARED';
const INGRESS_PLAYERS_READY = 'INGRESS_PLAYERS_READY';
const INGRESS_SHOMINKAN_DECLARED = 'INGRESS_SHOMINKAN_DECLARED';
const INGRESS_TABLE_STATE = 'INGRESS_TABLE_STATE';
const INGRESS_TILE_DISCARDED = 'INGRESS_TILE_DISCARDED';
const INGRESS_TILE_TAKEN = 'INGRESS_TILE_TAKEN';
const INGRESS_TILE_TAKEN_BY_OTHER = 'INGRESS_TILE_TAKEN_BY_OTHER';
const INGRESS_RON_DECLARED = 'INGRESS_RON_DECLARED';
const INGRESS_TSUMO_DECLARED = 'INGRESS_TSUMO_DECLARED';
const INGRESS_ABORT_DECLARED = 'INGRESS_ABORT_DECLARED';
const INGRESS_DRAW_DECLARED = 'INGRESS_DRAW_DECLARED';

const EGRESS_ENTER_LOBBY = 'EGRESS_ENTER_LOBBY';
const EGRESS_REQUEST_MATCHMAKING = 'EGRESS_REQUEST_MATCHMAKING';
const EGRESS_CANCEL_MATCHMAKING = 'EGRESS_CANCEL_MATCHMAKING';
const EGRESS_DISCARD_TILE = 'EGRESS_DISCARD_TILE';
const EGRESS_PASS = 'EGRESS_PASS';
const EGRESS_CONFIRM = 'EGRESS_CONFIRM';
const EGRESS_DECLARE_RON = 'EGRESS_DECLARE_RON';
const EGRESS_DECLARE_TSUMO = 'EGRESS_DECLARE_TSUMO';
const EGRESS_DECLARE_CHI = 'EGRESS_DECLARE_CHI';
const EGRESS_DECLARE_PON = 'EGRESS_DECLARE_PON';
const EGRESS_DECLARE_ABORT = 'EGRESS_DECLARE_ABORT';
const EGRESS_DECLARE_ANKAN = 'EGRESS_DECLARE_ANKAN';
const EGRESS_DECLARE_DAIMINKAN = 'EGRESS_DECLARE_DAIMINKAN';
const EGRESS_DECLARE_SHOMINKAN = 'EGRESS_DECLARE_SHOMINKAN';
const EGRESS_LOBBY_CHAT = 'EGRESS_LOBBY_CHAT';

const CLEAR_USER_ACTIONS = 'CLEAR_USER_ACTIONS';
const SETUP_LISTENERS = 'SETUP_LISTENERS';
const SHOW_PON_VARIANTS = 'SHOW_PON_VARIANTS';
const SHOW_CHI_VARIANTS = 'SHOW_CHI_VARIANTS';
const TOGGLE_RIICHI = 'TOGGLE_RIICHI';
const UPDATE_ACTING_PLAYERS = 'UPDATE_ACTING_PLAYERS';
const UPDATE_PLAYER_CACHE = 'UPDATE_PLAYER_CACHE';
const SET_CREDENTIALS = 'SET_CREDENTIALS';
const CONNECT = 'CONNECT';

type ActionIngressAnkanDeclared = {
  type: typeof INGRESS_ANKAN_DECLARED;
  payload: ServerSideServerToClientPayloads['ankanDeclared'];
};
type ActionIngressChatLobbyFailed = {
  type: typeof INGRESS_CHAT_LOBBY_FAILED;
  payload: ServerSideServerToClientPayloads['chatLobbyFailed'];
};
type ActionIngressClientAuthResult = {
  type: typeof INGRESS_CLIENT_AUTH_RESULT;
  payload: ServerSideServerToClientPayloads['clientAuthResult'];
};
type ActionIngressDeadWallReady = {
  type: typeof INGRESS_DEAD_WALL_READY;
  payload: ServerSideServerToClientPayloads['deadWallReady'];
};
type ActionIngressEndOfRoundConfirmation = {
  type: typeof INGRESS_END_OF_ROUND_CONFIRMATION;
  payload: ServerSideServerToClientPayloads['endOfRoundConfirmation'];
};
type ActionIngressEnterLobbyFailed = {
  type: typeof INGRESS_ENTER_LOBBY_FAILED;
  payload: ServerSideServerToClientPayloads['enterLobbyFailed'];
};
type ActionIngressExitLobbyFailed = {
  type: typeof INGRESS_EXIT_LOBBY_FAILED;
  payload: ServerSideServerToClientPayloads['exitLobbyFailed'];
};
type ActionIngressFinalDataReady = {
  type: typeof INGRESS_FINAL_DATA_READY;
  payload: ServerSideServerToClientPayloads['finalDataReady'];
};
type ActionIngressHandReady = {
  type: typeof INGRESS_HAND_READY;
  payload: ServerSideServerToClientPayloads['handReady'];
};
type ActionIngressLobbyChangeStats = {
  type: typeof INGRESS_LOBBY_CHANGE_STATS;
  payload: ServerSideServerToClientPayloads['lobbyChangeStats'];
};
type ActionIngressLobbyChatMessage = {
  type: typeof INGRESS_LOBBY_CHAT_MESSAGE;
  payload: ServerSideServerToClientPayloads['lobbyChatMessage'];
};
type ActionIngressLobbyEntered = {
  type: typeof INGRESS_LOBBY_ENTERED;
  payload: ServerSideServerToClientPayloads['lobbyEntered'];
};
type ActionIngressLobbyExited = {
  type: typeof INGRESS_LOBBY_EXITED;
  payload: ServerSideServerToClientPayloads['lobbyExited'];
};
type ActionIngressMatchReady = {
  type: typeof INGRESS_MATCH_READY;
  payload: ServerSideServerToClientPayloads['matchReady'];
};
type ActionIngressMatchmakingFailed = {
  type: typeof INGRESS_MATCHMAKING_FAILED;
  payload: ServerSideServerToClientPayloads['matchmakingFailed'];
};
type ActionIngressMatchmakingRequested = {
  type: typeof INGRESS_MATCHMAKING_REQUESTED;
  payload: ServerSideServerToClientPayloads['matchmakingRequested'];
};
type ActionIngressMatchmakingCancelled = {
  type: typeof INGRESS_MATCHMAKING_CANCELLED;
  payload: ServerSideServerToClientPayloads['matchmakingCancelled'];
};
type ActionIngressMeldDeclared = {
  type: typeof INGRESS_MELD_DECLARED;
  payload: ServerSideServerToClientPayloads['meldDeclared'];
};
type ActionIngressPlayersReady = {
  type: typeof INGRESS_PLAYERS_READY;
  payload: ServerSideServerToClientPayloads['playersReady'];
};
type ActionIngressShominkanDeclared = {
  type: typeof INGRESS_SHOMINKAN_DECLARED;
  payload: ServerSideServerToClientPayloads['shominkanDeclared'];
};
type ActionIngressTableState = {
  type: typeof INGRESS_TABLE_STATE;
  payload: ServerSideServerToClientPayloads['tableState'];
};
type ActionIngressTileDiscarded = {
  type: typeof INGRESS_TILE_DISCARDED;
  payload: ServerSideServerToClientPayloads['tileDiscarded'];
};
type ActionIngressTileTaken = {
  type: typeof INGRESS_TILE_TAKEN;
  payload: ServerSideServerToClientPayloads['tileTaken'];
};
type ActionIngressTileTakenByOther = {
  type: typeof INGRESS_TILE_TAKEN_BY_OTHER;
  payload: ServerSideServerToClientPayloads['tileTakenByOther'];
};
type ActionEgressEnterLobby = {
  type: typeof EGRESS_ENTER_LOBBY;
  payload: ClientSideClientToServerPayloads['enterLobby'];
};
type ActionEgressRequestMatchmaking = {
  type: typeof EGRESS_REQUEST_MATCHMAKING;
  payload: ClientSideClientToServerPayloads['requestMatchmaking'];
};
type ActionEgressCancelMatchmaking = {
  type: typeof EGRESS_CANCEL_MATCHMAKING;
  payload: ClientSideClientToServerPayloads['cancelMatchmaking'];
};
type ActionEgressDiscardTile = {
  type: typeof EGRESS_DISCARD_TILE;
  payload: Pick<ClientSideClientToServerPayloads['discardTile'], 'tile'>;
};
type ActionEgressPass = {
  type: typeof EGRESS_PASS;
};
type ActionEgressDeclareRon = {
  type: typeof EGRESS_DECLARE_RON;
};
type ActionEgressDeclareTsumo = {
  type: typeof EGRESS_DECLARE_TSUMO;
};
type ActionEgressDeclareChi = {
  type: typeof EGRESS_DECLARE_CHI;
  payload: { meld: MeldChi };
};
type ActionEgressDeclarePon = {
  type: typeof EGRESS_DECLARE_PON;
  payload: { meld: MeldPon };
};
type ActionEgressDeclareAbort = {
  type: typeof EGRESS_DECLARE_ABORT;
};
type ActionEgressDeclareAnkan = {
  type: typeof EGRESS_DECLARE_ANKAN;
  payload: { meld: MeldAnkan };
};
type ActionEgressDeclareDaiminkan = {
  type: typeof EGRESS_DECLARE_DAIMINKAN;
  payload: { meld: MeldDaiminkan };
};
type ActionEgressDeclareShominkan = {
  type: typeof EGRESS_DECLARE_SHOMINKAN;
  payload: { meld: MeldShominkan };
};
type ActionEgressRonDeclared = {
  type: typeof INGRESS_RON_DECLARED;
  payload: { player: number[] };
};
type ActionEgressTsumoDeclared = {
  type: typeof INGRESS_TSUMO_DECLARED;
  payload: { player: number };
};
type ActionEgressDrawDeclared = {
  type: typeof INGRESS_DRAW_DECLARED;
};
type ActionEgressAbortDeclared = {
  type: typeof INGRESS_ABORT_DECLARED;
  payload: { player?: number };
};
type ActionEgressLobbyChat = {
  type: typeof EGRESS_LOBBY_CHAT;
  payload: { lobbyId: number; message: string };
};

type ActionClearUserActions = {
  type: typeof CLEAR_USER_ACTIONS;
};

type ActionSetupListeners = {
  type: typeof SETUP_LISTENERS;
};

type ActionShowPonVariants = {
  type: typeof SHOW_PON_VARIANTS;
};

type ActionShowChiVariants = {
  type: typeof SHOW_CHI_VARIANTS;
};

type ActionToggleRiichi = {
  type: typeof TOGGLE_RIICHI;
};

type ActionUpdateActingPlayers = {
  type: typeof UPDATE_ACTING_PLAYERS;
  payload: {
    actingPlayer?: Array<'self' | 'shimocha' | 'toimen' | 'kamicha'>;
    actingPlayerAction?: Array<'pon' | 'chi' | 'kan' | 'riichi' | 'ron' | 'tsumo' | 'draw'>;
  };
};

type ActionUpdatePlayerCache = {
  type: typeof UPDATE_PLAYER_CACHE;
  payload: PlayerProfile;
};

type ActionSetCredentials = {
  type: typeof SET_CREDENTIALS;
  payload: {
    playerId: number;
    authToken: string;
  };
};

type ActionConnect = {
  type: typeof CONNECT;
};

export type AppActionTypes =
  | {
      type: 'INGRESS_LOBBY_CHAT_MODERATION';
      payload: ServerSideServerToClientPayloads['lobbyChatModeration'];
    }
  | {
      type: 'INGRESS_LOBBY_PLAYERS';
      payload: ServerSideServerToClientPayloads['lobbyOnlinePlayers'];
    }
  | {
      type: 'INGRESS_LOBBY_PLAYER_MUTE';
      payload: ServerSideServerToClientPayloads['lobbyPlayerMuteChanged'];
    }
  | {
      type: 'INGRESS_LOBBY_MODERATION_FAILED';
      payload: ServerSideServerToClientPayloads['lobbyModerationFailed'];
    }
  | { type: 'EGRESS_LOBBY_PLAYERS'; payload: { lobby: number } }
  | { type: 'EGRESS_LOBBY_MUTE'; payload: ClientSideClientToServerPayloads['setLobbyChatMute'] }
  | { type: 'DISCONNECT' }
  | { type: 'EGRESS_FRIENDLY_ROOM'; payload: { roomId?: string } }
  | { type: 'EGRESS_FRIENDLY_READY'; payload: { roomId: string; ready: boolean } }
  | { type: 'EGRESS_FRIENDLY_START'; payload: { roomId: string } }
  | { type: 'EGRESS_FRIENDLY_BOT'; payload: ClientSideClientToServerPayloads['setFriendlyBot'] }
  | { type: 'EGRESS_FRIENDLY_LEAVE' }
  | { type: 'INGRESS_FRIENDLY_ROOM'; payload: ServerSideServerToClientPayloads['friendlyRoom'] }
  | {
      type: 'INGRESS_FRIENDLY_FAILED';
      payload: ServerSideServerToClientPayloads['friendlyRoomFailed'];
    }
  | { type: 'INGRESS_FRIENDLY_LEFT' }
  | {
      type: 'INGRESS_TOURNAMENT_LOBBY';
      payload: ServerSideServerToClientPayloads['tournamentLobby'];
    }
  | { type: 'EGRESS_TOURNAMENT_READY'; payload: { lobby: number; seatingId: string } }
  | { type: 'EGRESS_TOURNAMENT_UNREADY'; payload: { lobby: number; seatingId: string } }
  | { type: 'REPLAY_STATE'; payload: import('../../types').IClientState }
  | {
      type: 'EGRESS_DECISION_PRESENTED' | 'EGRESS_DECISION_TIMEOUT';
      payload: { requestId: number };
    }
  | { type: 'EGRESS_SEND_STICKER'; payload: { stickerId: string } }
  | { type: 'INGRESS_PLAYER_STICKER'; payload: ServerSideServerToClientPayloads['playerSticker'] }
  | { type: 'DISMISS_SESSION_RESULTS' }
  | { type: 'EGRESS_READY_TO_PLAY' }
  | { type: 'EGRESS_LEAVE_CHALLENGE' }
  | { type: 'EGRESS_LEAVE_AI' }
  | { type: 'INGRESS_AUTOMATION'; payload: ServerSideServerToClientPayloads['matchAutomation'] }
  | { type: 'TOGGLE_AUTOMATION'; payload: keyof import('../util/automation').AutomationOptions }
  | { type: 'DECLINE_MELDS' }
  | { type: 'SET_CONNECTION_STATUS'; payload: import('../../types').ConnectionStatus }
  | {
      type: 'INGRESS_PLAYER_COSMETICS';
      payload: ServerSideServerToClientPayloads['playerCosmetics'];
    }
  | { type: 'INGRESS_GAME_SNAPSHOT'; payload: ServerSideServerToClientPayloads['gameSnapshot'] }
  | { type: 'INGRESS_MATCH_ENDED'; payload: ServerSideServerToClientPayloads['matchEnded'] }
  | { type: typeof EGRESS_CONFIRM }
  | ActionIngressAnkanDeclared
  | ActionIngressChatLobbyFailed
  | ActionIngressClientAuthResult
  | ActionIngressDeadWallReady
  | ActionIngressEndOfRoundConfirmation
  | ActionIngressEnterLobbyFailed
  | ActionIngressExitLobbyFailed
  | ActionIngressFinalDataReady
  | ActionIngressHandReady
  | ActionIngressLobbyChangeStats
  | ActionIngressLobbyChatMessage
  | ActionIngressLobbyEntered
  | ActionIngressLobbyExited
  | ActionIngressMatchReady
  | ActionIngressMatchmakingFailed
  | ActionIngressMatchmakingRequested
  | ActionIngressMatchmakingCancelled
  | ActionIngressMeldDeclared
  | ActionIngressPlayersReady
  | ActionIngressShominkanDeclared
  | ActionIngressTableState
  | ActionIngressTileDiscarded
  | ActionIngressTileTaken
  | ActionIngressTileTakenByOther
  | ActionEgressEnterLobby
  | ActionEgressRequestMatchmaking
  | ActionEgressCancelMatchmaking
  | ActionEgressDiscardTile
  | ActionEgressPass
  | ActionEgressDeclareRon
  | ActionEgressDeclareTsumo
  | ActionEgressDeclareChi
  | ActionEgressDeclarePon
  | ActionEgressDeclareAbort
  | ActionEgressDeclareAnkan
  | ActionEgressDeclareDaiminkan
  | ActionEgressDeclareShominkan
  | ActionEgressRonDeclared
  | ActionEgressTsumoDeclared
  | ActionEgressDrawDeclared
  | ActionEgressAbortDeclared
  | ActionEgressLobbyChat
  | ActionClearUserActions
  | ActionSetupListeners
  | ActionShowPonVariants
  | ActionShowChiVariants
  | ActionToggleRiichi
  | ActionUpdateActingPlayers
  | { type: 'PLAYER_PROFILES_READY' | 'PLAYER_PROFILES_PENDING'; payload: string }
  | ActionUpdatePlayerCache
  | ActionSetCredentials
  | ActionConnect;
