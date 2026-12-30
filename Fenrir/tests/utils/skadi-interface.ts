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

import { authUi } from './skadi-auth';
import { expect, type Page } from '@playwright/test';

export type ApplicationControl = {
  name: string;
  type: string;
  visible: boolean;
  enabled: boolean;
  text?: string;
  label?: string;
  color?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  source?: string;
  asset?: string;
  textAlign?: string;
  alpha: number;
  naturalWidth?: number;
  naturalHeight?: number;
  metadata?: {
    label?: string;
    characterId?: string;
    headSize?: number;
    headCenter?: number;
    widthPerHead?: number;
    baseLeft?: number;
    duration?: number;
    mirrored?: boolean;
    visualOffsetX?: number;
    artworkUploads?: number;
    contentPadding?: number;
    value?: number;
    minimum?: number;
    maximum?: number;
    textWidth?: number;
  };
  bounds: { x: number; y: number; width: number; height: number };
};

declare global {
  interface Window {
    __skadiUi: {
      controls(): ApplicationControl[];
      state(): {
        screen: string;
        currentLobby: number;
        viewed: string;
        selected: string;
        pending: boolean;
        headerPhase?: 'idle' | 'disappearing' | 'moving' | 'appearing';
      };
      scroll(name: string, value: number): void;
      frame(): Promise<void>;
      graphics(): Array<{ source: string; loaded: boolean }>;
    };
  }
}

export async function interfaceControls(page: Page) {
  return page.evaluate(() => window.__skadiUi.controls());
}

export async function clickInterface(page: Page, name: string) {
  if (name === 'login-submit') {
    await authUi(page).getByTestId('forseti-login-submit').click();
    return;
  }
  await page.evaluate(() => window.__skadiUi.frame());
  let picked: ApplicationControl | undefined;
  await expect
    .poll(async () => {
      picked = (await interfaceControls(page)).find((control) => control.name === name);
      return (
        !!picked?.enabled &&
        picked.visible &&
        picked.alpha > 0.99 &&
        picked.bounds.x >= 0 &&
        picked.bounds.y >= 0 &&
        picked.bounds.width > 0 &&
        picked.bounds.height > 0
      );
    })
    .toBe(true);
  const bounds = picked!.bounds;
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
}

export async function interfaceScreen(
  page: Page,
  name: string,
  timeout = name === 'login' ? 30_000 : 5000
) {
  await expect
    .poll(() => page.evaluate(() => window.__skadiUi?.state().screen), {
      timeout,
    })
    .toBe(name);
  await page.evaluate(() => window.__skadiUi.frame());
  await expect
    .poll(() => page.evaluate(() => window.__skadiUi.state().headerPhase ?? 'idle'))
    .toBe('idle');
}
