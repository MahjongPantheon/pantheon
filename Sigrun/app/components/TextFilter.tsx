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

import { Button, Group, TextInput, useMantineTheme } from '@mantine/core';
import { IconCircleX, IconSearch } from '@tabler/icons-react';
import * as React from 'react';
import { useState } from 'react';
import { useI18n } from '../hooks/i18n';

export const TextFilter = ({
  initialValue,
  onSubmit,
}: {
  initialValue?: string;
  onSubmit: (value: string) => void;
}) => {
  const i18n = useI18n();
  const [search, setSearch] = useState(
    (initialValue ?? '').replace(/[^\w\s0-9;!@#$%^&*()\p{L}]+/giu, '')
  );
  const theme = useMantineTheme();
  return (
    <Group>
      <TextInput
        data-testid='sigrun-events-filter-input'
        style={{ flex: 1 }}
        placeholder={i18n._t('Filter events...')}
        leftSection={<IconSearch size='1.3rem' />}
        value={search}
        onChange={(e) =>
          setSearch(e.currentTarget.value.replace(/[^\w\s0-9;!@#$%^&*()\p{L}]+/giu, ''))
        }
        onKeyDown={(e) => e.key === 'Enter' && onSubmit(search)}
        rightSection={
          search !== '' && (
            <IconCircleX
              data-testid='sigrun-events-filter-clear'
              color={theme.colors.dark[2]}
              style={{ cursor: 'pointer' }}
              onClick={() => {
                setSearch('');
                onSubmit('');
              }}
            />
          )
        }
      />
      <Button
        data-testid='sigrun-events-filter-submit'
        size='sm'
        style={{ flex: 'none' }}
        onClick={() => onSubmit(search)}
      >
        {i18n._t('Filter')}
      </Button>
    </Group>
  );
};
