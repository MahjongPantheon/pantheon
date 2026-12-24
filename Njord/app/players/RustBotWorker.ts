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

import { decide, type PolicyContext, type PolicySettings } from 'rs-mahjong-bot-node';
import type { BotSnapshot, BotWorker } from './BotWorker';
import { fromNjord, toNjordReaction, type NjordMeld } from './rustBotAdapter';

/** Independent policy context for one explicitly requested AI participant. */
export class RustBotWorker implements BotWorker {
  private connected = false;
  private context: PolicyContext = {};
  private proposedCall?: PolicyContext;

  constructor(
    public readonly playerId: number,
    private readonly policy?: PolicySettings,
    public readonly responseDelayMs?: { min: number; max: number }
  ) {}

  connect() {
    this.connected = true;
  }

  disconnect() {
    this.connected = false;
    this.context = {};
    this.proposedCall = undefined;
  }

  react(action: EgressAction, snapshot: BotSnapshot): PlayerIngressReaction | undefined {
    if (!this.connected) return;
    switch (action.type) {
      case 'egress_handReady':
        this.context = {};
        this.proposedCall = undefined;
        return;
      case 'egress_endOfRoundConfirmation':
        return { type: 'confirm', player: this.playerId };
      case 'egress_tileTaken':
        if (action.player !== this.playerId) return;
        break;
      case 'meldDeclared':
        if (action.player !== this.playerId) this.proposedCall = undefined;
        if (
          action.player !== this.playerId ||
          (action.meld.type !== 'chi' && action.meld.type !== 'pon')
        )
          return;
        this.context = this.proposedCall ?? this.context;
        break;
      case 'egress_tileDiscarded':
        if (action.player === this.playerId) return;
        break;
      case 'egress_ankanDeclared':
      case 'egress_shominkanDeclared':
        if (action.status.player === this.playerId) return;
        break;
      case 'egress_abortDeclared':
      case 'egress_deadWallReady':
      case 'egress_drawDeclared':
      case 'egress_finalDataReady':
      case 'egress_playersReady':
      case 'egress_ronDeclared':
      case 'egress_tableState':
      case 'egress_tileTakenByOther':
      case 'egress_tsumoDeclared':
        return;
    }
    // Competing chi/pon proposals can lose the response window. Commit their
    // post-call assessment only when the engine confirms our own meld above.
    this.proposedCall = undefined;
    const request = fromNjord(
      snapshot,
      'status' in action && 'canRon' in action.status
        ? {
            ...action,
            status: { ...action.status, canRon: action.status.canRon && !action.status.isFuriten },
          }
        : action,
      this.playerId,
      {
        context: this.context,
        policy: this.policy,
        rules: snapshot.rules,
        doraIndicatorTiles: snapshot.doraIndicatorTiles,
      }
    );
    const decision = decide(request);
    if (decision.action.type === 'meld' && ['chi', 'pon'].includes(decision.action.meld.kind))
      this.proposedCall = decision.context;
    else this.context = decision.context;
    const reaction = toNjordReaction(decision, this.playerId, snapshot.players);
    if (
      reaction.type === 'discardTile' &&
      snapshot.discardableTiles?.length &&
      !snapshot.discardableTiles.includes(reaction.tile)
    )
      return { ...reaction, tile: snapshot.discardableTiles[0], riichi: false };
    if (reaction.type === 'declareMeld') {
      return {
        ...reaction,
        meld: this.engineMeld(reaction.meld, snapshot),
      };
    }
    return reaction;
  }

  private engineMeld(meld: NjordMeld, snapshot: BotSnapshot): Meld {
    if (meld.type === 'ankan') return { type: 'ankan', tileIds: meld.tileIds };
    if (meld.takenId === undefined || meld.takenFrom === undefined)
      throw new Error('Called meld requires a source and physical tile');
    const called = { tileIds: meld.tileIds, takenId: meld.takenId, takenFrom: meld.takenFrom };
    if (meld.type === 'shominkan') {
      const upgradeTileId = meld.tileIds.find((tile) => snapshot.hand.includes(tile));
      if (upgradeTileId === undefined)
        throw new Error('Added kan requires a concealed upgrade tile');
      return { ...called, type: 'shominkan', upgradeTileId };
    }
    return { ...called, type: meld.type };
  }
}
