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

import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Storage } from '../../../Common/storage';
import { StorageStrategyServer } from '../../../Common/storageStrategyServer';
import { I18nService, supportedLanguages } from './i18n';
import ru from '../i18n/ru.json';
import be from '../i18n/be.json';
import de from '../i18n/de.json';
import ko from '../i18n/ko.json';
import jp from '../i18n/jp.json';
import cn from '../i18n/cn.json';

const loginSource = readFileSync('app/pages/EmbeddedLogin.tsx', 'utf8');
const loginMessages = Array.from(
  loginSource.matchAll(/i18n\._t\(\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g),
  (match) => match[1].slice(1, -1).replace(/\\(['"\\])/g, '$1')
);

function fixture(lang?: string) {
  const storage = new Storage();
  storage.setStrategy(new StorageStrategyServer());
  if (lang) storage.setLang(lang);
  return { storage, i18n: new I18nService(storage) };
}
async function initialize(i18n: I18nService) {
  return new Promise<string>((resolve, reject) => {
    i18n.init(resolve, reject);
  });
}
afterEach(() => vi.restoreAllMocks());

it.each(supportedLanguages)('restores supported language %s', async (lang) => {
  const { i18n, storage } = fixture(lang);
  expect(await initialize(i18n)).toBe(lang);
  expect(storage.getLang()).toBe(lang);
  expect(i18n._t('Language').length).toBeGreaterThan(0);
});

it.each(Object.entries({ ru, be, de, ko, jp, cn }))(
  'translates every embedded login message in %s without falling back for navigation',
  async (language, catalog) => {
    expect(loginMessages.length).toBeGreaterThan(0);
    // A new call with a different syntax must not silently escape the audit.
    expect(loginMessages).toHaveLength(loginSource.match(/i18n\._t\(/g)?.length ?? 0);
    const translated = new Set(
      catalog.items
        .filter(
          (entry) =>
            typeof entry.entry === 'string' &&
            'translation' in entry &&
            typeof entry.translation === 'string' &&
            entry.translation.trim()
        )
        .map((entry) => entry.entry)
    );
    expect([...loginMessages].filter((message) => !translated.has(message))).toEqual([]);
    const { i18n } = fixture(language);
    await initialize(i18n);
    expect(i18n._t('Back')).not.toBe('Back');
    expect(i18n._t('Continue')).not.toBe('Continue');
  }
);

it('clears an obsolete saved language and uses the first supported browser language', async () => {
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['xx', 'de', 'ru']);
  const { i18n, storage } = fixture('xx');
  expect(await initialize(i18n)).toBe('de');
  expect(storage.getLang()).toBeNull();
});

it('falls back to English when browser languages are unsupported', async () => {
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['xx']);
  const { i18n } = fixture();
  expect(await initialize(i18n)).toBe('en');
  expect(i18n._t('Hello %1', ['world'])).toBe('Hello world');
  expect(i18n._pt('context', 'Hello %1', ['world'])).toBe('Hello world');
  expect(i18n._nt(['%1 item', '%1 items'], 1, [1])).toBe('1 item');
  expect(i18n._npt('context', ['%1 item', '%1 items'], 2, [2])).toBe('2 items');
  for (const getter of [i18n._gg, i18n._ngg, i18n._pgg, i18n._npgg])
    expect(typeof getter).toBe('function');
});

it('keeps the shared EMA preference while rendering English and can update an embedded form without rewriting it', async () => {
  const { i18n, storage } = fixture('ema');
  expect(await initialize(i18n)).toBe('ema');
  expect(storage.getLang()).toBe('ema');
  await new Promise<void>((resolve) => {
    i18n.selectLocale('ru', resolve);
  });
  expect(i18n._t('Log in with email')).toBe('Войти по электронной почте');
  expect(storage.getLang()).toBe('ema');
  await new Promise<void>((resolve) => {
    i18n.selectLocale('ema', resolve);
  });
  expect(i18n._t('Log in with email')).toBe('Log in with email');
});
