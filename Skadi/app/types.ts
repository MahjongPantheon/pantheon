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

import type { AutomationOptions } from './backend/util/automation';
import { CharacterType } from './gui/overlay/characters/CharacterType';
import { PersonEx } from 'tsclients/proto/atoms.pb';
import type { OnlineRating } from 'tsclients/proto/frey.pb';
import type { ReplayGame, ReplayFrame } from '../../Common/replay/model';
export type PlayerProfile = PersonEx & { onlineRating?: OnlineRating; characterId?: string };

export type TileValue = number;
export type TileId = number;
export const emptyTile = -1;
export const enum meldType {
  Chi = 'chi',
  Pon = 'pon',
  Ankan = 'ankan',
  Daiminkan = 'daiminkan',
  Shominkan = 'shominkan',
}
export type ActorSide = 'kamicha' | 'toimen' | 'shimocha' | undefined;
export type ConnectionStatus = {
  connected: boolean;
  resynchronizing?: boolean;
  presentationEpoch?: number;
  rttMs?: number;
  serverOffsetMs?: number;
  measuredAt?: number;
};

export type IClientState = {
  friendlyRoom?: import('../../Common/friendlyMatch').FriendlyRoom;
  friendlyPending?: boolean;
  friendlyFailure?: import('../../Common/friendlyMatch').FriendlyRoomFailure['reason'];
  characterChallenge?: CharacterChallengeMatch;
  stickers?: import('../../Common/stickers').PlayerSticker[];
  stickerAccess?: import('../../Common/stickers').StickerAccess;
  cosmetics?: Record<number, PlayerCosmetics>;
  replay?: {
    watching?: boolean;
    game: ReplayGame;
    round: number;
    cursor: number;
    seat: number;
    showAll: boolean;
    playing: boolean;
    wallOpen: boolean;
    roundsOpen: boolean;
    phase: 'table' | 'roundResults' | 'sessionResults';
    page: number;
    epoch: number;
    revision: number;
    frame: ReplayFrame;
  };
  tournamentLobby?: import('../../Common/pantheonTournament').TournamentLobby;
  lobbyChatModeration?: import('../../Common/lobbyModeration').LobbyChatModeration;
  lobbyOnlinePlayers?: import('../../Common/lobbyModeration').LobbyOnlinePlayers;
  lobbyPlayersLoading?: boolean;
  lobbyMutePending?: number;
  lobbyModerationError?: string;
  tournamentReadyPending?: boolean;
  tournamentReadyRequested?: boolean;
  currentBotPlayers?: number[];
  forcedAutomaticPlay?: boolean;
  automation?: AutomationOptions;
  connection?: ConnectionStatus;
  timing?: GameTimingState;
  timingReceivedAt?: number;
  playersDataCache: Record<number, PlayerProfile>;
  playerProfilesLoading?: string;
  auth?: {
    playerId: number;
    token: string;
  };
  authError?: string;
  isWaitingForMatch?: boolean;
  lobby?: {
    rules?: import('../../Common/lobbyRules').LobbyRules;
    current: number;
    usersOnline: number;
    usersWaiting: number;
  };
  lobbyEnterError?: string;
  popupErrorRevisions?: Record<string, number>;
  lobbyExitError?: string;
  lobbyChatMessages?: Array<{ from: number; message: string; title?: string }>;
  lobbyChatError?: string;

  currentMatchId?: string;
  isAiMatch?: boolean;
  canCancelMatch?: boolean;
  matchmakingError?: string;
  listenersAlreadySetUp?: boolean;

  currentGame: {
    sessionResult?: SessionResult;
    greeting?: { readyPlayers: number[] };
    scores: Record<number, number>;
    playersData: Record<number, { title: string; character: CharacterType }>;

    roundConfirmationScreen?: {
      deadWall?: ActionEgressEndOfRoundConfirmation['deadWall'];
      sessionEnded?: boolean;
      revealedHands?: Record<number, RoundHandReveal>;
      indicators: number[];
      status: Ron | Tsumo | Draw | AbortiveDraw;
      settlement: RoundScoreSettlement;
      confirmed?: boolean;
    };
    actingPlayer?: Array<'self' | 'shimocha' | 'toimen' | 'kamicha'>;
    actingPlayerAction?: Array<'pon' | 'chi' | 'kan' | 'riichi' | 'ron' | 'tsumo' | 'draw'>;
  };

  currentRound: import('../../Common/gameAssistance').GameAssistance & {
    canDiscard?: boolean;
    discardableTiles?: number[];
    discardWaits?: DiscardWaits;
    isFuriten?: boolean;
    redDora?: boolean;
    lastRound?: number;
    tableState: {
      diceValue: number;
      currentRound: number;
      honbaCount: number;
      riichiOnTable: number;
      players: number[];
      currentTurn: number;
    };
    riichiOnTile: [number | undefined, number | undefined, number | undefined, number | undefined];
    riichi: [boolean, boolean, boolean, boolean];
    wallLengths: [number, number];
    tilesRemaining?: number;
    doraIndicators: TileId[];
    handsLengths: [number, number, number, number];
    hand: TileId[];
    drawnTile?: { player: number; tile: TileId };
    melds: [Meld[], Meld[], Meld[], Meld[]];
    playerIndex: number;
    discards: [TileId[], TileId[], TileId[], TileId[]];
    lastDiscard?: TileId;
    lastDiscardFrom?: number;
    lastDiscardTsumogiri?: boolean;
    chiVariantsShown?: boolean;
    ponVariantsShown?: boolean;
    riichiDeclaration?: boolean;
    actions: {
      // undefined or array of possibly declared tile sets
      canDoChi?: number[][];
      // undefined or array of possibly declared tile sets
      canDoPon?: number[][];
      // undefined or array of possibly declared tile sets
      canDoAnkan?: boolean | number[][];
      // undefined or [ [ponTileIds, upgradeTileId], ... ]
      canDoShominkan?: Array<[number[], number]>;
      canDoDaiminkan: boolean;
      // undefined or { tile1: array_of_waits, ... }
      canDoRiichi?: Record<number, number[]>;
      canDoRon: boolean;
      canDoTsumo: boolean;
      canDoAbort: boolean;
    };
  };
};
