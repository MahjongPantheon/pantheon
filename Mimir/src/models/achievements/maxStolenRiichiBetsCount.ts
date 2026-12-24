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
import { EventEntity } from '../../entities/Event.entity';
import { calcRiichiStat } from './helpers/getRiichiStat';

export async function getMaxStolenRiichiBetsCount(event: EventEntity, repo: Repository) {
  try {
    const riichiStat = Array.from(
      (await calcRiichiStat(repo, event)).data.values().filter((i) => i.stole > 0)
    );
    riichiStat.sort((i1, i2) => i2.stole - i1.stole);
    return riichiStat.slice(0, 5).map((i) => ({
      playerId: i.playerId,
      count: i.stole,
    }));
  } catch (e) {
    console.error(e);
    return [];
  }
}
