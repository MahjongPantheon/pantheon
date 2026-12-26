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

import { InvalidInputError, NotFoundError } from '../errors.js';

const GAME_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REPLAY_PATH = /^\/play\/history\/([^/]+)\/?$/;
const WEB_PROTOCOL = /^https?:$/;
const DOWNLOAD_TIMEOUT_MS = 10000;
const DOWNLOAD_FAILED = 'Failed to download the replay from Ronin, please try again';

export function isRoninGameId(value: string): boolean {
  return GAME_ID.test(value);
}

export class RoninDownloader {
  /**
   * @param publicUrl - Address players open Ronin at; replay links must belong to it
   * @param internalUrl - Address replays are downloaded from
   */
  constructor(
    private readonly publicUrl: string,
    private readonly internalUrl: string
  ) {}

  getGameId(link: string): string {
    const url = URL.parse(link.trim());
    const gameId = url?.pathname.match(REPLAY_PATH)?.[1];
    const isRoninPage =
      !!url && WEB_PROTOCOL.test(url.protocol) && url.host === new URL(this.publicUrl).host;
    if (!isRoninPage || !gameId || !isRoninGameId(gameId)) {
      throw new InvalidInputError(
        `Invalid Ronin replay link, expected ${this.publicUrl}/play/history/<game id>`
      );
    }
    return gameId.toLowerCase();
  }

  /** The request address is built from the configured URL, never from the link a player sent. */
  async getReplay(gameId: string): Promise<string> {
    let response: Response;
    let content: string;
    try {
      response = await fetch(`${this.internalUrl}/api/replays/${gameId}/tenhou.xml`, {
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
      content = await response.text();
    } catch {
      throw new InvalidInputError(DOWNLOAD_FAILED);
    }

    if (response.status === 404) {
      throw new NotFoundError('Ronin has no replay of this game');
    }
    if (response.status === 422) {
      throw new InvalidInputError(
        'Ronin cannot export this game: it is unfinished or a three-player one'
      );
    }
    if (!response.ok || !content) {
      throw new InvalidInputError(DOWNLOAD_FAILED);
    }
    return content;
  }
}
