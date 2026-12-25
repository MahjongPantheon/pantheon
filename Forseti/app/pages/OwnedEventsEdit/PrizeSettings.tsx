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

import { useContext } from 'react';
import { Fieldset, SimpleGrid, Stack, Text } from '@mantine/core';
import { NumberInput } from '../../components/NumberInput';
import { authCtx, PrivilegesLevel } from '../../hooks/auth';
import type { I18nService } from '../../services/i18n';
import type { FormHandle } from './types';

export function PrizeSettings({ form, i18n }: { form: FormHandle; i18n: I18nService }) {
  const { privilegesLevel } = useContext(authCtx);
  if (privilegesLevel !== PrivilegesLevel.SUPERADMIN) return null;
  const places = [i18n._t('1st place'), i18n._t('2nd place'), i18n._t('3rd place')];
  const resources = [
    ['silverTickets', i18n._t('Silver tickets')],
    ['goldTickets', i18n._t('Gold tickets')],
    ['coins', i18n._t('Coins')],
    ['gems', i18n._t('Crystals')],
  ] as const;
  return (
    <Stack data-testid='forseti-tournament-prizes'>
      <Text>
        {i18n._t(
          'Prizes are sent when the tournament is finished. They can be claimed once and disappear seven days after claiming.'
        )}
      </Text>
      {places.map((place, index) => (
        <Fieldset legend={place} key={place}>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            {resources.map(([resource, label]) => {
              const field = `event.tournamentPrizes.places.${index}.${resource}`;
              return (
                <NumberInput
                  key={form.key(field)}
                  label={label}
                  min={0}
                  max={1000000}
                  step={1}
                  data-testid={`forseti-tournament-prize-${index + 1}-${resource}`}
                  {...form.getInputProps(field)}
                />
              );
            })}
          </SimpleGrid>
        </Fieldset>
      ))}
    </Stack>
  );
}
