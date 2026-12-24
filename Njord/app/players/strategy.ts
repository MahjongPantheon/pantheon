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

import { calc } from 'riichi-rs-node';
import { toClosedPartRRS, toOpenPartRRS } from '../util/tileIdConversions';

export type PlayerView = {
  hand: number[];
  melds: Meld[];
  visible: number[];
  seat: number;
  round: number;
  riichi: boolean;
};
export type DiscardChoice = { tile: number; shanten: number; ukeire: number };

export function efficiency(hand: number[], melds: Meld[], visible: number[] = []) {
  const result = calc({
    closed_part: toClosedPartRRS(hand),
    open_part: toOpenPartRRS(melds),
    calc_hairi: true,
  });
  const known = [...hand, ...visible];
  return {
    shanten: result.is_agari ? -1 : (result.hairi?.now ?? 8),
    // Hairi uses ZERO-based tile types even though calc input is ONE-based.
    ukeire: (result.hairi?.wait ?? []).reduce(
      (sum, type) =>
        sum + Math.max(0, 4 - new Set(known.filter((tile) => Math.floor(tile / 4) === type)).size),
      0
    ),
  };
}

/** Lexicographic ranking: shanten first, remaining improving tiles second. */
export function rankDiscards(view: PlayerView): DiscardChoice[] {
  return view.hand
    .map((tile) => ({
      tile,
      ...efficiency(
        view.hand.filter((id) => id !== tile),
        view.melds,
        [...view.visible, tile]
      ),
    }))
    .filter((choice) => {
      if (!view.melds.some((meld) => meld.type !== 'ankan')) return true;
      return hasOpenYakuRoute(
        { ...view, melds: view.melds.slice(0, -1) },
        view.melds.at(-1)!,
        view.hand.filter((id) => id !== choice.tile)
      );
    })
    .sort(
      (a, b) =>
        a.shanten - b.shanten ||
        b.ukeire - a.ukeire ||
        Number([19, 55, 91].includes(a.tile)) - Number([19, 55, 91].includes(b.tile)) ||
        a.tile - b.tile
    );
}

const simple = (id: number) =>
  Math.floor(id / 4) < 27 && Math.floor(id / 4) % 9 > 0 && Math.floor(id / 4) % 9 < 8;
/** Opening is allowed only with a concrete yakuhai or tanyao route. */
export function hasOpenYakuRoute(view: PlayerView, meld: Meld, remaining: number[]) {
  const melds = [...view.melds, meld];
  return (
    melds.some(
      (set) =>
        set.type !== 'chi' &&
        [31, 32, 33, 27 + view.seat, 27 + Math.floor(view.round / 4)].includes(
          Math.floor(set.tileIds[0] / 4)
        )
    ) || [...remaining, ...melds.flatMap((set) => set.tileIds)].every(simple)
  );
}

export function chooseReaction(
  player: number,
  view: PlayerView,
  action: EgressActionRequiringResponse
): PlayerIngressReaction {
  if (action.type === 'egress_endOfRoundConfirmation') return { type: 'confirm', player };
  if (action.type === 'egress_ankanDeclared' || action.type === 'egress_shominkanDeclared')
    return { type: action.status.canRon ? 'declareRon' : 'pass', player };
  if (action.type === 'egress_tileTaken' || action.type === 'meldDeclared') {
    if (action.type === 'egress_tileTaken') {
      if (action.status.canTsumo) return { type: 'declareTsumo', player };
      if (view.riichi) return { type: 'discardTile', player, tile: action.status.takenTile };
      if (Array.isArray(action.status.canAnkan) && action.status.canAnkan.length)
        return {
          type: 'declareMeld',
          player,
          meld: { type: 'ankan', tileIds: action.status.canAnkan[0] },
        };
    }
    const ranked = rankDiscards(view);
    if (action.type === 'egress_tileTaken' && typeof action.status.canRiichi === 'object') {
      const riichiOptions = action.status.canRiichi;
      const ready = ranked.find((choice) => Object.hasOwn(riichiOptions, choice.tile));
      if (ready) return { type: 'discardTile', player, tile: ready.tile, riichi: true };
    }
    return { type: 'discardTile', player, tile: ranked[0].tile };
  }
  if (action.status.canRon) return { type: 'declareRon', player };
  if (view.riichi) return { type: 'pass', player };
  const status = action.status;
  const candidates: Meld[] = [];
  for (const type of ['chi', 'pon'] as const) {
    const options = type === 'chi' ? status.canChi : status.canPon;
    if (Array.isArray(options))
      for (const ids of options)
        candidates.push({
          type,
          tileIds: [...ids, status.discardedTile],
          takenId: status.discardedTile,
          takenFrom: action.player,
        });
  }
  const before = efficiency(view.hand, view.melds, view.visible);
  const calls = candidates
    .flatMap((meld) => {
      const remaining = view.hand.filter((id) => !meld.tileIds.includes(id));
      if (!hasOpenYakuRoute(view, meld, remaining)) return [];
      const best = rankDiscards({ ...view, hand: remaining, melds: [...view.melds, meld] })[0];
      return best && best.shanten < before.shanten ? [{ meld, ...best }] : [];
    })
    .sort((a, b) => a.shanten - b.shanten || b.ukeire - a.ukeire);
  if (calls[0]) return { type: 'declareMeld', player, meld: calls[0].meld };
  return { type: 'pass', player };
}
