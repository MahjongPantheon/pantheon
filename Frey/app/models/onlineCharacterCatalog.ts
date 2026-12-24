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

import type {
  OnlineCharacter,
  OnlineTicketOffer,
  OnlineMagicToolOffer,
} from 'tsclients/proto/frey.pb';

export const onlineCharacters: OnlineCharacter[] = [
  { id: 'female1' },
  { id: 'female2' },
  { id: 'female3' },
  { id: 'female4' },
  { id: 'female5' },
  { id: 'female6' },
  { id: 'female7' },
  { id: 'female8' },
  { id: 'female9' },
  { id: 'female10' },
  { id: 'female11' },
  { id: 'female12' },
  { id: 'female13' },
  { id: 'female14' },
  { id: 'male1' },
  { id: 'male2' },
  { id: 'male3' },
  { id: 'male4' },
];

export const onlineTicketOffers: OnlineTicketOffer[] = [
  { type: 'SILVER', price: 12000, successPercent: 15 },
  { type: 'GOLD', price: 18000, successPercent: 25 },
];

export const onlineMagicToolOffers: OnlineMagicToolOffer[] = [
  ...onlineTicketOffers.map((offer) => ({
    id: offer.type === 'SILVER' ? 'silverTicket' : 'goldTicket',
    price: offer.price,
  })),
  { id: 'crystal', price: 3000 },
];
