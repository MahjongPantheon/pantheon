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

import { IGameWorker } from './IGameWorker';
import { GameStateManager } from './GameManager/GameStateManager';
import { CurrentState } from './CurrentState';
import { v4 } from 'uuid';

export class GameWorkerMock implements IGameWorker {
  // @ts-expect-error - assigned in fabric method, constructor is private
  protected _manager: GameStateManager;
  public static constructWithState(state: CurrentState) {
    const gameId = v4();
    const mock = new this();
    const manager = new GameStateManager(gameId, state, mock.pushAction.bind(mock));
    mock._manager = manager;
    return { mock, manager };
  }
  protected constructor() {}

  public async listenForMatchmakingRequests() {
    return Promise.resolve(function () {});
  }

  public mock: {
    expectPlayerReactionMeldDeclared?: PlayerReaction;
    expectPlayerReactionTileTaken?: PlayerReaction[];
    expectPlayersReactionShominkanDeclared?: PlayerReaction;
    expectPlayersReactionAnkanDeclared?: PlayerReaction;
    expectPlayersReactionTileDiscarded?: PlayerReaction[];
    originalStatus?: any;
  } = {};

  public async listenForEvents() {
    return Promise.resolve(function () {});
  }

  public async listenForStatusChanges() {
    return Promise.resolve(function () {});
  }

  mockDisconnectedPlayer(_gameId: string, _player: number, _retries = 5): Promise<void> {
    return Promise.resolve();
  }

  pushAction(
    _playerId: number,
    _gameId: string,
    action: EgressAction,
    _retries = 5
  ): Promise<void> {
    switch (action.type) {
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
        break;
      case 'meldDeclared':
        if (
          _playerId !== action.player ||
          (action.meld.type !== 'chi' && action.meld.type !== 'pon')
        )
          break;
        if (!this.mock.expectPlayerReactionMeldDeclared) {
          throw new Error('Mock for expectPlayerReactionMeldDeclared was not defined');
        }
        this._manager.onMeldDeclaredReactionReceived(this.mock.expectPlayerReactionMeldDeclared);
        break;
      case 'egress_tileTaken':
        if (
          !this.mock.expectPlayerReactionTileTaken ||
          this.mock.expectPlayerReactionTileTaken.length === 0
        ) {
          return Promise.resolve();
          //throw new Error('Mock for expectPlayerReactionTileTaken was not defined');
        }
        this._manager.onTileTakenReactionReceived(
          action.status,
          this.mock.expectPlayerReactionTileTaken.shift()!
        );
        break;
      case 'egress_endOfRoundConfirmation':
        this._manager.onEndRoundConfirm();
        break;
      case 'egress_shominkanDeclared':
        if (!this.mock.expectPlayersReactionShominkanDeclared) {
          throw new Error('Mock for expectPlayersReactionShominkanDeclared was not defined');
        }
        this._manager.onShominkanDeclaredReactionReceived(
          this.mock.originalStatus,
          this.mock.expectPlayersReactionShominkanDeclared
        );
        break;
      case 'egress_ankanDeclared':
        if (!this.mock.expectPlayersReactionAnkanDeclared) {
          throw new Error('Mock for expectPlayersReactionAnkanDeclared was not defined');
        }
        this._manager.onAnkanDeclaredReactionReceived(
          this.mock.originalStatus,
          this.mock.expectPlayersReactionAnkanDeclared
        );
        break;
      case 'egress_tileDiscarded':
        if (
          !this.mock.expectPlayersReactionTileDiscarded ||
          this.mock.expectPlayersReactionTileDiscarded.length === 0
        ) {
          return Promise.resolve();
          //throw new Error('Mock for expectPlayersReactionTileDiscarded was not defined');
        }
        const reaction =
          this.mock.expectPlayersReactionTileDiscarded.shift()! as ReactionDeclareRon;
        this._manager.onTileDiscardedReactionReceived(this.mock.originalStatus, reaction);
    }

    return Promise.resolve();
  }

  unmockDisconnectedPlayer(_gameId: string, _player: number): Promise<void> {
    return Promise.resolve();
  }
}
