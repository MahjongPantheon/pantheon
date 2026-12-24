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

import { Dispatch, MiddlewareAPI } from 'redux';
import { IRiichiApi } from '../../services/IRiichiApi';
import { IAppState } from '../interfaces';
import {
  ADMIN_ACCESS_FAIL,
  ADMIN_ACCESS_INIT,
  ADMIN_ACCESS_SUCCESS,
  AppActionTypes,
  FORCE_LOGOUT,
  INIT_STATE,
  LOGIN_FAIL,
  LOGIN_INIT,
  LOGIN_SUCCESS,
  SET_CREDENTIALS,
  SELECT_EVENT,
  STARTUP_WITH_AUTH,
} from '../actions/interfaces';

export const adminAccess =
  (api: Pick<IRiichiApi, 'canAccessAdminPanel'>) =>
  (mw: MiddlewareAPI<Dispatch<AppActionTypes>, IAppState>) => {
    let generation = 0;
    return (next: Dispatch<AppActionTypes>) => (action: AppActionTypes) => {
      switch (action.type) {
        case FORCE_LOGOUT:
        case INIT_STATE:
        case LOGIN_INIT:
        case LOGIN_SUCCESS:
        case LOGIN_FAIL:
        case STARTUP_WITH_AUTH:
        case SET_CREDENTIALS:
        case SELECT_EVENT:
          // Invalidate requests even when the same account logs in again.
          generation++;
          break;
      }
      const result = next(action);
      if (action.type !== ADMIN_ACCESS_INIT) {
        return result;
      }
      const requestGeneration = ++generation;
      const personId = mw.getState().currentPlayerId;
      const eventId = mw.getState().currentEventId;
      if (!personId || !eventId) {
        return result;
      }
      api.canAccessAdminPanel(personId, eventId).then(
        (allowed) => {
          if (
            generation === requestGeneration &&
            mw.getState().currentPlayerId === personId &&
            mw.getState().currentEventId === eventId
          ) {
            mw.dispatch({ type: ADMIN_ACCESS_SUCCESS, payload: allowed });
          }
        },
        () => {
          if (
            generation === requestGeneration &&
            mw.getState().currentPlayerId === personId &&
            mw.getState().currentEventId === eventId
          ) {
            mw.dispatch({ type: ADMIN_ACCESS_FAIL });
          }
        }
      );
      return result;
    };
  };
