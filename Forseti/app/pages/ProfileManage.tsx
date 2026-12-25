import { usePantheonAddon } from '../hooks/pantheonAddon';
/*  Forseti: personal area & event control panel
 *  Copyright (C) 2023  o.klimenko aka ctizen
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU General Public License for more details.
 *
 *  You should have received a copy of the GNU General Public License
 *  along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

import * as React from 'react';
import { useForm } from '@mantine/form';
import { useI18n } from '../hooks/i18n';
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  Container,
  Divider,
  Group,
  LoadingOverlay,
  Modal,
  Select,
  Space,
  Text,
  TextInput,
  Tabs,
} from '@mantine/core';
import {
  IconCircleCheck,
  IconDeviceFloppy,
  IconId,
  IconIdBadge2,
  IconMail,
  IconMap2,
  IconMapPin,
  IconPhoneCall,
  IconNumber,
  IconUserX,
} from '@tabler/icons-react';
import { useRef, useCallback, useEffect, useState } from 'react';
import { useApi } from '../hooks/api';
import { usePageTitle } from '../hooks/pageTitle';
import { useStorage } from '../hooks/storage';
import { TopActionButton } from '../components/TopActionButton';
import { nprogress } from '@mantine/nprogress';
import { notifications } from '@mantine/notifications';
import { Redirect } from 'wouter';
import { FileUploadButton } from '../components/FileUploadButton';
import { env } from '../env';
import { useDisclosure } from '@mantine/hooks';
import { isRoninIdTaken } from '../helpers/roninIdTaken';
import { isNicknameTaken } from '../helpers/nicknameTaken';

export const ProfileManage: React.FC = () => {
  const addonEnabled = usePantheonAddon();
  const i18n = useI18n();
  usePageTitle(i18n._t('Manage your account'));
  const api = useApi();
  api.setEventId(0);
  const storage = useStorage();
  const personId = storage.getPersonId()!;
  const formRef = useRef<HTMLFormElement>(null);
  const [countries, setCountries] = useState<Array<{ value: string; label: string }>>([]);
  const [activeTab, setActiveTab] = useState<string | null>('general');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [removeTitle, setRemoveTitle] = useState('');
  const [userTitle, setUserTitle] = useState('');

  useEffect(() => {
    api.getPersonalInfo(personId).then((v) => setUserTitle(v.title));
  }, [personId]);

  const form = useForm({
    initialValues: {
      email: '',
      title: '',
      nickname: '',
      country: '',
      city: '',
      phone: '',
      tenhouId: '',
      roninId: '',
      hasAvatar: false,
      avatarData: '',
    },

    validate: {
      title: (value: string) => (value.trim().toLowerCase() ? null : i18n._t('Invalid title')),
      nickname: (value: string) =>
        addonEnabled && [...value.trim().normalize('NFC')].length > 12
          ? i18n._t('Nickname cannot be longer than 12 characters')
          : null,
      tenhouId: (value: string) =>
        value.length > 8
          ? i18n._t(
              "Tenhou.net usernames can't be longer than 8 symbols. If you provided a login string instead, please note that you should NEVER do this again, in any service other than tenhou.net."
            )
          : null,
    },
  });
  const [avatarData, setAvatarData] = useState<string | null | undefined>();

  const [
    removeConfirmationShown,
    { open: setRemoveConfirmationShown, close: hideRemoveConfirmation },
  ] = useDisclosure();

  const confirmRemoval = () => {
    api.depersonalizeAccount().then(() => {
      storage.clear();
      window.location.href = '/';
    });
  };

  const submitForm = useCallback(
    (values: {
      email: string;
      title: string;
      nickname: string;
      country: string;
      city: string;
      phone: string;
      tenhouId: string;
      roninId: string;
      hasAvatar: boolean;
      avatarData: string;
    }) => {
      setIsSaving(true);
      api
        .updatePersonalInfo(
          personId,
          values.title.trim(),
          values.country,
          values.city,
          values.email,
          values.phone.trim(),
          values.tenhouId.trim(),
          values.hasAvatar,
          values.avatarData,
          '',
          -1,
          -1,
          values.roninId.trim(),
          addonEnabled ? values.nickname.trim() : undefined
        )
        .then((resp) => {
          setIsSaving(false);
          if (!resp) {
            throw new Error();
          }
          setIsSaved(true);
          setTimeout(() => setIsSaved(false), 5000);
        })
        .catch((err: unknown) => {
          setIsSaving(false);
          if (isNicknameTaken(err)) {
            setActiveTab('nicknames');
            form.setFieldError('nickname', i18n._t('This nickname is already taken'));
            return;
          }
          if (isRoninIdTaken(err)) {
            setActiveTab('nicknames');
            form.setFieldError('roninId', i18n._t('This Ronin nickname is already taken'));
            return;
          }
          notifications.show({
            color: 'red',
            message: i18n._t('Failed to update profile. Is your connection stable?'),
          });
        });
    },
    [api, addonEnabled]
  );

  useEffect(() => {
    nprogress.reset();
    nprogress.start();
    setIsLoading(true);
    api.getCountries().then((respCountries) => {
      setCountries(respCountries.countries.map((v) => ({ value: v.code, label: v.name })));
      api.getPersonalInfo(personId).then((resp) => {
        form.setFieldValue('email', resp.email);
        form.setFieldValue('title', resp.title);
        form.setFieldValue('nickname', resp.nickname ?? '');
        form.setFieldValue('city', resp.city);
        form.setFieldValue('phone', resp.phone);
        form.setFieldValue('tenhouId', resp.tenhouId);
        form.setFieldValue('roninId', resp.roninId);
        form.setFieldValue('country', resp.country || respCountries.preferredByIp);
        form.setFieldValue('hasAvatar', resp.hasAvatar);
        setIsLoading(false);
        nprogress.complete();
      });
    });
  }, [personId]);

  function updateAvatar(file?: File) {
    if (file) {
      const reader = new FileReader();
      reader.addEventListener('load', (e) => {
        setAvatarData(e.target?.result as string);
        form.setFieldValue('avatarData', e.target?.result as string);
      });
      reader.readAsDataURL(file);
    }
  }

  if (!storage.getPersonId()) {
    return <Redirect to='/profile/login' />;
  }

  return (
    <>
      <Container data-testid='forseti-profile-page'>
        <LoadingOverlay visible={isLoading} overlayProps={{ opacity: 1 }} />
        <Box pos='relative'>
          <form
            ref={formRef}
            onSubmit={form.onSubmit(submitForm, (errors) => {
              setActiveTab(
                Object.keys(errors).some((key) => ['nickname', 'tenhouId', 'roninId'].includes(key))
                  ? 'nicknames'
                  : 'general'
              );
            })}
          >
            <Tabs value={activeTab} onChange={setActiveTab} keepMountedMode='display-none'>
              <Tabs.List>
                <Tabs.Tab value='general'>{i18n._t('General information')}</Tabs.Tab>
                <Tabs.Tab value='nicknames'>{i18n._t('Nicknames')}</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value='general' pt='md'>
                <TextInput
                  disabled={true}
                  leftSection={<IconMail size='1rem' />}
                  label={i18n._t('Your e-mail address')}
                  description={i18n._t(
                    'Your e-mail will not be shared with anyone else and will not be visible anywhere. If you want to change your address, contact chief administrator.'
                  )}
                  data-testid='forseti-profile-manage-email'
                  {...form.getInputProps('email')}
                />
                <Space h='md' />
                <TextInput
                  leftSection={<IconId size='1rem' />}
                  label={i18n._t('Player title')}
                  description={i18n._t(
                    "This is a title that will be shown in rating table and in mobile assistant, also event administrators will use this title to find you and add to the event. Please don't use your single name here, as it's not unique enough. Name and surname is fine."
                  )}
                  data-testid='forseti-profile-manage-title'
                  {...form.getInputProps('title')}
                />
                <TextInput
                  data-testid='forseti-profile-system-id'
                  disabled={true}
                  leftSection={<IconNumber size='1rem' />}
                  label={i18n._t('System ID')}
                  description={i18n._t('Numerical identifier of your user profile.')}
                  value={personId}
                />
                <Space h='md' />
                <Select
                  leftSection={<IconMap2 size='1rem' />}
                  label={i18n._t('Country')}
                  searchable
                  nothingFoundMessage={i18n._t('Nothing found')}
                  maxDropdownHeight={280}
                  data={countries}
                  data-testid='forseti-profile-manage-country'
                  {...form.getInputProps('country')}
                />
                <Space h='md' />
                <TextInput
                  leftSection={<IconMapPin size='1rem' />}
                  label={i18n._t('City')}
                  data-testid='forseti-profile-manage-city'
                  {...form.getInputProps('city')}
                />
                <Space h='md' />
                <TextInput
                  leftSection={<IconPhoneCall size='1rem' />}
                  label={i18n._t('Phone number')}
                  data-testid='forseti-profile-manage-phone'
                  {...form.getInputProps('phone')}
                />
                <Space h='md' />
                <Checkbox
                  label={i18n._t('Show user avatar')}
                  description={i18n._t(
                    'If checked, uploaded avatar will be shown instead of default circle with initials. If no avatar is uploaded, the default circle will be shown.'
                  )}
                  data-testid='forseti-profile-manage-has-avatar'
                  {...form.getInputProps('hasAvatar', { type: 'checkbox' })}
                />
                <Space h='md' />
                {form.getTransformedValues().hasAvatar && (
                  <>
                    <Group>
                      <Avatar
                        radius='xl'
                        src={
                          avatarData ?? `${env.urls.gullveig}/files/avatars/user_${personId}.jpg`
                        }
                      ></Avatar>
                      <FileUploadButton
                        i18n={i18n}
                        onChange={updateAvatar}
                        testId='forseti-profile-avatar-upload'
                      />
                    </Group>
                    <div
                      style={{
                        color: '#909296',
                        fontSize: 'calc(0.875rem - 0.125rem)',
                        lineHeight: 1.2,
                        display: 'block',
                        marginTop: 'calc(0.625rem / 2)',
                      }}
                    >
                      {i18n._t(
                        "Avatar should be an image file. It's recommended to upload a square-sized image, otherwise it will be cropped to center square. File size should not be more than 256 KB."
                      )}
                    </div>
                  </>
                )}
                <Space h='md' />
                <Divider label={i18n._t('Danger zone')} labelPosition='center' color='red' />
                <Space h='md' />
                <Button
                  data-testid='forseti-profile-remove-open'
                  color='red'
                  onClick={setRemoveConfirmationShown}
                >
                  {i18n._t('Remove my account')}
                </Button>
              </Tabs.Panel>
              <Tabs.Panel value='nicknames' pt='md'>
                {addonEnabled && (
                  <>
                    <Space h='md' />
                    <TextInput
                      leftSection={<IconIdBadge2 size='1rem' />}
                      label={i18n._t('Little Sparrow nickname')}
                      description={i18n._t(
                        'Shown in online games and chat. Up to 12 characters, unique ignoring case. Leave empty to use NoName.'
                      )}
                      placeholder='NoName'
                      data-testid='forseti-profile-manage-nickname'
                      {...form.getInputProps('nickname')}
                    />
                    <Space h='md' />
                  </>
                )}
                <TextInput
                  leftSection={<IconIdBadge2 size='1rem' />}
                  label={i18n._t('Tenhou nickname')}
                  data-testid='forseti-profile-manage-tenhou-id'
                  {...form.getInputProps('tenhouId')}
                />
                <Space h='md' />
                <TextInput
                  leftSection={<IconIdBadge2 size='1rem' />}
                  label={i18n._t('Ronin nickname')}
                  data-testid='forseti-profile-manage-ronin-id'
                  {...form.getInputProps('roninId')}
                />
                <Space h='md' />
              </Tabs.Panel>
            </Tabs>
            <TopActionButton
              testId='forseti-profile-save'
              title={isSaved ? i18n._t('Changes saved!') : i18n._t('Save changes')}
              loading={isSaving || isLoading || isSaved}
              icon={isSaved ? <IconCircleCheck /> : <IconDeviceFloppy />}
              onClick={() => {
                formRef.current?.requestSubmit();
              }}
            />
          </form>
        </Box>
        <Modal
          data-testid='forseti-profile-remove-modal'
          opened={removeConfirmationShown}
          onClose={hideRemoveConfirmation}
          title={i18n._t('Please confirm account removal')}
          centered
        >
          <Text c='red' fw='bold'>
            {i18n._t(
              'You are about to delete your account data from the system. Please confirm the action. You can close the window to cancel.'
            )}
          </Text>
          <Space h='md' />
          <Text>{i18n._t('What will be deleted:')}</Text>
          <ul>
            <li>
              {i18n._t(
                'All your personal data including e-mail address, tenhou ID, name and surname'
              )}
            </li>
            <li>{i18n._t("Your login credentials. YOU WON'T BE ABLE TO LOG IN AGAIN")}</li>
            <li>
              {i18n._t(
                'Server administrator will also be unable to restore your access to your removed account.'
              )}
            </li>
          </ul>
          <Text>{i18n._t('What will NOT be deleted:')}</Text>
          <ul>
            <li>{i18n._t('All your played games and events')}</li>
            <li>{i18n._t('All player stats and achievements')}</li>
          </ul>
          <Text>
            {i18n._t('The player name will be replaced with [Deleted account ####] everywhere.')}
          </Text>
          <Space h='md' />
          <TextInput
            data-testid='forseti-profile-remove-title-confirmation'
            leftSection={<IconUserX size='1rem' />}
            label={i18n._t('Please type in your title to proceed with removal')}
            onChange={(e) => setRemoveTitle(e.currentTarget.value)}
          />
          <Space h='md' />
          <Button
            data-testid='forseti-profile-remove-confirm'
            color='red'
            onClick={confirmRemoval}
            disabled={removeTitle !== userTitle || !userTitle}
          >
            {i18n._t('Remove my account')}
          </Button>
        </Modal>
      </Container>
    </>
  );
};
