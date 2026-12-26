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

import { vi } from 'vitest';
import { RoninDownloader } from './RoninDownloader.js';

const gameId = '6277d442-071d-45a6-9060-f56731e35d78';
const downloader = new RoninDownloader('https://ronin.example', 'http://ronin.internal:8800');

describe('RoninDownloader', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    `https://ronin.example/play/history/${gameId}`,
    `http://ronin.example/play/history/${gameId}/`,
    ` https://ronin.example/play/history/${gameId.toUpperCase()}?seat=1&round=2&step=3 `,
  ])('finds the game id in %s', (link) => {
    expect(downloader.getGameId(link)).toBe(gameId);
  });

  it.each([
    'not a link',
    `https://other.example/play/history/${gameId}`,
    `ftp://ronin.example/play/history/${gameId}`,
    'https://ronin.example/play/history/not-a-game',
    `https://ronin.example/play/history/${gameId}/../../admin`,
    'https://tenhou.net/0/?log=2026010100gm-0001-0000-12345678',
  ])('rejects %s', (link) => {
    expect(() => downloader.getGameId(link)).toThrow(
      expect.objectContaining({ msg: expect.stringContaining('Invalid Ronin replay link') })
    );
  });

  it('downloads the log from the internal address', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('<mjloggm/>'));
    vi.stubGlobal('fetch', fetch);
    await expect(downloader.getReplay(gameId)).resolves.toBe('<mjloggm/>');
    expect(fetch.mock.calls[0][0]).toBe(
      `http://ronin.internal:8800/api/replays/${gameId}/tenhou.xml`
    );
  });

  it.each([
    [404, 'Not found', 'Ronin has no replay of this game'],
    [422, 'No export', 'unfinished or a three-player one'],
    [502, 'Failed', 'Failed to download the replay from Ronin'],
    [200, '', 'Failed to download the replay from Ronin'],
  ])('explains a %i answer', async (status, body, message) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status })));
    await expect(downloader.getReplay(gameId)).rejects.toMatchObject({
      msg: expect.stringContaining(message),
    });
  });

  it('explains an unreachable Ronin', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(downloader.getReplay(gameId)).rejects.toMatchObject({
      msg: expect.stringContaining('Failed to download the replay'),
    });
  });
});
