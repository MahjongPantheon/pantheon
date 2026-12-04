import type { RoundState } from 'tsclients/proto/atoms.pb';
import type { StreamPlayer } from 'tsclients/proto/mimir.pb';

export function getStreamRoundScores(round: RoundState, players: StreamPlayer[]) {
  const scores = new Map(round.scores.map(({ playerId, score }) => [playerId, score]));
  const changes = new Map(round.scoresDelta.map(({ playerId, score }) => [playerId, score]));
  const dealerPosition = players.findIndex(({ id }) => id === round.dealer);
  const winds = ['東', '南', '西', '北'];
  const rows = players.flatMap(({ id, title }, index) => {
    const after = scores.get(id);
    if (after === undefined) return [];
    const delta = changes.get(id);
    return [
      {
        id,
        title,
        wind:
          dealerPosition < 0
            ? ''
            : winds[(index - dealerPosition + players.length) % players.length],
        before: delta === undefined ? undefined : after - delta,
        delta,
        after,
      },
    ];
  });
  const before = rows.every((row) => row.before !== undefined)
    ? new Map([...rows].sort((a, b) => b.before! - a.before!).map(({ id }, index) => [id, index]))
    : undefined;

  return rows
    .sort((a, b) => b.after - a.after)
    .map((row, index) => {
      const previousPosition = before?.get(row.id);
      return {
        ...row,
        place: index + 1,
        placeChange: previousPosition === undefined ? undefined : previousPosition - index,
      };
    });
}

export function formatStreamScore(score: number, fullScore: boolean) {
  return fullScore ? score.toLocaleString() : (score / 1000).toFixed(1);
}
