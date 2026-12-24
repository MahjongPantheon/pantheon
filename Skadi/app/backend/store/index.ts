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

import {
  legacy_createStore as createStore,
  applyMiddleware,
  Store as ReduxStore,
  compose,
  Reducer,
  Dispatch,
} from 'redux';
import { reduceReducers } from '../util/reduceReducers';
import { logging } from './logMiddleware';
import { AppActionTypes } from './actions';
import { basicReducer } from './reducers';
import { userActions } from './middlewares';
import type { TwirpApi, WebSocketApi } from '../api';
import { initialAutomation } from '../util/automation';
import { IClientState } from '../../types';

const nullState: IClientState = {
  playersDataCache: {},
  currentRound: {
    doraHighlights: true,
    waitPopups: true,
    tableState: {
      diceValue: 0, // todo
      currentRound: 0,
      honbaCount: 0,
      riichiOnTable: 0,
      players: [],
      currentTurn: 0,
    },
    wallLengths: [0, 0],
    doraIndicators: [],
    handsLengths: [0, 0, 0, 0],
    hand: [],
    melds: [[], [], [], []],
    playerIndex: 0,
    discards: [[], [], [], []],
    actions: {
      canDoChi: undefined,
      canDoPon: undefined,
      canDoDaiminkan: false,
      canDoShominkan: undefined,
      canDoRiichi: undefined,
      canDoRon: false,
      canDoTsumo: false,
      canDoAnkan: false,
      canDoAbort: false,
    },
    riichi: [false, false, false, false],
    riichiOnTile: [undefined, undefined, undefined, undefined],
  },
  currentGame: {
    scores: [],
    playersData: [],
    roundConfirmationScreen: undefined,
  },
};

export class ClientStore {
  private readonly store: ReduxStore<IClientState>;

  constructor(api?: WebSocketApi, twirpApi?: TwirpApi) {
    const debugStore =
      import.meta.env.DEV && new URLSearchParams(window.location.search).has('debugStore');
    const reducer = reduceReducers({ ...nullState, automation: initialAutomation() }, [
      basicReducer,
    ]);
    const middleware = applyMiddleware(
      ...(debugStore ? [logging('⇨ [store]')] : []),
      ...(api && twirpApi ? [userActions(api, twirpApi)] : [])
    );
    const devtools = (
      window as Window & {
        __REDUX_DEVTOOLS_EXTENSION_COMPOSE__?: (options: {
          trace: boolean;
          traceLimit: number;
        }) => typeof compose;
      }
    ).__REDUX_DEVTOOLS_EXTENSION_COMPOSE__;
    const composeEnhancers =
      import.meta.env.DEV && devtools ? devtools({ trace: debugStore, traceLimit: 25 }) : compose;

    this.store = createStore(
      reducer as Reducer<IClientState, AppActionTypes>,
      composeEnhancers(middleware)
    );
  }

  get dispatch(): Dispatch<AppActionTypes> {
    return this.store.dispatch.bind(this.store);
  }

  public get redux(): ReduxStore<IClientState> {
    return this.store;
  }
}
