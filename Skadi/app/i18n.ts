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

import { TranslationController, TranslationProvider } from 'i18n-dialect';
import type { IStorage } from '../../Common/storage';
import { storage } from './storage';
import ru from './i18n/ru.json';
import be from './i18n/be.json';
import de from './i18n/de.json';
import ko from './i18n/ko.json';
import jp from './i18n/jp.json';
import cn from './i18n/cn.json';
import ema from './i18n/ema.json';

export const supportedLanguages = ['en', 'ru', 'de', 'ko', 'jp', 'cn', 'ema', 'be'] as const;
export type Language = (typeof supportedLanguages)[number];
const catalogs = { ru, be, de, ko, jp, cn, ema };
export const localeTags: Record<Language, string> = {
  en: 'en',
  ru: 'ru',
  de: 'de',
  ko: 'ko',
  jp: 'ja',
  cn: 'zh-CN',
  ema: 'en-150',
  be: 'be',
};
export const isLanguage = (value: unknown): value is Language =>
  supportedLanguages.some((language) => language === value);

export class I18nService {
  private readonly controller: TranslationController;
  private readonly provider: TranslationProvider;
  private readonly listeners = new Set<() => void>();
  language: Language = 'en';

  constructor(
    private readonly credentials: Pick<IStorage, 'getLang' | 'setLang' | 'deleteLang'>,
    private readonly browserLanguages: readonly string[] = navigator.languages
  ) {
    this.controller = new TranslationController(
      (name, ready) => {
        const catalog =
          !isLanguage(name) || name === 'en'
            ? {
                meta: { language: 'en', pluralForms: 'nplurals=2; plural=(n != 1);' },
                items: [],
              }
            : catalogs[name];
        ready(name, JSON.stringify(catalog));
      },
      (message, substitutions) => console.error('Failed i18n substitution', message, substitutions),
      (factor) => (factor === 1 ? 0 : 1)
    );
    this.provider = new TranslationProvider(this.controller);
    this.sync();
  }

  private preferred(): Language {
    const saved = this.credentials.getLang();
    if (isLanguage(saved)) return saved;
    if (saved) this.credentials.deleteLang();
    for (const language of this.browserLanguages) {
      const base = language.toLowerCase().split('-')[0];
      const candidate = base === 'ja' ? 'jp' : base === 'zh' ? 'cn' : base;
      if (isLanguage(candidate)) return candidate;
    }
    return 'en';
  }

  sync() {
    this.activate(this.preferred());
  }
  select(language: Language) {
    if (!isLanguage(language)) return;
    this.credentials.setLang(language);
    this.activate(language);
  }
  private activate(language: Language) {
    const changed = language !== this.language;
    this.controller.setLocale(
      language,
      () => {
        this.language = language;
        if (changed)
          for (const listener of [...this.listeners]) if (this.listeners.has(listener)) listener();
      },
      (error) => {
        console.error('Unable to load language', language, error);
        // A failed switch otherwise leaves the previous language's dictionary active.
        if (language !== 'en') this.activate('en');
      }
    );
  }
  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  get locale() {
    return localeTags[this.language];
  }
  get translate() {
    return this.provider._t;
  }
  get _t() {
    return this.provider._t;
  }
  get _nt() {
    return this.provider._nt;
  }
  get _gg() {
    return this.provider._gg;
  }
}

export const i18n = new I18nService(storage);

/** Native labels must use the same plural-aware catalogue lookup as DOM views. */
export function nativeText(text: string, args: string[] = []) {
  if (text === 'Help popups') return i18n._t('Help popups');
  if (text === 'Numbers and letters') return i18n._t('Numbers and letters');
  if (text === 'Full dora highlight') return i18n._t('Full dora highlight');
  if (text === 'AI practice') return i18n._t('AI practice');
  if (text === 'Log out') return i18n._t('Log out');
  if (text === 'Mail') return i18n._t('Mail');
  if (text === 'Server notifications and messages')
    return i18n._t('Server notifications and messages');
  if (text === 'Server announcements, maintenance notices and rewards.')
    return i18n._t('Server announcements, maintenance notices and rewards.');
  if (text === 'Refill 1,000 coins') return i18n._t('Refill 1,000 coins');
  if (text === 'Place: %1') return i18n._t('Place: %1', [args[0]]);
  if (text === 'Highlight waits') return i18n._t('Highlight waits');
  if (text === 'Highlight tsumogiri') return i18n._t('Highlight tsumogiri');
  if (text === 'Point change: %1') return i18n._t('Point change: %1', [args[0]]);
  if (text === 'Loser: %1') return i18n._t('Loser: %1', [args[0]]);
  if (text === 'Tenpai: %1') return i18n._t('Tenpai: %1', [args[0]]);
  if (text === 'No tenpai players') return i18n._t('No tenpai players');
  if (text === 'Previous action by viewed player')
    return i18n._t('Previous action by viewed player');
  if (text === 'Next action by viewed player') return i18n._t('Next action by viewed player');
  if (text === 'Keep automatic winning between rounds')
    return i18n._t('Keep automatic winning between rounds');
  if (text === 'Tile model') return i18n._t('Tile model');
  if (text === 'Rounded') return i18n._t('Rounded');
  if (text === 'Sharp') return i18n._t('Sharp');
  if (text === 'Sloppy discard') return i18n._t('Sloppy discard');
  if (text === 'On') return i18n._t('On');
  if (text === 'Off') return i18n._t('Off');
  if (text === 'Tile preview') return i18n._t('Tile preview');
  if (text === 'Tile artwork') return i18n._t('Tile artwork');
  if (text === 'Original') return i18n._t('Original');
  if (text === 'Photo layout') return i18n._t('Photo layout');
  if (text === 'Add bot') return i18n._t('Add bot');
  if (text === 'Remove bot') return i18n._t('Remove bot');
  if (text === 'Friendly match') return i18n._t('Friendly match');
  if (text === 'Ready') return i18n._t('Ready');
  if (text === 'Unable to copy the join link.') return i18n._t('Unable to copy the join link.');
  if (text === 'Join link copied') return i18n._t('Join link copied');
  if (text === 'Copy join link') return i18n._t('Copy join link');
  if (text === 'Waiting for player') return i18n._t('Waiting for player');
  if (text === 'Starting match…') return i18n._t('Starting match…');
  if (text === 'Waiting for players… (%1/%2 ready)')
    return i18n._t('Waiting for players… (%1/%2 ready)', args);
  if (text === 'Waiting for next round…') return i18n._t('Waiting for next round…');
  if (text === 'Start match') return i18n._t('Start match');
  if (text === 'When everyone is ready, the room owner can start the match.')
    return i18n._t('When everyone is ready, the room owner can start the match.');
  if (text === '%1 left') return i18n._nt(['%1 left', '%1 left'], Number(args[0]), args);
  if (
    text ===
    'Finish the full East-only game with more points than the visitor to recruit them. Winning one hand is not enough.'
  )
    return i18n._t(
      'Finish the full East-only game with more points than the visitor to recruit them. Winning one hand is not enough.'
    );
  if (
    text ===
    'Declining or forfeiting ends this invitation. Closing all game windows pauses the game; you can resume while the invitation remains active.'
  )
    return i18n._t(
      'Declining or forfeiting ends this invitation. Closing all game windows pauses the game; you can resume while the invitation remains active.'
    );
  if (
    text ===
    "Finish a tonpuusen game with more points than your new acquaintance, and they will join your team. The AI players' scores don't matter. Declining or forfeiting ends the challenge."
  )
    return i18n._t(
      "Finish a tonpuusen game with more points than your new acquaintance, and they will join your team. The AI players' scores don't matter. Declining or forfeiting ends the challenge."
    );
  if (text === 'Rank: %1') return i18n._t('Rank: %1', [args[0]]);
  if (text === 'Unlocked') return i18n._t('Unlocked');
  if (text === 'Watch link copied') return i18n._t('Watch link copied');
  return i18n._t(text, args);
}
