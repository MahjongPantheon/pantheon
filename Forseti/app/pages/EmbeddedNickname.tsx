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

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { embeddedLoginTarget } from '../../../Common/embeddedLogin';
import {
  isEmbeddedNicknameMessage,
  type EmbeddedNicknamePayload,
} from '../../../Common/embeddedNickname';
import { useApi } from '../hooks/api';
import { useI18n } from '../hooks/i18n';
import { fontLoader } from '../helpers/fontLoader';
import { isNicknameTaken } from '../helpers/nicknameTaken';
import './EmbeddedLogin.css';

/** Isolated online-name form; the regular personal profile never enters this update. */
export const EmbeddedNickname = () => {
  const api = useApi();
  const i18n = useI18n();
  const preview =
    import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === '1';
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [nickname, setNickname] = useState('');
  const [pending, setPending] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState('');
  const [, redraw] = useState(0);
  const target = embeddedLoginTarget(location.search, document.referrer);
  const origin = target?.origin;
  const nonce = target?.nonce;
  const notify = useCallback(
    (message: EmbeddedNicknamePayload) => {
      if (origin && nonce && window.parent !== window)
        window.parent.postMessage({ ...message, nonce }, origin);
    },
    [origin, nonce]
  );

  useEffect(() => {
    document.documentElement.classList.add('embedded-login');
    document.body.classList.add('embedded-login');
    return () => {
      document.documentElement.classList.remove('embedded-login');
      document.body.classList.remove('embedded-login');
    };
  }, []);
  useEffect(() => {
    if (preview) {
      setNickname('Preview player');
      setPending(false);
      return;
    }
    let mounted = true;
    void (async () => {
      try {
        const identity = await api.getLoginIdentity();
        if (identity.codeAccount || !identity.email) throw new Error('Unconfirmed account');
        const person = await api.getPersonalInfo(identity.personId);
        if (!mounted) return;
        if (!person) throw new Error('Unknown account');
        setNickname(person.nickname ?? '');
        setAllowed(true);
      } catch {
        if (mounted) setError(i18n._t('A confirmed email account is required.'));
      } finally {
        if (mounted) setPending(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [api, i18n, preview]);
  useEffect(() => {
    if (allowed && !pending) input.current?.focus();
  }, [allowed, pending]);
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(timer);
  }, [error]);
  useEffect(() => {
    let mounted = true;
    let fontsReady = false;
    const measure = () => {
      if (mounted && fontsReady && root.current)
        notify({
          type: 'pantheon.nickname.ready',
          height: Math.max(1, Math.ceil(root.current.getBoundingClientRect().height)),
        });
    };
    const resize = new ResizeObserver(measure);
    if (root.current) resize.observe(root.current);
    const ready = () => {
      fontsReady = true;
      measure();
    };
    void Promise.resolve(document.fonts?.load?.('20px "Embedded Alice"')).then(ready, ready);
    const receive = (event: MessageEvent) => {
      if (
        !nonce ||
        event.source !== window.parent ||
        event.origin !== origin ||
        !isEmbeddedNicknameMessage(event.data, nonce)
      )
        return;
      if (event.data.type === 'pantheon.nickname.language') {
        fontLoader(event.data.language);
        i18n.selectLocale(event.data.language, () => redraw((value) => value + 1));
      }
    };
    window.addEventListener('message', receive);
    return () => {
      mounted = false;
      resize.disconnect();
      window.removeEventListener('message', receive);
    };
  }, [notify, origin, nonce, i18n]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!allowed || pending || submitting.current) return;
    const value = nickname.trim().normalize('NFC');
    if (Array.from(value).length > 12) {
      setError(i18n._t('Nickname cannot be longer than 12 characters'));
      return;
    }
    submitting.current = true;
    setPending(true);
    setError('');
    try {
      if (!(await api.updateOnlineNickname(value)).success) throw new Error('Update declined');
      notify({ type: 'pantheon.nickname.complete' });
    } catch (reason) {
      setError(
        isNicknameTaken(reason)
          ? i18n._t('This nickname is already taken')
          : i18n._t('Unable to update nickname. Please try again.')
      );
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };
  return (
    <div className='embeddedAuth' ref={root}>
      <section className='embeddedAuth-panel embeddedNickname-panel'>
        <form onSubmit={(event) => void submit(event)} noValidate>
          <fieldset className='embeddedAuth-fields' disabled={pending || !allowed}>
            <label htmlFor='online-nickname'>{i18n._t('How do we call you?')}</label>
            <input
              ref={input}
              id='online-nickname'
              autoComplete='nickname'
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
            />
            <div className='embeddedAuth-actions'>
              {error && (
                <p className='embeddedAuth-error' role='alert'>
                  {error}
                </p>
              )}
              <button type='submit' data-testid='forseti-nickname-submit'>
                {pending && <span className='embeddedAuth-spinner' aria-hidden='true' />}
                {i18n._t('Save')}
              </button>
            </div>
          </fieldset>
        </form>
      </section>
    </div>
  );
};
