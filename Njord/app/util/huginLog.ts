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

export function huginLog(system: 'worker' | 'server', err: Error, context: string | undefined) {
  console.error(`${system} | Context: ${context} | Details: ${err.message}`);
  fetch(process.env.HUGIN_URL ?? 'http://hugin.pantheon.local/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: `Njord [${system}]`,
      error: `Context: ${context} | Details: ${err.message}`,
    }),
  }).catch(() => {
    console.error('Failed to send log to Hugin');
  });
}
