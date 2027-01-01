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

import { parseTenhou6 } from '../../Common/replay/parse';
import { replayIdPattern, type ReplayGame } from '../../Common/replay/model';
import { spectatorMatchPattern, type SpectatorGame } from '../../Common/spectator';
import { playerCharacter } from '../app/gui/overlay/characters/playerCharacter';
import { isGuestId } from '../../Common/guests';
import { findSticker } from '../../Common/stickers';
import { GetGamingRatings } from 'tsclients/proto/mimir.pb';

import { WatchQueue } from '../app/watch/WatchQueue';
import { spectatorSocket } from '../app/watch/api';
import { storage } from '../app/storage';
import { i18n } from '../app/i18n';
import { env } from '../app/env';

function players(data: ReplayGame['players'], bots: number[] = []) {
  return data.map((p) => ({
    ...p,
    id: p.id,
    title: p.name,
    character: playerCharacter(p.id, p.characterId),
    bot: bots.includes(p.id) || (p.id < 0 && !isGuestId(p.id)),
    rating: p.onlineRating,
  }));
}
export async function replay(route = new URL(location.href), signal?: AbortSignal) {
  const id = route.pathname.slice('/replay/'.length);
  const remote = route.pathname === '/replay' ? route.searchParams.get('url') : undefined;
  if (!remote && !replayIdPattern.test(id)) throw Error(i18n._t('Invalid replay link'));
  const url = new URL(remote ?? '/replays/' + id + '.json', route.origin);
  if (!['http:', 'https:'].includes(url.protocol))
    throw Error(i18n._t('Replay URL must use HTTP or HTTPS'));
  const response = await fetch(url, { credentials: 'omit', signal });
  if (!response.ok) throw Error(i18n._t('Unable to load replay (HTTP %1).', [response.status]));
  const game = parseTenhou6(await response.json());
  for (const player of game.players) {
    const change = game.ratingChanges?.find((entry) => entry.personId === player.id);
    if (!player.onlineRating && change)
      player.onlineRating = {
        personId: player.id,
        rank: change.rankBefore,
        rating: change.before,
      };
  }
  const missing = game.pantheonPlayers
    ? game.players.filter((player) => player.id > 0 && !player.onlineRating)
    : [];
  if (missing.length) {
    // Historical snapshots win. Old Pantheon files can use public current ranks;
    // synthetic seat IDs in external Tenhou files must never query real accounts.
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, 5000);
    try {
      const { ratings } = await GetGamingRatings(
        { personIds: missing.map((player) => player.id) },
        {
          baseURL: env.urls.mimir,
          prefix: '/v2',
          rpcTransport: (rpcUrl, options) =>
            fetch(rpcUrl, {
              ...options,
              body:
                options.body instanceof Uint8Array ? new Uint8Array(options.body) : options.body,
              credentials: 'omit',
              signal: controller.signal,
            }),
        }
      );
      for (const player of missing)
        player.onlineRating = ratings.find((rating) => rating.personId === player.id);
    } catch (error) {
      if (signal?.aborted) throw error;
      // Optional profile availability must not prevent replay playback.
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  }
  return {
    playback: {
      ...game,
      viewer: storage.getPersonId(),
      url: route.href,
      players: players(game.players),
      rounds: game.rounds.map((round) => ({
        ...round,
        stickers: round.stickers?.map((entry) => ({
          ...entry,
          sticker: { ...entry.sticker, image: findSticker(entry.sticker.stickerId) },
        })),
      })),
    },
  };
}

export function watch(
  show: (packet?: object, status?: string, waiting?: boolean) => void,
  route?: { matchId: string; lobby: number; exit(): void }
) {
  const matchId = route?.matchId ?? location.pathname.slice('/watch/'.length);
  if (!spectatorMatchPattern.test(matchId)) throw Error(i18n._t('Game unavailable'));
  let lobby = route?.lobby ?? (Number(new URLSearchParams(location.search).get('lobby')) || 0);
  const id = storage.getPersonId(),
    token = storage.getAuthToken();
  const login = () => location.assign('/?watch=' + matchId + '&lobby=' + lobby);
  if (!id || !token) {
    login();
    return;
  }
  const socket = spectatorSocket(id, token);
  let game: SpectatorGame | undefined,
    started = false;
  let retry: number | undefined, countdown: number | undefined;
  let recovering = false;
  const queue = new WatchQueue((table, restored) => {
    if (!game) return;
    if (table.ended && !table.result && !table.roundResult) {
      show(undefined, i18n._t('Game interrupted'));
      return;
    }
    const playback = started
      ? undefined
      : {
          id: matchId,
          viewer: id,
          pantheonPlayers: true,
          players: players(game.players, table.botPlayers),
          rounds: [{}],
        };
    started = true;
    show({
      playback,
      watchTable: {
        ...table,
        restored,
        sticker: table.sticker && {
          ...table.sticker,
          image: findSticker(table.sticker.stickerId),
        },
      },
    });
    if (import.meta.env.MODE === 'development')
      void import('../app/testing/replayInspection').then(({ attachWatchInspection }) =>
        attachWatchInspection()
      );
  });
  const join = () => {
    clearTimeout(retry);
    if (socket.connected) socket.emit('spectatorJoin', { matchId });
    retry = window.setTimeout(join, 3000);
  };
  socket.on('clientAuthResult', ({ success }) => {
    if (success) join();
    else {
      storage.setAuthToken('');
      login();
    }
  });
  socket.on('spectatorStatus', (status) => {
    clearTimeout(retry);
    clearInterval(countdown);
    const resume = recovering;
    recovering = false;
    if (!('game' in status)) {
      queue.finish(() =>
        show(
          undefined,
          status.status === 'ended'
            ? i18n._t('Game already ended')
            : status.status === 'interrupted'
              ? i18n._t('Game interrupted')
              : i18n._t('Game unavailable')
        )
      );
      return;
    }
    game = status.game;
    lobby = game.lobbyId;
    if (status.status === 'waiting') {
      const at = game.readyAt,
        offset = status.serverNow - Date.now();
      const update = () => {
        const sec = Math.max(0, Math.ceil(((at ?? 0) - Date.now() - offset) / 1000));
        show(
          undefined,
          at
            ? i18n._t('Starting in %1:%2', [
                String(Math.floor(sec / 60)).padStart(2, '0'),
                String(sec % 60).padStart(2, '0'),
              ])
            : i18n._t('Waiting for players…'),
          true
        );
      };
      update();
      countdown = window.setInterval(update, 1000);
    } else if (resume) queue.resynchronize(status.entry);
    else queue.restore(status.entry);
  });
  socket.on('spectatorEntries', (data) => {
    if (game && !recovering && data.matchId === matchId && !queue.receive(data.entries)) join();
  });
  socket.on('disconnect', () => {
    recovering = true;
    clearTimeout(retry);
  });
  const resume = () => {
    if (document.hidden || !game) return;
    queue.resynchronize();
    recovering = true;
    join();
  };
  let inactive = false;
  const blur = () => {
    inactive = true;
  };
  const focus = () => {
    if (!inactive || document.hidden) return;
    inactive = false;
    resume();
  };
  const visibility = () => (document.hidden ? blur() : focus());
  const pageshow = (event: PageTransitionEvent) => {
    if (event.persisted) resume();
  };
  window.addEventListener('blur', blur);
  window.addEventListener('focus', focus);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pageshow', pageshow);
  socket.connect();
  return {
    close: queue.closeResults,
    exit: route?.exit ?? (() => location.assign('/?lobby=' + lobby + '&watchList=1')),
    stop: () => {
      clearTimeout(retry);
      clearInterval(countdown);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pageshow', pageshow);
      socket.disconnect();
      queue.reset();
    },
  };
}
