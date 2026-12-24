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

import { riichiSticks, tileBackIds } from './cosmetics';

/** Stable product IDs and gem prices; artwork and translated names belong to Skadi. */
export const backgroundIds = [
  'a-moon-small-enough-to-hold',
  'above-the-cloudline',
  'after-the-town-falls-asleep',
  'an-encore-in-the-ginkgo-grove',
  'before-the-break',
  'before-the-lilies-close',
  'breakfast-at-the-glaziers',
  'dont-turn-it-yet',
  'knees-above-the-sill',
  'last-chair-up',
  'late-tea-by-the-glass',
  'laundry-weather',
  'lemon-on-the-house',
  'listen-after-the-bell',
  'midnight-in-the-fountain',
  'moths-at-the-window',
  'no-seat-like-the-front',
  'one-for-the-album',
  'one-more-stop-for-tea',
  'one-more-take',
  'one-step-onto-the-quay',
  'rain-after-the-last-curtain',
  'rain-on-the-downbeat',
  'rain-over-the-ferry-market',
  'storm-in-a-teacup',
  'sunday-by-the-inland-sea',
  'the-apple-in-the-way',
  'the-bamboo-rehearsal',
  'the-brass-fish',
  'the-bridge-over-lilies',
  'the-door-that-listens',
  'the-dragons-midnight-visit',
  'the-fifth-sparrow',
  'the-first-crack',
  'the-first-glide',
  'the-lantern-fleet',
  'the-last-local',
  'the-last-look-back',
  'the-last-pear',
  'the-loose-thread',
  'the-moon-delivery',
  'the-noodle-carriers',
  'the-plum-swing',
  'the-precious-cargo',
  'the-red-balloon-follows',
  'the-second-sunset',
  'the-steps-before-breakfast',
  'the-stone-lions-secret',
  'the-umbrella-exchange',
  'the-watching-tile',
  'the-whistle-test',
  'the-wind-up-waltz',
  'thunder-on-cue',
  'twist-at-little-sparrow',
  'waiting-with-a-leaf',
  'when-the-curtain-sticks',
  'where-the-chart-runs-out',
  'white-on-white',
  'wind-on-the-orchard-bank',
  'winter-wait',
] as const;
export type BackgroundId = (typeof backgroundIds)[number];

/** Main cast reviewed against the artwork; supporting creatures do not unlock scenes. */
export const backgroundCharacters = {
  'a-moon-small-enough-to-hold': ['female6', 'female12'],
  'above-the-cloudline': ['female4', 'female6'],
  'after-the-town-falls-asleep': ['female5', 'male1'],
  'an-encore-in-the-ginkgo-grove': ['female7', 'female11'],
  'before-the-break': ['female2', 'female9', 'female12', 'male1'],
  'before-the-lilies-close': ['female3', 'female12'],
  'breakfast-at-the-glaziers': ['female1'],
  'dont-turn-it-yet': ['female4', 'female5'],
  'knees-above-the-sill': ['female1', 'female4'],
  'last-chair-up': ['female14', 'female11'],
  'late-tea-by-the-glass': ['female4'],
  'laundry-weather': ['female1', 'female13'],
  'lemon-on-the-house': ['female9', 'female13'],
  'listen-after-the-bell': ['female6', 'female10'],
  'midnight-in-the-fountain': ['female7', 'male3'],
  'moths-at-the-window': ['female3', 'female5'],
  'no-seat-like-the-front': ['female1', 'male4'],
  'one-for-the-album': ['female7', 'male4'],
  'one-more-stop-for-tea': ['female2', 'male3'],
  'one-more-take': ['female7', 'female10', 'male2'],
  'one-step-onto-the-quay': ['female8', 'male3'],
  'rain-after-the-last-curtain': ['female2'],
  'rain-on-the-downbeat': ['female10', 'male3'],
  'rain-over-the-ferry-market': ['female3', 'female6'],
  'storm-in-a-teacup': ['female13', 'male3'],
  'sunday-by-the-inland-sea': ['female8', 'female5', 'female2', 'female1', 'male2', 'female12'],
  'the-apple-in-the-way': ['female9', 'male2'],
  'the-bamboo-rehearsal': ['female14', 'female5'],
  'the-brass-fish': ['female4', 'male2'],
  'the-bridge-over-lilies': ['female3', 'female5'],
  'the-door-that-listens': ['female4', 'female5'],
  'the-dragons-midnight-visit': ['female7'],
  'the-fifth-sparrow': ['female9', 'female11'],
  'the-first-crack': ['female3', 'female9'],
  'the-first-glide': ['female14', 'male2'],
  'the-lantern-fleet': ['female8', 'male4'],
  'the-last-local': ['female10', 'female12'],
  'the-last-look-back': ['female12', 'female11'],
  'the-last-pear': ['female2', 'female3'],
  'the-loose-thread': ['female11', 'female12'],
  'the-moon-delivery': ['female2'],
  'the-noodle-carriers': ['female11', 'male2'],
  'the-plum-swing': ['female3', 'female5', 'male3'],
  'the-precious-cargo': ['female3', 'female8'],
  'the-red-balloon-follows': ['female12'],
  'the-second-sunset': ['male1'],
  'the-steps-before-breakfast': ['female2'],
  'the-stone-lions-secret': ['female13', 'female4'],
  'the-umbrella-exchange': ['female2', 'female6'],
  'the-watching-tile': ['female3', 'female9', 'female4'],
  'the-whistle-test': ['female10', 'female7', 'male3'],
  'the-wind-up-waltz': ['female12', 'male1'],
  'thunder-on-cue': ['female10', 'female12'],
  'twist-at-little-sparrow': ['female7', 'male1', 'female3', 'male4'],
  'waiting-with-a-leaf': ['female6', 'male4'],
  'when-the-curtain-sticks': ['female12', 'male4'],
  'where-the-chart-runs-out': ['female4', 'female5', 'female11'],
  'white-on-white': ['male4', 'female14'],
  'wind-on-the-orchard-bank': ['female14', 'female3'],
  'winter-wait': ['female3', 'male2', 'female9', 'male4'],
} as const satisfies Record<BackgroundId, readonly string[]>;

/** Available to buy before any challenge is won; these are not free items. */
export const initialBackgroundIds: readonly BackgroundId[] = [
  'breakfast-at-the-glaziers',
  'knees-above-the-sill',
  'no-seat-like-the-front',
  'rain-after-the-last-curtain',
  'sunday-by-the-inland-sea',
  'the-last-pear',
  'the-moon-delivery',
  'the-steps-before-breakfast',
];

export const shopKinds = ['riichiStick', 'tileBack', 'background', 'tableSurface'] as const;
export type ShopKind = (typeof shopKinds)[number];
export const shopTabs = [...shopKinds, 'magicTools'] as const;
export type ShopTab = (typeof shopTabs)[number];
export const magicToolIds = ['silverTicket', 'goldTicket', 'crystal'] as const;
export type MagicToolId = (typeof magicToolIds)[number];
export const shopItems = [
  ...riichiSticks.map((id) => ({
    id: 'stick:' + id,
    kind: 'riichiStick' as const,
    price: id === 'classic' ? 0 : 5,
  })),
  ...tileBackIds.map((id) => ({
    id: 'back:' + id,
    kind: 'tileBack' as const,
    price: id === 'cedar' ? 0 : 5,
  })),
  ...backgroundIds.map((id) => ({ id: 'background:' + id, kind: 'background' as const, price: 5 })),
  ...['1', '2', '3', '4', '5', '6'].map((id) => ({
    id: 'surface:' + id,
    kind: 'tableSurface' as const,
    price: id === '1' ? 0 : 5,
  })),
];
export const defaultShopItems = ['stick:classic', 'surface:1', 'back:cedar'];
