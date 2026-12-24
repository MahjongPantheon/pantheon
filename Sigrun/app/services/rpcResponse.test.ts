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

import { AddOnlineReplay, GamesAddOnlineReplayResponse } from 'tsclients/proto/mimir.pb';
import { handleRpcResponse } from './rpcResponse';

vi.mock('../env', () => ({ env: { urls: { hugin: 'https://hugin.example' } } }));
afterEach(() => vi.unstubAllGlobals());

function addReplay(response: Response) {
  return AddOnlineReplay(
    { eventId: 1, link: 'https://tenhou.net/0/?log=example' },
    {
      baseURL: 'https://mimir.example',
      rpcTransport: async (url) => handleRpcResponse(response, url),
    }
  );
}

it('leaves successful replay responses readable for protobuf decoding', async () => {
  const expected = GamesAddOnlineReplayResponse.initialize();
  const response = new Response(Uint8Array.from(GamesAddOnlineReplayResponse.encode(expected)));
  await expect(addReplay(response)).resolves.toEqual(expected);
  expect(response.bodyUsed).toBe(true);
});

it.each([
  [409, 'already_exists', 'Replay already exists'],
  [400, 'invalid_argument', 'Replay link is invalid'],
  [500, 'internal', 'Import failed'],
])(
  'preserves the actual HTTP %s replay error instead of reading the body twice',
  async (status, code, msg) => {
    const response = Response.json({ code, msg }, { status });
    await expect(addReplay(response)).rejects.toMatchObject({ code, msg });
    expect(response.bodyUsed).toBe(true);
  }
);

it('lets Twirp decode non-JSON proxy errors from the original body', async () => {
  await expect(addReplay(new Response('Bad gateway', { status: 502 }))).rejects.toMatchObject({
    code: 'unavailable',
    meta: { body: 'Bad gateway' },
  });
});

it('retains reporting and the useful cause for internal server errors', async () => {
  const report = vi.fn().mockResolvedValue(new Response());
  vi.stubGlobal('fetch', report);
  const response = Response.json(
    { code: 'internal', msg: 'server error', meta: { cause: 'Import failed' } },
    { status: 500 }
  );
  await expect(addReplay(response)).rejects.toThrow('Import failed');
  expect(report).toHaveBeenCalledExactlyOnceWith(
    'https://hugin.example',
    expect.objectContaining({ method: 'POST' })
  );
  expect(response.bodyUsed).toBe(false);
});
