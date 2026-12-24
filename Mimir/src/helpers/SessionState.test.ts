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

import { checkRiichiPoints } from './roundValidation.js';
import { RulesetEntity } from '../entities/Ruleset.entity.js';
import { SessionState } from './SessionState.js';
import { RoundEntity } from '../entities/Round.entity.js';
import { HandEntity } from '../entities/Hand.entity.js';
import { RoundOutcome } from 'tsclients/proto/atoms.pb.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { EventEntity } from '../entities/Event.entity.js';
import { SessionStateEntity } from '../entities/SessionState.entity.js';

type Vals = {
  outcome: RoundOutcome;
  sessionId: number;
  eventId: number;
  roundIndex: number;
  riichi: number[];
  rounds: {
    han?: number;
    tempai?: number[];
    fu?: number;
    dora?: number;
    yaku?: number[];
    winnerId?: number;
    loserId?: number;
    openHand?: number;
    paoPlayerId?: number;
  }[];
};

function makeRoundWithDefaults(vals: Vals): RoundEntity {
  const round = new RoundEntity();
  round.outcome = vals.outcome;
  round.session = { id: vals.sessionId } as SessionEntity;
  round.event = { id: vals.eventId } as EventEntity;
  round.round = vals.roundIndex;
  round.riichi = vals.riichi;
  round.hands = vals.rounds.map((hand) => {
    const h = new HandEntity();
    h.han = hand.han;
    h.fu = hand.fu;
    h.dora = hand.dora;
    h.yaku = hand.yaku;
    h.winnerId = hand.winnerId;
    h.loserId = hand.loserId;
    h.tempai = hand.tempai;
    h.openHand = !!hand.openHand;
    h.paoPlayerId = hand.paoPlayerId;
    return h;
  });
  return round;
}

describe('Session state', () => {
  const ruleset = RulesetEntity.createRuleset('ema');
  const playerIds = [1, 2, 3, 4];
  const sessionId = 1234;
  const eventId = 321;

  it('initializes an empty legacy snapshot using the supplied seating', () => {
    const saved = new SessionStateEntity();
    const seating = [3, 1, 4, 2];
    const state = new SessionState(ruleset, seating, saved);

    expect(state.state.playerIds).toEqual(seating);
    expect(state.getCurrentDealer()).toBe(3);
    expect(state.getScores()).toEqual({ 1: 30000, 2: 30000, 3: 30000, 4: 30000 });
    expect(state.getRound()).toBe(1);
    expect(state.getHonba()).toBe(0);
    expect(state.getRiichiBets()).toBe(0);
    expect(saved).toEqual(new SessionStateEntity());

    // Seating correction clones snapshots before it supplies the player IDs.
    const cloned = saved.clone();
    cloned.playerIds = seating;
    expect(new SessionState(ruleset, seating, cloned).state).toEqual(state.state);
  });

  it('preserves an initialized online snapshot before players are known', () => {
    const saved = new SessionState(ruleset, []).state;
    saved.lastHandStarted = true;
    saved.prematurelyFinished = true;

    const resumed = new SessionState(ruleset, [], saved);

    expect(resumed.state).toEqual(saved);
    expect(resumed.state).not.toBe(saved);
  });

  it('resumes from an independent copy of the saved state', () => {
    const saved = new SessionState(ruleset, playerIds).state;
    saved.chips = { 1: 2 };
    saved.chombo = { 1: 1 };
    saved.yakitori = { 1: true };
    saved.replacements = { 1: 5 };
    const snapshot = saved.clone();
    const resumed = new SessionState(ruleset, playerIds, saved);

    expect(resumed.state).toEqual(saved);
    expect(resumed.state).not.toBe(saved);
    for (const key of [
      'scores',
      'chips',
      'chombo',
      'yakitori',
      'replacements',
      'playerIds',
    ] as const) {
      expect(resumed.state[key]).not.toBe(saved[key]);
    }

    resumed.update(
      makeRoundWithDefaults({
        outcome: RoundOutcome.ROUND_OUTCOME_RON,
        sessionId,
        eventId,
        roundIndex: 1,
        riichi: [3],
        rounds: [{ han: 3, fu: 30, winnerId: 2, loserId: 1 }],
      })
    );
    resumed.state.chips[1]++;
    resumed.state.chombo[1]++;
    resumed.state.yakitori[1] = false;
    resumed.state.replacements[1] = 6;
    resumed.state.playerIds.reverse();

    expect(resumed.getRound()).toBe(2);
    expect(resumed.getScores()[1]).toBeLessThan(saved.scores[1]);
    expect(saved).toEqual(snapshot);
  });

  it('updates after basic ron', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_RON,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          han: 3,
          fu: 30,
          dora: 1,
          yaku: [9, 21], // pinfu, tanyao
          winnerId: 2,
          loserId: 1,
          openHand: 0,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(2);
    expect(state.getRound()).toEqual(2);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 - 3900,
      2: 30000 + 3900 + 1000,
      3: 30000 - 1000,
      4: 30000,
    });
  });

  it('updates after dealer ron', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_RON,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          han: 3,
          fu: 30,
          dora: 1,
          yaku: [9, 21], // pinfu, tanyao
          winnerId: 1,
          loserId: 2,
          openHand: 0,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(1);
    expect(state.getRound()).toEqual(1);
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 + 5800 + 1000,
      2: 30000 - 5800,
      3: 30000 - 1000,
      4: 30000,
    });
  });

  it('updates after pao ron', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_RON,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          han: -1,
          fu: 30,
          dora: 0,
          yaku: [1], // daisangen
          winnerId: 2,
          loserId: 1,
          openHand: 1,
          paoPlayerId: 3,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(2);
    expect(state.getRound()).toEqual(2);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 - 16000,
      2: 30000 + 32000 + 1000,
      3: 30000 - 1000 - 16000,
      4: 30000,
    });
  });

  it('updates after pao dealer ron', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_RON,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          han: -1,
          fu: 30,
          dora: 0,
          yaku: [1], // daisangen
          winnerId: 1,
          loserId: 2,
          openHand: 1,
          paoPlayerId: 3,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(1);
    expect(state.getRound()).toEqual(1);
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 + 48000 + 1000,
      2: 30000 - 24000,
      3: 30000 - 1000 - 24000,
      4: 30000,
    });
  });

  it('updates after multi ron', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_MULTIRON,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [2, 3],
      rounds: [
        {
          han: 3,
          fu: 30,
          dora: 1,
          yaku: [9, 21], // pinfu, tanyao
          winnerId: 2,
          loserId: 1,
          openHand: 0,
        },
        {
          han: 2,
          fu: 40,
          dora: 1,
          yaku: [21], // tanyao
          winnerId: 4,
          loserId: 1,
          openHand: 1,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(2);
    expect(state.getRound()).toEqual(2);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 - 3900 - 2600,
      2: 30000 + 3900 - 1000 + 1000 + 1000,
      3: 30000 - 1000,
      4: 30000 + 2600,
    });
  });

  it('updates after multi ron with pao', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_MULTIRON,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [2, 3],
      rounds: [
        {
          han: -1,
          fu: 30,
          dora: 1,
          yaku: [1], // daisangen
          winnerId: 2,
          loserId: 1,
          openHand: 0,
          paoPlayerId: 4,
        },
        {
          han: 2,
          fu: 40,
          dora: 1,
          yaku: [21], // tanyao
          winnerId: 4,
          loserId: 1,
          openHand: 1,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(2);
    expect(state.getRound()).toEqual(2);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 - 16000 - 2600,
      2: 30000 + 32000 - 1000 + 1000 + 1000,
      3: 30000 - 1000,
      4: 30000 - 16000 + 2600,
    });
  });

  it('updates after multi ron with riichi on table', () => {
    const state = new SessionState(ruleset, playerIds);
    state.update(
      makeRoundWithDefaults({
        outcome: RoundOutcome.ROUND_OUTCOME_DRAW,
        sessionId: sessionId,
        eventId: eventId,
        roundIndex: 1,
        riichi: [2, 3],
        rounds: [
          {
            tempai: [],
            openHand: 0,
          },
        ],
      })
    );
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(2);
    expect(state.getScores()).toEqual({
      1: 30000,
      2: 30000 - 1000,
      3: 30000 - 1000,
      4: 30000,
    });

    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_MULTIRON,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [2, 3],
      rounds: [
        {
          han: 3,
          fu: 30,
          dora: 1,
          yaku: [9, 21], // pinfu, tanyao
          winnerId: 1,
          loserId: 2,
          openHand: 0,
        },
        {
          han: 2,
          fu: 40,
          dora: 1,
          yaku: [21], // tanyao
          winnerId: 4,
          loserId: 2,
          openHand: 1,
        },
      ],
    });

    state.update(round);
    expect(state.getCurrentDealer()).toEqual(3);
    expect(state.getRound()).toEqual(3);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 + 3900 + 300,
      2: 29000 - 1000 - 3900 - 2600 - 600,
      3: 29000 - 1000,
      4: 30000 + 2600 + 1000 + 1000 + 300 + 2000 /* by atamahane from prev round */,
    });
  });

  it('updates after basic tsumo', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_TSUMO,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          han: 3,
          fu: 30,
          dora: 1,
          yaku: [9, 21], // pinfu, tanyao
          winnerId: 2,
          loserId: 1,
          openHand: 0,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(2);
    expect(state.getRound()).toEqual(2);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 - 2000,
      2: 30000 + 4000 + 1000,
      3: 30000 - 1000 - 1000,
      4: 30000 - 1000,
    });
  });

  it('updates after dealer tsumo', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_TSUMO,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          han: 3,
          fu: 30,
          dora: 1,
          yaku: [9, 21], // pinfu, tanyao
          winnerId: 1,
          loserId: 2,
          openHand: 0,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(1);
    expect(state.getRound()).toEqual(1);
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 + 6000 + 1000,
      2: 30000 - 2000,
      3: 30000 - 2000 - 1000,
      4: 30000 - 2000,
    });
  });

  it('updates after pao tsumo', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_TSUMO,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          han: -1,
          fu: 30,
          dora: 0,
          yaku: [1], // daisangen
          winnerId: 2,
          loserId: 1,
          openHand: 1,
          paoPlayerId: 1,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(2);
    expect(state.getRound()).toEqual(2);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 - 32000,
      2: 30000 + 32000 + 1000,
      3: 30000 - 1000,
      4: 30000,
    });
  });

  it('updates after pao dealer tsumo', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_TSUMO,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          han: -1,
          fu: 30,
          dora: 0,
          yaku: [1], // daisangen
          winnerId: 1,
          loserId: 2,
          openHand: 1,
          paoPlayerId: 2,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(1);
    expect(state.getRound()).toEqual(1);
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000 + 48000 + 1000,
      2: 30000 - 48000,
      3: 30000 - 1000,
      4: 30000,
    });
  });

  it('updates after draw dealer noten', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_DRAW,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          tempai: [2],
          openHand: 0,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(2);
    expect(state.getRound()).toEqual(2);
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(1);
    expect(state.getScores()).toEqual({
      1: 30000 - 1000,
      2: 30000 + 3000,
      3: 30000 - 1000 - 1000,
      4: 30000 - 1000,
    });
  });

  it('updates after draw dealer tempai', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_DRAW,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          tempai: [1, 2],
          openHand: 0,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(1);
    expect(state.getRound()).toEqual(1);
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(1);
    expect(state.getScores()).toEqual({
      1: 30000 + 1500,
      2: 30000 + 1500,
      3: 30000 - 1500 - 1000,
      4: 30000 - 1500,
    });
  });

  it('updates after draw everybody noten', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_DRAW,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [],
      rounds: [
        {
          tempai: [],
          openHand: 0,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(2);
    expect(state.getRound()).toEqual(2);
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000,
      2: 30000,
      3: 30000,
      4: 30000,
    });
  });

  it('updates after abort', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_ABORT,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          openHand: 0,
        },
      ],
    });

    const ruleset2 = RulesetEntity.createRuleset('ema');
    ruleset2.rules.withAbortives = true;
    const state = new SessionState(ruleset2, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(1);
    expect(state.getRound()).toEqual(1);
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(1);
    expect(state.getScores()).toEqual({
      1: 30000,
      2: 30000,
      3: 30000 - 1000,
      4: 30000,
    });
  });

  it('fails to update after abort if not allowed', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_ABORT,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          openHand: 0,
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    expect(() => state.update(round)).toThrow();
  });

  it('updates after chombo without payments', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_CHOMBO,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          loserId: 2,
          openHand: 0,
        },
      ],
    });

    const ruleset2 = RulesetEntity.createRuleset('ema');
    ruleset2.rules.chomboAmount = 20000;
    ruleset2.rules.extraChomboPayments = false;
    const state = new SessionState(ruleset2, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(1);
    expect(state.getRound()).toEqual(1);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getChombo()).toEqual({ 2: -20000 });
    expect(state.getScores()).toEqual({
      1: 30000,
      2: 30000,
      3: 30000,
      4: 30000,
    });
  });

  it('updates after chombo with payments', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_CHOMBO,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [3],
      rounds: [
        {
          loserId: 2,
          openHand: 0,
        },
      ],
    });

    const ruleset2 = RulesetEntity.createRuleset('ema');
    ruleset2.rules.chomboAmount = 0;
    ruleset2.rules.extraChomboPayments = true;
    const state = new SessionState(ruleset2, playerIds);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(1);
    expect(state.getRound()).toEqual(1);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getChombo()).toEqual({});
    expect(state.getScores()).toEqual({
      1: 30000 + 4000,
      2: 30000 - 8000,
      3: 30000 + 2000,
      4: 30000 + 2000,
    });
  });

  it('properly gives riichi bets after draw and ron', () => {
    const state = new SessionState(ruleset, playerIds);
    state.update(
      makeRoundWithDefaults({
        outcome: RoundOutcome.ROUND_OUTCOME_DRAW,
        sessionId: sessionId,
        eventId: eventId,
        roundIndex: 1,
        riichi: [4],
        rounds: [
          {
            tempai: [4],
            openHand: 0,
          },
        ],
      })
    );
    expect(state.getHonba()).toEqual(1);
    expect(state.getRiichiBets()).toEqual(1);
    expect(state.getScores()).toEqual({
      1: 30000 - 1000,
      2: 30000 - 1000,
      3: 30000 - 1000,
      4: 30000 + 3000 - 1000,
    });

    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_RON,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1,
      riichi: [1],
      rounds: [
        {
          han: 3,
          fu: 30,
          dora: 1,
          yaku: [9, 21], // pinfu, tanyao
          winnerId: 1,
          loserId: 2,
          openHand: 0,
        },
      ],
    });

    state.update(round);
    expect(state.getHonba()).toEqual(0);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 29000 + 3900 + 1000 + 300 - 1000 + 1000,
      2: 29000 - 3900 - 300,
      3: 29000,
      4: 33000 - 1000,
    });
  });

  it('updates several times with draw', () => {
    const round: RoundEntity = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_DRAW,
      sessionId: sessionId,
      eventId: eventId,
      roundIndex: 1, // TODO убрать тут round_index, он не проверяется и только непонятно зачем болтается
      riichi: [],
      rounds: [
        {
          openHand: 0, // TODO убрать open_hand тут, оно странно выглядит
        },
      ],
    });

    const state = new SessionState(ruleset, playerIds);
    state.update(round);
    state.update(round);
    state.update(round);
    state.update(round);
    state.update(round);
    state.update(round);
    state.update(round);
    expect(state.getCurrentDealer()).toEqual(4);
    expect(state.getRound()).toEqual(8);
    expect(state.getHonba()).toEqual(7);
    expect(state.getRiichiBets()).toEqual(0);
    expect(state.getScores()).toEqual({
      1: 30000,
      2: 30000,
      3: 30000,
      4: 30000,
    });
  });
});

describe('Tobi riichi eligibility', () => {
  it.each([
    RoundOutcome.ROUND_OUTCOME_RON,
    RoundOutcome.ROUND_OUTCOME_MULTIRON,
    RoundOutcome.ROUND_OUTCOME_TSUMO,
    RoundOutcome.ROUND_OUTCOME_DRAW,
    RoundOutcome.ROUND_OUTCOME_ABORT,
    RoundOutcome.ROUND_OUTCOME_NAGASHI,
  ])('rejects insufficient pre-round points without changing state for outcome %s', (outcome) => {
    for (const score of [-100, 0, 900, 999]) {
      const rules = RulesetEntity.createRuleset('ema');
      rules.rules.withAbortives = true;
      rules.rules.withTobi = true;
      const state = new SessionState(rules, [1, 2, 3, 4]);
      state.setScores({ 1: score, 2: 30000, 3: 30000, 4: 30000 });
      const before = structuredClone(state.state);
      const round = makeRoundWithDefaults({
        outcome,
        sessionId: 1,
        eventId: 1,
        roundIndex: 1,
        riichi: [1],
        rounds: [{ winnerId: 1, loserId: 2, han: 3, fu: 30 }],
      });
      expect(() => checkRiichiPoints(rules, state.getScores(), round)).toThrow(
        'needs at least 1000 points'
      );
      expect(structuredClone(state.state)).toEqual(before);
    }
  });

  it.each([true, false])('accepts exactly 1000 points (tobi=%s)', (withTobi) => {
    const rules = RulesetEntity.createRuleset('ema');
    rules.rules.withAbortives = true;
    rules.rules.withTobi = withTobi;
    const state = new SessionState(rules, [1, 2, 3, 4]);
    state.setScores({ 1: 1000, 2: 30000, 3: 30000, 4: 30000 });
    const round = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_ABORT,
      sessionId: 1,
      eventId: 1,
      roundIndex: 1,
      riichi: [1],
      rounds: [{}],
    });
    checkRiichiPoints(rules, state.getScores(), round);
    state.update(round);
    expect(state.getScores()[1]).toBe(0);
    expect(state.getRiichiBets()).toBe(1);
  });

  it('preserves accounting when replaying historical riichi recorded below 1000', () => {
    const rules = RulesetEntity.createRuleset('ema');
    rules.rules.withAbortives = true;
    rules.rules.withTobi = true;
    const state = new SessionState(rules, [1, 2, 3, 4]);
    state.setScores({ 1: 900, 2: 30000, 3: 30000, 4: 30000 });
    state.update(
      makeRoundWithDefaults({
        outcome: RoundOutcome.ROUND_OUTCOME_ABORT,
        sessionId: 1,
        eventId: 1,
        roundIndex: 1,
        riichi: [1],
        rounds: [{}],
      })
    );
    expect(state.getScores()[1]).toBe(-100);
  });

  it('allows riichi below 1000 when tobi is disabled', () => {
    const rules = RulesetEntity.createRuleset('ema');
    rules.rules.withAbortives = true;
    rules.rules.withTobi = false;
    const state = new SessionState(rules, [1, 2, 3, 4]);
    state.setScores({ 1: 900, 2: 30000, 3: 30000, 4: 30000 });
    const round = makeRoundWithDefaults({
      outcome: RoundOutcome.ROUND_OUTCOME_ABORT,
      sessionId: 1,
      eventId: 1,
      roundIndex: 1,
      riichi: [1],
      rounds: [{}],
    });
    checkRiichiPoints(rules, state.getScores(), round);
    state.update(round);
    expect(state.getScores()[1]).toBe(-100);
  });
});
