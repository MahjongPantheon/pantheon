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

import { Text } from '@mantine/core';
import { useI18n } from '../hooks/i18n';

export function TranslationNotice() {
  const i18n = useI18n();
  return (
    <Text component='aside' size='sm' c='dimmed' mt='xl' className='translationNotice'>
      {i18n._t('This page was translated or prepared with the help of AI.')}{' '}
      {i18n._t('If you notice any mistakes, please suggest corrections on')}{' '}
      <a href='https://github.com/MahjongPantheon/pantheon/tree/master/Bragi'>GitHub</a>{' '}
      {i18n._t('or contact the developers on')} <a href='https://discord.gg/U5qBkexfEQ'>Discord</a>.
    </Text>
  );
}
