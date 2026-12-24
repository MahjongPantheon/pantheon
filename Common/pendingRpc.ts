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

// Preserve a logical submission across failed requests and page reloads.
// Callers supply either a client UUID or the server-issued next-round token.
const pending = new Map<string, string>();

export async function pendingRpc<T>(
  scope: string,
  request: unknown,
  newKey: () => string,
  send: (key: string) => Promise<T>
): Promise<T> {
  const storageKey = `pantheon:pending-rpc:${scope}:${JSON.stringify(request)}`;
  let key = pending.get(storageKey);
  try {
    key ??= sessionStorage.getItem(storageKey) ?? undefined;
  } catch {
    // Storage may be unavailable; retain protection for this page's lifetime.
  }
  key ??= newKey();
  pending.set(storageKey, key);
  try {
    sessionStorage.setItem(storageKey, key);
  } catch {
    // Keep the in-memory entry when browser storage is unavailable.
  }
  const forget = () => {
    if (pending.get(storageKey) === key) pending.delete(storageKey);
    try {
      if (sessionStorage.getItem(storageKey) === key) sessionStorage.removeItem(storageKey);
    } catch {
      // Browser storage may be unavailable.
    }
  };
  let result: T;
  try {
    result = await send(key);
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      ['failed_precondition', 'already_exists'].includes(String(error.code))
    ) {
      forget();
    }
    throw error;
  }
  forget();
  return result;
}
