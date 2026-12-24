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

import { i18n } from '../../i18n';
export { welcomeGift } from '../../../../Common/welcome';

export const welcomeMessageCount = 3;

export const welcomeLabels = () => ({
  title: i18n._t('Welcome to Little Sparrow'),
  reveal: i18n._t('Click to reveal the message'),
  next: i18n._t('Click to continue'),
  enter: i18n._t('Click to enter'),
  retry: i18n._t('Click to try again'),
});

/** Story copy stays in the normal translation flow; the native client animates it. */
export function welcomeMessage(page: number) {
  return (
    [
      i18n._t(
        '...the door creaked, and a small bell chimed. You look around the small café, trying to spot a waiter. Your gaze is drawn to several automatic mahjong tables, where a couple of young women are chatting pleasantly at one of them. They notice you, and one of them walks over to greet the new arrival.'
      ),
      i18n._t(
        'Welcome to Little Sparrow! It’s not often that we see new faces here in Eastern Harbour, tee-hee! I’m Haruka, and that’s my friend Midori over at the table. Nice to meet you! Would you like some tea?'
      ),
      i18n._t(
        'As a new visitor, you’re entitled to some bonus coins that you can exchange for "lucky tickets" — and I’ll throw in three extra tickets just for you, free of charge! Pretty great, right? You can earn more coins by playing the game — you do know how to play Riichi, don’t you?'
      ),
    ][page] ?? ''
  );
}
