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

import { SkirnirService } from './Skirnir.js';

export class SkirnirServiceMock extends SkirnirService {
  static sessionStartingSoonCalls: Array<{ playerIds: number[]; eventId: number }> = [];
  static callRefereeCalls: Array<{ eventId: number; tableIndex: number }> = [];
  static disconnectedCalls: Array<{ eventId: number; tableId: number; playerId: number }> = [];

  override async messagePlayerDisconnected(
    eventId: number,
    tableId: number,
    playerId: number
  ): Promise<void> {
    SkirnirServiceMock.disconnectedCalls.push({ eventId, tableId, playerId });
  }

  override async messageSessionStartingSoon(playerIds: number[], eventId: number): Promise<void> {
    SkirnirServiceMock.sessionStartingSoonCalls.push({ playerIds: [...playerIds], eventId });
  }

  override async messageCallReferee(eventId: number, tableIndex: number): Promise<void> {
    SkirnirServiceMock.callRefereeCalls.push({ eventId, tableIndex });
  }

  protected override async _sendMessage(_telegramIds: string[], _message: string): Promise<void> {}
}
