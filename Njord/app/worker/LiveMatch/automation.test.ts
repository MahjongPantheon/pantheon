/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
import { LiveMatch } from './LiveMatch';
import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';

it('serializes player patches, restores them on every connection and isolates other players', async () => {
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, 'automation-match', { players: [1, 2, 3, 4], lobbyId: 0 });
  const updates: LiveMatchUpdate[] = [];
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (u) => updates.push(u));
  await match.connect();
  try {
    await match.receive({ type: 'automation', player: 1, key: 'win', enabled: true });
    expect(updates.filter((u) => u.type === 'automation')).toHaveLength(0);
    await match.receive({
      type: 'connected',
      player: 1,
      connectionId: 'one',
      initialDrawDiscard: true,
    });
    await match.receive({
      type: 'connected',
      player: 1,
      connectionId: 'two',
      initialDrawDiscard: false,
    });
    const initialized = updates.filter((u) => u.type === 'snapshot' && u.player === 1).at(-1);
    expect(initialized?.type === 'snapshot' && initialized.snapshot.automation?.drawDiscard).toBe(
      true
    );
    expect(initialized?.type === 'snapshot' && initialized.snapshot.automation?.win).toBe(false);
    await match.receive({ type: 'automation', player: 1, key: 'win', enabled: true });
    await Promise.all([
      match.receive({ type: 'automation', player: 1, key: 'passMelds', enabled: true }),
      match.receive({ type: 'automation', player: 1, key: 'drawDiscard', enabled: true }),
    ]);
    expect(updates.at(-1)).toEqual({
      type: 'automation',
      player: 1,
      automation: { sortHand: true, win: true, passMelds: true, drawDiscard: true },
    });
    await match.receive({ type: 'disconnected', player: 1, connectionId: 'one' });
    await match.receive({ type: 'connected', player: 1, connectionId: 'returned' });
    const own = updates.filter((u) => u.type === 'snapshot' && u.player === 1).at(-1);
    expect(own?.type === 'snapshot' && own.snapshot.automation).toMatchObject({
      win: true,
      passMelds: true,
    });
    await match.receive({ type: 'connected', player: 2, connectionId: 'other' });
    const other = updates.filter((u) => u.type === 'snapshot' && u.player === 2).at(-1);
    expect(other?.type === 'snapshot' && other.snapshot.automation).toMatchObject({
      win: false,
      passMelds: false,
    });
    await match.receive({ type: 'automation', player: 1, key: 'passMelds', enabled: false });
    expect(updates.at(-1)?.type).toBe('automation');
  } finally {
    await match.close();
  }
});
