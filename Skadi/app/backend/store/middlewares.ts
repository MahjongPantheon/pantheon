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

import { saveDrawDiscard, saveKeepWin } from '../util/automation';
import { isAction, type Dispatch, type Middleware, type MiddlewareAPI } from 'redux';
import { AppActionTypes } from './actions';
import { TwirpApi, WebSocketApi } from '../api';
import { IClientState } from '../../types';
import { toActorSide } from '../util/toActorSide';
import { hasMeld } from '../util/hasMeld';
import { isGuestId } from '../../../../Common/guests';
import { PersonEx } from 'tsclients/proto/atoms.pb';
import { characterName } from '../../i18n/characters';
import { isPoolBotId, type PoolBotProfile } from '../../../../Common/botPool';

function cachePoolBots(
  mw: MiddlewareAPI<Dispatch<AppActionTypes>, IClientState>,
  profiles?: PoolBotProfile[]
) {
  for (const profile of profiles ?? []) {
    if (!isPoolBotId(profile.id)) continue;
    mw.dispatch({
      type: 'UPDATE_PLAYER_CACHE',
      payload: {
        ...PersonEx.initialize({ id: profile.id, title: profile.name }),
        characterId: profile.characterId,
        onlineRating: { personId: profile.id, rank: profile.rank, rating: profile.rating },
      },
    });
  }
}

function scheduleAnnouncementEnd(mw: MiddlewareAPI<Dispatch<AppActionTypes>, IClientState>) {
  const actors = mw.getState().currentGame.actingPlayer;
  setTimeout(() => {
    if (mw.getState().currentGame.actingPlayer !== actors) return;
    mw.dispatch({
      type: 'UPDATE_ACTING_PLAYERS',
      payload: { actingPlayer: undefined, actingPlayerAction: undefined },
    });
  }, 1100);
}

export const userActions =
  (api: WebSocketApi, twirpApi: TwirpApi): Middleware<{}, IClientState, Dispatch<AppActionTypes>> =>
  (mw) =>
  (next) =>
  (incomingAction) => {
    if (!isAction(incomingAction)) return next(incomingAction);
    const action = incomingAction as AppActionTypes;
    switch (action.type) {
      case 'EGRESS_SEND_STICKER':
        api.sendSticker(action.payload.stickerId);
        break;
      case 'INGRESS_PLAYER_STICKER':
      case 'INGRESS_LOBBY_CHAT_MODERATION':
      case 'INGRESS_LOBBY_PLAYERS':
      case 'INGRESS_LOBBY_PLAYER_MUTE':
      case 'INGRESS_LOBBY_MODERATION_FAILED':
      case 'INGRESS_AUTOMATION':
        next(action);
        saveDrawDiscard(mw.getState().automation?.drawDiscard ?? false);
        saveKeepWin(mw.getState().automation?.keepWin ?? false);
        break;
      case 'INGRESS_PLAYER_COSMETICS':
      case 'REPLAY_STATE':
        next(action);
        break;
      case 'EGRESS_DECISION_PRESENTED':
        api.decisionPresented(action.payload.requestId);
        break;
      case 'EGRESS_DECISION_TIMEOUT': {
        const state = mw.getState();
        const clock = state.timing?.clocks[state.auth?.playerId ?? 0];
        if (clock?.requestId !== action.payload.requestId) break;
        if (clock.kind === 'roundResults') mw.dispatch({ type: 'EGRESS_CONFIRM' });
        else {
          api.expireDecision(action.payload.requestId);
          next(action);
        }
        break;
      }
      case 'TOGGLE_AUTOMATION':
        if (
          !api.setAutomation(
            action.payload,
            !(mw.getState().automation?.[action.payload] ?? action.payload === 'sortHand')
          )
        ) {
          next(action);
          if (action.payload === 'drawDiscard')
            saveDrawDiscard(mw.getState().automation?.drawDiscard ?? false);
          if (action.payload === 'keepWin') saveKeepWin(mw.getState().automation?.keepWin ?? false);
        }
        break;
      case 'SET_CREDENTIALS':
        api.setPlayerId(action.payload.playerId).setAuthToken(action.payload.authToken);
        next(action);
        break;
      case 'CONNECT':
        api.connect();
        break;
      case 'DISCONNECT':
        api.disconnect();
        next(action);
        break;
      case 'SETUP_LISTENERS':
        if (mw.getState().listenersAlreadySetUp) {
          return;
        }
        api.on('friendlyRoom', (data) =>
          mw.dispatch({ type: 'INGRESS_FRIENDLY_ROOM', payload: data })
        );
        api.on('friendlyRoomFailed', (data) =>
          mw.dispatch({ type: 'INGRESS_FRIENDLY_FAILED', payload: data })
        );
        api.on('friendlyRoomLeft', () => mw.dispatch({ type: 'INGRESS_FRIENDLY_LEFT' }));
        api.onConnectionStatus((data) =>
          mw.dispatch({ type: 'SET_CONNECTION_STATUS', payload: data })
        );
        api.on('clientAuthResult', (data) =>
          mw.dispatch({ type: 'INGRESS_CLIENT_AUTH_RESULT', payload: data })
        );
        api.on('tournamentLobby', (data) =>
          mw.dispatch({ type: 'INGRESS_TOURNAMENT_LOBBY', payload: data })
        );
        api.on('lobbyEntered', (data) =>
          mw.dispatch({ type: 'INGRESS_LOBBY_ENTERED', payload: data })
        );
        api.on('lobbyExited', (data) =>
          mw.dispatch({ type: 'INGRESS_LOBBY_EXITED', payload: data })
        );
        api.on('lobbyChangeStats', (data) =>
          mw.dispatch({ type: 'INGRESS_LOBBY_CHANGE_STATS', payload: data })
        );
        api.on('lobbyChatMessage', (data) =>
          mw.dispatch({ type: 'INGRESS_LOBBY_CHAT_MESSAGE', payload: data })
        );
        api.on('lobbyChatModeration', (data) =>
          mw.dispatch({ type: 'INGRESS_LOBBY_CHAT_MODERATION', payload: data })
        );
        api.on('lobbyOnlinePlayers', (data) =>
          mw.dispatch({ type: 'INGRESS_LOBBY_PLAYERS', payload: data })
        );
        api.on('lobbyPlayerMuteChanged', (data) =>
          mw.dispatch({ type: 'INGRESS_LOBBY_PLAYER_MUTE', payload: data })
        );
        api.on('lobbyModerationFailed', (data) =>
          mw.dispatch({ type: 'INGRESS_LOBBY_MODERATION_FAILED', payload: data })
        );
        api.on('matchReady', (data) => mw.dispatch({ type: 'INGRESS_MATCH_READY', payload: data }));
        api.on('gameSnapshot', (data) =>
          mw.dispatch({ type: 'INGRESS_GAME_SNAPSHOT', payload: data })
        );
        api.on('matchEnded', (data) => mw.dispatch({ type: 'INGRESS_MATCH_ENDED', payload: data }));
        api.on('enterLobbyFailed', (data) =>
          mw.dispatch({ type: 'INGRESS_ENTER_LOBBY_FAILED', payload: data })
        );
        api.on('exitLobbyFailed', (data) =>
          mw.dispatch({ type: 'INGRESS_EXIT_LOBBY_FAILED', payload: data })
        );
        api.on('chatLobbyFailed', (data) =>
          mw.dispatch({ type: 'INGRESS_CHAT_LOBBY_FAILED', payload: data })
        );
        api.on('matchmakingFailed', (data) =>
          mw.dispatch({ type: 'INGRESS_MATCHMAKING_FAILED', payload: data })
        );
        api.on('matchmakingRequested', (data) =>
          mw.dispatch({ type: 'INGRESS_MATCHMAKING_REQUESTED', payload: data })
        );
        api.on('matchmakingCancelled', (data) =>
          mw.dispatch({ type: 'INGRESS_MATCHMAKING_CANCELLED', payload: data })
        );
        api.on('playersReady', (data) =>
          mw.dispatch({ type: 'INGRESS_PLAYERS_READY', payload: data })
        );
        api.on('deadWallReady', (data) =>
          mw.dispatch({ type: 'INGRESS_DEAD_WALL_READY', payload: data })
        );
        api.on('playerSticker', (data) =>
          mw.dispatch({ type: 'INGRESS_PLAYER_STICKER', payload: data })
        );
        api.on('matchAutomation', (data) =>
          mw.dispatch({ type: 'INGRESS_AUTOMATION', payload: data })
        );
        api.on('playerCosmetics', (data) =>
          mw.dispatch({ type: 'INGRESS_PLAYER_COSMETICS', payload: data })
        );
        api.on('handReady', (data) => mw.dispatch({ type: 'INGRESS_HAND_READY', payload: data }));
        api.on('finalDataReady', (data) =>
          mw.dispatch({ type: 'INGRESS_FINAL_DATA_READY', payload: data })
        );
        api.on('tableState', (data) => mw.dispatch({ type: 'INGRESS_TABLE_STATE', payload: data }));
        api.on('tileTakenByOther', (data) =>
          mw.dispatch({ type: 'INGRESS_TILE_TAKEN_BY_OTHER', payload: data })
        );
        api.on('tileTaken', (data) => mw.dispatch({ type: 'INGRESS_TILE_TAKEN', payload: data }));
        api.on('tileDiscarded', (data) =>
          mw.dispatch({ type: 'INGRESS_TILE_DISCARDED', payload: data })
        );
        api.on('meldDeclared', (data) =>
          mw.dispatch({ type: 'INGRESS_MELD_DECLARED', payload: data })
        );
        api.on('ankanDeclared', (data) =>
          mw.dispatch({ type: 'INGRESS_ANKAN_DECLARED', payload: data })
        );
        api.on('shominkanDeclared', (data) =>
          mw.dispatch({ type: 'INGRESS_SHOMINKAN_DECLARED', payload: data })
        );
        api.on('endOfRoundConfirmation', (data) =>
          mw.dispatch({ type: 'INGRESS_END_OF_ROUND_CONFIRMATION', payload: data })
        );
        api.on('ronDeclared', (data) =>
          mw.dispatch({ type: 'INGRESS_RON_DECLARED', payload: data })
        );
        api.on('tsumoDeclared', (data) =>
          mw.dispatch({ type: 'INGRESS_TSUMO_DECLARED', payload: data })
        );
        api.on('drawDeclared', () => mw.dispatch({ type: 'INGRESS_DRAW_DECLARED' }));
        api.on('abortDeclared', (data) =>
          mw.dispatch({ type: 'INGRESS_ABORT_DECLARED', payload: data })
        );
        next(action);
        break;
      case 'INGRESS_MATCH_READY': {
        const resuming = mw.getState().currentMatchId === action.payload.matchId;
        next(action);
        const challenge = action.payload.characterChallenge;
        cachePoolBots(mw, action.payload.poolBots);
        if (challenge)
          mw.dispatch({
            type: 'UPDATE_PLAYER_CACHE',
            payload: {
              ...PersonEx.initialize({
                id: challenge.targetPlayer,
                title: characterName(challenge.characterId),
              }),
              characterId: challenge.characterId,
            },
          });
        if (resuming) break;
        const ids = action.payload.players.filter((id) => id > 0 || isGuestId(id));
        if (ids.length) {
          mw.dispatch({ type: 'PLAYER_PROFILES_PENDING', payload: action.payload.matchId });
          void twirpApi
            .getPlayersInfo(ids)
            .then((people) => {
              if (mw.getState().currentMatchId !== action.payload.matchId) return;
              people.forEach((person) =>
                mw.dispatch({ type: 'UPDATE_PLAYER_CACHE', payload: person })
              );
            })
            .catch(() => {})
            .finally(() =>
              mw.dispatch({ type: 'PLAYER_PROFILES_READY', payload: action.payload.matchId })
            );
        }
        break;
      }
      case 'INGRESS_MELD_DECLARED': {
        const round = mw.getState().currentRound;
        const { player, meld } = action.payload.action;
        if (hasMeld(round.melds[round.tableState.players.indexOf(player)] ?? [], meld)) {
          next(action);
          break;
        }
        mw.dispatch({
          type: 'UPDATE_ACTING_PLAYERS',
          payload: {
            actingPlayer: [
              toActorSide(
                action.payload.action.player,
                mw.getState().currentRound.tableState.players,
                mw.getState().auth?.playerId ?? 0
              ) ?? 'self',
            ],
            actingPlayerAction: [
              action.payload.action.meld.type === 'ankan' ||
              action.payload.action.meld.type === 'daiminkan' ||
              action.payload.action.meld.type === 'shominkan'
                ? 'kan'
                : action.payload.action.meld.type,
            ],
          },
        });
        scheduleAnnouncementEnd(mw);
        next(action);
        break;
      }
      case 'INGRESS_ANKAN_DECLARED': // passthrough intended
      case 'INGRESS_SHOMINKAN_DECLARED': {
        const round = mw.getState().currentRound;
        const { player, meld } = action.payload.action.status;
        if (hasMeld(round.melds[round.tableState.players.indexOf(player)] ?? [], meld)) {
          next(action);
          break;
        }
        mw.dispatch({
          type: 'UPDATE_ACTING_PLAYERS',
          payload: {
            actingPlayer: [
              toActorSide(
                action.payload.action.status.player,
                mw.getState().currentRound.tableState.players,
                mw.getState().auth?.playerId ?? 0
              ) ?? 'self',
            ],
            actingPlayerAction: ['kan'],
          },
        });
        scheduleAnnouncementEnd(mw);
        next(action);
        break;
      }
      case 'INGRESS_RON_DECLARED':
        next(action);
        mw.dispatch({
          type: 'UPDATE_ACTING_PLAYERS',
          payload: {
            actingPlayer: action.payload.player.map(
              (p) =>
                toActorSide(
                  p,
                  mw.getState().currentRound.tableState.players,
                  mw.getState().auth?.playerId ?? 0
                ) ?? 'self'
            ),
            actingPlayerAction: action.payload.player.map(() => 'ron'),
          },
        });
        scheduleAnnouncementEnd(mw);
        break;
      case 'INGRESS_TSUMO_DECLARED':
        mw.dispatch({
          type: 'UPDATE_ACTING_PLAYERS',
          payload: {
            actingPlayer: [
              toActorSide(
                action.payload.player,
                mw.getState().currentRound.tableState.players,
                mw.getState().auth?.playerId ?? 0
              ) ?? 'self',
            ],
            actingPlayerAction: ['tsumo'],
          },
        });
        scheduleAnnouncementEnd(mw);
        next(action);
        break;
      case 'INGRESS_ABORT_DECLARED':
        if (action.payload.player) {
          mw.dispatch({
            type: 'UPDATE_ACTING_PLAYERS',
            payload: {
              actingPlayer: [
                toActorSide(
                  action.payload.player,
                  mw.getState().currentRound.tableState.players,
                  mw.getState().auth?.playerId ?? 0
                ) ?? 'self',
              ],
              actingPlayerAction: ['draw'],
            },
          });
          scheduleAnnouncementEnd(mw);
        }
        break;
      case 'INGRESS_TILE_DISCARDED': {
        const round = mw.getState().currentRound;
        const seat = round.tableState.players.indexOf(action.payload.action.player);
        if (action.payload.action.status.isRiichi && !round.riichi[seat]) {
          mw.dispatch({
            type: 'UPDATE_ACTING_PLAYERS',
            payload: {
              actingPlayer: [
                toActorSide(
                  action.payload.action.player,
                  mw.getState().currentRound.tableState.players,
                  mw.getState().auth?.playerId ?? 0
                ) ?? 'self',
              ],
              actingPlayerAction: ['riichi'],
            },
          });
          scheduleAnnouncementEnd(mw);
        }
        next(action);
        break;
      }

      case 'INGRESS_LOBBY_CHAT_MESSAGE':
        if (
          (action.payload.from > 0 || isGuestId(action.payload.from)) &&
          !mw.getState().playersDataCache[action.payload.from]
        ) {
          twirpApi.getPersonalInfo(action.payload.from).then((personalInfo) => {
            mw.dispatch({ type: 'UPDATE_PLAYER_CACHE', payload: personalInfo });
          });
        }
        next(action);
        break;

      case 'EGRESS_FRIENDLY_ROOM':
        next(action);
        api.friendlyRoom(action.payload.roomId);
        break;
      case 'EGRESS_FRIENDLY_READY':
        next(action);
        api.setFriendlyReady(action.payload.roomId, action.payload.ready);
        break;
      case 'EGRESS_FRIENDLY_BOT':
        next(action);
        api.setFriendlyBot(action.payload);
        break;
      case 'EGRESS_FRIENDLY_START':
        next(action);
        api.startFriendlyRoom(action.payload.roomId);
        break;
      case 'EGRESS_FRIENDLY_LEAVE': {
        const roomId = mw.getState().friendlyRoom?.id;
        next(action);
        api.leaveFriendlyRoom(roomId);
        break;
      }
      case 'EGRESS_TOURNAMENT_READY':
        next(action);
        api.tournamentReady(action.payload.lobby, action.payload.seatingId);
        break;

      case 'EGRESS_TOURNAMENT_UNREADY':
        next(action);
        api.tournamentUnready(action.payload.lobby, action.payload.seatingId);
        break;

      case 'EGRESS_REQUEST_MATCHMAKING':
        next(action);
        api.requestMatchmaking(
          action.payload.lobby,
          action.payload.withAi,
          action.payload.challengeId
        );
        break;
      case 'EGRESS_LEAVE_CHALLENGE':
        if (mw.getState().characterChallenge) api.leaveCharacterChallenge();
        break;
      case 'EGRESS_LEAVE_AI': {
        const state = mw.getState();
        if (
          (state.isAiMatch || state.canCancelMatch) &&
          !state.characterChallenge &&
          state.currentMatchId
        )
          api.leaveAiMatch(state.currentMatchId);
        break;
      }

      case 'EGRESS_READY_TO_PLAY':
        if (mw.getState().currentGame.greeting) api.readyToPlay();
        break;

      case 'EGRESS_CONFIRM':
        if (
          !mw.getState().currentGame.roundConfirmationScreen ||
          mw.getState().currentGame.roundConfirmationScreen?.confirmed
        )
          break;
        api.confirm();
        next(action);
        break;

      case 'EGRESS_CANCEL_MATCHMAKING':
        api.cancelMatchmaking(action.payload.lobby);
        break;

      case 'EGRESS_ENTER_LOBBY':
        api.enterLobby(action.payload.lobby);
        next(action);
        break;

      case 'EGRESS_LOBBY_CHAT':
        api.lobbyChat(action.payload.lobbyId, action.payload.message);
        next(action);
        break;
      case 'EGRESS_LOBBY_PLAYERS':
        next(action);
        api.lobbyOnlinePlayers(action.payload.lobby);
        break;
      case 'EGRESS_LOBBY_MUTE':
        next(action);
        api.setLobbyChatMute(action.payload.lobby, action.payload.personId, action.payload.muted);
        break;

      case 'EGRESS_DECLARE_RON':
        if (!mw.getState().currentRound.actions.canDoRon) break;
        api.ron();
        mw.dispatch({ type: 'CLEAR_USER_ACTIONS' });
        break;

      case 'EGRESS_DECLARE_TSUMO':
        api.tsumo();
        next(action);
        break;

      case 'EGRESS_DECLARE_ABORT':
        api.abort();
        next(action);
        break;

      case 'EGRESS_DISCARD_TILE': {
        api.discard(action.payload.tile, mw.getState().currentRound.riichiDeclaration);
        next(action);
        break;
      }

      case 'EGRESS_PASS': {
        next(action);
        api.pass();
        break;
      }

      case 'EGRESS_DECLARE_CHI': {
        api.chi(
          action.payload.meld.tileIds,
          action.payload.meld.takenId,
          action.payload.meld.takenFrom
        );
        next(action);
        break;
      }

      case 'EGRESS_DECLARE_PON': {
        api.pon(
          action.payload.meld.tileIds,
          action.payload.meld.takenId,
          action.payload.meld.takenFrom
        );
        next(action);
        break;
      }

      case 'EGRESS_DECLARE_DAIMINKAN': {
        api.daiminkan(
          action.payload.meld.tileIds,
          action.payload.meld.takenId,
          action.payload.meld.takenFrom
        );
        next(action);
        break;
      }

      case 'EGRESS_DECLARE_ANKAN': {
        api.ankan(action.payload.meld.tileIds);
        next(action);
        break;
      }

      case 'EGRESS_DECLARE_SHOMINKAN': {
        api.shominkan(
          action.payload.meld.tileIds,
          action.payload.meld.takenId,
          action.payload.meld.takenFrom,
          action.payload.meld.upgradeTileId
        );
        next(action);
        break;
      }

      case 'INGRESS_GAME_SNAPSHOT':
        next(action);
        if (mw.getState().currentMatchId === action.payload.matchId)
          cachePoolBots(mw, action.payload.poolBots);
        break;
      case 'CLEAR_USER_ACTIONS':
      case 'DECLINE_MELDS':
      case 'DISMISS_SESSION_RESULTS':
      case 'INGRESS_CHAT_LOBBY_FAILED':
      case 'INGRESS_CLIENT_AUTH_RESULT':
      case 'INGRESS_DEAD_WALL_READY':
      case 'INGRESS_DRAW_DECLARED':
      case 'INGRESS_END_OF_ROUND_CONFIRMATION':
      case 'INGRESS_ENTER_LOBBY_FAILED':
      case 'INGRESS_EXIT_LOBBY_FAILED':
      case 'INGRESS_FINAL_DATA_READY':
      case 'INGRESS_HAND_READY':
      case 'INGRESS_TOURNAMENT_LOBBY':
      case 'INGRESS_FRIENDLY_ROOM':
      case 'INGRESS_FRIENDLY_LEFT':
      case 'INGRESS_FRIENDLY_FAILED':
      case 'INGRESS_LOBBY_CHANGE_STATS':
      case 'INGRESS_LOBBY_ENTERED':
      case 'INGRESS_LOBBY_EXITED':
      case 'INGRESS_MATCHMAKING_CANCELLED':
      case 'INGRESS_MATCHMAKING_FAILED':
      case 'INGRESS_MATCHMAKING_REQUESTED':
      case 'INGRESS_MATCH_ENDED':
      case 'INGRESS_PLAYERS_READY':
      case 'INGRESS_TABLE_STATE':
      case 'INGRESS_TILE_TAKEN':
      case 'INGRESS_TILE_TAKEN_BY_OTHER':
      case 'SET_CONNECTION_STATUS':
      case 'SHOW_CHI_VARIANTS':
      case 'SHOW_PON_VARIANTS':
      case 'TOGGLE_RIICHI':
      case 'UPDATE_ACTING_PLAYERS':
      case 'PLAYER_PROFILES_READY':
      case 'PLAYER_PROFILES_PENDING':
      case 'UPDATE_PLAYER_CACHE':
      default:
        next(action);
    }
  };
