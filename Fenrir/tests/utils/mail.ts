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
  const actionKey = process.env.MAIL_ACTION_KEY;
  if (!actionKey) throw new Error('MAIL_ACTION_KEY is required to read the test mail dump');
  return (
    await fetch(process.env.HERMOD_URL!, {
      method: 'POST',
      body: new URLSearchParams({ actionkey: actionKey, dump: 'true' }).toString(),
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    })
  ).text();
};
