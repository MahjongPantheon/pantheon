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
import { useI18n } from '../hooks/i18n';
import { IconNetwork } from '@tabler/icons-react';
import { NavLink } from '@mantine/core';
import { modalsCtx } from '../hooks/modals';

export const AddOnlineReplayLink = ({
  onClick,
  showLabel,
  testId,
}: {
  onClick?: () => void;
  showLabel?: boolean;
  testId: string;
}) => {
  const modals = useContext(modalsCtx);
  const i18n = useI18n();

  return (
    <NavLink
      data-testid={testId}
      style={{ borderLeft: '10px solid #7e95c4', marginBottom: '2px', textDecoration: 'none' }}
      styles={{ label: { fontSize: '18px' } }}
      leftSection={<IconNetwork size={24} />}
      label={showLabel ? i18n._pt('Event menu', 'Add online game') : ''}
      onClick={(e) => {
        modals.showOnlineModal();
        onClick?.();
        e.preventDefault();
      }}
    />
  );
};
