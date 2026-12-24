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

import { componentHarness } from '../../../tests/componentHarness';
import { GameResultScreen } from './GameResultScreen';
import { initialState } from '../../../store/state';
import { GOTO_NEXT_SCREEN, SHOW_GAME_LOG, START_NEW_GAME } from '../../../store/actions/interfaces';
import type { IAppState } from '../../../store/interfaces';

vi.mock('../../pages/GameResult/GameResult', () => ({
  GameResult: ({
    results,
    onCheckClick,
    onRepeatClick,
    onLogClick,
  }: {
    results: { playerId: number }[];
    onCheckClick: () => void;
    onRepeatClick: () => void;
    onLogClick?: () => void;
  }) => (
    <>
      <output>{results.map((p) => p.playerId).join(',')}</output>
      <button onClick={onCheckClick}>Done</button>
      {onLogClick && (
        <button data-testid='log' onClick={onLogClick}>
          Log
        </button>
      )}
      <button onClick={onRepeatClick}>Repeat</button>
    </>
  ),
}));

const view = componentHarness();
it('keeps hook order across loading transitions and dispatches the current results', () => {
  const dispatch = vi.fn();
  const ready = {
    ...initialState,
    currentScreen: 'lastResults',
    gameConfig: { autoSeating: false },
    loading: {},
    lastResults: [
      { playerId: 1, score: 100 },
      { playerId: 2, score: 200 },
    ],
  } as IAppState;
  view.render(
    <GameResultScreen
      newyear={false}
      state={{ ...ready, loading: { ...ready.loading, games: true } }}
      dispatch={dispatch}
    />
  );
  view.render(<GameResultScreen newyear={false} state={ready} dispatch={dispatch} />);
  expect(view.container.querySelector('output')?.textContent).toBe('2,1');
  view.click('button');
  expect(dispatch).toHaveBeenLastCalledWith({ type: GOTO_NEXT_SCREEN });
  view.click('button:last-child');
  expect(dispatch).toHaveBeenLastCalledWith({ type: START_NEW_GAME, payload: [1, 2] });
  view.render(
    <GameResultScreen
      newyear={false}
      state={{ ...ready, gameConfig: undefined }}
      dispatch={dispatch}
    />
  );
  view.render(<GameResultScreen newyear={false} state={ready} dispatch={dispatch} />);
  expect(view.container.querySelector('output')).toBeTruthy();
});

it('opens the log for a tournament game awaiting confirmation', () => {
  const dispatch = vi.fn();
  const state = {
    ...initialState,
    currentScreen: 'lastResults',
    currentSessionHash: 'awaiting-confirmation',
    gameConfig: { autoSeating: true, isPrescripted: true },
    loading: {},
    lastResults: [{ playerId: 7, score: 25000, sessionHash: 'awaiting-confirmation' }],
  } as IAppState;
  view.render(<GameResultScreen newyear={false} state={state} dispatch={dispatch} />);
  view.click('[data-testid="log"]');
  expect(dispatch).toHaveBeenCalledWith({ type: SHOW_GAME_LOG });
});
