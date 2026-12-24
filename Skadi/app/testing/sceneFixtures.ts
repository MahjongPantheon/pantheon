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

export const sceneScenarios = [
  'initial-deal',
  'after-discard',
  'round-reset',
  'late-round',
] as const;
export type SceneScenario = (typeof sceneScenarios)[number];
export const fixturePlayer = 101;
export const fixturePlayers = [fixturePlayer, -1, -2, -3];

const firstHand = [80, 4, 108, 40, 8, 112, 72, 12, 124, 44, 76, 16, 48, 0];
const nextHand = [128, 1, 56, 5, 84, 9, 120, 36, 68, 52, 116, 64, 88, 132];

export function roundResultFixture(
  type: Round['type'],
  multipleRon: boolean | number = false,
  winnerSeat = 0
): ActionEgressEndOfRoundConfirmation {
  const common = { roundIndex: 0, honbaCount: 2, riichi: [] };
  const points = [{ from: -1, to: fixturePlayer, amount: 8000 }];
  const status: Round =
    type === 'ron'
      ? {
          ...common,
          type,
          loserId: -1,
          wins: [
            { winnerId: fixturePlayer, han: 3, fu: 40, yaku: { 31: 2, 50: 1 }, points },
            ...(multipleRon
              ? [
                  {
                    winnerId: -2,
                    han: 11,
                    fu: 30,
                    yaku: { 29: 2, 33: 1, 34: 1, 37: 1, 53: 3, 54: 2, 55: 1 },
                    points: [{ from: -1, to: -2, amount: 24000 }],
                  },
                ]
              : []),
          ],
        }
      : type === 'tsumo'
        ? {
            ...common,
            type,
            winnerId: fixturePlayers[winnerSeat],
            han: 3,
            fu: 40,
            yaku: { 35: 1, 50: 1, 53: 1 },
            points: fixturePlayers
              .filter((id) => id !== fixturePlayers[winnerSeat])
              .map((from) => ({ from, to: fixturePlayers[winnerSeat], amount: 2000 })),
          }
        : type === 'draw'
          ? {
              ...common,
              type,
              tenpaiIds: [fixturePlayer],
              points: [-1, -2, -3].map((from) => ({ from, to: fixturePlayer, amount: 1000 })),
            }
          : { ...common, type, player: fixturePlayer };
  const changes =
    type === 'ron'
      ? multipleRon
        ? [10600, -33200, 24600, 0]
        : [10600, -8600, 0, 0]
      : type === 'tsumo'
        ? fixturePlayers.map((_, seat) => (seat === winnerSeat ? 8600 : -2200))
        : type === 'draw'
          ? [3000, -1000, -1000, -1000]
          : [0, 0, 0, 0];
  if (
    type === 'ron' &&
    status.type === 'ron' &&
    typeof multipleRon === 'number' &&
    multipleRon >= 3
  ) {
    status.wins.push({
      winnerId: -3,
      han: 3,
      fu: 40,
      yaku: { 31: 2, 50: 1 },
      points: [{ from: -1, to: -3, amount: 8000 }],
    });
    changes[1] -= 8600;
    changes[3] += 8600;
  }
  return {
    type: 'egress_endOfRoundConfirmation',
    status,
    indicators: [100],
    settlement: {
      scores: Object.fromEntries(
        fixturePlayers.map((id, index) => [
          id,
          { before: 25000, change: changes[index], after: 25000 + changes[index] },
        ])
      ),
      riichiPool: { before: 2000, after: type === 'ron' || type === 'tsumo' ? 0 : 2000 },
    },
  };
}

export function sceneFixture(
  name: SceneScenario
): ServerSideServerToClientPayloads['gameSnapshot'] {
  const afterDiscard = name === 'after-discard';
  const reset = name === 'round-reset';
  const late = name === 'late-round';
  const hand = reset ? [...nextHand] : afterDiscard ? firstHand.slice(0, 13) : [...firstHand];
  const riverTiles = Array.from({ length: 136 }, (_, id) => id)
    .filter((id) => !hand.includes(id) && id !== 100)
    .slice(0, 68);
  return {
    matchId: 'scene-harness',
    tilesRemaining: late ? 1 : afterDiscard ? 66 : 69,
    players: [...fixturePlayers],
    hand,
    drawnTile: afterDiscard ? undefined : { player: fixturePlayer, tile: hand.at(-1)! },
    handsLengths: { [fixturePlayer]: hand.length, [-1]: 13, [-2]: 13, [-3]: 13 },
    discards: late
      ? Object.fromEntries(
          fixturePlayers.map((player, seat) => [
            player,
            riverTiles.slice(seat * 17, seat * 17 + 17),
          ])
        )
      : afterDiscard
        ? { [fixturePlayer]: [0], [-1]: [20], [-2]: [60], [-3]: [96] }
        : {},
    melds: {},
    riichi: {},
    scores: reset
      ? { [fixturePlayer]: 27000, [-1]: 24000, [-2]: 24000, [-3]: 25000 }
      : { [fixturePlayer]: 25000, [-1]: 25000, [-2]: 25000, [-3]: 25000 },
    currentRound: 0,
    honbaCount: reset ? 1 : 0,
    riichiCount: 0,
    currentPlayer: afterDiscard ? -1 : fixturePlayer,
    currentMoveIdx: late ? 68 : afterDiscard ? 4 : 0,
    indicators: [reset ? 104 : 100],
  };
}
