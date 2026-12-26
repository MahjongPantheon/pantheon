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

import { EventData, EventType, PlatformType, RulesetConfig } from 'tsclients/proto/atoms.pb';
import { makeEventData } from './eventData';
import type { FormFields } from './types';

const makeForm = (type: EventType, platformId: PlatformType): FormFields => ({
  event: EventData.initialize({ type, platformId, lobbyId: 1234 }),
  ruleset: {
    ...RulesetConfig.initialize({ gameExpirationTime: 87600, chipsValue: 500, startPoints: 25000 }),
    allowedYaku: { 1: true, 2: false },
    yakuWithPao: { 19: true },
    doubleYakuman: { 40: true, 41: false },
  },
});

it('clears the settings hidden for Ronin and keeps the rest', () => {
  const data = makeEventData(
    makeForm(EventType.EVENT_TYPE_ONLINE, PlatformType.PLATFORM_TYPE_RONIN)
  );
  expect(data.lobbyId).toBe(0);
  expect(data.rulesetConfig).toMatchObject({
    gameExpirationTime: 0,
    chipsValue: 0,
    startPoints: 25000,
    allowedYaku: [1],
    yakuWithPao: [19],
    doubleYakuman: [40],
  });
});

it.each([
  [EventType.EVENT_TYPE_ONLINE, PlatformType.PLATFORM_TYPE_TENHOUNET],
  [EventType.EVENT_TYPE_ONLINE, PlatformType.PLATFORM_TYPE_MAHJONGSOUL],
  [EventType.EVENT_TYPE_LOCAL, PlatformType.PLATFORM_TYPE_RONIN],
])('keeps the lobby, expiration and chips of other events (%s, %s)', (type, platformId) => {
  const data = makeEventData(makeForm(type, platformId));
  expect(data.lobbyId).toBe(1234);
  expect(data.rulesetConfig).toMatchObject({ gameExpirationTime: 87600, chipsValue: 500 });
});

it.each([
  [EventType.EVENT_TYPE_LOCAL, true],
  [EventType.EVENT_TYPE_TOURNAMENT, true],
  [EventType.EVENT_TYPE_ONLINE, false],
  [EventType.EVENT_TYPE_PANTHEON, false],
  [EventType.EVENT_TYPE_ONLINE_TOURNAMENT, false],
])('keeps viewing of other tables only for in-person events (%s)', (type, expected) => {
  const form = makeForm(type, PlatformType.PLATFORM_TYPE_UNSPECIFIED);
  form.event.allowViewOtherTables = true;
  expect(makeEventData(form).allowViewOtherTables).toBe(expected);
});
