import type { OnlineRank } from './tsclients/proto/frey.pb';
import { guestIdBoundary } from './guests';

/** Disjoint from practice bots (-1..-3), tournament people, and browser guests. */
export const isPoolBotId = (id: number) =>
  Number.isInteger(id) && id <= -1000 && id > guestIdBoundary;

export type PoolBotProfile = {
  id: number;
  name: string;
  characterId: string;
  rating: number;
  rank: OnlineRank;
  coins: number;
};

/** Do not leak server-only behavior settings through snapshots or lobby events. */
export const publicPoolBot = ({
  id,
  name,
  characterId,
  rating,
  rank,
  coins,
}: PoolBotProfile): PoolBotProfile => ({ id, name, characterId, rating, rank, coins });
