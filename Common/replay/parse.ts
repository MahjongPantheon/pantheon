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

import { findSticker } from '../stickers';
import { replayFrame, type ReplayGame, type ReplayRound, type ReplayEvent } from './model';
import { tenhouTile, TileAllocator, tileType } from './tiles';
import { tenhouYaku } from './yaku';

type Item = number | string;
const array = (value: unknown): unknown[] => {
  if (!Array.isArray(value)) throw new Error('Invalid tenhou6 array');
  return value;
};
const numbers = (value: unknown): number[] =>
  array(value).map((item) => {
    if (typeof item !== 'number' || !Number.isFinite(item))
      throw new Error('Invalid tenhou6 number');
    return item;
  });
const four = (value: unknown) => {
  const values = numbers(value);
  if (values.length !== 4) throw new Error('Four-player replays are required');
  return values;
};
const text = (value: unknown) => {
  if (typeof value !== 'string') throw new Error('Invalid tenhou6 text');
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

function parseRound(raw: unknown, game: ReplayGame): ReplayRound {
  const data = array(raw);
  if (data.length !== 17) throw new Error('Invalid tenhou6 round');
  const meta = numbers(data[0]);
  if (meta.length !== 3 || meta.some((value) => !Number.isInteger(value) || value < 0))
    throw new Error('Invalid round metadata');
  const allocator = new TileAllocator(game.redDora);
  const dora = numbers(data[2]).map((value) => allocator.take(value));
  const ura = numbers(data[3]).map((value) => allocator.take(value));
  const hands = [0, 1, 2, 3].map((seat) =>
    numbers(data[4 + seat * 3]).map((value) => allocator.take(value))
  );
  if (hands.some((hand) => hand.length !== 13)) throw new Error('Invalid initial replay hands');
  const takes = [0, 1, 2, 3].map((seat) => array(data[5 + seat * 3]) as Item[]);
  const outs = [0, 1, 2, 3].map((seat) => array(data[6 + seat * 3]) as Item[]);
  const round: ReplayRound = {
    index: meta[0],
    honba: meta[1],
    riichi: meta[2],
    scores: four(data[1]),
    hands,
    indicators: dora.slice(0, 1),
    events: [],
    result: undefined!,
  };
  const incoming = [0, 0, 0, 0];
  const outgoing = [0, 0, 0, 0];
  let seat = round.index % 4;
  let replacement = false;
  let indicators = 1;
  let pendingIndicators = 0;
  let delayedKan = false;
  const frame = () => replayFrame(game, round, round.events.length);
  const valueMatches = (id: number, value: number) => tenhouTile(id, game.redDora) === value;
  const inHand = (who: number, value: number, excluded: number[] = []) => {
    const id = frame().hands[who].find(
      (candidate) => !excluded.includes(candidate) && valueMatches(candidate, value)
    );
    if (id === undefined) throw new Error('Meld or discard tile is missing from replay hand');
    return id;
  };
  const call = (item: string, actor: number): Meld => {
    const marker = item.search(/[cpmak]/);
    if (marker < 0 || !/^(?:\d{2})*[cpmak](?:\d{2})+$/u.test(item))
      throw new Error('Invalid tenhou6 meld');
    const kind = item[marker];
    const values = item.replace(/[a-z]/g, '').match(/\d{2}/g)!.map(Number);
    if (kind === 'a') {
      const ids: number[] = [];
      values.forEach((value) => ids.push(inHand(actor, value, ids)));
      return { type: 'ankan', tileIds: ids };
    }
    if (kind === 'k') {
      const upgradeValue = Number(item.slice(marker + 1, marker + 3));
      const upgradeTileId = inHand(actor, upgradeValue);
      const previous = frame().melds[actor].find(
        (meld) =>
          meld.type === 'pon' &&
          tileType(tenhouTile(meld.tileIds[0], game.redDora)) === tileType(upgradeValue)
      );
      if (!previous || previous.type !== 'pon') throw new Error('Added kan has no pon');
      return {
        ...previous,
        type: 'shominkan',
        tileIds: [...previous.tileIds, upgradeTileId],
        upgradeTileId,
      };
    }
    const last = frame().lastDiscard;
    const calledValue = Number(item.slice(marker + 1, marker + 3));
    if (!last || !valueMatches(last.tile, calledValue))
      throw new Error('Invalid replay called tile');
    const rest = [...values];
    rest.splice(marker / 2, 1);
    const ids: number[] = [];
    rest.forEach((value) => ids.push(inHand(actor, value, ids)));
    return {
      type: kind === 'c' ? 'chi' : kind === 'p' ? 'pon' : 'daiminkan',
      tileIds: [...ids, last.tile],
      takenId: last.tile,
      takenFrom: game.players[last.seat].id,
    };
  };
  const kanDeclared = (event: Extract<ReplayEvent, { type: 'meld' }>) => {
    if (pendingIndicators) {
      indicators += pendingIndicators;
      event.indicators = dora.slice(0, indicators);
    }
    pendingIndicators = 1;
    replacement = true;
    delayedKan = event.meld.type !== 'ankan';
  };
  for (let count = 0; count < 2000; count++) {
    {
      const item = takes[seat][incoming[seat]++];
      if (item === undefined) break;
      if (typeof item === 'number') {
        const event: ReplayEvent = { type: 'draw', seat, tile: allocator.take(item), replacement };
        if (replacement) {
          const retained = delayedKan ? 1 : 0;
          indicators += pendingIndicators - retained;
          pendingIndicators = retained;
          event.indicators = dora.slice(0, indicators);
        }
        round.events.push(event);
        replacement = false;
      } else if (typeof item === 'string') {
        const meld = call(item, seat);
        const event: ReplayEvent = { type: 'meld', seat, meld };
        if (meld.type === 'daiminkan') kanDeclared(event);
        round.events.push(event);
      } else throw new Error('Invalid tenhou6 action');
    }
    const item = outs[seat][outgoing[seat]++];
    if (item === undefined) break; // Tsumo / robbed kan / last open call.
    if (item === 0) continue; // Daiminkan placeholder, followed by the replacement draw.
    if (typeof item === 'string' && /[ak]/.test(item)) {
      const meld = call(item, seat);
      const event: ReplayEvent = { type: 'meld', seat, meld };
      kanDeclared(event);
      round.events.push(event);
      continue;
    }
    const riichi = typeof item === 'string' && item.startsWith('r');
    const value = typeof item === 'number' ? item : Number(item.slice(riichi ? 1 : 0));
    const drawn = frame().drawn;
    const tile =
      value === 60 ? (drawn?.seat === seat ? drawn.tile : undefined) : inHand(seat, value);
    if (tile === undefined) throw new Error('Tsumogiri has no drawn tile');
    const event: ReplayEvent = { type: 'discard', seat, tile, ...(riichi ? { riichi: true } : {}) };
    if (pendingIndicators) {
      indicators += pendingIndicators;
      pendingIndicators = 0;
      event.indicators = dora.slice(0, indicators);
    }
    round.events.push(event);
    const caller = [0, 1, 2, 3].find((who) => {
      const next = takes[who][incoming[who]];
      if (who === seat || typeof next !== 'string' || !/[cpm]/.test(next)) return false;
      const marker = next.search(/[cpm]/);
      const relative = next[marker] === 'c' ? 3 : marker === 0 ? 3 : marker === 2 ? 2 : 1;
      return (
        (who + relative) % 4 === seat &&
        valueMatches(tile, Number(next.slice(marker + 1, marker + 3)))
      );
    });
    seat = caller ?? (seat + 1) % 4;
  }
  if (
    incoming.some((value, who) => value < takes[who].length) ||
    outgoing.some((value, who) => value < outs[who].length)
  )
    throw new Error('Replay actions cannot be ordered');
  const final = frame();
  const result = array(data[16]);
  const resultName = text(result[0]);
  const ids = game.players.map((player) => player.id);
  const riichi = final.riichi.flatMap((value, who) => (value === undefined ? [] : [ids[who]]));
  const base = { roundIndex: round.index, honbaCount: round.honba, riichi };
  const deltas = [0, 0, 0, 0];
  const points = (changes: number[], winner: number) =>
    changes.flatMap((amount, who) =>
      amount < 0 ? [{ from: ids[who], to: ids[winner], amount: -amount }] : []
    );
  let status: Round;
  if (resultName === '和了') {
    const wins: Array<RonItem & { target: number }> = [];
    for (let offset = 1; offset + 1 < result.length; offset += 2) {
      const changes = four(result[offset]);
      changes.forEach((value, who) => {
        deltas[who] += value;
      });
      const detail = array(result[offset + 1]);
      const who = Number(detail[0]);
      const target = Number(detail[1]);
      if (![who, target].every((value) => Number.isInteger(value) && value >= 0 && value < 4))
        throw new Error('Invalid winner seat');
      const scoring = text(detail[3]);
      const yaku = Object.fromEntries(
        detail.slice(4).map((value) => {
          const description = text(value);
          const name = description.replace(/\(.*\)/, '');
          const id = tenhouYaku.indexOf(name);
          const han = description.includes('役満')
            ? 13 * Number(description.match(/\((\d+)役満/)?.[1] ?? 1)
            : Number(description.match(/\((\d+)[飜翻]/)?.[1] ?? 0);
          return [id < 0 ? name : String(id), han];
        })
      );
      wins.push({
        winnerId: ids[who],
        target,
        han: scoring.includes('役満')
          ? 0
          : Number(
              scoring.match(/(\d+)[飜翻]/)?.[1] ??
                Object.values(yaku).reduce((sum, value) => sum + value, 0)
            ),
        fu: Number(scoring.match(/(\d+)符/)?.[1] ?? 0),
        yaku,
        points: points(changes, who),
      });
    }
    if (!wins.length) throw new Error('Replay win has no winner');
    const first = wins[0];
    const lastAction = round.events.at(-1);
    const canceledRiichi =
      lastAction?.type === 'discard' && lastAction.riichi && lastAction.seat === first.target
        ? [lastAction.seat]
        : [];
    for (const who of canceledRiichi) {
      final.scores[who] += 1000;
      final.riichiSticks--;
      riichi.splice(riichi.indexOf(ids[who]), 1);
    }
    status =
      wins.length === 1 && ids[first.target] === first.winnerId
        ? { type: 'tsumo', ...base, ...first }
        : { type: 'ron', ...base, loserId: ids[first.target], wins };
    round.events.push({
      type: 'end',
      seats: wins.map((win) => ids.indexOf(win.winnerId)),
      declaration: status.type,
      ...(canceledRiichi.length ? { canceledRiichi } : {}),
    });
  } else {
    if (Array.isArray(result[1]))
      four(result[1]).forEach((value, who) => {
        deltas[who] += value;
      });
    status = ['流局', '全員聴牌', '全員不聴', '流し満貫'].includes(resultName)
      ? { type: 'draw', ...base, tenpaiIds: [], points: [] }
      : { type: 'abortiveDraw', ...base };
    round.events.push({ type: 'end', seats: [], declaration: 'draw' });
  }
  const scoresAfter = final.scores.map((score, who) => score + deltas[who]);
  const winners =
    status.type === 'ron'
      ? status.wins.map((win) => win.winnerId)
      : status.type === 'tsumo'
        ? [status.winnerId]
        : [];
  round.result = {
    type: 'egress_endOfRoundConfirmation',
    status,
    indicators: [],
    deadWall: { dora, ura },
    revealedHands: Object.fromEntries(
      winners.map((id) => {
        const who = ids.indexOf(id);
        return [
          id,
          {
            hand: final.hands[who],
            ...(status.type === 'ron'
              ? { winningTile: final.lastDiscard?.tile }
              : { drawnTile: final.drawn?.tile }),
          },
        ];
      })
    ),
    settlement: {
      scores: Object.fromEntries(
        ids.map((id, who) => [
          id,
          {
            before: round.scores[who],
            change: scoresAfter[who] - round.scores[who],
            after: scoresAfter[who],
          },
        ])
      ),
      riichiPool: {
        before: round.riichi * 1000,
        after: winners.length ? 0 : final.riichiSticks * 1000,
      },
    },
  };
  return round;
}

/** Read ordinary four-player tenhou6, or our exact, versioned physical-tile extension. */
export function parseTenhou6(value: unknown): ReplayGame {
  if (!value || typeof value !== 'object') throw new Error('Replay must be a tenhou6 JSON object');
  const file = value as Record<string, unknown>;
  const names = array(file.name).map(text);
  if (names.length !== 4) throw new Error('Only four-player replays are supported');
  const rule = file.rule as Record<string, unknown> | undefined;
  const logs = array(file.log);
  if (!logs.length || logs.length > 1000) throw new Error('Invalid number of replay rounds');
  const game: ReplayGame = {
    version: 1,
    id: typeof file.ref === 'string' ? file.ref : 'external',
    players: names.map((name, seat) => ({ id: seat + 1, name })),
    redDora: [rule?.aka, rule?.aka51, rule?.aka52, rule?.aka53].some(Boolean),
    tonpuusen: typeof rule?.disp === 'string' && /東|East/.test(rule.disp),
    rounds: [],
    scores: [],
  };
  game.rounds = logs.map((round) => parseRound(round, game));
  const last = game.rounds.at(-1)!;
  game.scores = game.players.map((player) => last.result.settlement.scores[player.id].after);
  last.result.sessionEnded = true;
  const extension = file.pantheon as ReplayGame | undefined;
  if (extension?.version === 1) {
    if (
      extension.players?.length !== 4 ||
      extension.rounds?.length !== game.rounds.length ||
      new Set(extension.players.map((player) => player.id)).size !== 4
    )
      throw new Error('Invalid Pantheon replay extension');
    extension.rounds.forEach((round) => {
      if (
        !round.result?.settlement ||
        round.events.length > 2000 ||
        round.hands.length !== 4 ||
        round.hands.some((hand) => hand.length !== 13)
      )
        throw new Error('Invalid Pantheon replay round');
      if (
        round.stickers &&
        (!Array.isArray(round.stickers) ||
          round.stickers.length > 10000 ||
          round.stickers.some(
            (entry) =>
              !Number.isInteger(entry.cursor) ||
              entry.cursor < 0 ||
              entry.cursor > round.events.length ||
              typeof entry.sticker?.id !== 'string' ||
              entry.sticker.id.length > 200 ||
              !extension.players.some((player) => player.id === entry.sticker.player) ||
              !findSticker(entry.sticker.stickerId)
          ))
      )
        throw new Error('Invalid replay stickers');
      replayFrame(extension, round, round.events.length);
      if (
        round.wall &&
        (round.wall.length !== 122 ||
          new Set([...round.wall, ...(round.deadWall ?? [])]).size !== 136)
      )
        throw new Error('Invalid Pantheon replay wall');
    });
    return extension;
  }
  return game;
}
