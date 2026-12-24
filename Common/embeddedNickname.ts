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

export const embeddedNicknamePath = '/profile/nickname/embedded';

export type EmbeddedNicknamePayload =
  | { type: 'pantheon.nickname.ready'; height: number }
  | { type: 'pantheon.nickname.complete' }
  | { type: 'pantheon.nickname.language'; language: string };
export type EmbeddedNicknameMessage = { nonce: string } & EmbeddedNicknamePayload;

/** Messages carry presentation state only. The parent reloads the name from Frey. */
export function isEmbeddedNicknameMessage(
  value: unknown,
  nonce: string
): value is EmbeddedNicknameMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<EmbeddedNicknameMessage>;
  if (message.nonce !== nonce) return false;
  switch (message.type) {
    case 'pantheon.nickname.complete':
      return true;
    case 'pantheon.nickname.ready':
      return Number.isFinite(message.height) && message.height! > 0 && message.height! <= 4096;
    case 'pantheon.nickname.language':
      return (
        typeof message.language === 'string' &&
        /^(en|ru|be|de|ko|jp|cn|ema)$/.test(message.language)
      );
    default:
      return false;
  }
}
