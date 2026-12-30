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

import { useContext, useState } from 'react';
import { useApi } from '../hooks/api';
import { useI18n } from '../hooks/i18n';
import { globalsCtx } from '../hooks/globals';
import {
  Button,
  Group,
  LoadingOverlay,
  Modal,
  Space,
  TextInput,
  useMantineColorScheme,
  useMantineTheme,
} from '@mantine/core';
import { modalsCtx } from '../hooks/modals';
import { PlatformType } from 'tsclients/proto/atoms.pb';

const tenhouReplay = {
  pattern: /^https?:\/\/[^\/]+\/\d\/\?log=\d+gm-[0-9a-f]+-\d+-[0-9a-f]+/i,
  placeholder: 'http://tenhou.net/0/?log=XXXXXXXXXXgm-XXXX-XXXXX-XXXXXXXX',
};
const roninReplay = {
  pattern:
    /^https?:\/\/[^\/]+\/play\/history\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?([?#].*)?$/i,
  placeholder: 'https://ronin.mahjong.click/play/history/XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX',
};

export const AddOnlineReplayModal = () => {
  const [onlineLink, setOnlineLink] = useState('');
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const modals = useContext(modalsCtx);

  const api = useApi();
  const i18n = useI18n();
  const globals = useContext(globalsCtx);
  const theme = useMantineTheme();
  const isDark = useMantineColorScheme().colorScheme === 'dark';

  const replay =
    globals.data.platformType === PlatformType.PLATFORM_TYPE_RONIN ? roninReplay : tenhouReplay;

  const tryAddOnline = () => {
    if (!replay.pattern.test(onlineLink)) {
      setOnlineError(i18n._t('Replay link is invalid. Please check if you copied it correctly'));
    } else {
      setOnlineError(null);
      setOnlineLoading(true);
      if (globals.data.eventId?.[0]) {
        api
          .addOnlineGame(globals.data.eventId?.[0], onlineLink)
          .then(() => {
            setOnlineLoading(false);
            window.location.href = `/event/${globals.data.eventId}/games`;
          })
          .catch((e) => {
            setOnlineLoading(false);
            setOnlineError(e.msg ?? e.message);
          });
      }
    }
  };

  return (
    <Modal
      data-testid='sigrun-add-online-game-modal'
      opened={modals.onlineModalShown}
      onClose={modals.hideOnlineModal}
      overlayProps={{
        color: isDark ? theme.colors.dark[9] : theme.colors.gray[2],
        opacity: 0.55,
        blur: 3,
      }}
      title={i18n._t('Add online game')}
      centered
    >
      <LoadingOverlay visible={onlineLoading} />
      <TextInput
        data-testid='sigrun-add-online-game-replay-url'
        placeholder={replay.placeholder}
        label={'Enter replay URL'}
        error={onlineError}
        value={onlineLink}
        onChange={(event) => setOnlineLink(event.currentTarget.value)}
        withAsterisk
      />
      <Space h='md' />
      <Group justify='flex-end'>
        <Button data-testid='sigrun-add-online-game-submit' onClick={tryAddOnline}>
          {i18n._t('Add replay')}
        </Button>
      </Group>
    </Modal>
  );
};
