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

type Screen = 'email' | 'code' | 'register';
type Choice = Screen | 'signup' | 'guest';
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
  const [screen, setScreen] = useState<Screen | undefined>(() => {
    const requested = new URLSearchParams(location.search).get('tab');
    return requested === 'email' || requested === 'code' || requested === 'register'
      ? requested
      : undefined;
  });
  const [choice, setChoice] = useState<Choice>('email');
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
    root.current
      ?.querySelector<HTMLInputElement>(screen ? 'input:not([type="radio"])' : 'input:checked')
      ?.focus();
  }, [screen]);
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
    if (pending || issued || preview || !screen) return;
    setError('');
    if (screen === 'email' && !/^\S+@\S+$/.test(email.trim())) {
      setError(i18n._t('Invalid email'));
      return;
    }
    if (screen === 'email' && !password) {
      setError(i18n._t('Please enter password'));
      return;
    }
    if (screen === 'code' && !phrase.trim()) {
      setError(i18n._t('Please enter your code phrase.'));
      return;
    }
    if (screen === 'register' && (!username.trim() || Array.from(username.trim()).length > 12)) {
      setError(i18n._t('Choose a unique username (up to 12 characters)'));
      return;
    }
    setPending(true);
    try {
      if (screen === 'register') {
        setIssued(await api.registerCodeAccount(username.trim()));
        setPending(false);
      } else
        complete(
          screen === 'code'
            ? await api.authorizeCodePhrase(phrase.trim())
            : await api.authorize(email.trim().toLowerCase(), password)
        );
    } catch (reason) {
      setPending(false);
      setError(
        screen === 'register'
          ? (reason as { code?: string })?.code === 'already_exists'
            ? i18n._t('This username is already taken. Choose another one.')
            : i18n._t('Unable to register. Use a unique username of up to 12 characters.')
          : screen === 'code'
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
  const choices: [Choice, string][] = [
    ['email', i18n._t('I have a Pantheon account (email/password)')],
    ['signup', i18n._t("I don't have a Pantheon account but would like to register one")],
    ['code', i18n._t('I have a passphrase')],
    ['register', i18n._t("I don't have a passphrase but would like to register")],
    ['guest', i18n._t("I'd like to play anonymously")],
  ];
  const continueLogin = (event: FormEvent) => {
    event.preventDefault();
    if (pending || issued || preview) return;
    setError('');
    if (choice === 'signup') window.open('/profile/signup', '_blank', 'noopener,noreferrer');
    else if (choice === 'guest') {
      if (!origin) return;
      setPending(true);
      notify({ type: 'pantheon.login.guest' });
    } else setScreen(choice);
  };
  const back = (
    <button
      type='button'
      data-testid='forseti-login-back'
      disabled={pending || !!issued}
      onClick={() => {
        setScreen(undefined);
        setError('');
      }}
    >
      {i18n._t('Back')}
    </button>
  );
  const errorMessage = error && (
    <p className='embeddedAuth-error' role='alert'>
      {error}
    </p>
  );
  return (
    <div className='embeddedAuth' ref={root}>
      <section
        className={'embeddedAuth-panel' + (!screen ? ' embeddedAuth-selection' : '')}
        id='auth-panel'
        aria-label={
          screen === 'email'
            ? i18n._t('Log in with email')
            : screen === 'code'
              ? i18n._t('Log in with code phrase')
              : screen === 'register'
                ? i18n._t('Register')
                : i18n._t('Log in')
        }
      >
        {!screen ? (
          <form onSubmit={continueLogin}>
            <fieldset className='embeddedAuth-fields' disabled={pending || preview}>
              <div
                className='embeddedAuth-choices'
                role='radiogroup'
                aria-label={i18n._t('Log in')}
              >
                {choices.map(([value, title]) => (
                  <label className='embeddedAuth-choice' key={value}>
                    <input
                      type='radio'
                      name='login-choice'
                      value={value}
                      checked={choice === value}
                      onChange={() => setChoice(value)}
                    />
                    <span>{title}</span>
                  </label>
                ))}
              </div>
              <div className='embeddedAuth-actions'>
                {errorMessage}
                <button type='submit' data-testid='forseti-login-continue'>
                  {pending && <span className='embeddedAuth-spinner' aria-hidden='true' />}
                  {i18n._t('Continue')}
                </button>
              </div>
            </fieldset>
          </form>
        ) : issued ? (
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
              {back}
              {errorMessage}
              <button type='button' onClick={() => complete(issued)}>
                {i18n._t('I saved my code phrase. Continue')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} noValidate>
            <fieldset className='embeddedAuth-fields' disabled={pending || preview}>
              {screen === 'email' ? (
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
              ) : screen === 'code' ? (
                <input
                  data-testid='forseti-login-code'
                  aria-label={i18n._t('Code phrase')}
                  type='text'
                  autoComplete='off'
                  autoCapitalize='none'
                  spellCheck={false}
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
                {back}
                {errorMessage}
                <button
                  type='submit'
                  data-testid={
                    screen === 'register' ? 'forseti-register-submit' : 'forseti-login-submit'
                  }
                >
                  {pending && <span className='embeddedAuth-spinner' aria-hidden='true' />}
                  {screen === 'register' ? i18n._t('Confirm') : i18n._t('Log in')}
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </section>
    </div>
  );
};
