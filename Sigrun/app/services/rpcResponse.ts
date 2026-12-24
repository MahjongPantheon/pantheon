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

import { env } from '../env';

export async function handleRpcResponse(response: Response, url: string): Promise<Response> {
  if (response.ok) return response;

  let error;
  try {
    // Twirp still needs to read the original response to decode its error.
    error = await response.clone().json();
  } catch {
    // Let Twirp report non-JSON proxy errors using the original response body.
    return response;
  }
  if (error?.code === 'internal' && error.meta?.cause) {
    void fetch(env.urls.hugin, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'Sigrun [twirp]',
        error: `From: ${typeof window !== 'undefined' && window.location.href} | To: ${url} | Details: ${error.meta.cause}`,
      }),
    });
    throw new Error(error.meta.cause);
  }
  return response;
}
