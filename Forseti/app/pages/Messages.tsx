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

import { useContext, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Container,
  Group,
  NativeSelect,
  Paper,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { Redirect } from 'wouter';
import { v4 } from 'uuid';
import {
  OnlineMessageResources,
  type OnlineMessage,
  type SendOnlineMessagePayload,
} from 'tsclients/proto/frey.pb';
import { messageExpirationDays, messageImageUrl } from '../../../Common/messageContent';
import { MessageBody } from '../components/MessageBody';
import { NumberInput } from '../components/NumberInput';
import { useApi } from '../hooks/api';
import { authCtx, PrivilegesLevel } from '../hooks/auth';
import { useI18n } from '../hooks/i18n';
import { usePageTitle } from '../hooks/pageTitle';

export function Messages() {
  const { privilegesLevel, privilegesLoading } = useContext(authCtx);
  const api = useApi();
  const i18n = useI18n();
  usePageTitle(i18n._t('Messages'));
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [expiresInDays, setExpiresInDays] = useState(0);
  const [resources, setResources] = useState(OnlineMessageResources.initialize());
  const [imageUrl, setImageUrl] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<OnlineMessage[]>([]);
  const [next, setNext] = useState(0);
  const [selected, setSelected] = useState<OnlineMessage>();
  const [retry, setRetry] = useState<SendOnlineMessagePayload>();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const authorized = !privilegesLoading && privilegesLevel === PrivilegesLevel.SUPERADMIN;

  async function load(beforeId = 0) {
    try {
      const result = await api.getSentOnlineMessages(beforeId);
      setSent((previous) => (beforeId ? [...previous, ...result.messages] : result.messages));
      setNext(result.nextBeforeId);
      setError('');
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  useEffect(() => {
    if (!authorized) return;
    let active = true;
    api
      .getSentOnlineMessages()
      .then((result) => {
        if (active) {
          setSent(result.messages);
          setNext(result.nextBeforeId);
        }
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message);
      });
    return () => {
      active = false;
    };
  }, [authorized, api]);

  function format(marker: string) {
    const start = textarea.current?.selectionStart ?? body.length;
    const end = textarea.current?.selectionEnd ?? start;
    setBody(body.slice(0, start) + marker + body.slice(start, end) + marker + body.slice(end));
    requestAnimationFrame(() => {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(start + marker.length, end + marker.length);
    });
  }
  async function send() {
    if (pending) return;
    const payload = retry ?? { requestId: v4(), subject, body, resources, expiresInDays };
    setRetry(payload);
    setPending(true);
    setError('');
    try {
      const result = await api.sendOnlineMessage(payload);
      setSent((previous) => [result, ...previous.filter((item) => item.id !== result.id)]);
      setSelected(result);
      setSubject('');
      setBody('');
      setExpiresInDays(0);
      setResources(OnlineMessageResources.initialize());
      setConfirmed(false);
      setRetry(undefined);
    } catch (reason) {
      setError((reason as Error).message);
      if (
        ['malformed', 'permission_denied', 'invalid_argument'].includes(
          (reason as { code?: string }).code ?? ''
        )
      )
        setRetry(undefined);
    } finally {
      setPending(false);
    }
  }

  if (!privilegesLoading && !authorized) return <Redirect to='/' />;
  if (!authorized) return null;
  const locked = pending || !!retry;
  const giftFields = [
    ['coins', i18n._t('Coins')],
    ['gems', i18n._t('Gems')],
    ['silverTickets', i18n._t('Silver tickets')],
    ['goldTickets', i18n._t('Gold tickets')],
  ] as const;
  return (
    <Container data-testid='forseti-messages-page' size='lg'>
      <Stack>
        <Title order={2}>{i18n._t('Messages')}</Title>
        <Text>
          {i18n._t(
            'Send a system notification to all existing Skadi accounts. Players receive every attached gift together when they claim it.'
          )}
        </Text>
        {error && (
          <Alert color='red' title={i18n._t('Error has occurred')}>
            {error}
          </Alert>
        )}
        <Group align='end'>
          <TextInput
            label={i18n._t('Subject')}
            value={subject}
            onChange={(event) => setSubject(event.currentTarget.value)}
            maxLength={160}
            disabled={locked}
            data-testid='message-subject'
            style={{ flex: '1 1 300px' }}
          />
          <NativeSelect
            label={i18n._t('Expiration')}
            value={String(expiresInDays)}
            onChange={(event) => setExpiresInDays(Number(event.currentTarget.value))}
            data={[
              { value: '0', label: i18n._t('No expiration') },
              ...messageExpirationDays.map((days) => ({
                value: String(days),
                label: i18n._nt(['%1 day', '%1 days'], days, [days]),
              })),
            ]}
            disabled={locked}
            data-testid='message-expiration'
            style={{ flex: '1 1 160px', maxWidth: 240 }}
          />
        </Group>
        <Group>
          <Button variant='light' disabled={locked} onClick={() => format('**')}>
            {i18n._t('Bold')}
          </Button>
          <Button variant='light' disabled={locked} onClick={() => format('*')}>
            {i18n._t('Italic')}
          </Button>
          <Button variant='light' disabled={locked} onClick={() => format('__')}>
            {i18n._t('Underline')}
          </Button>
        </Group>
        <Textarea
          ref={textarea}
          label={i18n._t('Message')}
          description={i18n._t(
            'Use **bold**, *italic*, __underline__. Put each image on its own line.'
          )}
          minRows={8}
          autosize
          maxRows={20}
          maxLength={32000}
          value={body}
          onChange={(event) => setBody(event.currentTarget.value)}
          disabled={locked}
          data-testid='message-body'
        />
        <Group align='end'>
          <TextInput
            label={i18n._t('Image URL')}
            value={imageUrl}
            onChange={(event) => setImageUrl(event.currentTarget.value)}
            disabled={locked}
            style={{ flex: 1 }}
          />
          <Button
            disabled={locked || !messageImageUrl(imageUrl)}
            onClick={() => {
              setBody((value) => value + '\n![](' + imageUrl.trim() + ')\n');
              setImageUrl('');
            }}
          >
            {i18n._t('Insert image')}
          </Button>
        </Group>
        <Group grow>
          {giftFields.map(([key, title]) => (
            <NumberInput
              key={key}
              label={title}
              min={0}
              max={1000000}
              value={resources[key]}
              disabled={locked}
              onChange={(value) => setResources((previous) => ({ ...previous, [key]: value || 0 }))}
              data-testid={'message-gift-' + key}
            />
          ))}
        </Group>
        <Paper withBorder p='md'>
          <Text fw={700}>{i18n._t('Preview')}</Text>
          <Title order={3}>{subject}</Title>
          <MessageBody body={body} />
        </Paper>
        <Checkbox
          checked={confirmed}
          onChange={(event) => setConfirmed(event.currentTarget.checked)}
          disabled={locked}
          label={i18n._t('Send to all existing Skadi accounts')}
          data-testid='message-confirm'
        />
        <Button
          loading={pending}
          disabled={!retry && (!confirmed || !subject.trim() || !body.trim())}
          onClick={() => void send()}
          data-testid='message-send'
        >
          {retry ? i18n._t('Retry sending') : i18n._t('Send message')}
        </Button>
        <Group justify='space-between'>
          <Title order={3}>{i18n._t('Sent messages')}</Title>
          <Button variant='light' onClick={() => void load()}>
            {i18n._t('Refresh')}
          </Button>
        </Group>
        {!sent.length && <Text c='dimmed'>{i18n._t('No messages yet.')}</Text>}
        {sent.map((item) => (
          <Button
            key={item.id}
            variant={selected?.id === item.id ? 'filled' : 'light'}
            onClick={() => setSelected(item)}
            justify='start'
          >
            {item.subject} · {new Date(item.sentAt).toLocaleString()} ·{' '}
            {i18n._t('Recipients: %1', [item.recipientCount])}
          </Button>
        ))}
        {!!next && (
          <Button variant='light' onClick={() => void load(next)}>
            {i18n._t('Load more')}
          </Button>
        )}
        {selected && (
          <Paper withBorder p='md' data-testid='sent-message'>
            <Title order={3}>{selected.subject}</Title>
            <Text size='sm' c='dimmed' mb='sm'>
              {selected.expiresAt
                ? i18n._t('Expiration') + ' · ' + new Date(selected.expiresAt).toLocaleString()
                : i18n._t('No expiration')}
            </Text>
            <MessageBody body={selected.body} />
            <Group mt='md'>
              {giftFields.map(
                ([key, title]) =>
                  !!selected.resources?.[key] && (
                    <Text key={key}>
                      {title}: {selected.resources[key]}
                    </Text>
                  )
              )}
            </Group>
          </Paper>
        )}
      </Stack>
    </Container>
  );
}
