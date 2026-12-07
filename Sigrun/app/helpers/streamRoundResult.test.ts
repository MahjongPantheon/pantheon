import { RoundState } from 'tsclients/proto/atoms.pb';
import { describe, expect, it } from 'vitest';
import { getStreamRoundScores } from './streamRoundResult';

describe('stream round scores', () => {
  const players = [8, 2, 9, 4].map((id) => ({ id, title: `Player ${id}`, score: 30000 }));
  const round = RoundState.initialize({
    dealer: 2,
    scores: [
      { playerId: 2, score: 30300, chomboCount: 0 },
      { playerId: 4, score: 45000, chomboCount: 0 },
      { playerId: 8, score: 25700, chomboCount: 0 },
      { playerId: 9, score: 18000, chomboCount: 0 },
    ],
    scoresDelta: [
      { playerId: 8, score: -4300, chomboCount: 0 },
      { playerId: 4, score: 17000, chomboCount: 0 },
      { playerId: 9, score: -12000, chomboCount: 0 },
      { playerId: 2, score: -700, chomboCount: 0 },
    ],
  });

  it('uses the API totals and net changes by player ID', () => {
    expect(getStreamRoundScores(round, players)).toEqual([
      {
        id: 4,
        title: 'Player 4',
        wind: '西',
        place: 1,
        placeChange: 3,
        before: 28000,
        delta: 17000,
        after: 45000,
      },
      {
        id: 2,
        title: 'Player 2',
        wind: '東',
        place: 2,
        placeChange: -1,
        before: 31000,
        delta: -700,
        after: 30300,
      },
      {
        id: 8,
        title: 'Player 8',
        wind: '北',
        place: 3,
        placeChange: -1,
        before: 30000,
        delta: -4300,
        after: 25700,
      },
      {
        id: 9,
        title: 'Player 9',
        wind: '南',
        place: 4,
        placeChange: -1,
        before: 30000,
        delta: -12000,
        after: 18000,
      },
    ]);
  });

  it('omits before scores and rank changes when the API lacks a delta', () => {
    const previous = getStreamRoundScores({ ...round, scoresDelta: [] }, players);
    expect(previous).toHaveLength(4);
    expect(previous[0]).toMatchObject({
      id: 4,
      before: undefined,
      delta: undefined,
      after: 45000,
      placeChange: undefined,
    });
  });
});
