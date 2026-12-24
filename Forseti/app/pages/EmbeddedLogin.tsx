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
import {
  embeddedLoginTarget,
  isEmbeddedLoginMessage,
  type EmbeddedLoginPayload,
} from '../../../Common/embeddedLogin';
import { useI18n } from '../hooks/i18n';
import { useApi } from '../hooks/api';
import { useStorage } from '../hooks/storage';
import { fontLoader } from '../helpers/fontLoader';
import './EmbeddedLogin.css';

type Tab = 'email' | 'code' | 'register';
type Identity = { personId: number; authToken: string };

/** An isolated native authentication surface. Only cookie verification crosses back to Skadi. */
export const EmbeddedLogin = () => {
  const i18n = useI18n();
  const api = useApi();
  const storage = useStorage();
  const preview =
    import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === '1';
  const root = useRef<HTMLDivElement>(null);
  const phraseInput = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>(() => {
    const requested = new URLSearchParams(location.search).get('tab');
    return requested === 'code' || requested === 'register' ? requested : 'email';
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phrase, setPhrase] = useState('');
  const [username, setUsername] = useState('');
  const [issued, setIssued] = useState<(Identity & { passphrase: string }) | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [, redraw] = useState(0);
  const target = embeddedLoginTarget(window.location.search, document.referrer);
  const origin = target?.origin;
  const nonce = target?.nonce;
  const notify = useCallback(
    (message: EmbeddedLoginPayload) => {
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
    notify({ type: 'pantheon.login.state', locked: !!issued || pending });
  }, [issued, pending, notify]);
  useEffect(() => {
    let mounted = true;
    let fontsReady = false;
    const measure = () => {
      if (mounted && fontsReady && root.current)
        notify({
          type: 'pantheon.login.ready',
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
    return () => {
      mounted = false;
      resize.disconnect();
    };
  }, [notify]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.source !== window.parent ||
        event.origin !== origin ||
        !nonce ||
        !isEmbeddedLoginMessage(event.data, nonce)
      )
        return;
      if (event.data.type === 'pantheon.login.error') {
        setPending(false);
        setError(event.data.message);
      }
      if (event.data.type === 'pantheon.login.language') {
        fontLoader(event.data.language);
        i18n.selectLocale(event.data.language, () => redraw((value) => value + 1));
      }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [origin, nonce, i18n]);

  const complete = (identity: Identity) => {
    storage.setPersonId(identity.personId);
    storage.setAuthToken(identity.authToken);
    api.setCredentials(identity.personId, identity.authToken);
    setIssued(null);
    setPending(true);
    notify({ type: 'pantheon.login.complete' });
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending || issued || preview) return;
    setError('');
    if (tab === 'email' && !/^\S+@\S+$/.test(email.trim())) {
      setError(i18n._t('Invalid email'));
      return;
    }
    if (tab === 'email' && !password) {
      setError(i18n._t('Please enter password'));
      return;
    }
    if (tab === 'code' && !phrase.trim()) {
      setError(i18n._t('Please enter your code phrase.'));
      return;
    }
    if (tab === 'register' && (!username.trim() || Array.from(username.trim()).length > 12)) {
      setError(i18n._t('Choose a unique username (up to 12 characters)'));
      return;
    }
    setPending(true);
    try {
      if (tab === 'register') {
        setIssued(await api.registerCodeAccount(username.trim()));
        setPending(false);
      } else
        complete(
          tab === 'code'
            ? await api.authorizeCodePhrase(phrase.trim())
            : await api.authorize(email.trim().toLowerCase(), password)
        );
    } catch (reason) {
      setPending(false);
      setError(
        tab === 'register'
          ? (reason as { code?: string })?.code === 'already_exists'
            ? i18n._t('This username is already taken. Choose another one.')
            : i18n._t('Unable to register. Use a unique username of up to 12 characters.')
          : tab === 'code'
            ? i18n._t('Unable to log in. Check your code phrase.')
            : i18n._t('Failed to authorize. Please check your email and password.')
      );
    }
  };
  const copy = async () => {
    if (!issued) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(issued.passphrase);
      else {
        phraseInput.current?.select();
        if (!document.execCommand('copy')) throw new Error('Unavailable');
      }
    } catch {
      setError(i18n._t('Select and copy your code phrase.'));
    }
  };
  const tabs: [Tab, string][] = [
    ['email', i18n._t('Log in with email')],
    ['code', i18n._t('Log in with code phrase')],
    ['register', i18n._t('Register')],
  ];
  const moveTab = (event: React.KeyboardEvent<HTMLButtonElement>, value: Tab) => {
    if (pending || issued || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
      return;
    event.preventDefault();
    const index = tabs.findIndex(([id]) => id === value);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? 2
          : (index + (event.key === 'ArrowLeft' ? 2 : 1)) % 3;
    setTab(tabs[next][0]);
    setError('');
    root.current?.querySelector<HTMLButtonElement>(`[data-tab="${tabs[next][0]}"]`)?.focus();
  };
  const errorMessage = error && (
    <p className='embeddedAuth-error' role='alert'>
      {error}
    </p>
  );
  return (
    <div className='embeddedAuth' ref={root}>
      <div className='embeddedAuth-tabs' role='tablist' aria-label={i18n._t('Log in')}>
        {tabs.map(([value, title]) => (
          <button
            key={value}
            id={'tab-' + value}
            data-tab={value}
            type='button'
            role='tab'
            aria-selected={tab === value}
            aria-controls='auth-panel'
            tabIndex={tab === value ? 0 : -1}
            disabled={pending || (!!issued && value !== 'register')}
            onClick={() => {
              setTab(value);
              setError('');
            }}
            onKeyDown={(event) => moveTab(event, value)}
          >
            {title}
          </button>
        ))}
      </div>
      <section
        className='embeddedAuth-panel'
        id='auth-panel'
        role='tabpanel'
        aria-labelledby={'tab-' + tab}
      >
        {issued ? (
          <div className='embeddedAuth-fields'>
            <p>
              {i18n._t(
                'Save this code phrase somewhere safe. It is your login and will never be shown again.'
              )}
            </p>
            <input
              ref={phraseInput}
              aria-label={i18n._t('Your code phrase')}
              value={issued.passphrase}
              readOnly
              autoComplete='off'
            />
            <button type='button' onClick={() => void copy()}>
              {i18n._t('Copy code phrase')}
            </button>
            <div className='embeddedAuth-actions'>
              {errorMessage}
              <button type='button' onClick={() => complete(issued)}>
                {i18n._t('I saved my code phrase. Continue')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} noValidate>
            <fieldset className='embeddedAuth-fields' disabled={pending || preview}>
              {tab === 'email' ? (
                <>
                  <input
                    id='auth-email'
                    data-testid='forseti-login-email'
                    aria-label={i18n._t('Email')}
                    placeholder={i18n._t('Email')}
                    type='email'
                    autoComplete='username'
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                  <input
                    id='auth-password'
                    data-testid='forseti-login-password'
                    aria-label={i18n._t('Password')}
                    placeholder={i18n._t('Password')}
                    type='password'
                    autoComplete='current-password'
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </>
              ) : tab === 'code' ? (
                <input
                  data-testid='forseti-login-code'
                  aria-label={i18n._t('Code phrase')}
                  type='password'
                  autoComplete='current-password'
                  value={phrase}
                  onChange={(event) => setPhrase(event.target.value)}
                />
              ) : (
                <>
                  <label htmlFor='auth-username'>
                    {i18n._t('Choose a unique username (up to 12 characters)')}
                  </label>
                  <input
                    id='auth-username'
                    data-testid='forseti-register-username'
                    aria-label={i18n._t('Username')}
                    autoComplete='username'
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                  />
                </>
              )}
              <div className='embeddedAuth-actions'>
                {errorMessage}
                <button
                  type='submit'
                  data-testid={
                    tab === 'register' ? 'forseti-register-submit' : 'forseti-login-submit'
                  }
                >
                  {pending && <span className='embeddedAuth-spinner' aria-hidden='true' />}
                  {tab === 'register' ? i18n._t('Confirm') : i18n._t('Log in')}
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </section>
      {!issued && origin && (
        <button
          className='embeddedAuth-guest'
          type='button'
          disabled={pending || preview}
          onClick={() => {
            setPending(true);
            setError('');
            notify({ type: 'pantheon.login.guest' });
          }}
        >
          {i18n._t('Play anonymously')}
        </button>
      )}
    </div>
  );
};
