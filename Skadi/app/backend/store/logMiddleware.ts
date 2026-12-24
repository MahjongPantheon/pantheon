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

import { isAction, type Middleware } from 'redux';

export const logging =
  (purpose: string): Middleware =>
  (_api) =>
  (next) =>
  (action) => {
    if (isAction(action)) {
      console.group(`${purpose}: ${action.type}`);
      console.log('Payload: ', 'payload' in action ? action.payload : undefined);
      console.groupEnd();
    }
    return next(action);
  };
