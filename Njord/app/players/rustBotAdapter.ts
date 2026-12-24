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

import type {
  Action,
  Decision,
  Meld as BotMeld,
  MeldKind,
  Player,
  PolicyContext,
  PolicySettings,
  Request,
  Rules,
  TableState,
  Tile,
} from 'rs-mahjong-bot-node';

export interface NjordMeld {
  type: MeldKind;
  tileIds: Tile[];
  takenId?: Tile;
  takenFrom?: number;
}
export interface NjordSnapshot {
  players: number[];
  hand: Tile[];
  drawnTile?: { player: number; tile: Tile };
  currentRound: number;
  honbaCount: number;
  riichiCount: number;
  tilesRemaining: number;
  scores: Record<number, number>;
  discards: Record<number, Tile[]>;
  melds: Record<number, NjordMeld[]>;
  riichi: Record<number, number>;
  /** One-based dora values, as returned by Njord getIndicators(). */
  indicators: number[];
}
export interface NjordStatus {
  takenTile?: Tile;
  discardedTile?: Tile;
  canTsumo?: boolean;
  canAbort?: boolean;
  canRon?: boolean;
  canKan?: boolean;
  canRiichi?: boolean | Record<number, number[]>;
  canChi?: boolean | number[][];
  canPon?: boolean | number[][];
  canAnkan?: boolean | number[][];
  canShominkan?: boolean | [number[], number][];
  meld?: NjordMeld;
  player?: number;
}
export interface NjordRequest {
  type: string;
  player?: number;
  meld?: NjordMeld;
  status?: NjordStatus;
}
export interface AdapterOptions {
  context?: PolicyContext;
  rules?: Rules;
  policy?: PolicySettings;
  publicPlayers?: Record<number, Partial<Player>>;
  doraIndicatorTiles?: Tile[];
}
export type NjordReaction =
  | { type: 'discardTile'; player: number; tile: Tile; riichi?: boolean }
  | { type: 'declareMeld'; player: number; meld: NjordMeld }
  | {
      type: 'declareRon' | 'declareTsumo' | 'declareKyushukyuhai' | 'pass' | 'confirm';
      player: number;
    };

/** Snapshot must already reflect the draw/meld being answered. Rich history improves defense. */
export function fromNjord(
  snapshot: NjordSnapshot,
  request: NjordRequest,
  playerId: number,
  options: AdapterOptions = {}
): Request {
  const ids = snapshot.players;
  if (!Array.isArray(ids) || ids.length !== 4 || new Set(ids).size !== 4)
    throw new Error('Snapshot requires four distinct players');
  const seat = ids.indexOf(playerId);
  if (seat < 0) throw new Error('Player is not part of the snapshot');
  const actions: Action[] = [];
  let offeredTile: Tile | undefined;
  let offeredBy: number | undefined;
  const kind = request.type;
  const status = request.status ?? {};
  const meld = (set: NjordMeld): BotMeld => ({
    kind: set.type,
    tiles: [...set.tileIds],
    ...(set.takenId === undefined ? {} : { calledTile: set.takenId }),
    ...(set.takenFrom === undefined ? {} : { from: ids.indexOf(set.takenFrom) }),
  });
  const hand = [...snapshot.hand];
  if (
    (kind === 'egress_tileTaken' && request.player !== playerId) ||
    (kind === 'meldDeclared' && request.player !== playerId) ||
    (kind === 'egress_tileDiscarded' && request.player === playerId)
  )
    throw new Error('Request is not addressed to this player');
  if (kind === 'egress_tileTaken' || kind === 'meldDeclared') {
    if (
      kind === 'egress_tileTaken' &&
      (status.takenTile === undefined || !hand.includes(status.takenTile))
    )
      throw new Error('Snapshot must include the requested draw');
    const called =
      kind === 'meldDeclared' ? (request.meld ?? snapshot.melds[playerId]?.at(-1)) : undefined;
    for (const tile of hand) {
      if (called?.takenId !== undefined) {
        const taken = Math.floor(called.takenId / 4);
        const type = Math.floor(tile / 4);
        const low = Math.min(...called.tileIds.map((id) => Math.floor(id / 4)));
        if (
          type === taken ||
          (called.type === 'chi' &&
            Math.floor(type / 9) === Math.floor(taken / 9) &&
            ((taken === low && type === low + 3) || (taken === low + 2 && type === low - 1)))
        )
          continue;
      }
      actions.push({ type: 'discard', tile, riichi: false });
      if (
        kind === 'egress_tileTaken' &&
        typeof status.canRiichi === 'object' &&
        Object.hasOwn(status.canRiichi, tile)
      )
        actions.push({ type: 'discard', tile, riichi: true });
    }
    if (status.canTsumo) actions.push({ type: 'tsumo' });
    if (status.canAbort) actions.push({ type: 'abort' });
    for (const tiles of Array.isArray(status.canAnkan) ? status.canAnkan : [])
      actions.push({ type: 'meld', meld: { kind: 'ankan', tiles: [...tiles] } });
    for (const [, tile] of Array.isArray(status.canShominkan) ? status.canShominkan : []) {
      const pon = (snapshot.melds[playerId] ?? []).find(
        (set) => set.type === 'pon' && Math.floor(set.tileIds[0] / 4) === Math.floor(tile / 4)
      );
      if (!pon) throw new Error('Shominkan has no matching pon');
      actions.push({
        type: 'meld',
        meld: { ...meld(pon), kind: 'shominkan', tiles: [...pon.tileIds, tile] },
      });
    }
  } else if (
    kind === 'egress_tileDiscarded' ||
    kind === 'egress_ankanDeclared' ||
    kind === 'egress_shominkanDeclared'
  ) {
    offeredTile =
      kind === 'egress_tileDiscarded' ? status.discardedTile : status.meld?.tileIds?.at(-1);
    const offeringPlayer = kind === 'egress_tileDiscarded' ? request.player : status.player;
    offeredBy = offeringPlayer === undefined ? -1 : ids.indexOf(offeringPlayer);
    if (offeredTile === undefined) throw new Error('Request must include the offered tile');
    if (offeredBy < 0 || offeredBy === seat) throw new Error('Invalid offering player');
    actions.push({ type: 'pass' });
    if (status.canRon) actions.push({ type: 'ron' });
    if (kind === 'egress_tileDiscarded') {
      for (const [name, choices] of [
        ['chi', status.canChi],
        ['pon', status.canPon],
      ] as const) {
        for (const owned of Array.isArray(choices) ? choices : [])
          actions.push({
            type: 'meld',
            meld: {
              kind: name,
              tiles: [...owned, offeredTile],
              calledTile: offeredTile,
              from: offeredBy,
            },
          });
      }
      if (status.canKan) {
        const offeredType = Math.floor(offeredTile / 4);
        const owned = hand.filter((tile) => Math.floor(tile / 4) === offeredType);
        if (owned.length === 3)
          actions.push({
            type: 'meld',
            meld: {
              kind: 'daiminkan',
              tiles: [...owned, offeredTile],
              calledTile: offeredTile,
              from: offeredBy,
            },
          });
      }
    }
  } else if (kind === 'egress_endOfRoundConfirmation') actions.push({ type: 'confirm' });
  else throw new Error(`Unsupported Njord decision request: ${kind}`);
  const round = snapshot.currentRound;
  const table: TableState = {
    ...(options.policy === undefined ? {} : { policy: { ...options.policy } }),
    seat,
    dealer: round % 4,
    roundIndex: round,
    honba: snapshot.honbaCount,
    riichiSticks: snapshot.riichiCount,
    tilesRemaining: snapshot.tilesRemaining,
    hand,
    drawnTile: snapshot.drawnTile?.player === playerId ? snapshot.drawnTile.tile : undefined,
    // Despite the field name, Njord getIndicators() returns one-based DORA values.
    // Recover the actual public indicator before passing it to the policy/scorer.
    doraIndicatorTiles: options.doraIndicatorTiles ?? [],
    doraIndicators: (snapshot.indicators ?? []).map((tile) => {
      if (!Number.isInteger(tile) || tile < 1 || tile > 34)
        throw new Error('Invalid Njord dora value');
      const type = tile - 1;
      if (type < 27) return Math.floor(type / 9) * 9 + (((type % 9) + 8) % 9);
      if (type < 31) return 27 + ((type - 27 + 3) % 4);
      return 31 + ((type - 31 + 2) % 3);
    }),
    players: ids.map((id, index) => ({
      score: snapshot.scores[id],
      initialSeat: index,
      melds: (snapshot.melds[id] ?? []).map(meld),
      discards: (snapshot.discards[id] ?? []).map((tile, position) => ({
        tile,
        tsumogiri: false,
        riichi: snapshot.riichi[id] === position + 1,
      })),
      riichi: snapshot.riichi[id] !== undefined,
      ...(options.publicPlayers?.[id] ?? {}),
    })) as TableState['players'],
    meldWasCalled: ids.some((id) => (snapshot.melds[id] ?? []).length > 0),
    rules: { openTanyao: true, redFives: [19, 55, 91], lastRound: 7, ...options.rules },
  };
  if (!Number.isInteger(table.tilesRemaining))
    throw new Error('Snapshot must include the authoritative live-wall count');
  return { table, legalActions: actions, context: options.context ?? {}, offeredTile, offeredBy };
}

export function toNjordReaction(
  decision: Pick<Decision, 'action'>,
  player: number,
  playerIds?: number[]
): NjordReaction {
  const action = decision.action;
  switch (action.type) {
    case 'discard':
      return { type: 'discardTile', player, tile: action.tile, riichi: action.riichi };
    case 'meld': {
      const set = action.meld;
      const id = set.from === undefined ? undefined : playerIds?.[set.from];
      if (set.from !== undefined && id === undefined)
        throw new Error('Player IDs are required to translate a called meld');
      return {
        type: 'declareMeld',
        player,
        meld: {
          type: set.kind,
          tileIds: [...set.tiles],
          ...(set.calledTile === undefined ? {} : { takenId: set.calledTile }),
          ...(id === undefined ? {} : { takenFrom: id }),
        },
      };
    }
    case 'ron':
      return { type: 'declareRon', player };
    case 'tsumo':
      return { type: 'declareTsumo', player };
    case 'abort':
      return { type: 'declareKyushukyuhai', player };
    case 'pass':
      return { type: 'pass', player };
    case 'confirm':
      return { type: 'confirm', player };
    default:
      throw new Error('Unknown bot action');
  }
}
