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
import { TablePrimaryView, IProps } from './TablePrimaryView';

vi.mock('../../i18n', async () => {
  const { createContext } = await import('react');
  return { i18n: createContext({ _t: (message: string) => message }) };
});
vi.mock('../../base/FourSidedScreen/FourSidedScreen', () => ({
  FourSidedScreen: (props: Record<string, React.ReactNode>) => (
    <>
      {props.sideUp}
      {props.sideDown}
      {props.sideLeft}
      {props.sideRight}
    </>
  ),
}));
vi.mock('../../base/PlayerPlace/PlayerPlace', () => ({
  PlayerPlace: (props: Record<string, unknown>) => (
    <output data-testid={props.testIdPrefix}>{JSON.stringify(props)}</output>
  ),
}));
const view = componentHarness();
it('updates non-score player details immediately without waiting for points to change', () => {
  const player = { id: 1, playerName: 'Before', points: '25000', showInlineRiichi: false };
  const props = {
    self: player,
    shimocha: player,
    kamicha: player,
    toimen: player,
    tableStatus: {},
    rulesetConfig: {},
    onRefresh: vi.fn(),
  } as IProps;
  view.render(<TablePrimaryView {...props} />);
  view.render(
    <TablePrimaryView
      {...props}
      self={{ ...player, playerName: 'After', showInlineRiichi: true }}
    />
  );
  const self = JSON.parse(
    view.container.querySelector('[data-testid="tyr-table-player-self"]')!.textContent
  );
  expect(self).toMatchObject({ playerName: 'After', showInlineRiichi: true, points: '25000' });
});

it('captures the timer when opening the outcome menu and captures again on reopening', () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
  const player = { id: 1, playerName: 'Alice', points: '25000' };
  const onAddMenuOpen = vi.fn();
  const props = {
    self: player,
    shimocha: player,
    kamicha: player,
    toimen: player,
    tableStatus: {},
    rulesetConfig: {},
    onRefresh: vi.fn(),
    onAddNewGame: vi.fn(),
    onAddMenuOpen,
  } as IProps;
  view.render(<TablePrimaryView {...props} />);
  view.click('[data-testid="tyr-table-add-round"]');
  expect(onAddMenuOpen).toHaveBeenCalledTimes(1);
  view.click('[data-testid="tyr-table-add-round"]');
  expect(onAddMenuOpen).toHaveBeenCalledTimes(1);
  view.click('[data-testid="tyr-table-add-round"]');
  expect(onAddMenuOpen).toHaveBeenCalledTimes(2);
});
