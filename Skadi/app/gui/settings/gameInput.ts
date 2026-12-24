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

export type GameInputSettings = { rightClick: boolean; doubleClick: boolean };
const memory: GameInputSettings = { rightClick: true, doubleClick: true };

/** Missing device preferences enable both shortcuts, including for new accounts. */
export function gameInputSettings(): GameInputSettings {
  for (const key of ['rightClick', 'doubleClick'] as const) {
    try {
      memory[key] = localStorage.getItem('skadi.input.' + key) !== 'false';
    } catch {
      /* Retain changes for this session when storage is unavailable. */
    }
  }
  return { ...memory };
}

export function setGameInputSetting(key: keyof GameInputSettings, enabled: boolean) {
  memory[key] = enabled;
  try {
    localStorage.setItem('skadi.input.' + key, String(enabled));
  } catch {
    /* The preference still applies for this session. */
  }
}
