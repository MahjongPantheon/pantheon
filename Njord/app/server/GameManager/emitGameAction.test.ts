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

import { vi } from 'vitest';
import type { Connection } from '../Connection/Connection';
import { emitGameAction } from './emitGameAction';

it.each([0, 23])(
  'sends draw count %i with a private tile or a concealed placeholder',
  (tilesRemaining) => {
    const emit = vi.fn();
    const socket = { emit } as unknown as Connection;
    const action: ActionEgressTileTaken = {
      type: 'egress_tileTaken',
      player: 101,
      tilesRemaining,
      status: {
        takenTile: 84,
        firstTake: false,
        canRiichi: false,
        canTsumo: false,
        canAbort: false,
        canAnkan: false,
        canShominkan: false,
      },
    };
    emitGameAction(socket, 101, action);
    expect(emit).toHaveBeenLastCalledWith('tileTaken', { action });
    emit.mockClear();
    emitGameAction(socket, 205, { type: 'egress_tileTakenByOther', player: 101, tilesRemaining });
    expect(emit).toHaveBeenCalledExactlyOnceWith('tileTakenByOther', {
      playerId: 101,
      takenTile: -1,
      tilesRemaining,
    });
    expect(JSON.stringify(emit.mock.calls)).not.toContain('84');
  }
);
