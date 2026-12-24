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

function _ronItemsSerialize(items: RonItem[]): string {
  return items
    .map(
      (i) =>
        `${i.han}#${i.fu}#${i.winnerId}#` +
        `${i.points.map((p) => `${p.from}/${p.to}/${p.amount}`).join(',')}#` +
        `${Object.keys(i.yaku)
          .map((id) => `${id}/${i.yaku[id]}`)
          .join(',')}`
    )
    .join('|');
}

function _ronItemsDeserialize(items: string): RonItem[] {
  return items.split('|').map((item) => {
    const [han, fu, winnerId, points, yaku] = item.split('#');
    return {
      han: parseInt(han, 10),
      fu: parseInt(fu, 10),
      winnerId: parseInt(winnerId, 10),
      points: points.split(',').map((p) => {
        const [from, to, amount] = p.split('/').map((i) => parseInt(i, 10));
        return { from, to, amount };
      }),
      yaku: Object.fromEntries(
        yaku.split(',').map((y) => {
          const [name, hanCount] = y.split('/');
          return [name, parseInt(hanCount, 10)];
        })
      ),
    };
  });
}

function _serializeMeld(meld: Meld): string {
  switch (meld.type) {
    case 'chi':
    case 'pon':
    case 'daiminkan':
      return `${meld.type}#${meld.takenFrom}#${meld.takenId}#${meld.tileIds.join(',')}`;
    case 'shominkan':
      return `${meld.type}#${meld.takenFrom}#${meld.takenId}#${meld.tileIds.join(',')}#${meld.upgradeTileId}`;
    case 'ankan':
      return `${meld.type}#${meld.tileIds.join(',')}`;
  }
}

function _deserializeMeld(str: string): Meld {
  const pieces = str.split('#');
  switch (pieces[0]) {
    case 'chi':
    case 'pon':
    case 'daiminkan':
      return {
        type: pieces[0],
        takenFrom: parseInt(pieces[1], 10),
        takenId: parseInt(pieces[2], 10),
        tileIds: pieces[3].split(',').map((i) => parseInt(i, 10)),
      };
    case 'shominkan':
      return {
        type: pieces[0],
        takenFrom: parseInt(pieces[1], 10),
        takenId: parseInt(pieces[2], 10),
        tileIds: pieces[3].split(',').map((i) => parseInt(i, 10)),
        upgradeTileId: parseInt(pieces[4], 10),
      };
    case 'ankan':
      return {
        type: pieces[0],
        tileIds: pieces[1].split(',').map((i) => parseInt(i, 10)),
      };
    default:
      throw new Error('Unrecognized type');
  }
}

const _serializers = {
  playersReady: (action: ActionPlayersReady) => `rp:${action.players.join(',')}:${action.moveIdx}`,
  wallReady: (action: ActionWallReady) =>
    `rw:${action.wall.join(',')}:${action.deadWall.join(',')}:${action.moveIdx}`,
  handsReady: (action: ActionHandsReady) =>
    `rh:${Object.keys(action.hands)
      .map((i) => +i)
      .map((i) => `${i}|${action.hands[i].join(',')}`)
      .join('#')}:${action.moveIdx}`,
  tileTaken: (action: ActionTileTaken) => `t:${action.tile}:${action.player}:${action.moveIdx}`,
  replacementTileTaken: (action: ActionReplacementTileTaken) =>
    `r:${action.replacementTile}:${action.player}:${action.moveIdx}`,
  tileDiscarded: (action: ActionTileDiscarded) =>
    `d:${action.tile}:${action.player}:${action.riichi ? '1' : '0'}:${action.moveIdx}`,
  meldDeclared: (action: ActionMeldDeclared) =>
    `m:${_serializeMeld(action.meld)}:${action.player}:${action.moveIdx}`,
  ronDeclared: (action: ActionRonDeclared) =>
    `ar:${action.outcome.loserId}:${action.outcome.riichi.join(',')}:` +
    `${_ronItemsSerialize(action.outcome.wins)}:` +
    `${action.outcome.honbaCount}:${action.outcome.roundIndex}:${action.moveIdx}`,
  tsumoDeclared: (action: ActionTsumoDeclared) =>
    `at:${action.outcome.winnerId}:${action.outcome.han}:` +
    `${action.outcome.fu}:${action.outcome.riichi.join(',')}:${action.outcome.honbaCount}:` +
    `${action.outcome.roundIndex}:${action.outcome.points.map((p) => `${p.from}/${p.to}/${p.amount}`).join(',')}:` +
    `${Object.keys(action.outcome.yaku).map((id) => `${id}/${action.outcome.yaku[id]}`)}:${action.moveIdx}`,
  drawDeclared: (action: ActionDrawDeclared) =>
    `de:${action.outcome.tenpaiIds.join(',')}:${action.outcome.riichi.join(',')}:` +
    `${action.outcome.points.map((p) => `${p.from}/${p.to}/${p.amount}`).join(',')}:` +
    `${action.outcome.honbaCount}:${action.outcome.roundIndex}:${action.moveIdx}`,
  abortDeclared: (action: ActionAbortDeclared) =>
    `da:${action.outcome.riichi.join(',')}:${action.outcome.honbaCount}:` +
    `${action.outcome.roundIndex}:${action.moveIdx}`,
  pass: (_action: ReactionPass) => `p!`,
  confirm: (_action: ReactionConfirm) => `c!`,
  discardTile: (action: ReactionDiscardTile) =>
    `d!:${action.player}:${action.tile}:${action.riichi ? '1' : '0'}`,
  declareMeld: (action: ReactionDeclareMeld) =>
    `m!:${action.player}:${_serializeMeld(action.meld)}`,
  declareRon: (action: ReactionDeclareRon) => `r!:${action.players.join(',')}`,
  declareTsumo: (action: ReactionDeclareTsumo) => `t!:${action.player}`,
  declareKyushukyuhai: (action: ReactionDeclareKyushukyuhai) => `k!:${action.player}`,
} as const;

export function serializeAction(action: Action | PlayerReaction): string {
  return (_serializers[action.type] as (action: Action | PlayerReaction) => string)(action);
}

export function deserializeAction(str: string): Action | PlayerReaction {
  const [id, ...pieces] = str.split(':');
  switch (id) {
    case 'rp':
      return {
        type: 'playersReady',
        players: pieces[0].split(',').map((i) => parseInt(i, 10)),
        moveIdx: parseInt(pieces[1], 10),
      };
    case 'rw':
      return {
        type: 'wallReady',
        wall: pieces[0].split(',').map((i) => parseInt(i, 10)),
        deadWall: pieces[1].split(',').map((i) => parseInt(i, 10)),
        moveIdx: parseInt(pieces[2], 10),
      };
    case 'rh':
      return {
        type: 'handsReady',
        hands: Object.fromEntries(
          pieces[0].split('#').map((h) => {
            const [playerId, hand] = h.split('|');
            return [parseInt(playerId, 10), hand.split(',').map((i) => parseInt(i, 10))];
          })
        ),
        moveIdx: parseInt(pieces[1], 10),
      };
    case 't':
      return {
        type: 'tileTaken',
        tile: parseInt(pieces[0], 10),
        player: parseInt(pieces[1], 10),
        moveIdx: parseInt(pieces[2], 10),
      };
    case 'r':
      return {
        type: 'replacementTileTaken',
        replacementTile: parseInt(pieces[0], 10),
        player: parseInt(pieces[1], 10),
        moveIdx: parseInt(pieces[2], 10),
      };
    case 'd':
      return {
        type: 'tileDiscarded',
        tile: parseInt(pieces[0], 10),
        player: parseInt(pieces[1], 10),
        riichi: pieces[2] === '1',
        moveIdx: parseInt(pieces[3], 10),
      };
    case 'm':
      return {
        type: 'meldDeclared',
        meld: _deserializeMeld(pieces[0]),
        player: parseInt(pieces[1], 10),
        moveIdx: parseInt(pieces[2], 10),
      };
    case 'ar':
      return {
        type: 'ronDeclared',
        outcome: {
          type: 'ron',
          loserId: parseInt(pieces[0], 10),
          riichi: pieces[1].split(',').map((i) => parseInt(i, 10)),
          wins: _ronItemsDeserialize(pieces[2]),
          honbaCount: parseInt(pieces[3], 10),
          roundIndex: parseInt(pieces[4], 10),
        },
        moveIdx: parseInt(pieces[5], 10),
      };
    case 'at':
      return {
        type: 'tsumoDeclared',
        outcome: {
          type: 'tsumo',
          winnerId: parseInt(pieces[0], 10),
          han: parseInt(pieces[1], 10),
          fu: parseInt(pieces[2], 10),
          riichi: pieces[3].split(',').map((i) => parseInt(i, 10)),
          honbaCount: parseInt(pieces[4], 10),
          roundIndex: parseInt(pieces[5], 10),
          points: pieces[6].split(',').map((p) => {
            const [from, to, amount] = p.split('/').map((i) => parseInt(i, 10));
            return { from, to, amount };
          }),
          yaku: Object.fromEntries(
            pieces[7].split(',').map((y) => {
              const [name, hanCount] = y.split('/');
              return [name, parseInt(hanCount, 10)];
            })
          ),
        },
        moveIdx: parseInt(pieces[8], 10),
      };
    case 'de':
      return {
        type: 'drawDeclared',
        outcome: {
          type: 'draw',
          tenpaiIds: pieces[0].split(',').map((i) => parseInt(i, 10)),
          riichi: pieces[1].split(',').map((i) => parseInt(i, 10)),
          points: pieces[2].split(',').map((p) => {
            const [from, to, amount] = p.split('/').map((i) => parseInt(i, 10));
            return { from, to, amount };
          }),
          honbaCount: parseInt(pieces[3], 10),
          roundIndex: parseInt(pieces[4], 10),
        },
        moveIdx: parseInt(pieces[5], 10),
      };
    case 'da':
      return {
        type: 'abortDeclared',
        outcome: {
          type: 'abortiveDraw',
          riichi: pieces[0].split(',').map((i) => parseInt(i, 10)),
          honbaCount: parseInt(pieces[1], 10),
          roundIndex: parseInt(pieces[2], 10),
        },
        moveIdx: parseInt(pieces[3], 10),
      };
    case 'p!':
      return { type: 'pass' };
    case 'c!':
      return { type: 'confirm' };
    case 'd!':
      return {
        type: 'discardTile',
        player: parseInt(pieces[0], 10),
        tile: parseInt(pieces[1], 10),
        riichi: pieces[2] === '1',
      };
    case 'm!':
      return {
        type: 'declareMeld',
        player: parseInt(pieces[0], 10),
        meld: _deserializeMeld(pieces[1]),
      };
    case 'r!':
      return {
        type: 'declareRon',
        players: pieces[0].split(',').map((i) => parseInt(i, 10)),
      };
    case 't!':
      return {
        type: 'declareTsumo',
        player: parseInt(pieces[0], 10),
      };
    case 'k!':
      return {
        type: 'declareKyushukyuhai',
        player: parseInt(pieces[0], 10),
      };
    default:
      throw new Error('Unrecognized action');
  }
}
