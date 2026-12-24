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

import { Repository } from '../../services/Repository';
import { calcRiichiStat } from './helpers/getRiichiStat';
import { EventEntity } from '../../entities/Event.entity';

export async function getHonoredDonor(event: EventEntity, repo: Repository) {
  try {
    const riichiStat = await calcRiichiStat(repo, event);
    const sortedDesc = [...riichiStat.data.values()].sort((s1, s2) => s2.lost - s1.lost);
    return sortedDesc.slice(0, 5).map((s) => ({ playerId: s.playerId, count: s.lost }));
  } catch (e) {
    console.error(e);
    return [];
  }
}
