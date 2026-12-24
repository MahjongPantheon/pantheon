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

import * as process from 'node:process';

export class TestLog {
  protected _log: string[] = [];

  public add(str: string): void {
    if (process.env.NODE_ENV !== 'test') {
      return;
    }
    this._log.push(str);
  }

  public addReaction(str: string): void {
    if (process.env.NODE_ENV !== 'test') {
      return;
    }
    this._log.push('Player reaction received: ' + str);
  }

  public addDiscard(player: number, tile: number, hand: number[]): void {
    if (process.env.NODE_ENV !== 'test') {
      return;
    }
    this._log.push(`Player ${player} wants to discard tile ${tile} from hand [${hand.join(',')}]`);
  }

  public addAnkan(player: number, tiles: number[], hand: number[]): void {
    if (process.env.NODE_ENV !== 'test') {
      return;
    }
    this._log.push(
      `Player ${player} wants to declare ankan [${tiles.join(',')}] with hand [${hand.join(',')}]`
    );
  }

  public addShominkan(player: number, tile: number, hand: number[], melds: string): void {
    if (process.env.NODE_ENV !== 'test') {
      return;
    }
    this._log.push(
      `Player ${player} wants to declare shominkan with${tile} with hand [${hand.join(',')}] and melds [${melds}]`
    );
  }

  public addPon(player: number, tile: number, hand: number[]): void {
    if (process.env.NODE_ENV !== 'test') {
      return;
    }
    this._log.push(
      `Player ${player} wants to declare pon on ${tile} with hand [${hand.join(',')}]`
    );
  }

  public addChi(player: number, tile: number, hand: number[]): void {
    if (process.env.NODE_ENV !== 'test') {
      return;
    }
    this._log.push(
      `Player ${player} wants to declare chi on ${tile} with hand [${hand.join(',')}]`
    );
  }

  public addDaiminkan(player: number, tile: number, hand: number[]): void {
    if (process.env.NODE_ENV !== 'test') {
      return;
    }
    this._log.push(
      `Player ${player} wants to declare daiminkan on ${tile} with hand [${hand.join(',')}]`
    );
  }
}
