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

import { EventData, EventType, WindShuffleMode } from 'tsclients/proto/atoms.pb';
import { isOnlineEventType, isRoninEvent } from '../../../../Common/onlineRules';
import { EventCustom, FormFields } from './types';

export function setConsistentWindShuffleMode(eventData: EventCustom | EventData) {
  if (
    eventData.type !== EventType.EVENT_TYPE_TOURNAMENT ||
    eventData.windShuffleMode === undefined ||
    (!eventData.isPrescripted &&
      eventData.windShuffleMode == WindShuffleMode.WIND_SHUFFLE_MODE_PRESCRIPTED)
  ) {
    eventData.windShuffleMode = WindShuffleMode.WIND_SHUFFLE_MODE_UNSPECIFIED;
  }
}

export function makeEventData(vals: FormFields): EventData {
  const isRonin = isRoninEvent(vals.event);
  const eventData: EventData = {
    ...vals.event,
    ...(isRonin && { lobbyId: 0 }),
    ...(isOnlineEventType(vals.event.type) && { allowViewOtherTables: false }),
    rulesetConfig: {
      ...vals.ruleset,
      ...(isRonin && { gameExpirationTime: 0, chipsValue: 0 }),
      allowedYaku: Object.keys(vals.ruleset.allowedYaku)
        .filter((k) => vals.ruleset.allowedYaku[k])
        .map((v) => parseInt(v, 10)),
      yakuWithPao: Object.keys(vals.ruleset.yakuWithPao)
        .filter((k) => vals.ruleset.yakuWithPao[k])
        .map((v) => parseInt(v, 10)),
      doubleYakuman: Object.keys(vals.ruleset.doubleYakuman)
        .filter((k) => vals.ruleset.doubleYakuman[k])
        .map((v) => parseInt(v, 10)),
    },
  };
  setConsistentWindShuffleMode(eventData);
  return eventData;
}
