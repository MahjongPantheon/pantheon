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

import { emitGameAction } from './emitGameAction';
import { WorkerConnector } from '../WorkerConnector/WorkerConnector';
import { huginLog } from '../../util/huginLog';
import { Connection } from '../Connection/Connection';

export class GameManager {
  protected _currentGameId?: string;
  protected _personId?: number;
  public constructor(
    protected _connector: WorkerConnector,
    protected _socket: Connection
  ) {}

  public setPersonId(personId: number) {
    this._personId = personId;
  }

  public async listenForEvents() {
    if (!this._personId) {
      return () => {};
    }

    this._connector.listenForEvents(this._personId);
    this._connector.onActionReceived(this._processEgressAction.bind(this));
    const stopIngress = this._processIngressActions();
    const stopEgress = await this.handleGameEvents();

    return () => {
      stopIngress();
      stopEgress();
      this._connector.dropListener(this._personId!);
    };
  }

  public handleGameEvents() {
    return this._connector.onGameEventReceived(({ gameId, event }) => {
      if (gameId !== this._currentGameId) {
        return;
      }

      switch (event.type) {
        case 'egress_ronDeclared':
          this._socket.emit('ronDeclared', { player: event.player }).catch(() => {
            huginLog('server', new Error('Failed to notify ron event.'), 'Game manager');
          });
          break;
        case 'egress_tsumoDeclared':
          this._socket.emit('tsumoDeclared', { player: event.player }).catch(() => {
            huginLog('server', new Error('Failed to notify tsumo event.'), 'Game manager');
          });
          break;
        case 'egress_drawDeclared':
          this._socket.emit('drawDeclared', undefined).catch(() => {
            huginLog('server', new Error('Failed to notify draw event.'), 'Game manager');
          });
          break;
        case 'egress_abortDeclared':
          this._socket.emit('abortDeclared', { player: event.player }).catch(() => {
            huginLog('server', new Error('Failed to notify abortive draw event.'), 'Game manager');
          });
          break;
        case 'egress_gameQueueAppended':
          break;
        default:
      }
    });
  }

  protected _processIngressActions() {
    this._socket.on('pass', ({ player, inResponseTo }) => {
      if (!this._currentGameId) {
        return;
      }
      this._connector.pushAction(
        this._currentGameId,
        {
          type: 'pass',
          player,
        },
        inResponseTo
      );
    });

    this._socket.on('confirm', ({ player, inResponseTo }) => {
      if (!this._currentGameId) {
        return;
      }
      this._connector.pushAction(
        this._currentGameId,
        {
          type: 'confirm',
          player,
        },
        inResponseTo
      );
    });

    this._socket.on('discardTile', ({ player, tile, riichi, inResponseTo }) => {
      if (!this._currentGameId) {
        return;
      }
      this._connector.pushAction(
        this._currentGameId,
        {
          type: 'discardTile',
          player,
          tile,
          riichi,
        },
        inResponseTo
      );
    });

    this._socket.on('declareMeld', ({ player, meld, inResponseTo }) => {
      if (!this._currentGameId) {
        return;
      }
      this._connector.pushAction(
        this._currentGameId,
        {
          type: 'declareMeld',
          player,
          meld,
        },
        inResponseTo
      );
    });

    this._socket.on('declareRon', ({ player, inResponseTo }) => {
      if (!this._currentGameId) {
        return;
      }
      this._connector.pushAction(
        this._currentGameId,
        {
          type: 'declareRon',
          player,
        },
        inResponseTo
      );
    });

    this._socket.on('declareTsumo', ({ player, inResponseTo }) => {
      if (!this._currentGameId) {
        return;
      }
      this._connector.pushAction(
        this._currentGameId,
        {
          type: 'declareTsumo',
          player,
        },
        inResponseTo
      );
    });

    this._socket.on('declareKyushukyuhai', ({ player, inResponseTo }) => {
      if (!this._currentGameId) {
        return;
      }
      this._connector.pushAction(
        this._currentGameId,
        {
          type: 'declareKyushukyuhai',
          player,
        },
        inResponseTo
      );
    });

    return () => this._socket.destroy();
  }

  protected _processEgressAction(playerId: number, gameId: string, action: EgressAction) {
    this._currentGameId ??= gameId;
    emitGameAction(this._socket, playerId, action);
  }
}
