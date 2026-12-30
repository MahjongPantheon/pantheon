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

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PlatformType } from 'tsclients/proto/atoms.pb';
import { globals, globalsCtx } from '../hooks/globals';
import { modalsCtx } from '../hooks/modals';
import { AddOnlineReplayModal } from './AddOnlineReplayModal';

const addOnlineGame = vi.hoisted(() => vi.fn());
vi.mock('../hooks/api', () => ({ useApi: () => ({ addOnlineGame }) }));
vi.mock('../hooks/i18n', () => ({ useI18n: () => ({ _t: (message: string) => message }) }));

const tenhouLink = 'http://tenhou.net/0/?log=2026010100gm-0001-0000-12345678';
const roninLink =
  'https://ronin.mahjong.click/play/history/6277d442-071d-45a6-9060-f56731e35d78?seat=1';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  addOnlineGame.mockRejectedValue({ code: 'not_found', msg: 'Ronin has no replay of this game' });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function submit(platformType: PlatformType, link: string) {
  render(
    <MantineProvider>
      <globalsCtx.Provider
        value={{ ...globals, data: { ...globals.data, eventId: [42], platformType } }}
      >
        <modalsCtx.Provider
          value={{ onlineModalShown: true, showOnlineModal: vi.fn(), hideOnlineModal: vi.fn() }}
        >
          <AddOnlineReplayModal />
        </modalsCtx.Provider>
      </globalsCtx.Provider>
    </MantineProvider>
  );
  fireEvent.change(screen.getByTestId('sigrun-add-online-game-replay-url'), {
    target: { value: link },
  });
  fireEvent.click(screen.getByTestId('sigrun-add-online-game-submit'));
}

it.each([
  [PlatformType.PLATFORM_TYPE_TENHOUNET, tenhouLink],
  [PlatformType.PLATFORM_TYPE_RONIN, roninLink],
])(
  'sends a replay link of the event platform %s and shows a server refusal',
  async (type, link) => {
    submit(type, link);
    expect(addOnlineGame).toHaveBeenCalledWith(42, link);
    expect(await screen.findByText('Ronin has no replay of this game')).toBeTruthy();
  }
);

it.each([
  [PlatformType.PLATFORM_TYPE_TENHOUNET, roninLink],
  [PlatformType.PLATFORM_TYPE_RONIN, tenhouLink],
  [PlatformType.PLATFORM_TYPE_RONIN, 'https://ronin.mahjong.click/play/history/1'],
])('refuses a link that does not fit the event platform %s', (type, link) => {
  submit(type, link);
  expect(addOnlineGame).not.toHaveBeenCalled();
  expect(screen.getByText(/Replay link is invalid/)).toBeTruthy();
});
