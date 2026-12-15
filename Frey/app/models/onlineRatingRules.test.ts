import { advanceOnlineRating } from './onlineRatingRules';
import type { OnlineRank } from 'tsclients/proto/frey.pb';

it.each<[OnlineRank, number[]]>([
  ['NOVICE', [15, 5, 0, 0]],
  ['ROOKIE', [15, 5, 0, -10]],
  ['ADVANCED', [15, 5, -5, -15]],
  ['EXPERT', [15, 5, -10, -20]],
  ['MASTER', [15, 0, -10, -30]],
  ['GRANDMASTER', [15, 0, -15, -40]],
])('uses the %s place bonuses and score difference', (rank, expected) => {
  const points = {
    NOVICE: 0,
    ROOKIE: 400000,
    ADVANCED: 700000,
    EXPERT: 1200000,
    MASTER: 2200000,
    GRANDMASTER: 4000000,
  }[rank];
  expected.forEach((delta, index) =>
    expect(advanceOnlineRating(points, rank, 0, index + 1).points).toBe(points + delta * 1000)
  );
  expect(advanceOnlineRating(points, rank, 12300, 1).points).toBe(points + 27300);
});

it.each<[OnlineRank, number, number, OnlineRank]>([
  ['NOVICE', 99999, 100000, 'ROOKIE'],
  ['ROOKIE', 449999, 450000, 'ADVANCED'],
  ['ADVANCED', 899999, 900000, 'EXPERT'],
  ['EXPERT', 1499999, 1500000, 'MASTER'],
  ['MASTER', 2999999, 3000000, 'GRANDMASTER'],
])('promotes %s at the exact threshold', (rank, before, after, next) => {
  expect(advanceOnlineRating(before, rank, 1 - 15000, 1)).toEqual({ points: after, rank: next });
  expect(advanceOnlineRating(before, rank, -15000, 1).rank).toBe(rank);
});

it('protects Novices and Rookies below 300, and enforces the Rookie floor afterwards', () => {
  expect(advanceOnlineRating(50000, 'NOVICE', -10000, 4)).toEqual({
    points: 50000,
    rank: 'NOVICE',
  });
  expect(advanceOnlineRating(120000, 'ROOKIE', -10000, 3)).toEqual({
    points: 120000,
    rank: 'ROOKIE',
  });
  expect(advanceOnlineRating(299000, 'ROOKIE', -20000, 4)).toEqual({
    points: 299000,
    rank: 'ROOKIE',
  });
  expect(advanceOnlineRating(310000, 'ROOKIE', -20000, 4)).toEqual({
    points: 300000,
    rank: 'ROOKIE',
  });
});

it.each<[OnlineRank, number, number, OnlineRank]>([
  ['ADVANCED', 301000, -6000, 'ROOKIE'],
  ['EXPERT', 601000, -6001, 'ADVANCED'],
  ['MASTER', 1001000, -1001, 'EXPERT'],
  ['GRANDMASTER', 2001000, -1001, 'MASTER'],
])('demotes %s with the configured hysteresis', (rank, points, delta, next) => {
  const after = advanceOnlineRating(points, rank, delta, 2);
  expect(after.rank).toBe(next);
  expect(after.points).toBe(
    rank === 'ADVANCED' ? 300000 : points + delta + (rank === 'EXPERT' ? 5000 : 0)
  );
});

it('retains higher ranks at their strict demotion boundary and preserves fractional points', () => {
  expect(advanceOnlineRating(600000, 'EXPERT', -5000, 2).rank).toBe('EXPERT');
  expect(advanceOnlineRating(1000000, 'MASTER', 0, 2).rank).toBe('MASTER');
  expect(advanceOnlineRating(2000000, 'GRANDMASTER', 0, 2).rank).toBe('GRANDMASTER');
  expect(advanceOnlineRating(0, 'NOVICE', 12300, 1).points / 1000).toBe(27.3);
});
