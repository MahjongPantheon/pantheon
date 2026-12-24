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

export const embeddedLoginPath = '/profile/login/embedded';
export type EmbeddedLoginPayload =
  | { type: 'pantheon.login.complete' | 'pantheon.login.close' | 'pantheon.login.guest' }
  | { type: 'pantheon.login.ready'; height: number }
  | { type: 'pantheon.login.state'; locked: boolean }
  | { type: 'pantheon.login.language'; language: string }
  | { type: 'pantheon.login.error'; message: string };
export type EmbeddedLoginMessage = { nonce: string } & EmbeddedLoginPayload;

/** Notifications contain no identity or credentials; Skadi verifies its shared cookies. */
export function embeddedLoginTarget(search: string, referrer: string) {
  try {
    const query = new URLSearchParams(search);
    const origin = new URL(query.get('parentOrigin') ?? '').origin;
    const nonce = query.get('nonce') ?? '';
    if (
      !/^https?:\/\//.test(origin) ||
      origin !== new URL(referrer).origin ||
      !/^[a-f0-9]{32}$/.test(nonce)
    )
      return;
    return { origin, nonce };
  } catch {
    return;
  }
}

export function isEmbeddedLoginMessage(
  value: unknown,
  nonce: string
): value is EmbeddedLoginMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<EmbeddedLoginMessage>;
  if (message.nonce !== nonce) return false;
  switch (message.type) {
    case 'pantheon.login.complete':
    case 'pantheon.login.close':
    case 'pantheon.login.guest':
      return true;
    case 'pantheon.login.ready':
      return Number.isFinite(message.height) && message.height! > 0 && message.height! <= 4096;
    case 'pantheon.login.state':
      return typeof message.locked === 'boolean';
    case 'pantheon.login.language':
      return (
        typeof message.language === 'string' &&
        /^(en|ru|be|de|ko|jp|cn|ema)$/.test(message.language)
      );
    case 'pantheon.login.error':
      return typeof message.message === 'string' && message.message.length <= 1000;
    default:
      return false;
  }
}
