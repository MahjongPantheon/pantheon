/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
import type { LobbyRules } from '../../../Common/lobbyRules';
import { turnDuration } from '../../../Common/onlineRules';
import { TurnDuration } from '../../../Common/tsclients/proto/atoms.pb';
import { i18n } from '../i18n';

/** Labels belong to Skadi; every value comes from the effective server rules. */
export function lobbyRuleRows(r: LobbyRules) {
  const number = (value: number) => new Intl.NumberFormat(i18n.locale).format(value);
  const row = (label: string, value: string | number | boolean) => ({
    label,
    value:
      typeof value === 'boolean'
        ? value
          ? '✓'
          : '—'
        : typeof value === 'number'
          ? number(value)
          : value,
  });
  const yaku = (value: string) =>
    value === 'daisangen'
      ? i18n._t('Daisangen')
      : value === 'daisuushi'
        ? i18n._t('Daisuushii')
        : value;
  const timing = turnDuration(r.turnDuration ?? TurnDuration.TURN_DURATION_UNSPECIFIED);
  const description = r.playAdditionalRounds
    ? i18n._t(
        'If nobody has %1 points when the scheduled winds end, play continues for at most one extra wind (%2). In that wind, reaching the target ends the game after the hand. Dealer repeats can extend the final round.',
        [number(r.goalPoints), r.tonpuusen ? i18n._t('South') : i18n._t('West')]
      )
    : i18n._t('No extra wind is played. Dealer repeats can extend the final round.');
  return {
    title: r.title,
    description,
    rows: [
      row(
        i18n._t('Game length'),
        r.tonpuusen ? i18n._t('Tonpuusen (East only)') : i18n._t('Hanchan (East–South)')
      ),
      row(i18n._t('Starting points'), r.startPoints),
      row(i18n._t('Target points'), r.goalPoints),
      row(i18n._t('Uma'), r.uma.map(number).join(' / ')),
      row(i18n._t('Oka'), r.oka),
      row(i18n._t('Equal uma on ties'), r.equalizeUma),
      row(i18n._t('Remaining riichi sticks to winner'), r.riichiGoesToWinner),
      row(i18n._t('Excluded yaku'), r.excludedYaku.map(yaku).join(', ') || '—'),
      row(i18n._t('Additional rounds'), r.playAdditionalRounds),
      row(i18n._t('Multiple ron'), !r.atamahane),
      row(i18n._t('Tobi'), r.tobi),
      row(i18n._t('Counted yakuman'), r.kazoeYakuman),
      row(i18n._t('Kiriage mangan'), r.kiriageMangan),
      row(i18n._t('Open tanyao'), r.kuitan),
      row(i18n._t('Red fives'), r.akadora),
      row(i18n._t('Game ends when dealer is leading in last hand'), r.agariyame),
      row(i18n._t('Multiple yakuman'), r.stackingYakumans),
      row(i18n._t('Nagashi mangan'), r.nagashiMangan),
      row(i18n._t('Pao'), r.yakuWithPao.map(yaku).join(', ') || '—'),
      row(
        i18n._t('Decision time: reserve + turn'),
        `${timing.reserveMs / 1000} + ${timing.turnMs / 1000}`
      ),
      row(i18n._t('Wait hints'), !r.disableWaitPopups),
      row(i18n._t('Dora highlights'), !r.disableDoraHighlights),
      row(i18n._t('Delayed kan-dora reveal'), r.delayedKanDora === true),
    ],
  };
}

/** Native modal title also participates in extraction. */
export const lobbyRulesTitle = (eventLobby = false) =>
  eventLobby ? i18n._t('Lobby rules') : i18n._t('Common lobby rules');
