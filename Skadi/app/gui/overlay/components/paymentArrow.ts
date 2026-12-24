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

import { payment_layout, payment_arrows, draw_payment_arrows } from '../../../../pkg/skadi_rust';
export type PaymentCard = { x: number; y: number; width: number; height: number };
export const paymentLayout = JSON.parse(payment_layout());
export const paymentArrows = (from: readonly PaymentCard[], to: PaymentCard) =>
  JSON.parse(payment_arrows(JSON.stringify(from), JSON.stringify(to)));
export const drawPaymentArrows = (
  paint: CanvasRenderingContext2D,
  geometry: ReturnType<typeof paymentArrows>
) => draw_payment_arrows(paint, JSON.stringify(geometry));
