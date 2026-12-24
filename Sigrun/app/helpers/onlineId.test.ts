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

import { describe, expect, it } from 'vitest';
import { EventType, PlatformType } from 'tsclients/proto/atoms.pb';
import { getOnlineIdGetter } from './onlineId';

const player = { tenhouId: 'tenhou-player', roninId: 'ronin-player' };

describe('online player id', () => {
  it.each([
    [PlatformType.PLATFORM_TYPE_TENHOUNET, 'tenhou-player'],
    [PlatformType.PLATFORM_TYPE_MAHJONGSOUL, 'tenhou-player'],
    [PlatformType.PLATFORM_TYPE_RONIN, 'ronin-player'],
  ])('shows the %s id of an online event player', (platformId, expected) => {
    const onlineId = getOnlineIdGetter({ type: EventType.EVENT_TYPE_ONLINE, platformId });
    expect(onlineId?.(player)).toBe(expected);
  });

  it('shows no id for offline events', () => {
    expect(
      getOnlineIdGetter({
        type: EventType.EVENT_TYPE_LOCAL,
        platformId: PlatformType.PLATFORM_TYPE_UNSPECIFIED,
      })
    ).toBeNull();
  });
});
