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

import { Round as StoredRound } from 'tsclients/proto/atoms.pb';
import type { PantheonSessionRound } from 'tsclients/proto/mimir.pb';
import type { CurrentState } from '../../worker/CurrentState';

// riichi-rust scorer IDs -> Pantheon statistical yaku IDs, in scorer order.
const yakuIds = [
  47, 32, 46, 29, 45, 7, 21, 20, 19, 22, 30, 26, 6, 39, 40, 43, 0, 28, 27, 10, 25, 24, 1, 2, 5, 18,
  4, 3, 31, 34, 12, 11, 23, 8, 9, 36, 33, 35, 38, 42, 37, 41, 49, 51, 53, 55, 48, 50, 52, 54, 58,
  57, 56,
];

export function sessionRound(
  action: ActionEgressEndOfRoundConfirmation,
  state: CurrentState
): PantheonSessionRound {
  const result = action.status;
  const base = {
    roundIndex: result.roundIndex + 1,
    honba: result.honbaCount,
    riichiBets: result.riichi,
  };
  const win = (item: RonItem | Tsumo) => ({
    winnerId: item.winnerId,
    han: item.han,
    fu: item.fu,
    yaku: Object.keys(item.yaku)
      .map(Number)
      .filter((id) => id < 53 && yakuIds[id] > 0)
      .map((id) => yakuIds[id]),
    // Aka dora is included in dora for the statistics API; full detail is retained in the archive.
    dora: (item.yaku[53] ?? 0) + (item.yaku[55] ?? 0),
    uradora: item.yaku[54] ?? 0,
    kandora: 0,
    kanuradora: 0,
    openHand: (state.roundState.melds[item.winnerId] ?? []).some((meld) => meld.type !== 'ankan'),
    paoPlayerId:
      item.yaku[8] || item.yaku[6]
        ? Number(
            Object.keys(state.roundState.pao).find((id) => state.roundState.pao[Number(id)]) ?? 0
          )
        : 0,
  });
  const outcome =
    result.type === 'ron'
      ? result.wins.length === 1
        ? StoredRound.initialize({
            ron: { ...base, ...win(result.wins[0]), loserId: result.loserId },
          })
        : StoredRound.initialize({
            multiron: {
              ...base,
              loserId: result.loserId,
              multiRon: result.wins.length,
              wins: result.wins.map(win),
            },
          })
      : result.type === 'tsumo'
        ? StoredRound.initialize({ tsumo: { ...base, ...win(result) } })
        : result.type === 'draw'
          ? StoredRound.initialize({ draw: { ...base, tempai: result.tenpaiIds } })
          : StoredRound.initialize({ abort: base });
  return {
    outcome,
    scoresBefore: Object.fromEntries(
      Object.entries(action.settlement.scores).map(([id, score]) => [id, score.before])
    ),
    scoresAfter: Object.fromEntries(
      Object.entries(action.settlement.scores).map(([id, score]) => [id, score.after])
    ),
    riichiBefore: action.settlement.riichiPool.before / 1000,
    riichiAfter: action.settlement.riichiPool.after / 1000,
  };
}
