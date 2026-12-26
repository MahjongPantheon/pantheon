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

/** Diagnostic labels, excluded from production along with the gallery entry point. */
export const previewGroups = [
  [
    'Startup and authentication',
    [
      ['html-loading', 'HTML startup indicator'],
      ['canvas-loading', 'Canvas loading progress'],
      ['login', 'Email and password login'],
      ['login-code', 'Code phrase login'],
      ['login-error', 'Login error'],
      ['register', 'Username registration'],
      ['welcome', 'Welcome · café'],
      ['welcome-haruka', 'Welcome · Haruka'],
      ['welcome-team', 'Welcome · your team'],
    ],
  ],
  [
    'Menus and lobbies',
    [
      ['home', 'Main screen'],
      ['home-no-events', 'Main screen · no event lobbies'],
      ['home-code', 'Main screen · code account'],
      ['guest', 'Common lobby · guest'],
      ['events', 'Event list'],
      ['lobby', 'Common lobby'],
      ['friendly', 'Friendly match · four players'],
      ['friendly-bots', 'Friendly match · Eidolon bots'],
      ['lobby-search', 'Common lobby · matchmaking'],
      ['event-lobby', 'Event lobby'],
      ['tournament-seated', 'Tournament · seated / ready'],
      ['tournament-waiting', 'Tournament · start countdown'],
      ['tournament-playing', 'Tournament · playing tables'],
      ['tournament-unseated', 'Tournament · awaiting seating'],
      ['tournament-finished', 'Tournament · own table finished'],
      ['watch-list', 'Watch game list'],
      ['watch-empty', 'Watch game list · empty'],
      ['menu-error', 'Lobby connection error'],
    ],
  ],
  [
    'Team and rewards',
    [
      ['characters', 'Team and character stories'],
      ['shop-sticks', 'Shop · riichi sticks'],
      ['shop-backs', 'Shop · tile backs'],
      ['shop-backgrounds', 'Shop · loading backgrounds'],
      ['shop-surfaces', 'Shop · table surfaces'],
      ['shop-magic-tools', 'Shop · magic tools'],
      ['characters-locked', 'Acquaintance outside the team'],
      ['outfit', 'Full outfit · drag and zoom'],
      ['silver', 'Silver lucky ticket'],
      ['gold', 'Gold lucky ticket · full team'],
      ['reward-gems', 'Wishing crystal'],
      ['reward-character', 'New teammate'],
      ['challenge-offer', 'Challenge · invitation'],
      ['challenge-resume', 'Challenge · resume'],
      ['challenge-won', 'Challenge · success'],
      ['challenge-lost', 'Challenge · failure / consolation'],
      ['challenge-declined', 'Challenge · declined'],
    ],
  ],
  [
    'Profile and settings',
    [
      ['profile', 'Gaming profile and history'],
      ['achievements', 'Gaming achievements'],
      ['profile-history', 'Gaming profile · recent games'],
      ['profile-loading', 'Gaming profile · loading'],
      ['profile-error', 'Gaming profile · error'],
      ['settings', 'Settings and language selection'],
    ],
  ],
  [
    'Game and overlays',
    [
      ['game-table', 'Game table'],
      ['game-greeting', 'Game · ready to start'],
      ['game-waiting', 'Game · waiting for other players'],
      ['game-deal', 'Game · animated initial deal'],
      ['game-late', 'Game · late round'],
      ['game-challenge', 'Invitation challenge · guest and two Eidolons'],
      ['game-actions', 'Meld and win actions'],
      ['game-riichi', 'Riichi selection'],
      ['game-furiten', 'Furiten and waits'],
      ['game-declarations', 'Declaration cut-ins · all four seats'],
      ['game-stickers', 'Sticker picker and sticker animation'],
      ['game-connection', 'Lost connection'],
      ['game-latency', 'Slow connection'],
      ['game-synchronizing', 'Synchronizing game'],
      ['game-settings', 'In-game settings'],
      ['game-clock', 'Game · decision countdown'],
      ['game-automatic', 'Game · automatic tournament play'],
      ['game-ron', 'Ron · hand and payment pages'],
      ['game-tsumo', 'Tsumo · hand and payment pages'],
      ['game-multiple-ron', 'Multiple Ron · hand and payment pages'],
      ['game-draw', 'Exhaustive draw'],
      ['game-abort', 'Abortive draw'],
      ['game-dead-wall', 'Round results · dead wall'],
      ['game-results', 'Session results · ranked'],
      ['game-results-ai', 'Session results · AI / unranked'],
    ],
  ],
  [
    'Replay and watch',
    [
      ['replay-table', 'Replay · playback controls'],
      ['replay-rounds', 'Replay · round selector'],
      ['replay-dead-wall', 'Replay · dead wall'],
      ['replay-results', 'Replay · round results'],
      ['replay-loading', 'Replay · loading'],
      ['replay-error', 'Replay · unavailable'],
      ['watch-table', 'Watch · spectator table'],
      ['watch-connecting', 'Watch · connecting'],
      ['watch-waiting', 'Watch · start countdown'],
      ['watch-ended', 'Watch · ended'],
      ['watch-interrupted', 'Watch · interrupted'],
      ['watch-unavailable', 'Watch · unavailable'],
    ],
  ],
] as const;

export const previewScreens = previewGroups.flatMap(([, entries]) =>
  entries.map(([id, title]) => ({ id, title }))
);
export type PreviewScreen = (typeof previewScreens)[number]['id'];

export const previewDeclarationActions = [
  'ron',
  'tsumo',
  'riichi',
  'pon',
  'chi',
  'kan',
  'draw',
] as const;

export function navigatePreview(screen: PreviewScreen) {
  if (window.parent === window) {
    const query = new URLSearchParams(window.location.search);
    query.delete('embedded');
    query.set('screen', screen);
    window.location.assign('/screen-preview?' + query.toString());
  } else
    window.parent.postMessage({ type: 'skadi-preview-navigate', screen }, window.location.origin);
}
