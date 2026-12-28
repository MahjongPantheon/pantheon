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

type PlayerCosmetics = import('./cosmetics').PlayerCosmetics;
/** Absolute server timestamps with a fixed watchdog and one presentation acknowledgement. */
type DecisionClock = {
  requestId: number;
  kind: 'decision' | 'roundResults';
  startedAt: number;
  presentedAt?: number;
  turnMs: number;
  reserveMs: number;
  expiresAt: number;
};
type GameTimingState = {
  serverNow: number;
  turnMs: number;
  reserveMs: Record<number, number>;
  clocks: Record<number, DecisionClock>;
};

type SessionResult = {
  players: number[];
  scores: Record<number, number>;
  ratingChanges?: SessionRatingChange[];
  replayLink?: string;
  characterChallenge?: { id: string; characterId: string; won: boolean; awardedGems: number };
};
type CharacterChallengeMatch = {
  id: string;
  characterId: string;
  targetPlayer: number;
};
type SessionOnlineRank = 'NOVICE' | 'ROOKIE' | 'ADVANCED' | 'EXPERT' | 'MASTER' | 'GRANDMASTER';
type SessionRatingChange = {
  personId: number;
  before: number;
  after: number;
  rankBefore: SessionOnlineRank;
  rankAfter: SessionOnlineRank;
  place: number;
  coinsBefore?: number | null;
  coinsAfter?: number | null;
};

/** Zero-based wait tile types, scored as Ron with known bonuses only. */
type TileWait = { tileType: number; han: number; yakuman?: number };
type DiscardWaits = Record<number, TileWait[]>;

/** Live sessions need only the ID; full actions remain accepted by the retired generic adapter. */
type SocketResponseReference = { requestId: number } | EgressActionRequiringResponse;

type MatchAutomation = {
  sortHand: boolean;
  win: boolean;
  passMelds: boolean;
  drawDiscard: boolean;
  keepWin?: boolean;
};

type ClientSideClientToServerPayloads = {
  createFriendlyRoom: undefined;
  joinFriendlyRoom: { roomId: string };
  leaveFriendlyRoom: { roomId: string };
  setFriendlyReady: { roomId: string; ready: boolean };
  startFriendlyRoom: { roomId: string };
  setFriendlyBot: import('./friendlyMatch').FriendlyBotChange;
  setAutomation: { key: keyof MatchAutomation; enabled: boolean };
  sendSticker: { stickerId: string };
  updateCosmetics: PlayerCosmetics;
  latencyReply: { id: number; clientReceivedAt: number };
  clientAuth: { personId: number; authToken: string; probe?: boolean; matchId?: string };
  enterLobby: { lobby: number };
  exitLobby: { lobby: number };
  lobbyChatMessage: { lobby: number; message: string };
  getLobbyOnlinePlayers: { lobby: number };
  setLobbyChatMute: { lobby: number; personId: number; muted: boolean };
  requestMatchmaking: { lobby: number; withAi?: boolean; challengeId?: string };
  leaveCharacterChallenge: undefined;
  leaveAiMatch: { matchId: string };
  cancelMatchmaking: { lobby: number };
  tournamentReady: { lobby: number; seatingId: string };
  tournamentUnready: { lobby: number; seatingId: string };
  gameReady: { drawDiscard?: boolean; keepWin?: boolean } | undefined;
  syncGame: { syncId: string; drawDiscard?: boolean; keepWin?: boolean };
  readyToPlay: undefined;
  decisionPresented: { requestId: number };

  // Player reactions in game
  pass: { player: number; inResponseTo: SocketResponseReference };
  confirm: { player: number; inResponseTo: SocketResponseReference };
  discardTile: {
    player: number;
    tile: number;
    riichi: boolean;
    inResponseTo: SocketResponseReference;
  };
  declareMeld: { player: number; meld: Meld; inResponseTo: SocketResponseReference };
  declareRon: { player: number; inResponseTo: SocketResponseReference };
  declareTsumo: { player: number; inResponseTo: SocketResponseReference };
  declareKyushukyuhai: { player: number; inResponseTo: SocketResponseReference };
};

type ServerSideServerToClientPayloads = {
  friendlyRoom: import('./friendlyMatch').FriendlyRoom;
  friendlyRoomLeft: undefined;
  friendlyRoomFailed: import('./friendlyMatch').FriendlyRoomFailure;
  matchAutomation: { matchId: string; automation: MatchAutomation };
  playerSticker: { matchId: string; sticker: import('./stickers').PlayerSticker };
  playerCosmetics: { matchId: string; cosmetics: Record<number, PlayerCosmetics> };
  latencyProbe: { id: number; sentAt: number };
  connectionQuality: { rttMs: number; serverNow: number; clientReceivedAt: number };
  clientAuthResult: { success: boolean; personId?: number; authToken?: string };
  // Lobby related messages
  lobbyEntered: {
    rules?: import('./lobbyRules').LobbyRules;
    lobby: number;
    usersOnline: number;
    usersWaiting: number;
  };
  lobbyExited: {
    lobby: number;
  };
  lobbyChangeStats: {
    lobby: number;
    usersOnline: number;
    usersWaiting: number;
  };
  lobbyChatMessage: { lobby: number; from: number; message: string; title?: string };
  lobbyChatModeration: import('./lobbyModeration').LobbyChatModeration;
  lobbyOnlinePlayers: import('./lobbyModeration').LobbyOnlinePlayers;
  lobbyPlayerMuteChanged: import('./lobbyModeration').LobbyMuteChange;
  lobbyModerationFailed: import('./lobbyModeration').LobbyModerationFailure;
  tournamentLobby: import('./pantheonTournament').TournamentLobby;
  matchReady: {
    poolBots?: import('./botPool').PoolBotProfile[];
    matchId: string;
    players: number[];
    withAi?: boolean;
    botPlayers?: number[];
    tournament?: boolean;
    characterChallenge?: CharacterChallengeMatch;
  };
  matchEnded: { matchId: string; result?: SessionResult };
  gameSnapshot: import('./gameAssistance').GameAssistance & {
    automation?: MatchAutomation;
    /** General-lobby cancellation is available only before the first hand ends, against three bots. */
    canCancelMatch?: boolean;
    botPlayers?: number[];
    poolBots?: import('./botPool').PoolBotProfile[];
    stickerAccess?: import('./stickers').StickerAccess;
    cosmetics?: Record<number, PlayerCosmetics>;
    automaticPlay?: boolean;
    /** Echoed only for an explicit foreground recovery request. */
    syncId?: string;
    matchId: string;
    players: number[];
    hand: number[];
    handsLengths: Record<number, number>;
    discards: Record<number, number[]>;
    melds: Record<number, Meld[]>;
    riichi: Record<number, number>;
    scores: Record<number, number>;
    currentRound: number;
    honbaCount: number;
    riichiCount: number;
    /** Zero-based final scheduled hand: 3 for East-only, 7 for East-South. */
    lastRound?: number;
    currentPlayer: number;
    currentMoveIdx: number;
    indicators: number[];
    /** Live-wall tiles only; no concealed tile identities or dead-wall tiles. */
    tilesRemaining?: number;
    timing?: GameTimingState;
    greeting?: { readyPlayers: number[] };
    /** Only the receiving player's discard, temporary or riichi furiten; never other seats. */
    isFuriten?: boolean;
    redDora?: boolean;
    discardableTiles?: number[];
    discardWaits?: DiscardWaits;
    /** Only the recipient's drawn tile is revealed; opponents use -1. */
    drawnTile?: { player: number; tile: number };
    roundResult?: { action: ActionEgressEndOfRoundConfirmation; confirmed: boolean };
  };
  enterLobbyFailed: undefined;
  exitLobbyFailed: undefined;
  chatLobbyFailed: { lobby: number; muted: true } | undefined;
  matchmakingFailed: undefined;
  matchmakingRequested: undefined;
  matchmakingCancelled: undefined;

  // Game related messages
  playersReady: {
    players: number[];
  };
  deadWallReady: {
    indicators: number[];
  };
  handReady: {
    hand: number[];
  };
  finalDataReady: {
    scores: Record<number, number>;
  };
  tableState: {
    currentRound: number;
    honbaCount: number;
    riichiCount: number;
    scores: Record<number, number>;
    discards: Record<number, number[]>;
    melds: Record<number, Meld[]>;
    riichi: Record<number, number>;
    currentPlayer: number;
    currentMoveIdx: number;
  };
  tileTakenByOther: { playerId: number; takenTile?: -1; tilesRemaining?: number };
  ronDeclared: { player: number[] };
  tsumoDeclared: { player: number };
  abortDeclared: { player?: number };
  drawDeclared: undefined;

  // Server events requiring response
  tileTaken: {
    action: ActionEgressTileTaken;
  };
  tileDiscarded: {
    action: ActionEgressTileDiscarded;
  };
  meldDeclared: {
    action: ActionMeldDeclared;
  };
  ankanDeclared: { action: ActionEgressAnkanDeclared };
  shominkanDeclared: { action: ActionEgressShominkanDeclared };
  endOfRoundConfirmation: {
    action: ActionEgressEndOfRoundConfirmation;
  };
};

type ClientSideServerToClientListeners = {
  friendlyRoom: (data: ServerSideServerToClientPayloads['friendlyRoom']) => void;
  friendlyRoomLeft: () => void;
  friendlyRoomFailed: (data: ServerSideServerToClientPayloads['friendlyRoomFailed']) => void;
  playerSticker: (data: ServerSideServerToClientPayloads['playerSticker']) => void;
  playerCosmetics: (data: ServerSideServerToClientPayloads['playerCosmetics']) => void;
  tournamentLobby: (data: ServerSideServerToClientPayloads['tournamentLobby']) => void;
  latencyProbe: (data: ServerSideServerToClientPayloads['latencyProbe']) => void;
  connectionQuality: (data: ServerSideServerToClientPayloads['connectionQuality']) => void;
  matchAutomation: (data: ServerSideServerToClientPayloads['matchAutomation']) => void;
  gameSnapshot: (data: ServerSideServerToClientPayloads['gameSnapshot']) => void;
  matchEnded: (data: ServerSideServerToClientPayloads['matchEnded']) => void;
  clientAuthResult: (data: ServerSideServerToClientPayloads['clientAuthResult']) => void;
  lobbyEntered: (data: ServerSideServerToClientPayloads['lobbyEntered']) => void;
  lobbyExited: (data: ServerSideServerToClientPayloads['lobbyExited']) => void;
  lobbyChangeStats: (data: ServerSideServerToClientPayloads['lobbyChangeStats']) => void;
  lobbyChatMessage: (data: ServerSideServerToClientPayloads['lobbyChatMessage']) => void;
  lobbyChatModeration: (data: ServerSideServerToClientPayloads['lobbyChatModeration']) => void;
  lobbyOnlinePlayers: (data: ServerSideServerToClientPayloads['lobbyOnlinePlayers']) => void;
  lobbyPlayerMuteChanged: (
    data: ServerSideServerToClientPayloads['lobbyPlayerMuteChanged']
  ) => void;
  lobbyModerationFailed: (data: ServerSideServerToClientPayloads['lobbyModerationFailed']) => void;
  matchReady: (data: ServerSideServerToClientPayloads['matchReady']) => void;
  enterLobbyFailed: (data: ServerSideServerToClientPayloads['enterLobbyFailed']) => void;
  exitLobbyFailed: (data: ServerSideServerToClientPayloads['exitLobbyFailed']) => void;
  chatLobbyFailed: (data: ServerSideServerToClientPayloads['chatLobbyFailed']) => void;
  matchmakingFailed: (data: ServerSideServerToClientPayloads['matchmakingFailed']) => void;
  matchmakingRequested: (data: ServerSideServerToClientPayloads['matchmakingRequested']) => void;
  matchmakingCancelled: (data: ServerSideServerToClientPayloads['matchmakingCancelled']) => void;
  playersReady: (data: ServerSideServerToClientPayloads['playersReady']) => void;
  deadWallReady: (data: ServerSideServerToClientPayloads['deadWallReady']) => void;
  handReady: (data: ServerSideServerToClientPayloads['handReady']) => void;
  finalDataReady: (data: ServerSideServerToClientPayloads['finalDataReady']) => void;
  tableState: (data: ServerSideServerToClientPayloads['tableState']) => void;
  tileTakenByOther: (data: ServerSideServerToClientPayloads['tileTakenByOther']) => void;
  tileTaken: (data: ServerSideServerToClientPayloads['tileTaken']) => void;
  tileDiscarded: (data: ServerSideServerToClientPayloads['tileDiscarded']) => void;
  meldDeclared: (data: ServerSideServerToClientPayloads['meldDeclared']) => void;
  ankanDeclared: (data: ServerSideServerToClientPayloads['ankanDeclared']) => void;
  shominkanDeclared: (data: ServerSideServerToClientPayloads['shominkanDeclared']) => void;
  ronDeclared: (data: ServerSideServerToClientPayloads['ronDeclared']) => void;
  tsumoDeclared: (data: ServerSideServerToClientPayloads['tsumoDeclared']) => void;
  abortDeclared: (data: ServerSideServerToClientPayloads['abortDeclared']) => void;
  drawDeclared: (data: ServerSideServerToClientPayloads['drawDeclared']) => void;
  endOfRoundConfirmation: (
    data: ServerSideServerToClientPayloads['endOfRoundConfirmation']
  ) => void;
};

type ToSetValues<T> = { [P in keyof T]: Set<T[P]> };
type ClientSideListenersSets = ToSetValues<ClientSideServerToClientListeners>;

type ServerSideClientToServerListeners = {
  createFriendlyRoom: () => void;
  joinFriendlyRoom: (data: ClientSideClientToServerPayloads['joinFriendlyRoom']) => void;
  leaveFriendlyRoom: (data: ClientSideClientToServerPayloads['leaveFriendlyRoom']) => void;
  setFriendlyReady: (data: ClientSideClientToServerPayloads['setFriendlyReady']) => void;
  startFriendlyRoom: (data: ClientSideClientToServerPayloads['startFriendlyRoom']) => void;
  setFriendlyBot: (data: ClientSideClientToServerPayloads['setFriendlyBot']) => void;
  sendSticker: (data: ClientSideClientToServerPayloads['sendSticker']) => void;
  updateCosmetics: (data: ClientSideClientToServerPayloads['updateCosmetics']) => void;
  tournamentReady: (data: ClientSideClientToServerPayloads['tournamentReady']) => void;
  tournamentUnready: (data: ClientSideClientToServerPayloads['tournamentUnready']) => void;
  latencyReply: (data: ClientSideClientToServerPayloads['latencyReply']) => void;
  gameReady: (data?: ClientSideClientToServerPayloads['gameReady']) => void;
  syncGame: (data: ClientSideClientToServerPayloads['syncGame']) => void;
  readyToPlay: () => void;
  leaveCharacterChallenge: () => void;
  setAutomation: (data: ClientSideClientToServerPayloads['setAutomation']) => void;
  leaveAiMatch: (data: ClientSideClientToServerPayloads['leaveAiMatch']) => void;
  decisionPresented: (data: ClientSideClientToServerPayloads['decisionPresented']) => void;
  clientAuth: (data: ClientSideClientToServerPayloads['clientAuth']) => void;
  enterLobby: (data: ClientSideClientToServerPayloads['enterLobby']) => void;
  exitLobby: (data: ClientSideClientToServerPayloads['exitLobby']) => void;
  lobbyChatMessage: (data: ClientSideClientToServerPayloads['lobbyChatMessage']) => void;
  getLobbyOnlinePlayers: (data: ClientSideClientToServerPayloads['getLobbyOnlinePlayers']) => void;
  setLobbyChatMute: (data: ClientSideClientToServerPayloads['setLobbyChatMute']) => void;
  requestMatchmaking: (data: ClientSideClientToServerPayloads['requestMatchmaking']) => void;
  cancelMatchmaking: (data: ClientSideClientToServerPayloads['cancelMatchmaking']) => void;

  // Player reactions in game
  pass: (data: ClientSideClientToServerPayloads['pass']) => void;
  confirm: (data: ClientSideClientToServerPayloads['confirm']) => void;
  discardTile: (data: ClientSideClientToServerPayloads['discardTile']) => void;
  declareMeld: (data: ClientSideClientToServerPayloads['declareMeld']) => void;
  declareRon: (data: ClientSideClientToServerPayloads['declareRon']) => void;
  declareTsumo: (data: ClientSideClientToServerPayloads['declareTsumo']) => void;
  declareKyushukyuhai: (data: ClientSideClientToServerPayloads['declareKyushukyuhai']) => void;
};

type Meld = MeldChi | MeldPon | MeldAnkan | MeldDaiminkan | MeldShominkan;

type MeldChi = {
  type: 'chi';
  tileIds: number[]; // including taken one
  takenId: number;
  takenFrom: number; // player id
};

type MeldPon = {
  type: 'pon';
  tileIds: number[]; // including taken one
  takenId: number;
  takenFrom: number; // player id
};

type MeldAnkan = {
  type: 'ankan';
  tileIds: number[];
};

type MeldDaiminkan = {
  type: 'daiminkan';
  tileIds: number[];
  takenId: number;
  takenFrom: number; // player id
};

type MeldShominkan = {
  type: 'shominkan';
  tileIds: number[];
  takenId: number;
  takenFrom: number;
  upgradeTileId: number; // which tile was used to upgrade pon to shominkan
};

type Round = Ron | Tsumo | Draw | AbortiveDraw;

type RonItem = {
  winnerId: number;
  yaku: Record<string, number>; // riichi-rs Yaku ID -> han (13 per yakuman; total han is then 0)
  han: number;
  fu: number;
  points: Array<{
    from: number;
    to: number;
    amount: number;
  }>;
};

type Ron = {
  type: 'ron';
  roundIndex: number;
  honbaCount: number;
  loserId: number;
  riichi: number[];
  wins: RonItem[];
};

type Tsumo = {
  type: 'tsumo';
  winnerId: number;
  yaku: Record<string, number>; // riichi-rs Yaku ID -> han (13 per yakuman; total han is then 0)
  roundIndex: number;
  honbaCount: number;
  han: number;
  fu: number;
  riichi: number[];
  points: Array<{
    from: number;
    to: number;
    amount: number;
  }>;
};

type Draw = {
  type: 'draw';
  tenpaiIds: number[];
  roundIndex: number;
  honbaCount: number;
  riichi: number[];
  points: Array<{
    from: number;
    to: number;
    amount: number;
  }>;
};

type AbortiveDraw = {
  type: 'abortiveDraw';
  roundIndex: number;
  honbaCount: number;
  riichi: number[];
  player?: number; // for kyushukyuhai initiator
};

type TileTakenStatus = {
  /** Private receiving-player furiten after this draw, including passed Ron. */
  isFuriten?: boolean;
  firstTake: boolean;
  takenTile: number;
  // false or { tile1: array_of_waits, ... }
  canRiichi: boolean | Record<number, number[]>;
  canTsumo: boolean;
  // false or array of possibly declared tile sets
  canAnkan: boolean | number[][];
  // false or [ [ponTileIds, upgradeTileId], ... ]
  canShominkan: boolean | Array<[number[], number]>;
  canAbort: boolean;
};

type TileDiscardedStatus = {
  /** Public discard kind only. Never a concealed tile position. */
  isTsumogiri?: boolean;
  discardedTile: number;
  isRiichi: boolean;
  isFuriten: boolean[];
  canRon: boolean[];
  canKan: boolean[];
  canPon: (boolean | number[][])[];
  canChi: (boolean | number[][])[];
};

// for particular player
type TileDiscardedStatusPartial = {
  isTsumogiri?: boolean;
  discardedTile: number;
  isRiichi: boolean;
  isFuriten: boolean;
  canRon: boolean;
  canKan: boolean;
  canPon: boolean | number[][];
  canChi: boolean | number[][];
};

type ShominkanOrAnkanDeclaredStatus = {
  isFuriten: boolean[];
  canRon: boolean[];
  meld: Meld;
  moveIdx: number;
  player: number;
};

type ShominkanOrAnkanDeclaredStatusPartial = {
  isFuriten: boolean;
  canRon: boolean;
  meld: Meld;
  moveIdx: number;
  player: number;
};

// ========  Actions and reactions ===========

// Egress actions

type ActionEgressTileTaken = {
  discardableTiles?: number[];
  discardWaits?: DiscardWaits;
  type: 'egress_tileTaken';
  player: number;
  status: TileTakenStatus;
  tilesRemaining?: number;
};

type ActionEgressTileTakenByOther = {
  type: 'egress_tileTakenByOther';
  player: number;
  tilesRemaining?: number;
};

type RoundHandReveal = {
  hand: number[];
  winningTile?: number;
  drawnTile?: number;
  /** Public structural waits for a tenpai hand revealed at an exhaustive draw. */
  waits?: TileWait[];
};

type ActionEgressEndOfRoundConfirmation = {
  /** Physical IDs of opened indicators; unopened dead-wall slots stay private. */
  deadWall?: { dora: number[]; ura?: number[] };
  sessionEnded?: boolean;
  revealedHands?: Record<number, RoundHandReveal>;
  type: 'egress_endOfRoundConfirmation';
  status: Draw | AbortiveDraw | Ron | Tsumo;
  indicators: number[];
  settlement: RoundScoreSettlement;
};

type RoundScoreSettlement = {
  scores: Record<number, { before: number; change: number; after: number }>;
  riichiPool: { before: number; after: number };
};

type ActionEgressAnkanDeclared = {
  type: 'egress_ankanDeclared';
  status: ShominkanOrAnkanDeclaredStatusPartial;
};

type ActionEgressShominkanDeclared = {
  type: 'egress_shominkanDeclared';
  status: ShominkanOrAnkanDeclaredStatusPartial;
};

type ActionEgressTileDiscarded = {
  type: 'egress_tileDiscarded';
  player: number;
  status: TileDiscardedStatusPartial;
};

type ActionEgressDeadWallReady = {
  type: 'egress_deadWallReady';
  indicators: number[];
};

type ActionEgressFinalDataReady = {
  type: 'egress_finalDataReady';
  scores: Record<number, number>;
};

type ActionEgressHandReady = {
  type: 'egress_handReady';
  hand: number[];
};

type ActionEgressPlayersReady = {
  type: 'egress_playersReady';
  players: number[];
};

type ActionEgressTableState = {
  type: 'egress_tableState';
  currentRound: number;
  honbaCount: number;
  riichiCount: number;
  scores: Record<number, number>;
  discards: Record<number, number[]>;
  melds: Record<number, Meld[]>;
  riichi: Record<number, number>;
  currentPlayer: number;
  currentMoveIdx: number;
};

type ActionEgressRonDeclared = {
  type: 'egress_ronDeclared';
  player: number[];
};

type ActionEgressTsumoDeclared = {
  type: 'egress_tsumoDeclared';
  player: number;
};

type ActionEgressAbortDeclared = {
  type: 'egress_abortDeclared';
  player?: number;
};

type ActionEgressDrawDeclared = {
  type: 'egress_drawDeclared';
};

type ActionGameEgressQueueAppended = {
  type: 'egress_gameQueueAppended';
  player: number;
};

type NotificationType = {
  gameId: string;
  event:
    | ActionGameEgressQueueAppended
    | ActionEgressDrawDeclared
    | ActionEgressTsumoDeclared
    | ActionEgressRonDeclared
    | ActionEgressAbortDeclared;
};

type EgressActionRequiringResponse =
  | ActionMeldDeclared
  | ActionEgressTileTaken
  | ActionEgressEndOfRoundConfirmation
  | ActionEgressAnkanDeclared
  | ActionEgressShominkanDeclared
  | ActionEgressTileDiscarded;

type EgressAction =
  | EgressActionRequiringResponse
  | ActionEgressRonDeclared
  | ActionEgressTsumoDeclared
  | ActionEgressAbortDeclared
  | ActionEgressDrawDeclared
  | ActionEgressTileTakenByOther
  | ActionEgressDeadWallReady
  | ActionEgressFinalDataReady
  | ActionEgressHandReady
  | ActionEgressPlayersReady
  | ActionEgressTableState;

// Ingress actions

type PlayerIngressReaction =
  | IngressReactionPass
  | IngressReactionConfirm
  | IngressReactionDeclareMeld
  | IngressReactionDiscardTile
  | IngressReactionDeclareRon
  | IngressReactionDeclareTsumo
  | IngressReactionDeclareKyushukyuhai;

type IngressReactionPass = {
  type: 'pass';
  player: number;
};

type IngressReactionConfirm = {
  type: 'confirm';
  player: number;
};

type IngressReactionDiscardTile = {
  type: 'discardTile';
  player: number;
  tile: number;
  riichi?: boolean;
};

type IngressReactionDeclareMeld = {
  type: 'declareMeld';
  player: number;
  meld: Meld;
};

type IngressReactionDeclareRon = {
  type: 'declareRon';
  player: number;
};

type IngressReactionDeclareTsumo = {
  type: 'declareTsumo';
  player: number;
};

type IngressReactionDeclareKyushukyuhai = {
  type: 'declareKyushukyuhai';
  player: number;
};

// Server side action types

type Action =
  | ActionPlayersReady
  | ActionWallReady
  | ActionHandsReady
  | ActionTileTaken
  | ActionReplacementTileTaken
  | ActionTileDiscarded
  | ActionMeldDeclared
  | ActionRonDeclared
  | ActionTsumoDeclared
  | ActionDrawDeclared
  | ActionAbortDeclared;

type ActionPlayersReady = {
  type: 'playersReady';
  moveIdx: number;
  players: number[];
};

type ActionWallReady = {
  type: 'wallReady';
  moveIdx: number;
  wall: number[];
  deadWall: number[];
};

type ActionHandsReady = {
  type: 'handsReady';
  moveIdx: number;
  hands: Record<number, number[]>;
};

type ActionTileTaken = {
  type: 'tileTaken';
  moveIdx: number;
  player: number;
  tile: number;
};

type ActionReplacementTileTaken = {
  type: 'replacementTileTaken';
  moveIdx: number;
  player: number;
  replacementTile: number;
};

type ActionTileDiscarded = {
  type: 'tileDiscarded';
  moveIdx: number;
  player: number;
  tile: number;
  riichi?: boolean;
};

type ActionMeldDeclared = {
  discardableTiles?: number[];
  discardWaits?: DiscardWaits;
  type: 'meldDeclared';
  moveIdx: number;
  player: number;
  meld: Meld;
};

type ActionRonDeclared = {
  type: 'ronDeclared';
  moveIdx: number;
  outcome: Ron;
};

type ActionTsumoDeclared = {
  type: 'tsumoDeclared';
  moveIdx: number;
  outcome: Tsumo;
};

type ActionDrawDeclared = {
  type: 'drawDeclared';
  moveIdx: number;
  outcome: Draw;
};

type ActionAbortDeclared = {
  type: 'abortDeclared';
  moveIdx: number;
  outcome: AbortiveDraw;
};

// Lobby actions

type LobbyActionEnter = { type: 'enter' };
type LobbyActionExit = { type: 'exit' };
type LobbyActionChat = { type: 'chat'; message: string };
type LobbyAction = LobbyActionEnter | LobbyActionExit | LobbyActionChat;

// Internal player reactions

type PlayerReaction =
  | ReactionPass
  | ReactionConfirm
  | ReactionDeclareMeld
  | ReactionDiscardTile
  | ReactionDeclareRon
  | ReactionDeclareTsumo
  | ReactionDeclareKyushukyuhai;

type ReactionPass = {
  type: 'pass';
};

type ReactionConfirm = {
  type: 'confirm';
};

type ReactionDiscardTile = {
  type: 'discardTile';
  player: number;
  tile: number;
  riichi?: boolean;
};

type ReactionDeclareMeld = {
  type: 'declareMeld';
  player: number;
  meld: Meld;
};

type ReactionDeclareRon = {
  type: 'declareRon';
  players: number[];
};

type ReactionDeclareTsumo = {
  type: 'declareTsumo';
  player: number;
};

type ReactionDeclareKyushukyuhai = {
  type: 'declareKyushukyuhai';
  player: number;
};
