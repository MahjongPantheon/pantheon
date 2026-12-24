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
import { getRoundsOfSessions } from './helpers/getRoundsOfSessions';
import { getGamesOfEvent } from './helpers/getGamesOfEvent';
import { RoundOutcome } from 'tsclients/proto/atoms.pb';
import { Yaku } from '../../helpers/yaku';

export async function getYakumans(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const yakumans: {
    playerId: number;
    yakuman?: number[];
    kazoe?: boolean;
    sessionHash?: string;
  }[] = [];

  for (const session of sessions) {
    for (const round of rounds[session.id]) {
      if (
        round.outcome !== RoundOutcome.ROUND_OUTCOME_RON &&
        round.outcome !== RoundOutcome.ROUND_OUTCOME_MULTIRON &&
        round.outcome !== RoundOutcome.ROUND_OUTCOME_TSUMO
      ) {
        continue;
      }

      for (const hand of round.hands) {
        if ((hand.han ?? 0) < 0) {
          yakumans.push({
            playerId: hand.winnerId!,
            sessionHash: session.representationalHash,
            yakuman: hand.yaku!.filter((y) =>
              [
                Yaku.DAISANGEN,
                Yaku.DAISUUSHII,
                Yaku.KOKUSHIMUSOU,
                Yaku.RYUUIISOU,
                Yaku.SUUANKOU,
                Yaku.SUUKANTSU,
                Yaku.TENHOU,
                Yaku.TSUUIISOU,
                Yaku.CHINROTO,
                Yaku.CHIHOU,
                Yaku.CHUURENPOUTO,
                Yaku.SHOSUUSHII,
                Yaku.SUUANKOUTANKI,
                Yaku.CHUURENPOUTOPURE,
                Yaku.KOKUSHIMUSOU13,
              ].includes(y)
            ),
          });
        }
        if ((hand.han ?? 0) >= 13 && event.ruleset.rules.withKazoe) {
          yakumans.push({
            playerId: hand.winnerId!,
            sessionHash: session.representationalHash,
            kazoe: true,
          });
        }
      }
    }
  }

  return yakumans;
}
