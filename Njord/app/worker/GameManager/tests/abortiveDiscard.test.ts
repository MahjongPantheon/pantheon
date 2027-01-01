/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { vi } from 'vitest';
import { makeScenario } from '../../../tests/multiplayerScenarios';
import { rulesets } from '../../../rulesets/Rulesets';
import { makeNewState } from '../../CurrentState';
import { GameStateManager } from '../GameStateManager';

function prepare() {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  const round = makeScenario('ron-kan', state);
  const emitted: Array<{ player: number; action: EgressAction }> = [];
  const engine = new GameStateManager('abortive-discard', state, (player, _game, action) => {
    emitted.push({ player, action });
  });
  engine.roundState = round;
  round.onAction((action) => engine._processRoundAction(action));
  const offer = vi.spyOn(engine, 'requestPlayersReactionTileDiscarded');
  return { state, round, engine, emitted, offer };
}

it('broadcasts the fourth wind discard before settling the abortive draw', () => {
  const game = prepare();
  // Use the four physical copies of North as the first discards.
  for (const player of [1, 2, 3, 4]) {
    game.state.roundState.hands[player] = game.state.roundState.hands[player].filter(
      (tile) => tile < 120 || tile > 123
    );
    while (game.state.roundState.hands[player].length < 13) {
      const tile = game.state.roundState.wall.shift()!;
      if (tile < 120 || tile > 123) game.state.roundState.hands[player].push(tile);
    }
    game.state.roundState.discards[player] = player === 1 ? [] : [119 + player];
  }
  game.state.roundState.hands[1].push(120);
  game.round.discardTile(120, false);
  expect(game.offer).toHaveBeenCalledTimes(1);
  const status = game.offer.mock.calls[0][1];
  expect(status.discardedTile).toBe(120);
  expect(status.canKan).toEqual([false, false, false, false]);
  expect(status.canPon).toEqual([false, false, false, false]);
  expect(status.canChi).toEqual([false, false, false, false]);
  expect(game.emitted.map(({ action }) => action.type)).toEqual(
    Array(4).fill('egress_tileDiscarded')
  );
  const wall = game.state.roundState.wall.length;
  game.engine.onTileDiscardedReactionReceived(status, { type: 'pass' });
  expect(game.state.roundState.wall).toHaveLength(wall);
  expect(game.emitted.slice(4).map(({ action }) => action.type)).toEqual(
    Array(4).fill('egress_endOfRoundConfirmation')
  );
  expect(game.emitted[4].action).toMatchObject({ status: { type: 'abortiveDraw' } });
});

it.each(['declareRon', 'pass'] as const)(
  'resolves %s on the fourth-riichi discard before an automatic draw',
  (response) => {
    const game = prepare();
    for (const player of [1, 2, 3, 4]) game.state.roundState.riichi[player] = 1;
    const tile = game.state.roundState.hands[1].at(-1)!;
    game.round.discardTile(tile, false);
    const status = game.offer.mock.calls[0][1];
    expect(status.canRon[3]).toBe(true);
    expect(game.emitted.some(({ action }) => action.type === 'egress_endOfRoundConfirmation')).toBe(
      false
    );
    game.engine.onTileDiscardedReactionReceived(
      status,
      response === 'declareRon' ? { type: 'declareRon', players: [4] } : { type: 'pass' }
    );
    const results = game.emitted.filter(
      ({ action }) => action.type === 'egress_endOfRoundConfirmation'
    );
    expect(results).toHaveLength(4);
    expect(results[0].action).toMatchObject({
      status: { type: response === 'declareRon' ? 'ron' : 'abortiveDraw' },
    });
  }
);
