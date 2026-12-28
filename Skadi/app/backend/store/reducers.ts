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

import { i18n } from '../../i18n';
import { defaultAutomation, nextRoundAutomation } from '../util/automation';
import { IClientState } from 'types';
import { AppActionTypes } from './actions';
import { hasMeld } from '../util/hasMeld';
import { isGuestId } from '../../../../Common/guests';
import { isPoolBotId } from '../../../../Common/botPool';

const emptyActions = {
  canDoDaiminkan: false,
  canDoRon: false,
  canDoTsumo: false,
  canDoAbort: false,
};
function popupError(
  state: IClientState,
  field:
    | 'lobbyEnterError'
    | 'lobbyExitError'
    | 'lobbyChatError'
    | 'matchmakingError'
    | 'lobbyModerationError',
  message: string
): IClientState {
  return {
    ...state,
    [field]: message,
    popupErrorRevisions: {
      ...state.popupErrorRevisions,
      [field]: (state.popupErrorRevisions?.[field] ?? 0) + 1,
    },
  };
}

function updateMeld(melds: Meld[], meld: Meld) {
  if (hasMeld(melds, meld)) return melds;
  const index =
    meld.type === 'shominkan'
      ? melds.findIndex((previous) => previous.type === 'pon' && previous.takenId === meld.takenId)
      : -1;
  return index < 0 ? [...melds, meld] : melds.map((previous, i) => (i === index ? meld : previous));
}

export function basicReducer(state: IClientState, action: AppActionTypes): IClientState {
  switch (action.type) {
    case 'INGRESS_PLAYER_STICKER': {
      const { matchId, sticker } = action.payload;
      if (
        matchId !== state.currentMatchId ||
        !state.currentRound.tableState.players.includes(sticker.player)
      )
        return state;
      return {
        ...state,
        stickers: [
          ...(state.stickers ?? []).filter((entry) => entry.player !== sticker.player),
          sticker,
        ],
      };
    }
    case 'INGRESS_PLAYER_COSMETICS':
      return action.payload.matchId === state.currentMatchId
        ? { ...state, cosmetics: action.payload.cosmetics }
        : state;
    case 'REPLAY_STATE':
      return action.payload;
    case 'INGRESS_AUTOMATION':
      return action.payload.matchId === state.currentMatchId
        ? { ...state, automation: action.payload.automation }
        : state;
    case 'TOGGLE_AUTOMATION': {
      const options = state.automation ?? defaultAutomation;
      return { ...state, automation: { ...options, [action.payload]: !options[action.payload] } };
    }
    case 'DECLINE_MELDS':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          chiVariantsShown: false,
          ponVariantsShown: false,
          actions: {
            ...state.currentRound.actions,
            canDoChi: undefined,
            canDoPon: undefined,
            canDoAnkan: false,
            canDoDaiminkan: false,
            canDoShominkan: undefined,
          },
        },
      };
    case 'SET_CONNECTION_STATUS':
      return {
        ...state,
        connection: action.payload,
        lobbyPlayersLoading: action.payload.connected ? state.lobbyPlayersLoading : false,
        lobbyMutePending: action.payload.connected ? state.lobbyMutePending : undefined,
        stickers: action.payload.resynchronizing ? undefined : state.stickers,
      };
    case 'EGRESS_FRIENDLY_ROOM':
      return {
        ...state,
        friendlyPending: true,
        friendlyFailure: undefined,
        friendlyRoom:
          action.payload.roomId === state.friendlyRoom?.id ? state.friendlyRoom : undefined,
      };
    case 'EGRESS_FRIENDLY_READY':
    case 'EGRESS_FRIENDLY_START':
    case 'EGRESS_FRIENDLY_BOT':
      return { ...state, friendlyPending: true, friendlyFailure: undefined };
    case 'INGRESS_FRIENDLY_ROOM':
      if (
        state.friendlyRoom?.id === action.payload.id &&
        state.friendlyRoom.revision > action.payload.revision
      )
        return state;
      return {
        ...state,
        friendlyRoom: action.payload,
        friendlyPending: false,
        friendlyFailure: undefined,
      };
    case 'INGRESS_FRIENDLY_FAILED':
      return { ...state, friendlyPending: false, friendlyFailure: action.payload.reason };
    case 'INGRESS_FRIENDLY_LEFT':
    case 'EGRESS_FRIENDLY_LEAVE':
      return {
        ...state,
        friendlyRoom: undefined,
        friendlyPending: false,
        friendlyFailure: action.type === 'INGRESS_FRIENDLY_LEFT' ? 'missing' : undefined,
      };
    case 'EGRESS_TOURNAMENT_READY':
    case 'EGRESS_TOURNAMENT_UNREADY':
      return {
        ...state,
        tournamentReadyPending: true,
        tournamentReadyRequested: action.type === 'EGRESS_TOURNAMENT_READY',
        matchmakingError: undefined,
      };
    case 'INGRESS_TOURNAMENT_LOBBY': {
      if (state.lobby?.current !== action.payload.lobby) return state;
      const pending =
        !!state.tournamentReadyPending &&
        state.tournamentReadyRequested !== undefined &&
        action.payload.seatingId === state.tournamentLobby?.seatingId &&
        ['seated', 'waiting'].includes(action.payload.phase) &&
        action.payload.ready !== state.tournamentReadyRequested;
      return {
        ...state,
        tournamentLobby: action.payload,
        tournamentReadyPending: pending,
        tournamentReadyRequested: pending ? state.tournamentReadyRequested : undefined,
      };
    }
    case 'EGRESS_ENTER_LOBBY':
      return {
        ...state,
        lobbyChatModeration: undefined,
        lobbyOnlinePlayers: undefined,
        lobbyPlayersLoading: false,
        lobbyMutePending: undefined,
        lobbyModerationError: undefined,
        isWaitingForMatch: false,
        lobbyChatMessages: [],
        tournamentLobby: undefined,
        tournamentReadyPending: false,
        tournamentReadyRequested: undefined,
        lobbyEnterError: undefined,
        matchmakingError: undefined,
      };
    case 'SET_CREDENTIALS':
      return {
        ...state,
        auth: { playerId: action.payload.playerId, token: action.payload.authToken },
      };
    case 'CLEAR_USER_ACTIONS':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          chiVariantsShown: false,
          ponVariantsShown: false,
          riichiDeclaration: false,
          actions: { ...emptyActions },
        },
      };
    case 'EGRESS_DISCARD_TILE':
    case 'EGRESS_PASS':
    case 'EGRESS_DECISION_TIMEOUT':
    case 'EGRESS_DECLARE_CHI':
    case 'EGRESS_DECLARE_PON':
    case 'EGRESS_DECLARE_DAIMINKAN':
    case 'EGRESS_DECLARE_TSUMO':
    case 'EGRESS_DECLARE_ABORT':
    case 'EGRESS_DECLARE_ANKAN':
    case 'EGRESS_DECLARE_SHOMINKAN':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          canDiscard: false,
          isFuriten: (state.currentRound.isFuriten ?? false) || state.currentRound.actions.canDoRon,
          discardWaits: undefined,
          riichiDeclaration: false,
          actions: { ...emptyActions },
        },
      };
    case 'EGRESS_CONFIRM':
      return !state.currentGame.roundConfirmationScreen
        ? state
        : {
            ...state,
            currentGame: {
              ...state.currentGame,
              roundConfirmationScreen: {
                ...state.currentGame.roundConfirmationScreen,
                confirmed: true,
              },
            },
          };
    case 'DISMISS_SESSION_RESULTS':
      if (!state.currentGame.sessionResult) return state;
      return {
        ...state,
        characterChallenge: undefined,
        currentMatchId: undefined,
        currentGame: {
          ...state.currentGame,
          sessionResult: undefined,
          greeting: undefined,
        },
      };
    case 'INGRESS_MATCH_ENDED':
      if (action.payload.matchId !== state.currentMatchId) return state;
      return {
        ...state,
        currentMatchId: action.payload.result ? state.currentMatchId : undefined,
        isAiMatch: false,
        forcedAutomaticPlay: false,
        isWaitingForMatch: false,
        timing: undefined,
        playersDataCache: Object.fromEntries(
          Object.entries(state.playersDataCache).map(([id, person]) => {
            const change = action.payload.result?.ratingChanges?.find(
              (item) => item.personId === Number(id)
            );
            return [
              id,
              change
                ? {
                    ...person,
                    onlineRating: {
                      personId: change.personId,
                      rating: change.after,
                      rank: change.rankAfter,
                    },
                  }
                : person,
            ];
          })
        ),
        currentGame: {
          ...state.currentGame,
          scores: action.payload.result?.scores ?? state.currentGame.scores,
          sessionResult: action.payload.result,
          roundConfirmationScreen: undefined,
          actingPlayer: undefined,
          actingPlayerAction: undefined,
        },
        currentRound: {
          ...state.currentRound,
          canDiscard: false,
          actions: { ...emptyActions },
        },
      };
    case 'INGRESS_GAME_SNAPSHOT': {
      const data = action.payload;
      if (data.matchId !== state.currentMatchId) return state;
      const tuple = <T>(values: T[]) => values as [T, T, T, T];
      return {
        ...state,
        automation: data.automation ?? state.automation,
        canCancelMatch: data.canCancelMatch === true,
        stickerAccess: data.stickerAccess,
        cosmetics: data.cosmetics ?? {},
        currentBotPlayers: data.botPlayers ?? state.currentBotPlayers ?? [],
        timing: data.timing,
        forcedAutomaticPlay: data.automaticPlay === true,
        timingReceivedAt: Date.now(),
        currentGame: {
          ...state.currentGame,
          scores: data.scores,
          ...(state.connection?.resynchronizing
            ? { actingPlayer: undefined, actingPlayerAction: undefined }
            : {}),
          greeting: data.greeting,
          roundConfirmationScreen: data.roundResult
            ? { ...data.roundResult.action, confirmed: data.roundResult.confirmed }
            : undefined,
        },
        currentRound: {
          ...state.currentRound,
          playerIndex: data.players.indexOf(state.auth!.playerId),
          ...(state.connection?.resynchronizing ||
          (data.timing && !data.timing.clocks[state.auth!.playerId])
            ? {
                canDiscard: false,
                actions: { ...emptyActions },
                riichiDeclaration: false,
                chiVariantsShown: false,
                ponVariantsShown: false,
              }
            : {}),
          ...(state.connection?.resynchronizing
            ? { lastDiscard: undefined, lastDiscardFrom: undefined }
            : {}),
          tableState: {
            ...state.currentRound.tableState,
            players: data.players,
            currentRound: data.currentRound,
            honbaCount: data.honbaCount,
            riichiOnTable: data.riichiCount,
            currentTurn: data.players.indexOf(data.currentPlayer),
          },
          hand: data.hand,
          discardableTiles: data.discardableTiles,
          discardWaits: data.waitPopups === false ? undefined : data.discardWaits,
          isFuriten: data.isFuriten ?? false,
          redDora: data.redDora ?? true,
          lastRound: data.lastRound,
          doraHighlights: data.doraHighlights ?? true,
          waitPopups: data.waitPopups ?? true,
          drawnTile: data.drawnTile,
          handsLengths: tuple(data.players.map((id) => data.handsLengths[id])),
          melds: tuple(data.players.map((id) => data.melds[id] ?? [])),
          discards: tuple(data.players.map((id) => data.discards[id] ?? [])),
          riichi: tuple(data.players.map((id) => data.riichi[id] !== undefined)),
          riichiOnTile: tuple(
            data.players.map((id) =>
              data.riichi[id] === undefined ? undefined : data.riichi[id] - 1
            )
          ),
          doraIndicators: data.indicators,
          tilesRemaining: data.tilesRemaining,
        },
      };
    }
    case 'SETUP_LISTENERS':
      return {
        ...state,
        listenersAlreadySetUp: true,
      };
    case 'PLAYER_PROFILES_PENDING':
      return { ...state, playerProfilesLoading: action.payload };
    case 'PLAYER_PROFILES_READY':
      return state.playerProfilesLoading === action.payload
        ? { ...state, playerProfilesLoading: undefined }
        : state;
    case 'UPDATE_PLAYER_CACHE':
      return {
        ...state,
        playersDataCache: {
          ...state.playersDataCache,
          [action.payload.id]: {
            ...state.playersDataCache[action.payload.id],
            ...action.payload,
            ...(state.currentBotPlayers?.includes(action.payload.id) &&
            !isPoolBotId(action.payload.id)
              ? { characterId: 'charbot' }
              : {}),
          },
        },
      };
    case 'INGRESS_CLIENT_AUTH_RESULT':
      if (!action.payload.success) {
        return { ...state, auth: undefined, authError: i18n._t('Login failed') };
      }
      return state;
    case 'INGRESS_LOBBY_ENTERED':
      return {
        ...state,
        lobbyEnterError: undefined,
        lobby: {
          current: action.payload.lobby,
          rules: action.payload.rules,
          usersOnline: action.payload.usersOnline,
          usersWaiting: action.payload.usersWaiting,
        },
      };
    case 'INGRESS_LOBBY_EXITED':
      return {
        ...state,
        lobby: undefined,
        lobbyChatModeration: undefined,
        lobbyOnlinePlayers: undefined,
        lobbyPlayersLoading: false,
        lobbyMutePending: undefined,
      };
    case 'INGRESS_LOBBY_CHAT_MODERATION':
      return action.payload.lobby === state.lobby?.current
        ? { ...state, lobbyChatModeration: action.payload }
        : state;
    case 'EGRESS_LOBBY_PLAYERS':
      return action.payload.lobby === state.lobby?.current
        ? { ...state, lobbyPlayersLoading: true, lobbyModerationError: undefined }
        : state;
    case 'EGRESS_LOBBY_MUTE':
      return action.payload.lobby === state.lobby?.current
        ? { ...state, lobbyMutePending: action.payload.personId, lobbyModerationError: undefined }
        : state;
    case 'INGRESS_LOBBY_PLAYERS':
      return action.payload.lobby === state.lobby?.current && state.lobbyChatModeration?.canModerate
        ? {
            ...state,
            lobbyOnlinePlayers: action.payload,
            lobbyPlayersLoading: false,
            lobbyMutePending: undefined,
          }
        : state;
    case 'INGRESS_LOBBY_PLAYER_MUTE': {
      const { lobby, personId, muted } = action.payload;
      if (lobby !== state.lobby?.current) return state;
      return {
        ...state,
        lobbyMutePending: state.lobbyMutePending === personId ? undefined : state.lobbyMutePending,
        lobbyChatModeration:
          personId === state.auth?.playerId && state.lobbyChatModeration
            ? { ...state.lobbyChatModeration, muted }
            : state.lobbyChatModeration,
        lobbyOnlinePlayers:
          state.lobbyOnlinePlayers?.lobby === lobby
            ? {
                ...state.lobbyOnlinePlayers,
                players: state.lobbyOnlinePlayers.players.map((player) =>
                  player.id === personId ? { ...player, muted } : player
                ),
              }
            : state.lobbyOnlinePlayers,
      };
    }
    case 'INGRESS_LOBBY_MODERATION_FAILED': {
      if (action.payload.lobby !== state.lobby?.current) return state;
      return {
        ...popupError(
          state,
          'lobbyModerationError',
          action.payload.reason === 'forbidden'
            ? i18n._t('Only event administrators can moderate this lobby.')
            : action.payload.action === 'list'
              ? i18n._t('Unable to load online players. Please try again.')
              : i18n._t('Unable to update the chat mute. Please try again.')
        ),
        lobbyPlayersLoading: false,
        lobbyMutePending: undefined,
        ...(action.payload.reason === 'forbidden'
          ? {
              lobbyChatModeration: state.lobbyChatModeration && {
                ...state.lobbyChatModeration,
                canModerate: false,
              },
              lobbyOnlinePlayers: undefined,
            }
          : {}),
      };
    }
    case 'INGRESS_MATCHMAKING_FAILED':
      return {
        ...popupError(state, 'matchmakingError', i18n._t('Failed to request matchmaking')),
        tournamentReadyPending: false,
        tournamentReadyRequested: undefined,
        isWaitingForMatch: false,
      };
    case 'INGRESS_MATCHMAKING_CANCELLED':
      return { ...state, isWaitingForMatch: false };
    case 'INGRESS_MATCHMAKING_REQUESTED':
      return { ...state, isWaitingForMatch: true };
    case 'INGRESS_LOBBY_CHANGE_STATS':
      if (state.lobby?.current !== action.payload.lobby) return state;
      return {
        ...state,
        lobby: {
          current: action.payload.lobby,
          rules: state.lobby.rules,
          usersOnline: action.payload.usersOnline,
          usersWaiting: action.payload.usersWaiting,
        },
      };
    case 'INGRESS_LOBBY_CHAT_MESSAGE':
      if (action.payload.lobby === state.lobby?.current) {
        return {
          ...state,
          lobbyChatMessages: [
            ...(state.lobbyChatMessages ?? []),
            {
              from: action.payload.from,
              message: action.payload.message,
              ...(action.payload.from === 0 && action.payload.title
                ? { title: action.payload.title }
                : {}),
            },
          ],
        };
      }
      return state;
    case 'INGRESS_MATCH_READY':
      if (state.currentMatchId === action.payload.matchId) return state;
      return {
        ...state,
        friendlyRoom: undefined,
        friendlyPending: false,
        friendlyFailure: undefined,
        tournamentReadyPending: false,
        tournamentReadyRequested: undefined,
        characterChallenge: action.payload.characterChallenge,
        playersDataCache: Object.fromEntries(
          Object.entries(state.playersDataCache).filter(
            ([id]) => Number(id) > 0 || isGuestId(Number(id))
          )
        ),
        stickers: undefined,
        stickerAccess: undefined,
        cosmetics: {},
        currentMatchId: action.payload.matchId,
        currentBotPlayers: action.payload.botPlayers ?? [],
        forcedAutomaticPlay: false,
        automation:
          state.currentMatchId === action.payload.matchId
            ? state.automation
            : nextRoundAutomation(state.automation, true),
        isAiMatch: action.payload.withAi === true,
        canCancelMatch: false,
        isWaitingForMatch: false,
        currentGame: {
          ...state.currentGame,
          sessionResult: undefined,
          greeting: { readyPlayers: [] },
        },
        currentRound: {
          ...state.currentRound,
          tableState: {
            ...state.currentRound.tableState,
            players: action.payload.players,
          },
          ...(state.auth
            ? { playerIndex: action.payload.players.indexOf(state.auth.playerId) }
            : {}),
        },
      };
    case 'INGRESS_ENTER_LOBBY_FAILED':
      return {
        ...popupError(state, 'lobbyEnterError', i18n._t('Failed to enter lobby')),
        lobby: undefined,
      };
    case 'INGRESS_EXIT_LOBBY_FAILED':
      return popupError(state, 'lobbyExitError', i18n._t('Failed to exit lobby'));
    case 'INGRESS_CHAT_LOBBY_FAILED':
      if (action.payload && action.payload.lobby !== state.lobby?.current) return state;
      if (action.payload?.muted)
        return {
          ...state,
          lobbyChatModeration: {
            lobby: action.payload.lobby,
            canModerate: state.lobbyChatModeration?.canModerate ?? false,
            muted: true,
          },
        };
      return popupError(state, 'lobbyChatError', i18n._t('Failed to send chat message to lobby'));
    case 'INGRESS_PLAYERS_READY':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          tableState: {
            ...state.currentRound.tableState,
            players: state.currentRound.tableState.players.length
              ? state.currentRound.tableState.players
              : action.payload.players,
          },
        },
      };
    case 'INGRESS_DEAD_WALL_READY':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          doraIndicators: action.payload.indicators,
        },
      };
    case 'INGRESS_HAND_READY':
      return {
        ...state,
        automation: nextRoundAutomation(state.automation),
        currentGame: {
          ...state.currentGame,
          roundConfirmationScreen: undefined,
          greeting: undefined,
        },
        currentRound: {
          ...state.currentRound,
          hand: action.payload.hand,
          discardableTiles: undefined,
          discardWaits: undefined,
          isFuriten: false,
          drawnTile: undefined,
          melds: [[], [], [], []],
          discards: [[], [], [], []],
          riichi: [false, false, false, false],
          riichiOnTile: [undefined, undefined, undefined, undefined],
          handsLengths: [13, 13, 13, 13],
          riichiDeclaration: false,
          chiVariantsShown: false,
          ponVariantsShown: false,
          actions: { ...emptyActions },
          canDiscard: false,
        },
      };
    case 'INGRESS_FINAL_DATA_READY':
      return {
        ...state,
        currentGame: {
          ...state.currentGame,
          scores: action.payload.scores,
        },
      };
    case 'INGRESS_TABLE_STATE':
      const playerIndex = state.currentRound.tableState.players.indexOf(
        action.payload.currentPlayer
      );
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          tableState: {
            ...state.currentRound.tableState,
            currentRound: action.payload.currentRound,
            honbaCount: action.payload.honbaCount,
            riichiOnTable: action.payload.riichiCount,
            currentTurn: playerIndex,
          },
          discards: state.currentRound.tableState.players.map(
            (pId) => action.payload.discards[pId]
          ) as [number[], number[], number[], number[]],
          melds: state.currentRound.tableState.players.map((pId) => action.payload.melds[pId]) as [
            Meld[],
            Meld[],
            Meld[],
            Meld[],
          ],
          playerIndex: state.currentRound.playerIndex,
        },
      };
    case 'INGRESS_TILE_TAKEN_BY_OTHER': {
      const pIdx = state.currentRound.tableState.players.indexOf(action.payload.playerId);
      if (pIdx >= 0) {
        return {
          ...state,
          currentRound: {
            ...state.currentRound,
            drawnTile: { player: action.payload.playerId, tile: -1 },
            tilesRemaining: action.payload.tilesRemaining ?? state.currentRound.tilesRemaining,
            tableState: {
              ...state.currentRound.tableState,
              currentTurn: pIdx,
            },
            handsLengths: [
              state.currentRound.handsLengths[0] + (pIdx === 0 ? 1 : 0),
              state.currentRound.handsLengths[1] + (pIdx === 1 ? 1 : 0),
              state.currentRound.handsLengths[2] + (pIdx === 2 ? 1 : 0),
              state.currentRound.handsLengths[3] + (pIdx === 3 ? 1 : 0),
            ],
          },
        };
      }
      return state;
    }
    case 'INGRESS_TILE_TAKEN': {
      const pIdx = state.currentRound.tableState.players.indexOf(action.payload.action.player);
      if (action.payload.action.player === state.auth?.playerId) {
        const newTile = !state.currentRound.hand.includes(action.payload.action.status.takenTile);
        return {
          ...state,
          currentRound: {
            ...state.currentRound,
            tableState: {
              ...state.currentRound.tableState,
              currentTurn: pIdx,
            },
            canDiscard: true,
            isFuriten: action.payload.action.status.isFuriten ?? state.currentRound.isFuriten,
            discardableTiles: action.payload.action.discardableTiles,
            discardWaits: action.payload.action.discardWaits,
            drawnTile: {
              player: action.payload.action.player,
              tile: action.payload.action.status.takenTile,
            },
            tilesRemaining:
              action.payload.action.tilesRemaining ?? state.currentRound.tilesRemaining,
            handsLengths: [
              state.currentRound.handsLengths[0] + (newTile && pIdx === 0 ? 1 : 0),
              state.currentRound.handsLengths[1] + (newTile && pIdx === 1 ? 1 : 0),
              state.currentRound.handsLengths[2] + (newTile && pIdx === 2 ? 1 : 0),
              state.currentRound.handsLengths[3] + (newTile && pIdx === 3 ? 1 : 0),
            ],
            hand: state.currentRound.hand.includes(action.payload.action.status.takenTile)
              ? state.currentRound.hand
              : [...state.currentRound.hand, action.payload.action.status.takenTile],
            actions: {
              ...emptyActions,
              canDoRiichi:
                typeof action.payload.action.status.canRiichi === 'object'
                  ? action.payload.action.status.canRiichi
                  : undefined,
              canDoAnkan: Array.isArray(action.payload.action.status.canAnkan)
                ? action.payload.action.status.canAnkan.length
                  ? action.payload.action.status.canAnkan
                  : undefined
                : action.payload.action.status.canAnkan,
              canDoAbort: action.payload.action.status.canAbort,
              canDoShominkan:
                Array.isArray(action.payload.action.status.canShominkan) &&
                action.payload.action.status.canShominkan.length > 0
                  ? action.payload.action.status.canShominkan
                  : undefined,
              canDoTsumo: action.payload.action.status.canTsumo,
            },
          },
        };
      }
      return state;
    }
    case 'INGRESS_TILE_DISCARDED': {
      const pIdx = state.currentRound.tableState.players.indexOf(action.payload.action.player);
      // A reconnect sends the authoritative snapshot before replaying its pending request.
      // Restore the response choices without adding the same physical tile a second time.
      const newDiscard = !state.currentRound.discards[pIdx]?.includes(
        action.payload.action.status.discardedTile
      );
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          lastDiscard: action.payload.action.status.discardedTile,
          lastDiscardTsumogiri: action.payload.action.status.isTsumogiri,
          discardableTiles: undefined,
          discardWaits: undefined,
          isFuriten: action.payload.action.status.isFuriten,
          drawnTile: undefined,
          lastDiscardFrom: action.payload.action.player,
          riichiOnTile: state.currentRound.riichiOnTile.map((value, index) =>
            index === pIdx && newDiscard && action.payload.action.status.isRiichi
              ? state.currentRound.discards[index].length
              : value
          ) as IClientState['currentRound']['riichiOnTile'],
          tableState: {
            ...state.currentRound.tableState,
            currentTurn: pIdx >= 0 ? pIdx : state.currentRound.tableState.currentTurn,
          },
          handsLengths: [
            state.currentRound.handsLengths[0] - (newDiscard && pIdx === 0 ? 1 : 0),
            state.currentRound.handsLengths[1] - (newDiscard && pIdx === 1 ? 1 : 0),
            state.currentRound.handsLengths[2] - (newDiscard && pIdx === 2 ? 1 : 0),
            state.currentRound.handsLengths[3] - (newDiscard && pIdx === 3 ? 1 : 0),
          ],
          riichi: [
            pIdx === 0 && action.payload.action.status.isRiichi
              ? true
              : state.currentRound.riichi[0],
            pIdx === 1 && action.payload.action.status.isRiichi
              ? true
              : state.currentRound.riichi[1],
            pIdx === 2 && action.payload.action.status.isRiichi
              ? true
              : state.currentRound.riichi[2],
            pIdx === 3 && action.payload.action.status.isRiichi
              ? true
              : state.currentRound.riichi[3],
          ],
          hand:
            action.payload.action.player === state.auth?.playerId
              ? state.currentRound.hand.filter(
                  (t) => t !== action.payload.action.status.discardedTile
                )
              : state.currentRound.hand,
          discards: [
            [
              ...state.currentRound.discards[0],
              ...(newDiscard && pIdx === 0 ? [action.payload.action.status.discardedTile] : []),
            ],
            [
              ...state.currentRound.discards[1],
              ...(newDiscard && pIdx === 1 ? [action.payload.action.status.discardedTile] : []),
            ],
            [
              ...state.currentRound.discards[2],
              ...(newDiscard && pIdx === 2 ? [action.payload.action.status.discardedTile] : []),
            ],
            [
              ...state.currentRound.discards[3],
              ...(newDiscard && pIdx === 3 ? [action.payload.action.status.discardedTile] : []),
            ],
          ],
          actions: {
            ...state.currentRound.actions,
            canDoChi: Array.isArray(action.payload.action.status.canChi)
              ? action.payload.action.status.canChi
              : undefined,
            canDoPon: Array.isArray(action.payload.action.status.canPon)
              ? action.payload.action.status.canPon
              : undefined,
            canDoDaiminkan: action.payload.action.status.canKan,
            canDoRon:
              action.payload.action.status.canRon && !action.payload.action.status.isFuriten,
          },
        },
      };
    }
    case 'INGRESS_MELD_DECLARED': {
      const pIdx = state.currentRound.tableState.players.indexOf(action.payload.action.player);
      const meld = action.payload.action.meld;
      const newMeld = !hasMeld(state.currentRound.melds[pIdx] ?? [], meld);
      const removed = !newMeld
        ? 0
        : meld.type === 'shominkan'
          ? 1
          : meld.type === 'ankan'
            ? 4
            : meld.tileIds.length - 1;
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          discardableTiles:
            pIdx === state.currentRound.playerIndex
              ? action.payload.action.discardableTiles
              : state.currentRound.discardableTiles,
          discardWaits:
            pIdx === state.currentRound.playerIndex
              ? action.payload.action.discardWaits
              : undefined,
          drawnTile: undefined,
          tableState: { ...state.currentRound.tableState, currentTurn: pIdx },
          canDiscard:
            action.payload.action.player === state.auth?.playerId &&
            ['chi', 'pon'].includes(action.payload.action.meld.type),
          actions: { ...emptyActions },
          handsLengths: [
            state.currentRound.handsLengths[0] - (pIdx === 0 ? removed : 0),
            state.currentRound.handsLengths[1] - (pIdx === 1 ? removed : 0),
            state.currentRound.handsLengths[2] - (pIdx === 2 ? removed : 0),
            state.currentRound.handsLengths[3] - (pIdx === 3 ? removed : 0),
          ],
          hand:
            action.payload.action.player === state.auth?.playerId
              ? state.currentRound.hand.filter(
                  (t) => !action.payload.action.meld.tileIds.includes(t)
                )
              : state.currentRound.hand,
          discards: state.currentRound.discards.map((tiles, index) =>
            meld.type !== 'ankan' && state.currentRound.tableState.players[index] === meld.takenFrom
              ? tiles.filter((id) => id !== meld.takenId)
              : tiles
          ) as IClientState['currentRound']['discards'],
          melds: [
            pIdx === 0
              ? updateMeld(state.currentRound.melds[0], meld)
              : state.currentRound.melds[0],
            pIdx === 1
              ? updateMeld(state.currentRound.melds[1], meld)
              : state.currentRound.melds[1],
            pIdx === 2
              ? updateMeld(state.currentRound.melds[2], meld)
              : state.currentRound.melds[2],
            pIdx === 3
              ? updateMeld(state.currentRound.melds[3], meld)
              : state.currentRound.melds[3],
          ],
        },
      };
    }
    case 'INGRESS_ANKAN_DECLARED': // passthrough intended
    case 'INGRESS_SHOMINKAN_DECLARED': {
      const pIdx = state.currentRound.tableState.players.indexOf(
        action.payload.action.status.player
      );
      const meld = action.payload.action.status.meld;
      const removed = hasMeld(state.currentRound.melds[pIdx] ?? [], meld)
        ? 0
        : meld.type === 'shominkan'
          ? 1
          : meld.tileIds.length;
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          drawnTile: undefined,
          canDiscard: false,
          handsLengths: [
            state.currentRound.handsLengths[0] - (pIdx === 0 ? removed : 0),
            state.currentRound.handsLengths[1] - (pIdx === 1 ? removed : 0),
            state.currentRound.handsLengths[2] - (pIdx === 2 ? removed : 0),
            state.currentRound.handsLengths[3] - (pIdx === 3 ? removed : 0),
          ],
          hand:
            action.payload.action.status.player === state.auth?.playerId
              ? state.currentRound.hand.filter(
                  (t) => !action.payload.action.status.meld.tileIds.includes(t)
                )
              : state.currentRound.hand,
          melds: [
            pIdx === 0
              ? updateMeld(state.currentRound.melds[0], meld)
              : state.currentRound.melds[0],
            pIdx === 1
              ? updateMeld(state.currentRound.melds[1], meld)
              : state.currentRound.melds[1],
            pIdx === 2
              ? updateMeld(state.currentRound.melds[2], meld)
              : state.currentRound.melds[2],
            pIdx === 3
              ? updateMeld(state.currentRound.melds[3], meld)
              : state.currentRound.melds[3],
          ],
          isFuriten: action.payload.action.status.isFuriten,
          actions: {
            ...state.currentRound.actions,
            canDoRon:
              action.payload.action.status.canRon && !action.payload.action.status.isFuriten,
          },
        },
      };
    }
    case 'INGRESS_END_OF_ROUND_CONFIRMATION':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          canDiscard: false,
          discardWaits: undefined,
          actions: { ...emptyActions },
          chiVariantsShown: false,
          ponVariantsShown: false,
          riichiDeclaration: false,
        },
        currentGame: {
          ...state.currentGame,
          roundConfirmationScreen: {
            deadWall: action.payload.action.deadWall,
            sessionEnded: action.payload.action.sessionEnded,
            revealedHands: action.payload.action.revealedHands,
            indicators: action.payload.action.indicators,
            status: action.payload.action.status,
            settlement: action.payload.action.settlement,
            confirmed: false,
          },
          scores: Object.fromEntries(
            Object.entries(action.payload.action.settlement.scores).map(([id, row]) => [
              id,
              row.after,
            ])
          ),
        },
      };
    case 'SHOW_PON_VARIANTS':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          ponVariantsShown: true,
          chiVariantsShown: false,
        },
      };
    case 'SHOW_CHI_VARIANTS':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          chiVariantsShown: true,
          ponVariantsShown: false,
        },
      };
    case 'TOGGLE_RIICHI':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          riichiDeclaration: !state.currentRound.riichiDeclaration,
        },
      };
    case 'INGRESS_RON_DECLARED':
      return {
        ...state,
        currentRound: {
          ...state.currentRound,
          canDiscard: false,
          discardWaits: undefined,
          riichiDeclaration: false,
          chiVariantsShown: false,
          ponVariantsShown: false,
          actions: {
            ...emptyActions,
            canDoRon:
              !action.payload.player.includes(state.auth?.playerId ?? 0) &&
              state.currentRound.actions.canDoRon,
          },
        },
      };
    case 'UPDATE_ACTING_PLAYERS':
      return {
        ...state,
        currentGame: {
          ...state.currentGame,
          actingPlayer: action.payload.actingPlayer,
          actingPlayerAction: action.payload.actingPlayerAction,
        },
      };
    case 'EGRESS_REQUEST_MATCHMAKING':
      return { ...state, matchmakingError: undefined };
    case 'DISCONNECT':
      return {
        ...state,
        auth: undefined,
        isWaitingForMatch: false,
        lobbyChatMessages: [],
        matchmakingError: undefined,
      };
    case 'CONNECT':
    case 'EGRESS_LEAVE_CHALLENGE':
    case 'EGRESS_LEAVE_AI':
    case 'EGRESS_CANCEL_MATCHMAKING':
    case 'EGRESS_DECISION_PRESENTED':
    case 'EGRESS_DECLARE_RON':
    case 'EGRESS_SEND_STICKER':
    case 'EGRESS_LOBBY_CHAT':
    case 'EGRESS_READY_TO_PLAY':
    case 'INGRESS_ABORT_DECLARED':
    case 'INGRESS_DRAW_DECLARED':
    case 'INGRESS_TSUMO_DECLARED':
    default:
      return state;
  }
}
