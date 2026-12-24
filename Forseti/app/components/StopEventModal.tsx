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
import { modalsCtx } from '../hooks/modals';
import { Button, Group, Modal, Text } from '@mantine/core';
import * as React from 'react';
import { useI18n } from '../hooks/i18n';
import { useLocation } from 'wouter';
import { useApi } from '../hooks/api';

export const StopEventModal = () => {
  const modals = useContext(modalsCtx);
  const i18n = useI18n();
  const [, navigate] = useLocation();
  const api = useApi();

  const stopEvent = (eid: number) => {
    api.finishEvent(eid).then(() => {
      navigate('/ownedEvents');
    });
  };

  return (
    <Modal
      data-testid='forseti-stop-event-modal'
      opened={modals.stopEventModalShown}
      onClose={modals.hideStopEventModal}
      size='auto'
      centered
    >
      <Text>
        {i18n._t('Stop event "%1" (id #%2)? This action can\'t be undone!', [
          modals.stopEventModalData.title,
          modals.stopEventModalData.id,
        ])}
      </Text>
      <Group mt='xl' grow>
        <Button
          data-testid='forseti-stop-event-cancel'
          variant='outline'
          onClick={modals.hideStopEventModal}
        >
          {i18n._t('Cancel')}
        </Button>
        <Button
          data-testid='forseti-stop-event-confirm'
          color='red'
          variant='filled'
          onClick={() => {
            stopEvent(modals.stopEventModalData.id);
            modals.hideStopEventModal();
          }}
        >
          {i18n._t('Stop event')}
        </Button>
      </Group>
    </Modal>
  );
};
