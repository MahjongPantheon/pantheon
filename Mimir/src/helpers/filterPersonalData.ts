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

import { PersonEx } from 'tsclients/proto/atoms.pb';

export function filterPersonalData(data: PersonEx[]): PersonEx[] {
  return data.map(filterPersonalDataSingle);
}

export function filterPersonalDataSingle(person?: PersonEx): PersonEx {
  return {
    ...(person ?? {
      id: 0,
      city: '',
      tenhouId: '',
      title: 'player',
      country: '',
      hasAvatar: false,
      lastUpdate: new Date().toISOString(),
      msNickname: '',
      msAccountId: 0,
      notifications: '',
      roninId: '',
    }),
    email: '',
    phone: '',
    telegramId: '',
  };
}
