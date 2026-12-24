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

import { readFileSync } from 'fs';
import { join } from 'path';
import { Yaku } from '../yaku.js';
import { RoundEntity } from '../../entities/Round.entity.js';
import { EventEntity } from '../../entities/Event.entity.js';
import { EventRegisteredPlayersEntity } from '../../entities/EventRegisteredPlayers.entity.js';
import { RulesetEntity } from '../../entities/Ruleset.entity.js';
import { init } from '../../tests/initOrm.js';
import { PlatformType, RoundOutcome } from 'tsclients/proto/atoms.pb.js';
import { Repository } from '../../services/Repository.js';
import { Tenhou6OnlineParser } from './Tenhou6Parser.js';
import { FreyServiceMock } from '../../services/FreyMock.js';
import { EntityManager } from '@mikro-orm/core';

function expectReplayRounds(content: string, rounds: RoundEntity[]) {
  const expectedRounds = JSON.parse(content).log.map((round: number[][]) => [
    round[0][0] + 1,
    round[0][1],
  ]);
  expect(rounds.map((round) => [round.round, round.honba])).toEqual(expectedRounds);
}

const makeEvent = (em: EntityManager) => {
  const event = new EventEntity();
  event.title = 'title';
  event.timezone = 'UTC';
  event.description = 'desc';
  event.lobbyId = 0;
  event.isOnline = 1;
  event.isTeam = 0;
  event.syncStart = 0;
  event.syncEnd = 0;
  event.autoSeating = 0;
  event.useTimer = 0;
  event.usePenalty = 0;
  event.allowPlayerAppend = 1;
  event.statHost = '';
  event.seriesLength = 0;
  event.hideResults = 0;
  event.hideAchievements = 0;
  event.isPrescripted = 0;
  event.minGamesCount = 0;
  event.finished = 0;
  event.isListed = 1;
  event.allowViewOtherTables = 1;
  event.allowManualAddReplay = 1;
  event.ruleset = RulesetEntity.createRuleset('tenhounet');
  em.persist(event);
  return event;
};

const makeRegs = (em: EntityManager, event: EventEntity) => {
  const regs = [];
  for (const p of [1, 2, 3, 4, 5]) {
    const reg = new EventRegisteredPlayersEntity();
    reg.playerId = p;
    reg.event = event;
    reg.ignoreSeating = 0;
    em.persist(reg);
    regs.push(reg);
  }
  return regs;
};

const makeRepo = async () => {
  const orm = await init();
  await orm.schema.create();
  const repo = Repository.instance({}, orm);
  await repo.cache.connect();
  repo.mockFrey();
  (repo.frey as FreyServiceMock).mockMajsoul(
    { 1: 1, 2: 2, 3: 3, 4: 4 },
    { 1: 'TPlayer1', 2: 'プレーヤー2', 3: 'プレーヤー3', 4: 'プレーヤー4' }
  );
  return repo;
};

const prepareTestEntities = async () => {
  const repo = await makeRepo();
  const event = makeEvent(repo.em);
  const regs = makeRegs(repo.em, event);
  await repo.em.flush();
  return [repo, event, regs] as const;
};

/**
 * Replay parser integration test suite
 */
describe('Tenhou6ParserTest', () => {
  test.each([
    ['usual.json', '2023101214gm-00a9-0000-8cb902d4', PlatformType.PLATFORM_TYPE_TENHOUNET],
    [
      'tensoul_usual.json',
      '231014-84c11a6f-b3f7-4363-966e-25f37886cfbf',
      PlatformType.PLATFORM_TYPE_MAHJONGSOUL,
    ],
    [
      'doubleron_and_honba.json',
      '2018020420gm-0001-14423-3290b527',
      PlatformType.PLATFORM_TYPE_TENHOUNET,
    ],
  ])('persists independent pre-round states for %s', async (file, replayHash, platform) => {
    const [repo, event] = await prepareTestEntities();
    try {
      const content = readFileSync(join(import.meta.dirname, 'testdata/format6', file), 'utf-8');
      const [session, , rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
        event,
        replayHash,
        content,
        false,
        platform
      );
      const playerIds = session.intermediateResults!.playerIds;
      const replayRounds = JSON.parse(content).log;
      session.extraTime = 0;
      await repo.em.flush();
      const roundIds = rounds.map((round) => round.id);
      repo.em.clear();
      const savedRounds = await repo.em.find(
        RoundEntity,
        { id: { $in: roundIds } },
        { orderBy: { id: 1 } }
      );

      expect(savedRounds).toHaveLength(replayRounds.length);
      savedRounds.forEach((round, index) => {
        const [counters, scores] = replayRounds[index];
        expect(round.lastSessionState).toMatchObject({
          scores: Object.fromEntries(playerIds.map((id, seat) => [id, scores[seat]])),
          playerIds,
          round: counters[0] + 1,
          honba: counters[1],
          riichiBets: counters[2],
          ...(index > 0 ? { lastOutcome: savedRounds[index - 1].outcome } : {}),
        });
      });
    } finally {
      await repo.destroy();
    }
  });

  test.each([false, true])('uses the event yakuhai mode (aggregated=%s)', async (aggregated) => {
    const [repo, event] = await prepareTestEntities();
    try {
      event.ruleset.rules.useAggregatedYakuhai = aggregated;
      const content = readFileSync(
        join(import.meta.dirname, 'testdata/format6/usual.json'),
        'utf-8'
      );
      const [, , rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
        event,
        '2023101214gm-00a9-0000-8cb902d4',
        content
      );
      const yaku = rounds.flatMap((round) => round.hands.flatMap((hand) => hand.yaku ?? []));
      const hasIndividual = yaku.some((id) => id >= Yaku.EAST_SEAT_WIND && id <= Yaku.WHITE_DRAGON);
      const hasAggregate = yaku.some((id) =>
        [Yaku.YAKUHAI1, Yaku.YAKUHAI2, Yaku.YAKUHAI3, Yaku.YAKUHAI4].includes(id)
      );
      expect(hasIndividual).toBe(!aggregated);
      expect(hasAggregate).toBe(aggregated);
    } finally {
      await repo.destroy();
    }
  });

  test('parseUsualGame', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(join(import.meta.dirname, 'testdata/format6/usual.json'), 'utf-8');
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2023101214gm-00a9-0000-8cb902d4',
      content
    );

    expectReplayRounds(content, rounds);
    expect(sessionEntity).toBeTruthy();
    expect(sessionEntity.intermediateResults?.scores).toEqual(results);

    let openHands = 0;
    for (const round of rounds) {
      for (const hand of round.hands) {
        if (hand.openHand) {
          openHands++;
        }
      }
    }

    expect(rounds.length).toBe(9);
    expect(openHands).toBe(3);
    await repo.destroy();
  });

  test('parseTensoulGame', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/tensoul_usual.json'),
      'utf-8'
    );

    event.onlinePlatform = PlatformType.PLATFORM_TYPE_MAHJONGSOUL;
    await repo.em.persist(event).flush();

    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '231014-84c11a6f-b3f7-4363-966e-25f37886cfbf',
      content,
      false,
      PlatformType.PLATFORM_TYPE_MAHJONGSOUL
    );

    expect(sessionEntity).toBeTruthy();
    expect(sessionEntity.intermediateResults?.scores).toEqual(results);

    let openHands = 0;
    let riichiCount = 0;
    let tempaiCount = 0;
    for (const round of rounds) {
      riichiCount += round.riichi?.length ?? 0;
      for (const hand of round.hands) {
        tempaiCount += hand.tempai?.length ?? 0;
        if (hand.openHand) {
          openHands++;
        }
      }
    }

    expect(rounds.length).toBe(8);
    expect(openHands).toBe(5);
    expect(riichiCount).toBe(4);
    expect(tempaiCount).toBe(3);
    await repo.destroy();
  });

  test('parseYakumanDoubleRon', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/doubleron.json'),
      'utf-8'
    );
    const [sessionEntity, results] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2009120221gm-0001-0000-8f264f66',
      content
    );

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    await repo.destroy();
  });

  test('parseDoubleRonAndHonbaBets', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/doubleron_and_honba.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2018020420gm-0001-14423-3290b527',
      content
    );

    expectReplayRounds(content, rounds);
    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    await repo.destroy();
  });

  test('parseDoubleRonAndRiichiBets', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/doubleron_and_riichi.json'),
      'utf-8'
    );
    const [sessionEntity, results] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2009120221gm-0001-0000-8f264f66',
      content
    );

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    await repo.destroy();
  });

  test('parseNagashiMangan', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/nagashi_usual.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2019020814gm-0061-0000-c1b0958b',
      content
    );

    expectReplayRounds(content, rounds);
    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    await repo.destroy();
  });

  test('parseTripleYakuman', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/tripleyakuman.json'),
      'utf-8'
    );
    const [sessionEntity, results] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2009100819gm-0049-0000-13bf5b23',
      content
    );

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    await repo.destroy();
  });

  test('parseHanchanWithWestRound', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(join(import.meta.dirname, 'testdata/format6/west.json'), 'utf-8');
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2017030413gm-0009-3821-485c5dae',
      content
    );

    expectReplayRounds(content, rounds);
    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    await repo.destroy();
  });

  test('parseRonWithPao', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/pao_ron.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2012050716gm-0009-0000-85fac029',
      content
    );

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(rounds[2].hands[0].paoPlayerId).toBe(4);
    await repo.destroy();
  });

  test('parseTsumoWithPao', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/pao_tsumo.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2015010313gm-0009-0000-21763319',
      content
    );

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(rounds[1].hands[0].paoPlayerId).toBe(4);
    await repo.destroy();
  });

  test('yakumanTsumoNoDealerWithoutPao', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/suuankou_no_dealer_tsumo_no_pao.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2023100200gm-0029-0000-bbdb64ce',
      content
    );

    let paoApplyCount = 0;
    for (const round of rounds) {
      for (const hand of round.hands) {
        if (hand.paoPlayerId) {
          paoApplyCount++;
        }
      }
    }

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(paoApplyCount).toBe(0);
    await repo.destroy();
  });

  test('yakumanTsumoDealerWithoutPao', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/suukantsu_dealer_tsumo_no_pao.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2015012609gm-0089-0000-1956db78',
      content
    );

    let paoApplyCount = 0;
    for (const round of rounds) {
      for (const hand of round.hands) {
        if (hand.paoPlayerId) {
          paoApplyCount++;
        }
      }
    }

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(paoApplyCount).toBe(0);
    await repo.destroy();
  });

  test('yakumanRonWithoutPao', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/yakuman_ron_no_pao.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2023101322gm-0029-0000-01f88e5d',
      content
    );

    let paoApplyCount = 0;
    for (const round of rounds) {
      for (const hand of round.hands) {
        if (hand.paoPlayerId) {
          paoApplyCount++;
        }
      }
    }

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(paoApplyCount).toBe(0);
    await repo.destroy();
  });

  test('tripleRonDraw', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/triple_ron_draw.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2020020506gm-0009-7994-344ceb83',
      content
    );

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(rounds.length).toBe(13);
    expect(rounds[10].outcome).toBe(RoundOutcome.ROUND_OUTCOME_ABORT);
    await repo.destroy();
  });

  test('fourKanDraw', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/four_kan_draw.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2014021417gm-0009-7447-00d6d80f',
      content
    );

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(rounds.length).toBe(11);
    expect(rounds[5].outcome).toBe(RoundOutcome.ROUND_OUTCOME_ABORT);
    await repo.destroy();
  });

  test('nineTerminalDraw', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/nine_terminal_draw.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2014011202gm-0089-0000-c5a5f508',
      content
    );

    expectReplayRounds(content, rounds);
    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(rounds.length).toBe(12);
    expect(rounds[1].outcome).toBe(RoundOutcome.ROUND_OUTCOME_ABORT);
    await repo.destroy();
  });

  test('fourWindDraw', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/four_wind_draw.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2015090309gm-0009-7447-fa717ec6',
      content
    );

    expectReplayRounds(content, rounds);
    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(rounds.length).toBe(12);
    expect(rounds[7].outcome).toBe(RoundOutcome.ROUND_OUTCOME_ABORT);
    await repo.destroy();
  });

  test('fourRiichiDraw', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/four_riichi_draw.json'),
      'utf-8'
    );
    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '2014081419gm-0009-7447-b66ad799',
      content
    );

    expect(sessionEntity).toBeTruthy();
    expect(results).toEqual(sessionEntity.intermediateResults?.scores);
    expect(rounds.length).toBe(13);
    expect(rounds[6].outcome).toBe(RoundOutcome.ROUND_OUTCOME_ABORT);
    await repo.destroy();
  });

  test('parseTensoulGameWithSameNicknames', async () => {
    const [repo, event] = await prepareTestEntities();
    const content = readFileSync(
      join(import.meta.dirname, 'testdata/format6/tensoul_with_same_nicknames.json'),
      'utf-8'
    );

    event.onlinePlatform = PlatformType.PLATFORM_TYPE_MAHJONGSOUL;
    await repo.em.persist(event).flush();

    (repo.frey as FreyServiceMock).mockMajsoul(
      { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 },
      {
        1: 'TPlayer1',
        2: 'プレーヤー2',
        3: 'プレーヤー3',
        4: 'プレーヤー4',
        5: 'TPlayer1',
      }
    );

    // Player 5 is already registered by prepareTestEntities.

    const [sessionEntity, results, rounds] = await new Tenhou6OnlineParser(repo).parseToSession(
      event,
      '240122-8211b2d1-2b15-499e-a845-e1095c1b964a',
      content,
      false,
      PlatformType.PLATFORM_TYPE_MAHJONGSOUL
    );

    expect(sessionEntity).toBeTruthy();
    expect(sessionEntity.intermediateResults?.scores).toEqual(results);

    let openHands = 0;
    let riichiCount = 0;
    let tempaiCount = 0;
    for (const round of rounds) {
      riichiCount += round.riichi?.length ?? 0;
      for (const hand of round.hands) {
        tempaiCount += hand.tempai?.length ?? 0;
        if (hand.openHand) {
          openHands++;
        }
      }
    }

    expect(rounds.length).toBe(4);
    expect(openHands).toBe(1);
    expect(riichiCount).toBe(5);
    expect(tempaiCount).toBe(0);
    await repo.destroy();
  });
});
