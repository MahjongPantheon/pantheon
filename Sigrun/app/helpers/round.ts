export function makeRound(roundIndex: number, playersCount = 4) {
  if (roundIndex < 1) {
    return '?';
  }
  if (roundIndex > 3 * playersCount) {
    return `北${roundIndex - 3 * playersCount}`;
  }
  if (roundIndex > 2 * playersCount) {
    return `西${roundIndex - 2 * playersCount}`;
  }
  if (roundIndex > playersCount) {
    return `南${roundIndex - playersCount}`;
  }
  return `東${roundIndex}`;
}
