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

import { Connection } from '../Connection/Connection';

export function emitGameAction(socket: Connection, playerId: number, action: EgressAction) {
  switch (action.type) {
    case 'egress_playersReady':
      socket.emit('playersReady', { players: action.players });
      break;
    case 'egress_deadWallReady':
      socket.emit('deadWallReady', { indicators: action.indicators });
      break;
    case 'egress_handReady':
      socket.emit('handReady', { hand: action.hand });
      break;
    case 'egress_finalDataReady':
      socket.emit('finalDataReady', { scores: action.scores });
      break;
    case 'egress_tableState':
      socket.emit('tableState', {
        currentRound: action.currentRound,
        currentPlayer: action.currentPlayer,
        scores: action.scores,
        currentMoveIdx: action.currentMoveIdx,
        riichi: action.riichi,
        honbaCount: action.honbaCount,
        riichiCount: action.riichiCount,
        melds: action.melds,
        discards: action.discards,
      });
      break;
    case 'egress_tileTakenByOther':
      socket.emit('tileTakenByOther', {
        playerId: action.player,
        takenTile: -1,
        tilesRemaining: action.tilesRemaining,
      });
      break;
    // Actions requiring confirmation
    case 'egress_tileTaken':
      if (playerId === action.player) {
        socket.emit('tileTaken', { action });
      }
      break;
    case 'egress_tileDiscarded':
      socket.emit('tileDiscarded', { action });
      break;
    case 'meldDeclared':
      socket.emit('meldDeclared', { action });
      break;
    case 'egress_ankanDeclared':
      socket.emit('ankanDeclared', { action });
      break;
    case 'egress_shominkanDeclared':
      socket.emit('shominkanDeclared', { action });
      break;
    case 'egress_ronDeclared':
      socket.emit('ronDeclared', { player: action.player });
      break;
    case 'egress_tsumoDeclared':
      socket.emit('tsumoDeclared', { player: action.player });
      break;
    case 'egress_abortDeclared':
      socket.emit('abortDeclared', { player: action.player });
      break;
    case 'egress_drawDeclared':
      socket.emit('drawDeclared', undefined);
      break;
    case 'egress_endOfRoundConfirmation':
      socket.emit('endOfRoundConfirmation', { action });
      break;
    default:
  }
}
