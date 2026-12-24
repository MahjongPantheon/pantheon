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

import { chooseReaction, type PlayerView } from './strategy';

/** Transport-independent participant. Only public state and its own hand are accepted. */
export class ThoughtfulPlayer {
  view: PlayerView = { hand: [], melds: [], visible: [], seat: 0, round: 0, riichi: false };
  constructor(readonly player: number) {}

  snapshot(data: ServerSideServerToClientPayloads['gameSnapshot']) {
    this.view = {
      hand: [...data.hand],
      melds: data.melds[this.player] ?? [],
      // Indicators are tile values, not physical IDs; only physical observations go here.
      visible: [
        ...Object.values(data.discards).flat(),
        ...Object.values(data.melds)
          .flat()
          .flatMap((meld) => meld.tileIds),
      ],
      seat: (data.players.indexOf(this.player) - (data.currentRound % 4) + 4) % 4,
      round: data.currentRound,
      riichi: data.riichi[this.player] !== undefined,
    };
  }

  react(action: EgressAction): PlayerIngressReaction | undefined {
    if (action.type === 'egress_handReady') {
      this.view.hand = [...action.hand];
      this.view.riichi = false;
      this.view.melds = [];
    }
    if (
      action.type === 'egress_tileTaken' &&
      action.player === this.player &&
      !this.view.hand.includes(action.status.takenTile)
    )
      this.view.hand.push(action.status.takenTile);
    if (action.type === 'egress_tileDiscarded') {
      if (action.player === this.player) {
        this.view.hand = this.view.hand.filter((tile) => tile !== action.status.discardedTile);
        this.view.riichi ||= action.status.isRiichi;
        return;
      }
    }
    if (action.type === 'meldDeclared' && action.player === this.player) {
      this.view.hand = this.view.hand.filter((tile) => !action.meld.tileIds.includes(tile));
      this.view.melds.push(action.meld);
    }
    if (
      action.type === 'egress_endOfRoundConfirmation' ||
      action.type === 'egress_ankanDeclared' ||
      action.type === 'egress_shominkanDeclared' ||
      action.type === 'meldDeclared' ||
      action.type === 'egress_tileTaken' ||
      action.type === 'egress_tileDiscarded'
    )
      return chooseReaction(this.player, this.view, action);
  }
}
