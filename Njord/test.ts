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

import { io, Socket } from 'socket.io-client';
import * as parser from './app/util/socketParser';
const socket: Socket<ClientSideServerToClientListeners, ServerSideClientToServerListeners> = io(
  'http://localhost:4005',
  { parser }
);
socket.connect();
socket.emit('clientAuth', { personId: 1, authToken: '12345' });
socket.on('clientAuthResult', (result) => console.log(result));
socket.emit('enterLobby', { lobby: 1 });
