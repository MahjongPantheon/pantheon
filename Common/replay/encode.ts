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

import { replayFrame, type ReplayGame, type ReplayRound } from './model';
import { tenhouTile } from './tiles';
import { tenhouYaku } from './yaku';

export type Tenhou6File = {
  ver: number;
  ref: string;
  name: string[];
  rule: { disp: string; aka: number; aka51: number; aka52: number; aka53: number };
  log: unknown[][];
  sc: number[];
  pantheon?: ReplayGame;
};

/** Public interchange format: explicitly retain only standard Tenhou fields. */
export function tenhou6Only(file: Tenhou6File): Omit<Tenhou6File, 'pantheon'> {
  const { disp, aka, aka51, aka52, aka53 } = file.rule;
  return {
    ver: file.ver,
    ref: file.ref,
    name: file.name,
    rule: { disp, aka, aka51, aka52, aka53 },
    log: file.log,
    sc: file.sc,
  };
}

function meldText(game: ReplayGame, seat: number, meld: Meld) {
  const tile = (id: number) => String(tenhouTile(id, game.redDora));
  if (meld.type === 'ankan')
    return meld.tileIds.slice(0, 3).map(tile).join('') + 'a' + tile(meld.tileIds[3]);
  const from = game.players.findIndex((player) => player.id === meld.takenFrom);
  const relative = (from - seat + 4) % 4;
  const rest = meld.tileIds.filter(
    (id) => id !== meld.takenId && (meld.type !== 'shominkan' || id !== meld.upgradeTileId)
  );
  if (meld.type === 'chi')
    return (
      'c' +
      tile(meld.takenId) +
      rest
        .sort((a, b) => a - b)
        .map(tile)
        .join('')
    );
  const prefix = meld.type === 'pon' ? 'p' : meld.type === 'shominkan' ? 'k' : 'm';
  // Left / opposite / right called tile positions are first / middle / last.
  const position = relative === 3 ? 0 : relative === 2 ? 1 : rest.length;
  const values = rest.map(tile);
  values.splice(
    position,
    0,
    prefix + (meld.type === 'shominkan' ? tile(meld.upgradeTileId) : '') + tile(meld.takenId)
  );
  return values.join('');
}

function resultText(game: ReplayGame, round: ReplayRound): unknown[] {
  const result = round.result;
  const status = result.status;
  const ids = game.players.map((player) => player.id);
  const seat = (id: number) => ids.indexOf(id);
  const deltas = ids.map((id) => result.settlement.scores[id].change);
  if (status.type === 'abortiveDraw' || status.type === 'draw') {
    for (const id of status.riichi) deltas[seat(id)] += 1000;
    if (status.type === 'draw') return ['流局', deltas];
    const frame = replayFrame(game, round, round.events.length);
    const kans = frame.melds
      .flat()
      .filter((meld) => ['ankan', 'shominkan', 'daiminkan'].includes(meld.type)).length;
    const reason = frame.riichi.every((value) => value !== undefined)
      ? '四家立直'
      : kans >= 4
        ? '四槓散了'
        : frame.discards.every((tiles) => tiles.length === 1)
          ? '四風連打'
          : '九種九牌';
    return [reason, deltas];
  }
  const wins = status.type === 'ron' ? status.wins : [status];
  const output: unknown[] = ['和了'];
  wins.forEach((win, index) => {
    const ownDeltas = ids.map(() => 0);
    for (const payment of win.points) {
      ownDeltas[seat(payment.from)] -= payment.amount;
      ownDeltas[seat(payment.to)] += payment.amount;
    }
    // Preserve the authoritative total, including honba and the riichi pool, once.
    if (index === 0)
      ids.forEach((_, player) => {
        const other = wins
          .slice(1)
          .reduce(
            (sum, item) =>
              sum +
              item.points.reduce(
                (value, payment) =>
                  value +
                  (seat(payment.to) === player ? payment.amount : 0) -
                  (seat(payment.from) === player ? payment.amount : 0),
                0
              ),
            0
          );
        ownDeltas[player] = deltas[player] - other;
      });
    // Tenhou applies current-hand riichi payments separately from outcome deltas.
    if (index === 0) {
      const lastDiscard = [...round.events].reverse().find((event) => event.type === 'discard');
      for (const id of status.riichi) {
        if (
          status.type === 'ron' &&
          id === status.loserId &&
          lastDiscard?.type === 'discard' &&
          lastDiscard.seat === seat(id) &&
          lastDiscard.riichi
        )
          continue;
        ownDeltas[seat(id)] += 1000;
      }
    }
    const payments = win.points
      .filter((payment) => payment.to === win.winnerId)
      .map((p) => p.amount);
    const scoring = win.han === 0 ? '役満' : `${win.fu}符${win.han}飜`;
    const points =
      status.type === 'ron'
        ? payments.reduce((sum, value) => sum + value, 0)
        : payments.every((value) => value === payments[0])
          ? `${payments[0]}点∀`
          : `${Math.min(...payments)}-${Math.max(...payments)}点`;
    output.push(ownDeltas, [
      seat(win.winnerId),
      status.type === 'ron' ? seat(status.loserId) : seat(win.winnerId),
      seat(
        status.type === 'ron'
          ? (win.points.find((payment) => payment.from !== status.loserId)?.from ?? win.winnerId)
          : new Set(win.points.map((payment) => payment.from)).size === 1
            ? win.points[0].from
            : win.winnerId
      ),
      `${scoring}${points}${status.type === 'ron' ? '点' : ''}`,
      ...Object.entries(win.yaku).map(
        ([id, han]) =>
          `${tenhouYaku[Number(id)] ?? id}(${win.han === 0 && han >= 13 ? `${han / 13 > 1 ? han / 13 : ''}役満` : `${han}飜`})`
      ),
    ]);
  });
  return output;
}

export function encodeTenhou6(game: ReplayGame): Tenhou6File {
  return {
    ver: 2.3,
    ref: game.id,
    name: game.players.map((player) => player.name),
    rule: {
      disp: `Pantheon ${game.tonpuusen ? '東' : '南'}喰${game.redDora ? '赤' : ''}`,
      aka: 0,
      aka51: +game.redDora,
      aka52: +game.redDora,
      aka53: +game.redDora,
    },
    sc: game.scores.flatMap((score) => [score, 0]),
    log: game.rounds.map((round) => {
      const takes: Array<Array<number | string>> = [[], [], [], []];
      const discards: Array<Array<number | string>> = [[], [], [], []];
      round.events.forEach((event, index) => {
        if (event.type === 'end') return;
        const seat = event.seat;
        if (event.type === 'draw') takes[seat].push(tenhouTile(event.tile, game.redDora));
        else if (event.type === 'discard') {
          const before = replayFrame(game, round, index);
          const value =
            before.drawn?.tile === event.tile ? 60 : tenhouTile(event.tile, game.redDora);
          discards[seat].push(event.riichi ? `r${value}` : value);
        } else if (event.meld.type === 'ankan' || event.meld.type === 'shominkan')
          discards[seat].push(meldText(game, seat, event.meld));
        else {
          takes[seat].push(meldText(game, seat, event.meld));
          if (event.meld.type === 'daiminkan') discards[seat].push(0);
        }
      });
      return [
        [round.index, round.honba, round.riichi],
        round.scores,
        round.result.deadWall?.dora.map((id) => tenhouTile(id, game.redDora)) ??
          round.indicators.map((id) => tenhouTile(id, game.redDora)),
        round.result.deadWall?.ura?.map((id) => tenhouTile(id, game.redDora)) ?? [],
        ...round.hands.flatMap((hand, seat) => [
          hand.map((id) => tenhouTile(id, game.redDora)),
          takes[seat],
          discards[seat],
        ]),
        resultText(game, round),
      ];
    }),
    pantheon: game,
  };
}
