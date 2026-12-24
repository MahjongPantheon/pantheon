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

import type { BotWorker } from '../players/BotWorker';

/** A match-local participant; it does not impersonate a Frey account. */
export class BasicBotWorker implements BotWorker {
  private connected = false;

  constructor(public readonly playerId: number) {}

  connect() {
    this.connected = true;
  }
  disconnect() {
    this.connected = false;
  }

  react(action: EgressAction): PlayerIngressReaction | undefined {
    if (!this.connected) return;
    switch (action.type) {
      case 'egress_tileTaken':
        if (action.player === this.playerId) {
          return {
            type: 'discardTile',
            player: this.playerId,
            tile: action.status.takenTile,
            riichi: false,
          };
        }
        return;
      case 'egress_tileDiscarded':
        if (action.player === this.playerId) return;
        return { type: 'pass', player: this.playerId };
      case 'egress_ankanDeclared':
      case 'egress_shominkanDeclared':
        return { type: 'pass', player: this.playerId };
      case 'egress_endOfRoundConfirmation':
        return { type: 'confirm', player: this.playerId };
      case 'egress_abortDeclared':
      case 'egress_deadWallReady':
      case 'egress_drawDeclared':
      case 'egress_finalDataReady':
      case 'egress_handReady':
      case 'egress_playersReady':
      case 'egress_ronDeclared':
      case 'egress_tableState':
      case 'egress_tileTakenByOther':
      case 'egress_tsumoDeclared':
      case 'meldDeclared':
        break;
    }
  }
}
