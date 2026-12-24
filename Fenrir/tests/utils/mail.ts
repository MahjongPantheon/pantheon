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

export const getLastMail = async () => {
  return (
    await fetch(process.env.HERMOD_URL!, {
      method: 'POST',
      body: 'actionkey=j894fjofkqd9-83oph98y32y98fhoe&dump=true',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    })
  ).text();
};
