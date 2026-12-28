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

export const tileModels = ['rounded', 'sharp'] as const;
export type TileModel = (typeof tileModels)[number];
export const isTileModel = (value: unknown): value is TileModel =>
  tileModels.some((model) => model === value);
const listeners = new Set<() => void>();
let modelFallback: TileModel = 'rounded';
let sloppyFallback = true;
let labelsFallback = false;
let fullDoraFallback = false;
function read(key: string) {
  try {
    return localStorage.getItem(`skadi.${key}`);
  } catch {
    return null;
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(`skadi.${key}`, value);
  } catch {
    // Keep the session preference when persistence is unavailable.
  }
  for (const listener of listeners) listener();
}
export function tileModel(): TileModel {
  const stored = read('tileModel');
  if (isTileModel(stored)) modelFallback = stored;
  return modelFallback;
}
export function setTileModel(value: TileModel) {
  if (!isTileModel(value)) return;
  modelFallback = value;
  save('tileModel', value);
}
export function sloppyDiscard(): boolean {
  const stored = read('sloppyDiscard');
  if (stored === 'true' || stored === 'false') sloppyFallback = stored === 'true';
  return sloppyFallback;
}
export function setSloppyDiscard(value: boolean) {
  if (typeof value !== 'boolean') return;
  sloppyFallback = value;
  save('sloppyDiscard', String(value));
}
export function tileLabels(): boolean {
  const stored = read('tileLabels');
  if (stored === 'true' || stored === 'false') labelsFallback = stored === 'true';
  return labelsFallback;
}
export function setTileLabels(value: boolean) {
  if (typeof value !== 'boolean') return;
  labelsFallback = value;
  save('tileLabels', String(value));
}
export function fullDoraHighlight(): boolean {
  const stored = read('fullDoraHighlight');
  if (stored === 'true' || stored === 'false') fullDoraFallback = stored === 'true';
  return fullDoraFallback;
}
export function setFullDoraHighlight(value: boolean) {
  if (typeof value !== 'boolean') return;
  fullDoraFallback = value;
  save('fullDoraHighlight', String(value));
}
export function onTileAppearance(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
