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
import { PlayerPlace } from './PlayerPlace';
import { PlayerButtonMode } from '../../../helpers/enums';

vi.mock('../Player/Player', () => ({
  Player: ({ playerName }: { playerName: string }) => <span>{playerName}</span>,
}));
vi.mock('../PlayerPoints/PlayerPoints', () => ({ PlayerPoints: () => <span>25000</span> }));
const view = componentHarness();
it('separates tappable player details from the player action buttons', () => {
  const details = vi.fn(),
    win = vi.fn();
  view.render(
    <PlayerPlace
      id={1}
      playerName='Player'
      points='25000'
      onPlayerClick={details}
      buttons={{ winButton: PlayerButtonMode.IDLE, onWinButtonClick: win }}
      testIdPrefix='player'
    />
  );
  view.click('[data-testid="player-win"]');
  expect(win).toHaveBeenCalledOnce();
  expect(details).not.toHaveBeenCalled();
  expect(view.container.querySelector('button button')).toBeNull();
  const button = [...view.container.querySelectorAll('button')].find(
    (node) => node.textContent === 'Player25000'
  )!;
  button.click();
  expect(details).toHaveBeenCalledOnce();
});
