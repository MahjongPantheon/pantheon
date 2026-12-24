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

import { i18n } from '../i18n';

export const matchmakingLabels = () => ({
  status: i18n._t('Matchmaking in progress'),
  message: i18n._t('Matchmaking will be cancelled if you leave the lobby, do you want to continue?'),
  stay: i18n._t('Stay in lobby'),
  leave: i18n._t('Leave lobby'),
});
