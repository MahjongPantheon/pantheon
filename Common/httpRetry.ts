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

/** Initial request plus eight retries: 50, 100, ... 6400 ms. */
export async function fetchWithBackoff(
  request: () => Promise<Response>,
  enabled: boolean,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
): Promise<Response> {
  for (let retry = 0; ; retry++) {
    try {
      const response = await request();
      if (
        !enabled ||
        retry === 8 ||
        !(response.status === 408 || response.status === 429 || response.status >= 500)
      )
        return response;
      await response.body?.cancel();
    } catch (error) {
      // Explicit cancellation is final. A per-attempt timeout may be retried.
      if (!enabled || retry === 8 || (error instanceof Error && error.name === 'AbortError'))
        throw error;
    }
    await sleep(50 * 2 ** retry);
  }
}

/** These mutations have durable receipts or set an explicit, repeatable value. */
const repeatableWrites = new Set([
  'OpenOnlineMessage',
  'ClaimOnlineMessage',
  'ClaimGamingAchievement',
  'CompleteOnlineWelcome',
  'BuyOnlineTicket',
  'SpendOnlineTicket',
  'BuyOnlineMagicTool',
  'ContributeOnlineOutfit',
  'BuyOnlineShopItem',
  'SelectOnlineShopItems',
  'SelectOnlineCharacter',
  'UnlockOnlineOutfit',
  'SelectOnlineOutfit',
  'RecordPantheonSession',
]);

export function retryableRpc(url: string) {
  const method = url.slice(url.lastIndexOf('/') + 1);
  return (
    method.startsWith('Get') ||
    method.startsWith('List') ||
    method === 'Me' ||
    method === 'QuickAuthorize' ||
    repeatableWrites.has(method)
  );
}
