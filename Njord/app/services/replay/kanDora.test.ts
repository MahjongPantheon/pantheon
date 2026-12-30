/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
import { ReplayRecorder } from './ReplayRecorder';
import { makeNewState } from '../../worker/CurrentState';
import { rulesets } from '../../rulesets/Rulesets';
import { replayFrame } from '../../../../Common/replay/model';
import { parseTenhou6 } from '../../../../Common/replay/parse';
import { encodeTenhou6, tenhou6Only } from '../../../../Common/replay/encode';

type RecordedAction = {
  [Kind in Action['type']]: Omit<Extract<Action, { type: Kind }>, 'moveIdx'>;
}[Action['type']];

function recordedRound() {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  state.scores = { 1: 25000, 2: 25000, 3: 25000, 4: 25000 };
  const recorder = new ReplayRecorder(state.players);
  let moveIdx = 0;
  const emit = (action: RecordedAction, indicators = [100]) =>
    recorder.action({ ...action, moveIdx: moveIdx++ }, state, indicators);
  emit({
    type: 'handsReady',
    hands: {
      1: [...Array.from({ length: 13 }, (_, index) => 16 + index), 0],
      2: [1, 2, ...Array.from({ length: 11 }, (_, index) => 40 + index)],
      3: Array.from({ length: 13 }, (_, index) => 60 + index),
      4: Array.from({ length: 13 }, (_, index) => 80 + index),
    },
  });
  emit({ type: 'tileDiscarded', player: 1, tile: 0 });
  const pon: MeldPon = { type: 'pon', takenId: 0, takenFrom: 1, tileIds: [0, 1, 2] };
  emit({ type: 'meldDeclared', player: 2, meld: pon });
  emit({ type: 'tileDiscarded', player: 2, tile: 40 });
  emit({ type: 'tileTaken', player: 3, tile: 51 });
  emit({ type: 'tileDiscarded', player: 3, tile: 51 });
  const secondPon: MeldPon = { type: 'pon', takenId: 51, takenFrom: 3, tileIds: [48, 49, 51] };
  emit({ type: 'meldDeclared', player: 2, meld: secondPon });
  emit({ type: 'tileDiscarded', player: 2, tile: 41 });
  for (const [player, tile] of [
    [3, 5],
    [4, 6],
    [1, 7],
  ]) {
    emit({ type: 'tileTaken', player, tile });
    emit({ type: 'tileDiscarded', player, tile });
  }
  emit({ type: 'tileTaken', player: 2, tile: 3 });
  emit({
    type: 'meldDeclared',
    player: 2,
    meld: {
      ...pon,
      type: 'shominkan',
      tileIds: [0, 1, 2, 3],
      upgradeTileId: 3,
    },
  });
  emit({
    type: 'replacementTileTaken',
    player: 2,
    replacementTile: 4,
  });
  emit(
    {
      type: 'meldDeclared',
      player: 2,
      meld: {
        ...secondPon,
        type: 'shominkan',
        tileIds: [48, 49, 51, 50],
        upgradeTileId: 50,
      },
    },
    [100, 104]
  );
  emit({ type: 'replacementTileTaken', player: 2, replacementTile: 8 }, [100, 104]);
  emit({ type: 'tileDiscarded', player: 2, tile: 8 }, [100, 104, 108]);
  emit({ type: 'tileTaken', player: 3, tile: 9 }, [100, 104, 108]);
  const status: Draw = {
    type: 'draw',
    roundIndex: 0,
    honbaCount: 0,
    riichi: [],
    tenpaiIds: [],
    points: [],
  };
  emit({ type: 'drawDeclared', outcome: status }, [100, 104, 108]);
  recorder.result({
    type: 'egress_endOfRoundConfirmation',
    status,
    indicators: [],
    deadWall: { dora: [100, 104, 108] },
    settlement: {
      scores: Object.fromEntries(
        state.players.map((id) => [id, { before: 25000, change: 0, after: 25000 }])
      ),
      riichiPool: { before: 0, after: 0 },
    },
  });
  return recorder.complete('delayed-kan-dora', state, '2026-12-28T00:00:00Z');
}

it.each([false, true])(
  'reveals prior kan-dora on the next kan and the last on discard in %s standard-tenhou round trips',
  (standard) => {
    const original = recordedRound();
    const game = standard ? parseTenhou6(tenhou6Only(encodeTenhou6(original))) : original;
    const round = game.rounds[0];
    const kan = round.events.findIndex(
      (event) => event.type === 'meld' && event.meld.type === 'shominkan'
    );
    expect(kan).toBeGreaterThan(0);
    const initial = round.indicators;
    expect(replayFrame(game, round, kan + 1).indicators).toEqual(initial);
    expect(replayFrame(game, round, kan + 2).indicators).toEqual(initial);
    expect(replayFrame(game, round, kan + 3).indicators).toEqual(
      round.result.deadWall!.dora.slice(0, 2)
    );
    expect(replayFrame(game, round, kan + 4).indicators).toEqual(
      round.result.deadWall!.dora.slice(0, 2)
    );
    expect(replayFrame(game, round, kan + 5).indicators).toEqual(round.result.deadWall!.dora);
    expect(round.result.deadWall!.dora).toHaveLength(3);
  }
);
