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
import { Penalties } from './Penalties';

vi.mock('../../i18n', async () => {
  const { createContext } = await import('react');
  return { i18n: createContext({ _t: (message: string) => message }) };
});
const view = componentHarness();
it('keeps penalty rows attached to their API identity when the list changes', () => {
  const penalties = [
    { id: 11, amount: 1000, reason: 'One', isCancelled: false },
    { id: 12, amount: 2000, reason: 'Two', isCancelled: false },
  ];
  view.render(<Penalties penaltiesList={penalties} isLoading={false} onBackClick={vi.fn()} />);
  const first = view.container.querySelector('[data-testid="tyr-penalties-item-0"]');
  view.render(
    <Penalties
      penaltiesList={[penalties[1], { ...penalties[0], isCancelled: true }]}
      isLoading={false}
      onBackClick={vi.fn()}
    />
  );
  expect(view.container.querySelector('[data-testid="tyr-penalties-item-1"]')).toBe(first);
  expect(first?.textContent).toContain('One');
});
