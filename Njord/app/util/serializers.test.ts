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

import { serializeAction, deserializeAction } from './serializers';

describe('serializers', () => {
  it('should serialize and deserialize ActionPlayersReady', () => {
    const action: ActionPlayersReady = {
      moveIdx: 3,
      players: [4, 6, 2, 5],
      type: 'playersReady',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionWallReady', () => {
    const action: ActionWallReady = {
      deadWall: [4, 6, 4, 3, 2, 1, 6, 8, 4, 2, 1],
      moveIdx: 3,
      type: 'wallReady',
      wall: [
        8, 9, 5, 3, 2, 6, 46, 8, 2, 3, 7, 6, 72, 21, 46, 7, 2, 35, 7, 35, 7, 3, 46, 43, 21, 5, 23,
      ],
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionHandsReady', () => {
    const action: ActionHandsReady = {
      hands: {
        21: [46, 2, 7, 39, 27, 55, 68],
        22: [75, 2, 84, 2, 6, 95, 63, 4],
        33: [64, 2, 78, 4, 57, 75, 3, 45],
        34: [6, 32, 74, 2, 6, 37, 48, 26, 32],
      },
      moveIdx: 4,
      type: 'handsReady',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionTileTaken', () => {
    const action: ActionTileTaken = {
      moveIdx: 6,
      player: 15,
      tile: 73,
      type: 'tileTaken',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionReplacementTileTaken', () => {
    const action: ActionReplacementTileTaken = {
      moveIdx: 53,
      player: 24,
      replacementTile: 35,
      type: 'replacementTileTaken',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionTileDiscarded', () => {
    const action: ActionTileDiscarded = {
      moveIdx: 5,
      player: 14,
      riichi: false,
      tile: 63,
      type: 'tileDiscarded',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionMeldDeclared: chi', () => {
    const action: ActionMeldDeclared = {
      meld: {
        type: 'chi',
        tileIds: [3, 4, 5],
        takenFrom: 12,
        takenId: 4,
      },
      moveIdx: 5,
      player: 3,
      type: 'meldDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionMeldDeclared: pon', () => {
    const action: ActionMeldDeclared = {
      meld: {
        type: 'pon',
        tileIds: [5, 5, 5],
        takenFrom: 12,
        takenId: 5,
      },
      moveIdx: 5,
      player: 34,
      type: 'meldDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionMeldDeclared: daiminkan', () => {
    const action: ActionMeldDeclared = {
      meld: {
        type: 'daiminkan',
        tileIds: [5, 5, 5, 5],
        takenFrom: 12,
        takenId: 5,
      },
      moveIdx: 5,
      player: 33,
      type: 'meldDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionMeldDeclared: shominkan', () => {
    const action: ActionMeldDeclared = {
      meld: {
        type: 'shominkan',
        tileIds: [51, 52, 53, 54],
        takenFrom: 12,
        takenId: 54,
        upgradeTileId: 51,
      },
      moveIdx: 5,
      player: 36,
      type: 'meldDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionMeldDeclared: ankan', () => {
    const action: ActionMeldDeclared = {
      meld: {
        type: 'ankan',
        tileIds: [5, 5, 5, 5],
      },
      moveIdx: 5,
      player: 38,
      type: 'meldDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionRonDeclared', () => {
    const action: ActionRonDeclared = {
      moveIdx: 5,
      outcome: {
        type: 'ron',
        roundIndex: 3,
        honbaCount: 2,
        loserId: 1,
        riichi: [5, 2],
        wins: [
          {
            winnerId: 5,
            yaku: { sanshoku: 2, chun: 1 },
            han: 3,
            fu: 40,
            points: [{ from: 1, to: 5, amount: 5200 }],
          },
          {
            winnerId: 4,
            yaku: { sanshoku: 1, chun: 1, haku: 2 },
            han: 3,
            fu: 50,
            points: [{ from: 1, to: 4, amount: 6400 }],
          },
        ],
      },
      type: 'ronDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionTsumoDeclared', () => {
    const action: ActionTsumoDeclared = {
      moveIdx: 4,
      outcome: {
        type: 'tsumo',
        winnerId: 5,
        yaku: { sanshoku: 1, chun: 1, haku: 2 },
        roundIndex: 4,
        honbaCount: 3,
        han: 4,
        fu: 30,
        riichi: [1, 5],
        points: [{ from: 1, to: 4, amount: 7700 }],
      },
      type: 'tsumoDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionDrawDeclared', () => {
    const action: ActionDrawDeclared = {
      moveIdx: 0,
      outcome: {
        type: 'draw',
        tenpaiIds: [4, 3, 2],
        roundIndex: 3,
        honbaCount: 2,
        riichi: [2, 3],
        points: [
          { from: 1, to: 2, amount: 1000 },
          { from: 1, to: 3, amount: 1000 },
          { from: 1, to: 4, amount: 1000 },
        ],
      },
      type: 'drawDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ActionAbortDeclared', () => {
    const action: ActionAbortDeclared = {
      moveIdx: 0,
      outcome: {
        type: 'abortiveDraw',
        roundIndex: 4,
        honbaCount: 3,
        riichi: [3, 4, 2],
      },
      type: 'abortDeclared',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ReactionPass', () => {
    const action: ReactionPass = { type: 'pass' };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ReactionConfirm', () => {
    const action: ReactionConfirm = { type: 'confirm' };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ReactionDiscardTile', () => {
    const action: ReactionDiscardTile = { type: 'discardTile', player: 23, tile: 54, riichi: true };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ReactionDeclareMeld', () => {
    const action: ReactionDeclareMeld = {
      meld: {
        type: 'pon',
        tileIds: [5, 5, 5],
        takenFrom: 12,
        takenId: 5,
      },
      player: 0,
      type: 'declareMeld',
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ReactionDeclareRon', () => {
    const action: ReactionDeclareRon = {
      type: 'declareRon',
      players: [4, 6],
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ReactionDeclareTsumo', () => {
    const action: ReactionDeclareTsumo = {
      type: 'declareTsumo',
      player: 5,
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });

  it('should serialize and deserialize ReactionDeclareKyushukyuhai', () => {
    const action: ReactionDeclareKyushukyuhai = {
      type: 'declareKyushukyuhai',
      player: 3,
    };
    expect(deserializeAction(serializeAction(action))).toEqual(action);
  });
});
