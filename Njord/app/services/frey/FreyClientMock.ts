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

import { IFreyClient } from './IFreyClient';

export class FreyClientMock implements IFreyClient {
  constructor(protected authResult = true) {}

  authorize(_personId: number, _authToken: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      if (this.authResult) {
        resolve(this.authResult);
      } else {
        reject(new Error());
      }
    });
  }
}
