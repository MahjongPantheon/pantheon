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

import { loadBotPool, parseBotPool, poolWaitMs, poolBotForMatch } from './botPool';

const profile = { id: -1001, name: 'Sample', characterId: 'female7', rank: 'ADVANCED' };

it('uses 70% NoName Haruka and splits named appearances 40/50/10 without changing the pool', () => {
  const bot = parseBotPool({ enabled: true, bots: [profile] }).bots[0];
  const counts = { noName: 0, haruka: 0, midori: 0, other: 0 };
  for (let name = 0; name < 100; name++) {
    for (let character = 0; character < 100; character++) {
      const values = [(name + 0.5) / 100, (character + 0.5) / 100, 0];
      const result = poolBotForMatch(bot, () => values.shift()!);
      expect(result.id).toBe(bot.id);
      expect(result.policy).toEqual(bot.policy);
      expect(result.rank).toBe('NOVICE');
      expect(result.rating).toBe(0);
      if (result.name === 'NoName') {
        counts.noName++;
        expect(result.characterId).toBe('female1');
      } else {
        expect(result.name).toBe('Sample');
        counts[
          result.characterId === 'female1'
            ? 'haruka'
            : result.characterId === 'female2'
              ? 'midori'
              : 'other'
        ]++;
      }
    }
  }
  expect(counts).toEqual({ noName: 7000, haruka: 1200, midori: 1500, other: 300 });
  expect(bot).toMatchObject(profile);
});

it('chooses uniformly among all sixteen other teammates for the named rare appearance', () => {
  const bot = loadBotPool({}).bots[0];
  const choices = Array.from({ length: 16 }, (_, index) => {
    const values = [0.7, 0.9, (index + 0.5) / 16];
    return poolBotForMatch(bot, () => values.shift()!).characterId;
  });
  expect(new Set(choices).size).toBe(16);
  expect(choices).not.toContain('female1');
  expect(choices).not.toContain('female2');
  expect(choices).not.toContain('charbot');
  expect(choices.every((id) => /^(female(?:[3-9]|1[0-4])|male[1-4])$/.test(id))).toBe(true);
});

it('loads the configured roster and derives starting RP without creating accounts', () => {
  const pool = loadBotPool({});
  expect(pool.enabled).toBe(true);
  expect(pool.bots.length).toBeGreaterThanOrEqual(3);
  expect(new Set(pool.bots.map((bot) => bot.id)).size).toBe(pool.bots.length);
  expect(pool.bots.every((bot) => bot.rank === 'NOVICE' && bot.rating === 0)).toBe(true);
  expect(parseBotPool({ enabled: true, bots: [profile] }).bots[0]).toMatchObject({
    rating: 450,
    coins: 1000,
  });
  expect(parseBotPool({ enabled: false, bots: [] })).toEqual({ enabled: false, bots: [] });
});

it.each([
  { id: 1 },
  { id: -1 },
  { id: -1000001 },
  { name: '' },
  { rank: 'ADMIN' },
  { characterId: '../../x' },
  { rating: 1.2345 },
  { coins: -1 },
  { policy: { lookahead: 3 } },
  { policy: { defenceEnabled: 'yes' } },
  { policy: { tenpaiDangerAdjustment: 13 } },
  { policy: { oneShantenDangerAdjustment: 1.5 } },
  { policy: { unknown: true } },
  { responseDelayMs: { min: 1000, max: 500 } },
  { responseDelayMs: { min: 0, max: 5001 } },
])('rejects invalid bot configuration %j', (change) => {
  expect(() => parseBotPool({ enabled: true, bots: [{ ...profile, ...change }] })).toThrow(
    'Invalid bot pool'
  );
});

it('rejects reused identities and keeps the join delay within thirty to sixty seconds', () => {
  expect(() => parseBotPool({ enabled: true, bots: [profile, profile] })).toThrow('unique');
  expect(poolWaitMs(() => 0)).toBe(30000);
  expect(poolWaitMs(() => 0.99999)).toBe(60000);
  expect(
    parseBotPool({ enabled: true, bots: [{ ...profile, rating: 450.001 }] }).bots[0].rating
  ).toBe(450.001);
});

it.each([
  null,
  {},
  { enabled: true, bots: [] },
  { enabled: true, bots: 'invalid' },
  { enabled: true, bots: Array.from({ length: 513 }, (_, i) => ({ ...profile, id: -1000 - i })) },
])('rejects a malformed or unbounded pool document', (data) => {
  expect(() => parseBotPool(data)).toThrow('Invalid bot pool');
});
