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

export type AutomationOptions = {
  sortHand: boolean;
  win: boolean;
  passMelds: boolean;
  drawDiscard: boolean;
  keepWin?: boolean;
};
export const defaultAutomation: AutomationOptions = {
  sortHand: true,
  win: false,
  passMelds: false,
  drawDiscard: false,
  keepWin: false,
};
const storageKey = 'skadi.automaticDrawDiscard';
const keepWinKey = 'skadi.keepAutomaticWin';
let rememberedKeepWin = false;
export function initialAutomation(): AutomationOptions {
  try {
    rememberedKeepWin = localStorage.getItem(keepWinKey) === 'true';
    return {
      ...defaultAutomation,
      drawDiscard: localStorage.getItem(storageKey) === 'true',
      keepWin: rememberedKeepWin,
    };
  } catch {
    return { ...defaultAutomation, keepWin: rememberedKeepWin };
  }
}
export function saveKeepWin(enabled: boolean) {
  rememberedKeepWin = enabled;
  try {
    localStorage.setItem(keepWinKey, String(enabled));
  } catch {
    /* Keep this session's preference if storage is disabled. */
  }
}
export function saveDrawDiscard(enabled: boolean) {
  try {
    localStorage.setItem(storageKey, String(enabled));
  } catch {
    /* Storage may be disabled. */
  }
}
export function nextRoundAutomation(
  options = defaultAutomation,
  newMatch = false
): AutomationOptions {
  return {
    ...defaultAutomation,
    drawDiscard: options.drawDiscard,
    keepWin: options.keepWin === true,
    win: !newMatch && options.keepWin === true && options.win,
  };
}
