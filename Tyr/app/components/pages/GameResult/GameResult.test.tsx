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

import { SessionHistoryResult } from 'tsclients/proto/atoms.pb';
import { componentHarness } from '../../../tests/componentHarness';
import { GameResult } from './GameResult';

const view = componentHarness();

it('places the log button before repeat and confirm and opens it on tap', () => {
  const onLogClick = vi.fn();
  view.render(
    <GameResult
      results={[SessionHistoryResult.initialize({ playerId: 7, title: 'Player' })]}
      showRepeatButton
      onCheckClick={vi.fn()}
      onRepeatClick={vi.fn()}
      onLogClick={onLogClick}
    />
  );
  expect(
    Array.from(view.container.querySelectorAll('button'), (button) => button.dataset.testid)
  ).toEqual(['tyr-game-result-log', 'tyr-game-result-repeat', 'tyr-game-result-confirm']);
  view.click('[data-testid="tyr-game-result-log"]');
  expect(onLogClick).toHaveBeenCalledOnce();
});
