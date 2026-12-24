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

import { SessionModel } from '../SessionModel.js';
import { PlayerModel } from '../PlayerModel.js';
import { EventModel } from '../EventModel.js';
import { Model } from '../Model.js';
import type { Repository } from '../../services/Repository.js';
import { EventEntity } from '../../entities/Event.entity.js';
import { SessionEntity } from '../../entities/Session.entity.js';
import { RulesetEntity } from '../../entities/Ruleset.entity.js';
import { SessionState } from '../../helpers/SessionState.js';
import { RoundModel } from '../RoundModel.js';
import { SessionPlayerEntity } from '../../entities/SessionPlayer.entity.js';
import { GHOST_PLAYER_ID } from '../../../../Common/constants.js';
import { RoundEntity } from '../../entities/Round.entity.js';
import {
  EndingPolicy,
  RoundOutcome,
  SessionStatus,
  TournamentGamesStatus,
} from 'tsclients/proto/atoms.pb.js';
import type { Context } from '../../context.js';

function fixture(personId: number | null = 7) {
  const event = Object.assign(new EventEntity(), {
    id: 42,
    ruleset: RulesetEntity.createRuleset('ema'),
    syncEnd: 0,
    timezone: 'UTC',
    finished: 0,
  });
  const session: SessionEntity = Object.assign(new SessionEntity(), {
    id: 1,
    event,
    status: SessionStatus.SESSION_STATUS_INPROGRESS,
    extraTime: 0,
    nextRoundToken: 'old',
  });
  const em = {
    transactional: vi.fn((work: () => Promise<unknown>) => work()),
    find: vi.fn().mockResolvedValue([session]),
    persist: vi.fn(),
  };
  const repo = { em, meta: { personId } } as unknown as Repository;
  const model = Model.getModel(repo, SessionModel);
  const player = Model.getModel(repo, PlayerModel);
  const events = Model.getModel(repo, EventModel);
  vi.spyOn(model, 'findByRepresentationalHash').mockResolvedValue([session]);
  vi.spyOn(player, 'isEventAdmin').mockResolvedValue(false);
  vi.spyOn(player, 'isEventReferee').mockResolvedValue(false);
  vi.spyOn(events, 'findById').mockResolvedValue([event]);
  return { model, player, events, event, session, em, repo };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it.each(['cancelGame', 'dropLastRound', 'definalizeGame', 'forceFinishGame'] as const)(
  '%s rejects missing sessions and unauthorized callers',
  async (method) => {
    const args =
      method === 'cancelGame'
        ? [{ sessionHash: 'hash' }]
        : method === 'dropLastRound'
          ? [{ sessionHash: 'hash', intermediateResults: [] }]
          : ['hash'];
    const missing = fixture();
    vi.mocked(missing.model.findByRepresentationalHash).mockResolvedValue([]);
    await expect(Reflect.apply(missing.model[method], missing.model, args)).rejects.toThrow(
      'Session not found'
    );
    for (const personId of [null, 7]) {
      const f = fixture(personId);
      await expect(Reflect.apply(f.model[method], f.model, args)).rejects.toThrow('permissions');
      expect(f.em.persist).not.toHaveBeenCalled();
    }
  }
);

it('permits a referee to cancel an active game and invalidates the round token', async () => {
  const f = fixture();
  vi.mocked(f.player.isEventReferee).mockResolvedValue(true);
  expect(await f.model.cancelGame({ sessionHash: 'hash' })).toEqual({ success: true });
  expect(f.session.status).toBe(SessionStatus.SESSION_STATUS_CANCELLED);
  expect(f.session.nextRoundToken).not.toBe('old');
  await expect(f.model.cancelGame({ sessionHash: 'hash' })).rejects.toThrow('not in progress');
});

describe('Seating correction guards', () => {
  function correctionFixture() {
    const f = fixture();
    f.session.intermediateResults = new SessionState(f.event.ruleset, [1, 2, 3, 4]).state;
    vi.mocked(f.player.isEventReferee).mockResolvedValue(true);
    vi.spyOn(Model.getModel(f.repo, RoundModel), 'findBySessionIds').mockResolvedValue([]);
    const seats = [1, 2, 3, 4].map((playerId, index) =>
      Object.assign(new SessionPlayerEntity(), { playerId, order: index + 1 })
    );
    f.em.find.mockResolvedValue(seats);
    return {
      ...f,
      seats,
      payload: { sessionHash: 'hash', playerIds: [2, 1, 3, 4], nextRoundToken: 'old' },
    };
  }
  it('requires a session, authorization and a fresh token', async () => {
    const f = correctionFixture();
    vi.mocked(f.model.findByRepresentationalHash).mockResolvedValueOnce([]);
    await expect(f.model.correctSessionSeating(f.payload)).rejects.toThrow('not found');
    vi.mocked(f.player.isEventReferee).mockResolvedValue(false);
    await expect(f.model.correctSessionSeating(f.payload)).rejects.toThrow('permissions');
    vi.mocked(f.player.isEventAdmin).mockResolvedValue(true);
    for (const nextRoundToken of ['', 'stale']) {
      await expect(
        f.model.correctSessionSeating({ ...f.payload, nextRoundToken })
      ).rejects.toMatchObject({
        code: 'failed_precondition',
        msg: expect.stringContaining('stale'),
      });
    }
    expect(f.em.persist).not.toHaveBeenCalled();
  });
  it.each(['finished', 'online', 'seating', 'status'] as const)(
    'rejects an unavailable session: %s',
    async (condition) => {
      const f = correctionFixture();
      if (condition === 'finished') f.event.finished = 1;
      if (condition === 'online') f.event.isOnline = 1;
      if (condition === 'seating')
        f.event.gamesStatus = TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_SEATING_READY;
      if (condition === 'status') f.session.status = SessionStatus.SESSION_STATUS_PREFINISHED;
      await expect(f.model.correctSessionSeating(f.payload)).rejects.toThrow('active offline');
      expect(f.em.persist).not.toHaveBeenCalled();
    }
  );
  it.each([
    [1, 1, 3, 4],
    [1, 2, 3],
    [1, 2, 3, 99],
    [1, 2, 3, GHOST_PLAYER_ID],
  ])('rejects an invalid permutation %j', async (...playerIds) => {
    const f = correctionFixture();
    await expect(f.model.correctSessionSeating({ ...f.payload, playerIds })).rejects.toThrow(
      'exactly once'
    );
    expect(f.em.persist).not.toHaveBeenCalled();
  });
  it('updates the starting order and token for an empty session', async () => {
    const f = correctionFixture();
    await expect(f.model.correctSessionSeating(f.payload)).resolves.toEqual({ success: true });
    expect(f.seats.map((seat) => seat.order)).toEqual([2, 1, 3, 4]);
    expect(f.session.intermediateResults!.playerIds).toEqual(f.payload.playerIds);
    expect(f.session.nextRoundToken).not.toBe('old');
    expect(f.model.findByRepresentationalHash).toHaveBeenCalledWith(['hash'], ['event'], true);
  });
  it('keeps the sanma ghost in North', async () => {
    const f = correctionFixture();
    f.event.ruleset = RulesetEntity.createRuleset('sanma');
    f.session.intermediateResults = new SessionState(f.event.ruleset, [1, 2, 3]).state;
    f.seats[3].playerId = GHOST_PLAYER_ID;
    await f.model.correctSessionSeating({ ...f.payload, playerIds: [3, 1, 2] });
    expect(f.seats.map((seat) => seat.order)).toEqual([2, 3, 1, 4]);
  });
  it('rejects inconsistent stored seating without any writes', async () => {
    const f = correctionFixture();
    f.seats.pop();
    await expect(f.model.correctSessionSeating(f.payload)).rejects.toThrow('does not match');
    expect(f.em.persist).not.toHaveBeenCalled();
  });
});

it('requires extra-time requests to use one event and an authorized caller', async () => {
  const f = fixture();
  f.em.find.mockResolvedValueOnce([f.session, { ...f.session, event: { id: 43 } }]);
  await expect(
    f.model.addExtraTime({ sessionHashList: ['one', 'two'], extraTime: 30 })
  ).rejects.toThrow('same event');
  await expect(f.model.addExtraTime({ sessionHashList: ['one'], extraTime: 30 })).rejects.toThrow(
    'permissions'
  );
  vi.mocked(f.player.isEventReferee).mockResolvedValue(true);
  expect(await f.model.addExtraTime({ sessionHashList: ['one'], extraTime: 30 })).toEqual({
    success: true,
  });
  expect(f.session.extraTime).toBe(30);
  expect(f.session.nextRoundToken).not.toBe('old');
});

it('restricts definalization to recent, finished, last sessions outside synchronized events', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-10-28T12:00:00Z'));
  const f = fixture();
  expect(await f.model.mayDefinalize(f.session)).toBe(false);
  f.session.status = SessionStatus.SESSION_STATUS_FINISHED;
  f.event.syncEnd = 1;
  expect(await f.model.mayDefinalize(f.session)).toBe(false);
  f.event.syncEnd = 0;
  expect(await f.model.mayDefinalize(f.session)).toBe(false);
  f.session.endDate = '2026-10-28 11:00:00';
  vi.spyOn(f.model, 'isLastForPlayers').mockResolvedValue(false);
  expect(await f.model.mayDefinalize(f.session)).toBe(false);
  vi.mocked(f.model.isLastForPlayers).mockResolvedValue(true);
  expect(await f.model.mayDefinalize(f.session)).toBe(true);
  f.session.endDate = '2026-10-28 08:59:00';
  expect(await f.model.mayDefinalize(f.session)).toBe(false);
  f.session.endDate = '2026-10-27 11:00:00';
  expect(await f.model.mayDefinalize(f.session)).toBe(false);
});

it('rejects starts for missing, finished events or missing player accounts', async () => {
  const f = fixture();
  const payload = { eventId: 42, players: [1, 2, 3, 4] };
  vi.mocked(f.events.findById).mockResolvedValueOnce([]);
  await expect(f.model.startGame(payload, {} as Context)).rejects.toThrow('not found');
  f.event.finished = 1;
  await expect(f.model.startGame(payload, {} as Context)).rejects.toThrow('already finished');
  f.event.finished = 0;
  vi.spyOn(f.player, 'findById').mockResolvedValue([]);
  await expect(f.model.startGame(payload, {} as Context)).rejects.toThrow('do not exist');
});

it.each([false, true])(
  'applies the one-more-hand timer boundary without saving previews (%s)',
  async (preview) => {
    const f = fixture();
    f.event.ruleset.rules.endingPolicy = EndingPolicy.ENDING_POLICY_EP_ONE_MORE_HAND;
    f.event.useTimer = 1;
    f.event.lastTimer = 1;
    f.event.gameDuration = 1;
    const state = new SessionState(f.event.ruleset, [1, 2, 3, 4]);
    const round = Object.assign(new RoundEntity(), {
      outcome: RoundOutcome.ROUND_OUTCOME_ABORT,
      riichi: [],
      hands: [],
    });
    vi.spyOn(state, 'update').mockReturnValue({ direct: {}, riichi: {}, honba: {} });
    vi.spyOn(state, 'isFinished').mockReturnValue(false);
    vi.spyOn(state, 'forceFinish');
    vi.spyOn(f.model, 'prefinish').mockResolvedValue();
    await f.model.updateSessionState(f.event, f.session, state, round, preview);
    expect(state.lastHandStarted()).toBe(true);
    expect(f.session.intermediateResults).toBe(preview ? undefined : state.state);
    await f.model.updateSessionState(f.event, f.session, state, round, preview);
    expect(state.forceFinish).toHaveBeenCalledOnce();
    vi.mocked(state.isFinished).mockReturnValue(true);
    await f.model.updateSessionState(f.event, f.session, state, round, preview);
    expect(f.model.prefinish).toHaveBeenCalledWith(f.event, f.session, state, preview);
  }
);

it.each([true, false])(
  'only allows timed chombo to end the game under its configured rule (%s)',
  async (chomboCountsAsHand) => {
    const f = fixture();
    f.event.ruleset.rules.endingPolicy = EndingPolicy.ENDING_POLICY_EP_END_AFTER_HAND;
    f.event.ruleset.rules.chomboCountsAsHand = chomboCountsAsHand;
    f.event.useTimer = 1;
    f.event.lastTimer = 1;
    f.event.gameDuration = 1;
    const state = new SessionState(f.event.ruleset, [1, 2, 3, 4]);
    const round = Object.assign(new RoundEntity(), {
      outcome: RoundOutcome.ROUND_OUTCOME_CHOMBO,
      riichi: [],
      hands: [],
    });
    vi.spyOn(state, 'update').mockReturnValue({ direct: {}, riichi: {}, honba: {} });
    vi.spyOn(state, 'forceFinish');
    vi.spyOn(state, 'isFinished').mockReturnValue(chomboCountsAsHand);
    vi.spyOn(f.model, 'prefinish').mockResolvedValue();
    await f.model.updateSessionState(f.event, f.session, state, round, true);
    expect(state.forceFinish).toHaveBeenCalledTimes(chomboCountsAsHand ? 1 : 0);
    expect(f.model.prefinish).toHaveBeenCalledTimes(chomboCountsAsHand ? 1 : 0);
  }
);

const chomboTimerCases = [false, true].flatMap((countsAsHand) =>
  [false, true].flatMap((lastHandStarted) =>
    ['expired', 'running', 'extraTime', 'disabled'].flatMap((timer) =>
      [
        EndingPolicy.ENDING_POLICY_EP_ONE_MORE_HAND,
        EndingPolicy.ENDING_POLICY_EP_END_AFTER_HAND,
        EndingPolicy.ENDING_POLICY_EP_UNSPECIFIED,
      ].map((policy) => ({ countsAsHand, lastHandStarted, timer, policy }))
    )
  )
);

it.each(chomboTimerCases)(
  'handles chombo with countsAsHand=$countsAsHand, lastHandStarted=$lastHandStarted, timer=$timer, policy=$policy',
  async ({ countsAsHand, lastHandStarted, timer, policy }) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-31T12:00:00Z'));
    const f = fixture();
    f.event.ruleset.rules.endingPolicy = policy;
    f.event.ruleset.rules.chomboCountsAsHand = countsAsHand;
    f.event.useTimer = timer === 'disabled' ? 0 : 1;
    f.event.lastTimer = Date.now() / 1000 - (timer === 'running' ? 30 : 120);
    f.event.gameDuration = 1;
    f.session.extraTime = timer === 'extraTime' ? 120 : 0;
    const state = new SessionState(f.event.ruleset, [1, 2, 3, 4]);
    state.setLastHandStarted(lastHandStarted);
    const round = RoundEntity.fromMessage(f.session, f.event, {
      chombo: { loserIds: [2], roundIndex: state.getRound(), honba: state.getHonba() },
    });
    vi.spyOn(f.model, 'prefinish').mockResolvedValue();
    await f.model.updateSessionState(f.event, f.session, state, round, true);

    const oneMoreHand = policy === EndingPolicy.ENDING_POLICY_EP_ONE_MORE_HAND;
    const afterHand = policy === EndingPolicy.ENDING_POLICY_EP_END_AFTER_HAND;
    const expired = timer === 'expired';
    expect(state.lastHandStarted()).toBe(
      lastHandStarted || (expired && oneMoreHand && countsAsHand)
    );
    const finished =
      expired && ((oneMoreHand && lastHandStarted && countsAsHand) || (afterHand && countsAsHand));
    expect(state.isFinished()).toBe(finished);
    expect(f.model.prefinish).toHaveBeenCalledTimes(finished ? 1 : 0);
    // Chombo still repeats the round and applies its penalty regardless of timing.
    expect(state.getRound()).toBe(1);
    expect(state.getChombo()[2]).toBe(-f.event.ruleset.rules.chomboAmount);
    expect(f.session.intermediateResults).toBeUndefined();
  }
);

it('persists the EMA 2025 extra-hand allowance after a timed chombo and finishes on the next', async () => {
  const f = fixture();
  f.event.ruleset = RulesetEntity.createRuleset('ema2025');
  f.event.useTimer = 1;
  f.event.lastTimer = 1;
  f.event.gameDuration = 1;
  const state = new SessionState(f.event.ruleset, [1, 2, 3, 4]);
  const round = RoundEntity.fromMessage(f.session, f.event, {
    chombo: { loserIds: [2], roundIndex: 1, honba: 0 },
  });
  vi.spyOn(f.model, 'prefinish').mockResolvedValue();
  await f.model.updateSessionState(f.event, f.session, state, round);
  expect(f.session.intermediateResults?.lastHandStarted).toBe(true);
  expect(state.isFinished()).toBe(false);
  expect(f.model.prefinish).not.toHaveBeenCalled();

  const restored = new SessionState(f.event.ruleset, [1, 2, 3, 4], f.session.intermediateResults);
  await f.model.updateSessionState(f.event, f.session, restored, round);
  expect(restored.isFinished()).toBe(true);
  expect(f.model.prefinish).toHaveBeenCalledWith(f.event, f.session, restored, false);
  expect(restored.getChombo()[2]).toBe(-40000);
});

it.each([false, true])(
  'counts several simultaneous chombo penalties as one timed hand (last=%s)',
  async (last) => {
    const f = fixture();
    f.event.ruleset = RulesetEntity.createRuleset('ema2025');
    f.event.useTimer = 1;
    f.event.lastTimer = 1;
    f.event.gameDuration = 1;
    const state = new SessionState(f.event.ruleset, [1, 2, 3, 4]);
    state.setLastHandStarted(last);
    const round = RoundEntity.fromMessage(f.session, f.event, {
      chombo: { roundIndex: 1, honba: 0, loserIds: [1, 2, 3, 4] },
    });
    vi.spyOn(f.model, 'prefinish').mockResolvedValue();
    await f.model.updateSessionState(f.event, f.session, state, round);
    expect(state.getChombo()).toEqual({ 1: -20000, 2: -20000, 3: -20000, 4: -20000 });
    expect(state.getRound()).toBe(1);
    expect(state.getHonba()).toBe(0);
    expect(state.getRiichiBets()).toBe(0);
    expect(state.lastHandStarted()).toBe(true);
    expect(state.isFinished()).toBe(last);
    expect(f.model.prefinish).toHaveBeenCalledTimes(last ? 1 : 0);
  }
);

const outcomeTimerCases = [
  { reading: 5, overrun: 30, expired: false },
  { reading: 0, overrun: 30, expired: true },
  { reading: -5, overrun: 30, expired: true },
  { reading: undefined, overrun: 30, expired: true },
  { reading: 0, overrun: -600, expired: false },
  { reading: 300, overrun: 1000, expired: true },
  { reading: 5, overrun: 240, expired: false },
  { reading: 5, overrun: 241, expired: true },
  { reading: 0, overrun: 0, expired: false },
];

it.each(
  [
    EndingPolicy.ENDING_POLICY_EP_ONE_MORE_HAND,
    EndingPolicy.ENDING_POLICY_EP_END_AFTER_HAND,
  ].flatMap((policy) => outcomeTimerCases.map((test) => ({ ...test, policy })))
)(
  'classifies outcome timer $reading with server overrun $overrun under policy $policy',
  async ({ reading, overrun, expired, policy }) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-31T12:00:00Z'));
    const f = fixture();
    f.event.ruleset.rules.endingPolicy = policy;
    f.event.useTimer = 1;
    f.event.lastTimer = Date.now() / 1000 - 3600 - overrun;
    f.event.gameDuration = 60;
    const state = new SessionState(f.event.ruleset, [1, 2, 3, 4]);
    const round = RoundEntity.fromMessage(f.session, f.event, {
      draw: { roundIndex: 1, honba: 0, tempai: [], riichiBets: [] },
    });
    vi.spyOn(f.model, 'prefinish').mockResolvedValue();
    await f.model.updateSessionState(f.event, f.session, state, round, true, reading);
    expect(!!state.lastHandStarted()).toBe(
      expired && policy === EndingPolicy.ENDING_POLICY_EP_ONE_MORE_HAND
    );
    expect(state.isFinished()).toBe(
      expired && policy === EndingPolicy.ENDING_POLICY_EP_END_AFTER_HAND
    );
  }
);

it.each([false, true])(
  'keeps grouped chombo timing consistent when countsAsHand=%s',
  async (countsAsHand) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-31T12:00:00Z'));
    const f = fixture();
    f.event.ruleset = RulesetEntity.createRuleset('ema2025');
    f.event.ruleset.rules.chomboCountsAsHand = countsAsHand;
    f.event.useTimer = 1;
    f.event.lastTimer = Date.now() / 1000 - 3630;
    f.event.gameDuration = 60;
    const state = new SessionState(f.event.ruleset, [1, 2, 3, 4]);
    const round = RoundEntity.fromMessage(f.session, f.event, {
      chombo: { roundIndex: 1, honba: 0, loserIds: [1, 2] },
    });
    vi.spyOn(f.model, 'prefinish').mockResolvedValue();
    await f.model.updateSessionState(f.event, f.session, state, round, false, 5);
    expect(!!state.lastHandStarted()).toBe(false);
    await f.model.updateSessionState(f.event, f.session, state, round, false, 0);
    expect(!!state.lastHandStarted()).toBe(countsAsHand);
    expect(state.isFinished()).toBe(false);
    await f.model.updateSessionState(f.event, f.session, state, round, false, 0);
    expect(state.isFinished()).toBe(countsAsHand);
    expect(state.getChombo()[1]).toBe(-60000);
    expect(state.getChombo()[2]).toBe(-60000);
  }
);
