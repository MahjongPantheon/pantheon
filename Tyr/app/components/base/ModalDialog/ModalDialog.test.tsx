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
import { ModalDialog } from './ModalDialog';

vi.mock('../../i18n', async () => {
  const { createContext } = await import('react');
  return { i18n: createContext({ _t: (message: string) => message }) };
});
const view = componentHarness();
it('restores focus when React removes the dialog before passive cleanup', () => {
  const tree = (open: boolean) => (
    <>
      <button id='opener'>Open</button>
      {open && (
        <ModalDialog actionPrimary={vi.fn()} actionPrimaryLabel='Dismiss'>
          Notice
        </ModalDialog>
      )}
    </>
  );
  view.render(tree(false));
  const opener = view.container.querySelector<HTMLButtonElement>('#opener')!;
  opener.focus();
  view.render(tree(true));
  const dialog = view.container.querySelector('dialog')!;
  dialog.querySelector('button')!.focus();
  view.render(tree(false));
  expect(dialog.isConnected).toBe(false);
  expect(document.activeElement).toBe(opener);
});
