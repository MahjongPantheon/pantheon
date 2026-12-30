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

import { WallGenerator } from '../../util/random';
import { calc, Tile, Yaku as YakuRRS } from 'riichi-rs-node';

import {
  toClosedPart,
  toClosedPartRRS,
  toDoraTypesRRS,
  toOpenPartRRS,
} from '../../util/tileIdConversions';
import { countAka, tileTypes } from '../../util/tiles';
import { Yaku } from '../../util/yaku';
import { CurrentState } from '../CurrentState';

function isKokushi(result: ReturnType<typeof calc>) {
  return !!(result.yaku[YakuRRS.Kokushimusou] || result.yaku[YakuRRS.Kokushimusou13Sides]);
}

export class RoundStateManager {
  protected onActionHandler?: (action: Action) => void;
  private readonly handAnalyses = new Map<string, ReturnType<typeof calc>['hairi']>();

  /** Structural analysis ignores score bonuses; retain a bounded set for repeated projections. */
  private analyzeHand(player: number, hand: number[]) {
    const closed = toClosedPartRRS(hand);
    const open = toOpenPartRRS(this.state.roundState.melds[player]);
    const key = JSON.stringify([
      player,
      this.state.currentRound,
      [...closed].sort((a, b) => a - b),
      open,
    ]);
    if (this.handAnalyses.has(key)) {
      const cached = this.handAnalyses.get(key);
      this.handAnalyses.delete(key);
      this.handAnalyses.set(key, cached);
      return cached;
    }
    let hairi: ReturnType<typeof calc>['hairi'];
    try {
      hairi = calc({
        closed_part: closed,
        open_part: open,
        options: {
          dora: [],
          first_take: false,
          bakaze:
            [Tile.East, Tile.South, Tile.West, Tile.North][
              Math.floor(this.state.currentRound / 4)
            ] ?? Tile.East,
          jikaze: [Tile.East, Tile.South, Tile.West, Tile.North][
            this.state.players.indexOf(player)
          ],
        },
        calc_hairi: true,
      }).hairi;
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'no yaku') throw error;
      // Completed shapes omit hairi; no-yaku shapes also reject scoring. Let
      // discard previews analyze the remaining hand after each legal discard.
    }
    this.handAnalyses.set(key, hairi);
    if (this.handAnalyses.size > 32)
      this.handAnalyses.delete(this.handAnalyses.keys().next().value!);
    return hairi;
  }

  /**
   * Base manager constructor
   *
   * note: state is public for easier testing. It's not intended
   * to access it directly.
   */
  constructor(
    public state: CurrentState,
    private readonly wallGenerator = new WallGenerator()
  ) {}

  /**
   * Callback to call upon any action made to the state
   * @param cb
   */
  public onAction(cb: (action: Action) => void) {
    if (this.onActionHandler) {
      console.error('Attempt on reassignment of onAction callback. This should not happen');
    }
    this.onActionHandler = cb;
  }

  public clearListener() {
    this.onActionHandler = undefined;
  }

  /**
   * Set up initial walls. Not to be called twice.
   * @param wallsMocked set to true if round state was mocked in tests
   */
  public setupWall(wallsMocked?: boolean) {
    // indicate players are ready
    this.onActionHandler?.({
      type: 'playersReady',
      moveIdx: this.state.roundState.currentMoveIdx++,
      players: this.state.players,
    });

    const { wall, dice } = this.wallGenerator.next();
    this.state.roundState.diceValue = dice[0] + dice[1];
    if (!wallsMocked) {
      // Tenhou draws from the high end; this engine draws from the front.
      this.state.roundState.wall = wall.reverse();

      // setup dead wall
      for (let i = 0; i < 14; i++) {
        this.state.roundState.deadWall.push(this.state.roundState.wall.pop()!);
      }
    }

    this.onActionHandler?.({
      type: 'wallReady',
      moveIdx: this.state.roundState.currentMoveIdx++,
      wall: this.state.roundState.wall,
      deadWall: this.state.roundState.deadWall,
    });
  }

  /**
   * Set up initial hands. Not to be called twice.
   * @param handsMocked set to true if round state was mocked in tests
   */
  public setupHands(handsMocked?: boolean) {
    if (!handsMocked) {
      this.state.roundState.hands[this.state.players[0]] = [];
      this.state.roundState.hands[this.state.players[1]] = [];
      this.state.roundState.hands[this.state.players[2]] = [];
      this.state.roundState.hands[this.state.players[3]] = [];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 4; j++) {
          this.state.roundState.hands[this.state.players[j]].push(
            this.state.roundState.wall[0],
            this.state.roundState.wall[1],
            this.state.roundState.wall[2],
            this.state.roundState.wall[3]
          );
          this.state.roundState.wall = this.state.roundState.wall.slice(4);
        }
      }
      for (let j = 0; j < 4; j++) {
        this.state.roundState.hands[this.state.players[j]].push(
          this.state.roundState.wall.shift()!
        );
      }
      // Dealer takes one more tile; dealer is always at index 0
      this.state.roundState.hands[this.state.players[0]].push(this.state.roundState.wall.shift()!);
    }

    this.onActionHandler?.({
      type: 'handsReady',
      moveIdx: this.state.roundState.currentMoveIdx++,
      hands: this.state.roundState.hands,
    });
  }

  /**
   * Method to call upon draw is declared. Ends round.
   */
  public drawDeclared() {
    const tenpaiIds: number[] = [];
    for (const id of this.state.players) {
      const result = calc({
        closed_part: toClosedPartRRS(this.state.roundState.hands[id]),
        open_part: toOpenPartRRS(this.state.roundState.melds[id]),
        options: {
          bakaze:
            [Tile.East, Tile.South, Tile.West, Tile.North][
              Math.floor(this.state.currentRound / 4)
            ] ?? Tile.East,
          jikaze: { 0: Tile.East, 1: Tile.South, 2: Tile.West, 3: Tile.North }[
            this.state.players.indexOf(id)
          ]!,
          riichi: this.state.roundState.riichi[id] !== undefined,
        },
        calc_hairi: true,
      });

      if (result.hairi!.now === 0) {
        tenpaiIds.push(id);
      }
    }

    const points: Array<{
      from: number;
      to: number;
      amount: number;
    }> = [];

    if (tenpaiIds.length === 1) {
      for (const id of this.state.players) {
        if (id !== tenpaiIds[0]) {
          points.push({ from: id, to: tenpaiIds[0], amount: 1000 });
        }
      }
    } else if (tenpaiIds.length === 2) {
      const noten = this.state.players.filter((id) => !tenpaiIds.includes(id));
      points.push({ from: noten[0], to: tenpaiIds[0], amount: 1500 });
      points.push({ from: noten[1], to: tenpaiIds[1], amount: 1500 });
    } else if (tenpaiIds.length === 3) {
      const noten = this.state.players.filter((id) => !tenpaiIds.includes(id))[0];
      for (const id of this.state.players) {
        if (id !== noten) {
          points.push({ from: noten, to: id, amount: 1000 });
        }
      }
    }

    this.onActionHandler?.({
      type: 'drawDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      outcome: {
        type: 'draw',
        tenpaiIds,
        riichi: Object.keys(this.state.roundState.riichi).reduce(
          (acc, id) =>
            this.state.roundState.riichi[parseInt(id, 10)] ? [...acc, parseInt(id, 10)] : acc,
          [] as number[]
        ),
        roundIndex: this.state.currentRound,
        honbaCount: this.state.honbaCount,
        points,
      },
    });
  }

  /**
   * Method to be called when next tile from wall is about to be taken.
   * All conditions are expected to be checked externally.
   *
   * If no tiles left in the wall, automatically calls declareDraw()
   */
  public takeNextTile() {
    delete this.state.roundState.pendingRiichi;
    this.state.roundState.currentMovePlayerIndex =
      (this.state.roundState.currentMovePlayerIndex + 1) % 4;
    if (this.state.roundState.wall.length === 0) {
      this.drawDeclared();
      return;
    }
    this.state.roundState.tileToRob = undefined; // clear last rob tile if any
    this.clearTemporaryFuriten();
    const tile = this.state.roundState.wall.shift()!;
    this.state.roundState.hands[
      this.state.players[this.state.roundState.currentMovePlayerIndex]
    ].push(tile);

    this.onActionHandler?.({
      type: 'tileTaken',
      moveIdx: this.state.roundState.currentMoveIdx++,
      player: this.state.players[this.state.roundState.currentMovePlayerIndex],
      tile,
    });
  }

  /**
   * Method to be called when replacement tile from dead wall is about to be taken.
   * Dead wall is updated automatically.
   * All conditions are expected to be checked externally.
   */
  public takeReplacementTile() {
    this.clearTemporaryFuriten();
    // The accepted open kan's own indicator stays hidden through its first
    // replacement draw when delayed reveal is configured.
    this.state.roundState.pendingKanDora =
      this.state.roundState.pendingKanDraw === 'delayed' ? 1 : 0;
    delete this.state.roundState.pendingKanDraw;
    const replacementTile = this.state.roundState.deadWall.shift()!;
    const tile = this.state.roundState.wall.pop()!;
    this.state.roundState.deadWall.push(tile);
    this.state.roundState.hands[
      this.state.players[this.state.roundState.currentMovePlayerIndex]
    ].push(replacementTile);

    this.onActionHandler?.({
      type: 'replacementTileTaken',
      moveIdx: this.state.roundState.currentMoveIdx++,
      player: this.state.players[this.state.roundState.currentMovePlayerIndex],
      replacementTile,
    });
  }

  private clearTemporaryFuriten() {
    const player = this.getCurrentPlayer();
    if (this.state.roundState.riichi[player] === undefined && this.state.roundState.passedRon)
      delete this.state.roundState.passedRon[player];
  }

  public passRon(player: number) {
    (this.state.roundState.passedRon ??= {})[player] = true;
  }

  /** A winning shape without a legal Ron has no Ron decision to pass later. */
  public processDiscardForRon(player: number, tile: number) {
    if (player === this.getCurrentPlayer()) return false;
    if (this.checkCanDeclareRon(player)) return true;
    if (this.winningWaits(player).includes(tileTypes[tile as keyof typeof tileTypes] as Tile))
      this.passRon(player);
    return false;
  }

  /**
   * Method to be called when tile is discarded by current player.
   * @param tile ID of tile to discard
   * @param riichi If riichi is declared on this discard
   */
  public discardTile(tile: number, riichi?: boolean) {
    delete this.state.roundState.pendingKanDora;
    this.state.roundState.rinshan = false; // nullify rinshan indicator in case of any discard
    this.state.roundState.hands[this.state.players[this.state.roundState.currentMovePlayerIndex]] =
      this.state.roundState.hands[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ].filter((t) => t !== tile);
    if (
      !this.state.roundState.discards[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ]
    ) {
      this.state.roundState.discards[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ] = [];
    }
    this.state.roundState.discards[
      this.state.players[this.state.roundState.currentMovePlayerIndex]
    ].push(tile);

    if (riichi) {
      this.state.roundState.pendingRiichi = this.getCurrentPlayer();
      this.state.roundState.riichi[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ] =
        this.state.roundState.discards[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ].length;

      this.state.roundState.doubleRiichi[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ] =
        Object.values(this.state.roundState.melds).every((sets) => sets.length === 0) &&
        this.state.roundState.discards[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ].length === 1;
    }

    this.onActionHandler?.({
      type: 'tileDiscarded',
      moveIdx: this.state.roundState.currentMoveIdx++,
      player: this.state.players[this.state.roundState.currentMovePlayerIndex],
      riichi,
      tile,
    });
  }

  /**
   * Method to be called when a player declares chi. The current player index
   * is updated to match that player.
   *
   * @param player Who calls chi
   * @param tiles Tile IDs in player hand to call chi with
   */
  public declareChi(player: number, tiles: number[]) {
    delete this.state.roundState.pendingRiichi;
    const claimedTile =
      this.state.roundState.discards[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ].pop()!;
    const meld: MeldChi = {
      type: 'chi',
      takenId: claimedTile,
      takenFrom: this.state.players[this.state.roundState.currentMovePlayerIndex],
      tileIds: tiles.concat([claimedTile]),
    };
    if (!this.state.roundState.melds[player]) {
      this.state.roundState.melds[player] = [];
    }
    this.state.roundState.melds[player].push(meld);
    this.state.roundState.hands[player] = this.state.roundState.hands[player].filter(
      (t) => !meld.tileIds.includes(t)
    );
    this.state.roundState.currentMovePlayerIndex = this.state.players.indexOf(player);
    for (const id in this.state.roundState.riichi) {
      this.state.roundState.ippatsuBroken[id] = true;
    }

    this.onActionHandler?.({
      type: 'meldDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      player,
      meld,
    });
  }

  /**
   * Method to be called when a player declares pon. The current player index
   * is updated to match that player.
   *
   * @param player Who calls pon
   * @param tiles Tile IDs in player hand to call pon with
   */
  public declarePon(player: number, tiles: number[]) {
    delete this.state.roundState.pendingRiichi;
    const claimedTile =
      this.state.roundState.discards[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ].pop()!;
    const meld: MeldPon = {
      type: 'pon',
      takenId: claimedTile,
      takenFrom: this.state.players[this.state.roundState.currentMovePlayerIndex],
      tileIds: tiles.concat([claimedTile]),
    };
    if (!this.state.roundState.melds[player]) {
      this.state.roundState.melds[player] = [];
    }
    this.processPaoIfRequired(player, tileTypes[claimedTile as keyof typeof tileTypes]);
    this.state.roundState.melds[player].push(meld);
    this.state.roundState.hands[player] = this.state.roundState.hands[player].filter(
      (t) => !meld.tileIds.includes(t)
    );
    this.state.roundState.currentMovePlayerIndex = this.state.players.indexOf(player);
    for (const id in this.state.roundState.riichi) {
      this.state.roundState.ippatsuBroken[id] = true;
    }

    this.onActionHandler?.({
      type: 'meldDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      player,
      meld,
    });
  }

  /**
   * Method to be called when a player declares daiminkan. The current player index
   * is updated to match that player.
   *
   * @param player Who calls kan
   * @param tiles Tile IDs in player hand to call kan with
   */
  public declareDaiminkan(player: number, tiles: number[]) {
    delete this.state.roundState.pendingRiichi;
    const claimedTile =
      this.state.roundState.discards[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ].pop()!;
    const meld: MeldDaiminkan = {
      type: 'daiminkan',
      takenId: claimedTile,
      takenFrom: this.state.players[this.state.roundState.currentMovePlayerIndex],
      tileIds: tiles.concat([claimedTile]),
    };
    if (!this.state.roundState.melds[player]) {
      this.state.roundState.melds[player] = [];
    }
    this.processPaoIfRequired(player, tileTypes[claimedTile as keyof typeof tileTypes]);
    this.state.roundState.melds[player].push(meld);
    this.state.roundState.hands[player] = this.state.roundState.hands[player].filter(
      (t) => !meld.tileIds.includes(t)
    );
    this.state.roundState.currentMovePlayerIndex = this.state.players.indexOf(player);
    for (const id in this.state.roundState.riichi) {
      this.state.roundState.ippatsuBroken[id] = true;
    }
    this.prepareKan(true);
    this.state.roundState.rinshan = true;

    this.onActionHandler?.({
      type: 'meldDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      player,
      meld,
    });
  }

  /**
   * Method to be called when current player declares ankan.
   *
   * @param tiles Tile IDs in player hand to declare ankan with
   */
  public declareAnkan(tiles: number[]) {
    const meld: MeldAnkan = {
      type: 'ankan',
      tileIds: tiles,
    };
    if (
      !this.state.roundState.melds[this.state.players[this.state.roundState.currentMovePlayerIndex]]
    ) {
      this.state.roundState.melds[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ] = [];
    }
    this.state.roundState.melds[
      this.state.players[this.state.roundState.currentMovePlayerIndex]
    ].push(meld);
    this.state.roundState.hands[this.state.players[this.state.roundState.currentMovePlayerIndex]] =
      this.state.roundState.hands[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ].filter((t) => !meld.tileIds.includes(t));
    for (const id in this.state.roundState.riichi) {
      this.state.roundState.ippatsuBroken[id] = true;
    }
    this.prepareKan(false);
    this.state.roundState.rinshan = true;
    this.state.roundState.tileToRob = tiles[0];

    this.onActionHandler?.({
      type: 'meldDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      player: this.state.players[this.state.roundState.currentMovePlayerIndex],
      meld,
    });
  }

  /**
   * Method to be called when current player declares ankan.
   *
   * @param tile Tile ID used to upgrade existing pon
   */
  public declareShominkan(tile: number) {
    const meldToUpgrade = (
      this.state.roundState.melds[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ] ?? []
    ).findIndex(
      (m) =>
        m.type === 'pon' &&
        tileTypes[m.tileIds[0] as keyof typeof tileTypes] ===
          tileTypes[tile as keyof typeof tileTypes]
    );

    if (meldToUpgrade === -1) {
      throw new Error('Meld to upgrade was not found');
    }

    const meld: MeldShominkan = {
      ...(this.state.roundState.melds[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ][meldToUpgrade] as MeldPon),
      type: 'shominkan',
      tileIds:
        this.state.roundState.melds[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ][meldToUpgrade].tileIds.concat(tile),
      upgradeTileId: tile,
    };

    this.state.roundState.tileToRob = tile;
    this.state.roundState.melds[this.state.players[this.state.roundState.currentMovePlayerIndex]][
      meldToUpgrade
    ] = meld;
    this.state.roundState.hands[this.state.players[this.state.roundState.currentMovePlayerIndex]] =
      this.state.roundState.hands[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ].filter((t) => t !== tile);
    this.prepareKan(true);
    this.state.roundState.rinshan = true;

    this.onActionHandler?.({
      type: 'meldDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      player: this.state.players[this.state.roundState.currentMovePlayerIndex],
      meld,
    });

    // break ippatsu only if chankan ron was not declared on upgraded kan
    // this can happen during onAction handler
    for (const id in this.state.roundState.riichi) {
      this.state.roundState.ippatsuBroken[id] = true;
    }
  }

  /**
   * Declare ron by one or several players
   *
   * @param players player IDs
   * @param chankan if ron was made on chankan
   */
  public declareRon(players: number[], chankan?: boolean, checkForAnkanKokushi?: boolean) {
    const winItems: RonItem[] = [];

    const loser = this.state.roundState.currentMovePlayerIndex;
    const ordered = [...players].sort(
      (a, b) =>
        ((this.state.players.indexOf(a) - loser + 4) % 4) -
        ((this.state.players.indexOf(b) - loser + 4) % 4)
    );
    for (const player of this.state.ruleset.atamahane ? ordered.slice(0, 1) : ordered) {
      const hand = toClosedPartRRS(this.state.roundState.hands[player]);
      const melds = toOpenPartRRS(this.state.roundState.melds[player]);
      const winningTile = chankan
        ? this.state.roundState.tileToRob
        : this.state.roundState.discards[
            this.state.players[this.state.roundState.currentMovePlayerIndex]
          ]?.at(-1);

      const isRiichi = this.state.roundState.riichi[player] !== undefined;
      const isDaburuRiichi = this.state.roundState.doubleRiichi[player];
      const isIppatsu =
        isRiichi &&
        (this.state.roundState.discards[player] ?? []).length ===
          this.state.roundState.riichi[player] &&
        !this.state.roundState.ippatsuBroken[player];

      const result = calc({
        closed_part: hand,
        open_part: melds,
        options: {
          dora: this.getIndicators(isRiichi),
          first_take:
            Object.values(this.state.roundState.melds).every((sets) => sets.length === 0) &&
            (this.state.roundState.discards[player] ?? []).length === 0,
          riichi: isRiichi,
          ippatsu: isIppatsu,
          double_riichi: !!isDaburuRiichi,
          last_tile: this.state.roundState.wall.length === 0,
          bakaze:
            [Tile.East, Tile.South, Tile.West, Tile.North][
              Math.floor(this.state.currentRound / 4)
            ] ?? Tile.East,
          jikaze: { 0: Tile.East, 1: Tile.South, 2: Tile.West, 3: Tile.North }[
            this.state.players.indexOf(player)
          ]!,
          tile_discarded_by_someone:
            winningTile === undefined
              ? -1
              : ((tileTypes[winningTile as keyof typeof tileTypes] + 1) as Tile),
          after_kan: !!chankan,
          aka_count: this.state.ruleset.akadora
            ? countAka(
                [
                  ...this.state.roundState.hands[player],
                  ...(winningTile === undefined ? [] : [winningTile]),
                ],
                this.state.roundState.melds[player]
              )
            : 0,
          allow_aka: this.state.ruleset.akadora,
          allow_kuitan: this.state.ruleset.kuitan,
          with_kiriage: this.state.ruleset.kiriageMangan,
          allow_kazoe_yakuman: this.state.ruleset.kazoeYakuman,
          allow_double_yakuman: true,
        },
      });

      if (!result.is_agari) {
        throw new Error('Ron declared but hand is not tenpai');
      }

      if (checkForAnkanKokushi && !isKokushi(result)) {
        throw new Error('Ron can not be declared for ankan without kokushimusou yaku');
      }

      let paoPlayer = undefined;
      for (const paoId in this.state.roundState.pao) {
        if (this.state.roundState.pao[paoId]) {
          paoPlayer = parseInt(paoId, 10);
        }
      }

      const points = [];
      if (
        paoPlayer !== undefined &&
        (result.yaku[YakuRRS.Daisangen] || result.yaku[YakuRRS.Daisuushi])
      ) {
        if (this.state.players[this.state.roundState.currentMovePlayerIndex] === paoPlayer) {
          points.push({
            from: this.state.players[this.state.roundState.currentMovePlayerIndex],
            to: player,
            amount: result.ten,
          });
        } else {
          points.push({
            from: this.state.players[this.state.roundState.currentMovePlayerIndex],
            to: player,
            amount: result.ten / 2,
          });
          points.push({
            from: paoPlayer,
            to: player,
            amount: result.ten / 2,
          });
        }
      } else {
        points.push({
          from: this.state.players[this.state.roundState.currentMovePlayerIndex],
          to: player,
          amount: result.ten,
        });
      }

      winItems.push({
        winnerId: player,
        yaku: this.winningYaku(result, player, winningTile),
        han: result.han,
        fu: result.fu,
        points,
      });
    }

    const discarder = this.state.players[loser];
    if (!chankan && this.state.roundState.pendingRiichi === discarder) {
      // Ron on the declaration discard prevents acceptance of this riichi bet.
      // Track its response window explicitly: calls remove tiles from rivers,
      // so the current discard count cannot identify an unaccepted declaration.
      delete this.state.roundState.riichi[discarder];
      delete this.state.roundState.doubleRiichi[discarder];
      delete this.state.roundState.ippatsuBroken[discarder];
      delete this.state.roundState.pendingRiichi;
    }

    this.onActionHandler?.({
      type: 'ronDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      outcome: {
        type: 'ron',
        loserId: this.state.players[this.state.roundState.currentMovePlayerIndex],
        riichi: Object.keys(this.state.roundState.riichi).reduce(
          (acc, id) =>
            this.state.roundState.riichi[parseInt(id, 10)] ? [...acc, parseInt(id, 10)] : acc,
          [] as number[]
        ),
        wins: winItems,
        roundIndex: this.state.currentRound,
        honbaCount: this.state.honbaCount,
      },
    });
  }

  /**
   * Declare tsumo by current player.
   */
  public declareTsumo() {
    const hand = toClosedPartRRS(
      this.state.roundState.hands[this.state.players[this.state.roundState.currentMovePlayerIndex]]
    );
    const melds = toOpenPartRRS(
      this.state.roundState.melds[this.state.players[this.state.roundState.currentMovePlayerIndex]]
    );

    const isRiichi =
      this.state.roundState.riichi[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ] !== undefined;
    const isDaburuRiichi =
      this.state.roundState.doubleRiichi[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ];
    const isIppatsu =
      isRiichi &&
      (
        this.state.roundState.discards[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ] ?? []
      ).length ===
        this.state.roundState.riichi[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ] &&
      !this.state.roundState.ippatsuBroken[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ];

    const result = calc({
      closed_part: hand,
      open_part: melds,
      options: {
        dora: this.getIndicators(isRiichi),
        first_take:
          Object.values(this.state.roundState.melds).every((sets) => sets.length === 0) &&
          (
            this.state.roundState.discards[
              this.state.players[this.state.roundState.currentMovePlayerIndex]
            ] ?? []
          ).length === 0,
        riichi: isRiichi,
        ippatsu: isIppatsu,
        double_riichi: !!isDaburuRiichi,
        last_tile: this.state.roundState.wall.length === 0,
        bakaze:
          [Tile.East, Tile.South, Tile.West, Tile.North][Math.floor(this.state.currentRound / 4)] ??
          Tile.East,
        jikaze: { 0: Tile.East, 1: Tile.South, 2: Tile.West, 3: Tile.North }[
          this.state.players.indexOf(
            this.state.players[this.state.roundState.currentMovePlayerIndex]
          )
        ]!,
        tile_discarded_by_someone: -1,
        after_kan: !!this.state.roundState.rinshan,
        aka_count: this.state.ruleset.akadora
          ? countAka(
              this.state.roundState.hands[
                this.state.players[this.state.roundState.currentMovePlayerIndex]
              ],
              this.state.roundState.melds[
                this.state.players[this.state.roundState.currentMovePlayerIndex]
              ]
            )
          : 0,
        allow_aka: this.state.ruleset.akadora,
        allow_kuitan: this.state.ruleset.kuitan,
        with_kiriage: this.state.ruleset.kiriageMangan,
        allow_kazoe_yakuman: this.state.ruleset.kazoeYakuman,
        allow_double_yakuman: true,
      },
    });

    if (!result.is_agari) {
      throw new Error('Tsumo declared but hand is not tenpai');
    }

    let paoPlayer = undefined;
    for (const player in this.state.roundState.pao) {
      if (this.state.roundState.pao[player]) {
        paoPlayer = parseInt(player, 10);
      }
    }

    const points = [];
    if (
      paoPlayer !== undefined &&
      (result.yaku[YakuRRS.Daisangen] || result.yaku[YakuRRS.Daisuushi])
    ) {
      points.push({
        from: paoPlayer,
        to: this.state.players[this.state.roundState.currentMovePlayerIndex],
        amount: result.ten,
      });
    } else {
      if (this.state.roundState.currentMovePlayerIndex === 0) {
        // dealer wins
        for (let i = 1; i < 4; i++) {
          points.push({
            from: this.state.players[i],
            to: this.state.players[this.state.roundState.currentMovePlayerIndex],
            amount: result.ten / 3,
          });
        }
      } else {
        points.push({
          from: this.state.players[0],
          to: this.state.players[this.state.roundState.currentMovePlayerIndex],
          amount: result.outgoing_ten?.[0] ?? 0,
        });
        for (let i = 1; i < 4; i++) {
          if (this.state.roundState.currentMovePlayerIndex === i) {
            continue;
          }
          points.push({
            from: this.state.players[i],
            to: this.state.players[this.state.roundState.currentMovePlayerIndex],
            amount: result.outgoing_ten?.[1] ?? 0,
          });
        }
      }
    }

    this.onActionHandler?.({
      type: 'tsumoDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      outcome: {
        type: 'tsumo',
        winnerId: this.state.players[this.state.roundState.currentMovePlayerIndex],
        riichi: Object.keys(this.state.roundState.riichi).reduce(
          (acc, id) =>
            this.state.roundState.riichi[parseInt(id, 10)] ? [...acc, parseInt(id, 10)] : acc,
          [] as number[]
        ),
        roundIndex: this.state.currentRound,
        honbaCount: this.state.honbaCount,
        yaku: this.winningYaku(
          result,
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ),
        han: result.han,
        fu: result.fu,
        points,
      },
    });
  }

  /**
   * Declare abortive draw on appropriate situation.
   * All conditions are to be checked externally.
   */
  public declareAbortiveDraw(player?: number) {
    this.onActionHandler?.({
      type: 'abortDeclared',
      moveIdx: this.state.roundState.currentMoveIdx++,
      outcome: {
        type: 'abortiveDraw',
        riichi: Object.keys(this.state.roundState.riichi).reduce(
          (acc, id) =>
            this.state.roundState.riichi[parseInt(id, 10)] ? [...acc, parseInt(id, 10)] : acc,
          [] as number[]
        ),
        roundIndex: this.state.currentRound,
        player,
        honbaCount: this.state.honbaCount,
      },
    });
  }

  // Getters to check current state

  public getDiceValue() {
    return this.state.roundState.diceValue;
  }

  /**
   * Check if particular player can declare chi now.
   * Returns possible options if so and false otherwise
   *
   * @param player
   */
  public checkCanDeclareChi(player: number) {
    const round = this.state.roundState;
    if (round.wall.length === 0) return false;
    const seat = this.state.players.indexOf(player);
    if ((4 + seat - round.currentMovePlayerIndex) % 4 !== 1 || round.riichi[player] !== undefined)
      return false;
    const discarded = round.discards[this.getCurrentPlayer()]?.at(-1);
    if (discarded === undefined) return false;
    const type = Math.floor(discarded / 4);
    if (type >= 27) return false;
    const hand = round.hands[player];
    const copies = (wanted: number) => {
      const ids = hand.filter((id) => Math.floor(id / 4) === wanted).sort((a, b) => a - b);
      const normal = ids.find((id) => !this.state.ruleset.akadora || ![19, 55, 91].includes(id));
      const red = this.state.ruleset.akadora
        ? ids.find((id) => [19, 55, 91].includes(id))
        : undefined;
      return [normal, red].filter((id): id is number => id !== undefined);
    };
    const variants: number[][] = [];
    const suitStart = Math.floor(type / 9) * 9;
    for (
      let start = Math.max(suitStart, type - 2);
      start <= Math.min(type, suitStart + 6);
      start++
    ) {
      const own = [start, start + 1, start + 2].filter((value) => value !== type);
      for (const first of copies(own[0]))
        for (const second of copies(own[1])) variants.push([first, second]);
    }
    return variants.length ? variants : false;
  }

  /**
   * Check if particular player can declare pon now.
   * Returns possible options if so and false otherwise.
   *
   * @param player
   */
  public checkCanDeclarePon(player: number) {
    if (this.state.roundState.wall.length === 0) return false;
    if (player === this.getCurrentPlayer() || this.state.roundState.riichi[player] !== undefined)
      return false;
    const currentTileType =
      tileTypes[
        this.state.roundState.discards[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ].at(-1)! as keyof typeof tileTypes
      ];
    const hand = this.state.roundState.hands[player];
    const handTileTypes = toClosedPart(hand);
    const tilesLength = handTileTypes.filter((t) => t === currentTileType).length;

    if (tilesLength < 2) {
      // no pair in hand
      return false;
    }

    if (
      this.state.ruleset.akadora &&
      tilesLength === 3 &&
      [4, 13, 22].includes(currentTileType) &&
      hand.includes(currentTileType * 4 + 3)
    ) {
      // pon of 5 taken with akadora in hand, add akadora options
      let akaIndex = 0;
      let otherTiles: number[] = [];

      if (currentTileType === 4) {
        akaIndex = hand.indexOf(19);
        otherTiles = [hand.indexOf(16), hand.indexOf(17), hand.indexOf(18)].filter((i) => i !== -1);
      } else if (currentTileType === 13) {
        akaIndex = hand.indexOf(55);
        otherTiles = [hand.indexOf(52), hand.indexOf(53), hand.indexOf(54)].filter((i) => i !== -1);
      } else if (currentTileType === 22) {
        akaIndex = hand.indexOf(91);
        otherTiles = [hand.indexOf(88), hand.indexOf(89), hand.indexOf(90)].filter((i) => i !== -1);
      }
      return [
        [hand[akaIndex], hand[otherTiles[0]]],
        [hand[otherTiles[0]], hand[otherTiles[1]]],
      ];
    }

    if (tilesLength >= 2) {
      return [
        [
          hand[handTileTypes.indexOf(currentTileType)],
          hand[handTileTypes.lastIndexOf(currentTileType)],
        ],
      ];
    }
  }

  /**
   * Check if current player can declare ankan or several of them.
   * Returns possible options if so and false otherwise.
   */
  public checkCanDeclareAnkan() {
    if (this.getKanStatus() === 'forbidden') {
      return false;
    }

    const hand =
      this.state.roundState.hands[this.state.players[this.state.roundState.currentMovePlayerIndex]];
    const handTileTypes = toClosedPart(hand);
    const counter = handTileTypes.reduce(
      (acc, value) => {
        if (!acc[value]) {
          acc[value] = 0;
        }
        acc[value]++;
        return acc;
      },
      {} as Record<number, number>
    );

    const possibleAnkan = [];
    for (const type in counter) {
      if (counter[parseInt(type, 10)] === 4) {
        possibleAnkan.push(
          handTileTypes.reduce((acc, t, index) => {
            if (t === parseInt(type, 10)) {
              acc.push(hand[index]);
            }
            return acc;
          }, [] as number[])
        );
      }
    }

    return possibleAnkan;
  }

  /**
   * Check if particular player can declare daiminkan.
   * There are no options in this case, so method returns only true/false
   *
   * @param player
   */
  public checkCanDeclareDaiminkan(player: number) {
    if (player === this.getCurrentPlayer() || this.state.roundState.riichi[player] !== undefined)
      return false;
    if (this.getKanStatus() === 'forbidden') {
      return false;
    }

    const currentTileType =
      tileTypes[
        this.state.roundState.discards[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ].at(-1)! as keyof typeof tileTypes
      ];
    const hand = this.state.roundState.hands[player];
    return toClosedPart(hand).filter((t) => t === currentTileType).length === 3;
  }

  /**
   * Check if current player can declare shominkan or several of them.
   * Returns available options in form of [[...pon tile ids...], tileIdToUpgrade] or false otherwise
   */
  public checkCanDeclareShominkan(): boolean | Array<[number[], number]> {
    if (this.getKanStatus() === 'forbidden') {
      return false;
    }

    const hand =
      this.state.roundState.hands[this.state.players[this.state.roundState.currentMovePlayerIndex]];
    const handTileTypes = toClosedPart(hand);
    const availableToUpgrade = (
      this.state.roundState.melds[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ] ?? []
    ).filter(
      (m) =>
        m.type === 'pon' &&
        handTileTypes.includes(tileTypes[m.tileIds[0] as keyof typeof tileTypes])
    );

    if (availableToUpgrade.length === 0) {
      return false;
    }

    return availableToUpgrade.map((m) => {
      return [
        m.tileIds,
        hand[handTileTypes.indexOf(tileTypes[m.tileIds[0] as keyof typeof tileTypes])],
      ];
    });
  }

  /**
   * Check if server can declare abortive draw after move is completed
   * Returns abortion reason.
   * Kyuushukyuuhai is handled separately
   */
  public checkCanDeclareAbortiveDraw() {
    if (Object.keys(this.state.roundState.riichi).length === 4) {
      return '4 riichi';
    }

    if (
      Object.values(this.state.roundState.discards).length === 4 &&
      Object.values(this.state.roundState.discards).every(
        (discard) =>
          discard.length === 1 &&
          [27, 28, 29, 30].includes(tileTypes[discard[0] as keyof typeof tileTypes])
      )
    ) {
      const types = Object.values(this.state.roundState.discards).map(
        (d) => tileTypes[d[0] as keyof typeof tileTypes]
      );
      if (types[0] === types[1] && types[1] === types[2] && types[2] === types[3]) {
        return '4 winds';
      }
    }

    if (this.getKanStatus() === 'draw') {
      return '4 kans';
    }
  }

  /**
   * Check if current player can declare abortive draw on 9 uniques
   */
  public checkPlayerCanDeclareKyuushukyuuhai() {
    if (
      (
        this.state.roundState.discards[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ] ?? []
      ).length > 0 ||
      Object.values(this.state.roundState.melds).some((m) => m.length > 0)
    ) {
      return false;
    }

    const hand =
      this.state.roundState.hands[this.state.players[this.state.roundState.currentMovePlayerIndex]];
    const handTileTypes = toClosedPart(hand);

    const uniqueCounts = handTileTypes.reduce(
      (acc, type) => {
        if ([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33].includes(type)) {
          if (!acc[type]) {
            acc[type] = 0;
          }
          acc[type]++;
        }
        return acc;
      },
      {} as Record<number, number>
    );

    return Object.keys(uniqueCounts).length >= 9;
  }

  /**
   * Check if current player can declare riichi on this move.
   * Returns map of {possible discard => array of tiles to wait on} if so, false otherwise.
   */
  public checkCanDeclareRiichi() {
    const player = this.getCurrentPlayer();
    if (
      this.state.roundState.riichi[player] !== undefined ||
      (this.state.ruleset.tobi && this.state.scores[player] < 1000)
    )
      return false;
    if (
      (
        this.state.roundState.melds[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ] ?? []
      ).some((meld) => meld.type !== 'ankan')
    ) {
      return false;
    }

    if (this.state.roundState.wall.length < 4) {
      return false;
    }

    const hairi = this.analyzeHand(player, this.state.roundState.hands[player]);
    if (hairi?.now === 0) {
      const tmp: Record<number, number[]> = {};
      for (const [i, w] of hairi.waits_after_discard) {
        tmp[i] = w;
      }

      // can declare riichi, need to identify tile IDs from returned types
      // We don't identify tiles ids for waits, but just for discards
      const waits: Record<number, number[]> = {};
      for (const i of this.state.roundState.hands[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ]) {
        if (tmp[tileTypes[i as keyof typeof tileTypes]]) {
          waits[i] = [...tmp[tileTypes[i as keyof typeof tileTypes]]];
        }
      }

      return waits;
    }
    return false;
  }

  /** Structural waits and ordinary Ron values for an existing concealed hand. */
  public getHandWaits(
    player: number,
    hand = this.state.roundState.hands[player] ?? []
  ): TileWait[] {
    const structural = this.analyzeHand(player, hand);
    return structural?.now === 0 ? this.scoreHandWaits(player, hand, structural.wait) : [];
  }

  private scoreHandWaits(player: number, hand: number[], waits: number[]): TileWait[] {
    const round = this.state.roundState;
    const melds = round.melds[player] ?? [];
    const open = toOpenPartRRS(melds);
    const aka = this.state.ruleset.akadora ? countAka(hand, melds) : 0;
    const options = {
      dora: round.deadWall.length ? this.getIndicators(false) : [],
      riichi: round.riichi[player] !== undefined,
      double_riichi: !!round.doubleRiichi[player],
      bakaze:
        [Tile.East, Tile.South, Tile.West, Tile.North][Math.floor(this.state.currentRound / 4)] ??
        Tile.East,
      jikaze: [Tile.East, Tile.South, Tile.West, Tile.North][this.state.players.indexOf(player)],
      allow_aka: this.state.ruleset.akadora,
      allow_kuitan: this.state.ruleset.kuitan,
      with_kiriage: this.state.ruleset.kiriageMangan,
      allow_kazoe_yakuman: this.state.ruleset.kazoeYakuman,
      allow_double_yakuman: true,
      first_take: false,
      ippatsu: false,
      after_kan: false,
      last_tile: false,
    };
    const closed = toClosedPartRRS(hand);
    return waits
      .map((tileType) => {
        try {
          const score = calc({
            closed_part: closed,
            open_part: open,
            options: {
              ...options,
              aka_count: aka,
              tile_discarded_by_someone: (tileType + 1) as Tile,
            },
          });
          return {
            tileType,
            han: score.is_agari ? score.han : 0,
            ...(score.yakuman ? { yakuman: score.yakuman } : {}),
          };
        } catch {
          // A structural winning shape can be rejected by scoring when it has no yaku.
          return { tileType, han: 0 };
        }
      })
      .sort((a, b) => a.tileType - b.tileType);
  }

  /** Preview structural waits after each legal discard, without assuming a future bonus. */
  public getDiscardWaits(player: number, legal: number[]): DiscardWaits {
    const round = this.state.roundState;
    const hand = round.hands[player] ?? [];
    const melds = round.melds[player] ?? [];
    if (!legal.length || !hand.length) return {};
    const structural = this.analyzeHand(player, hand);
    if (structural && structural.now > 0) return {};
    const byType = structural?.now === 0 ? new Map(structural.waits_after_discard) : undefined;
    const previews: DiscardWaits = {};
    const cache = new Map<string, TileWait[]>();
    for (const discard of legal) {
      if (!hand.includes(discard)) continue;
      const winningTiles = byType?.get(Math.floor(discard / 4) as Tile);
      if (byType && !winningTiles?.length) continue;
      const remaining = hand.filter((tile) => tile !== discard);
      const aka = this.state.ruleset.akadora ? countAka(remaining, melds) : 0;
      const key = `${Math.floor(discard / 4)}:${aka}`;
      let waits = cache.get(key);
      if (!waits) {
        // Completed hands can omit discard variants; retain the thirteen-tile analysis then.
        waits = winningTiles
          ? this.scoreHandWaits(player, remaining, winningTiles)
          : this.getHandWaits(player, remaining);
        cache.set(key, waits);
      }
      if (waits.length) previews[discard] = waits;
    }
    return previews;
  }

  /**
   * Check if particular player can declare ron on discard or on chankan
   *
   * @param player
   * @param chankan
   * @param checkForAnkanKokushi restrict concealed-kan robbery to Kokushi Musou
   */
  public checkCanDeclareRon(player: number, chankan?: boolean, checkForAnkanKokushi = false) {
    const hand = toClosedPartRRS(this.state.roundState.hands[player]);
    const melds = toOpenPartRRS(this.state.roundState.melds[player]);

    const isRiichi = this.state.roundState.riichi[player] !== undefined;
    const isDaburuRiichi = this.state.roundState.doubleRiichi[player];
    const isIppatsu =
      isRiichi &&
      (this.state.roundState.discards[player] ?? []).length ===
        this.state.roundState.riichi[player] &&
      !this.state.roundState.ippatsuBroken[player];

    let is_agari = false;
    try {
      const result = calc({
        closed_part: hand,
        open_part: melds,
        options: {
          dora: [],
          first_take:
            Object.values(this.state.roundState.melds).every((sets) => sets.length === 0) &&
            (this.state.roundState.discards[player] ?? []).length === 0,
          riichi: isRiichi,
          ippatsu: isIppatsu,
          double_riichi: !!isDaburuRiichi,
          last_tile: this.state.roundState.wall.length === 0,
          bakaze:
            [Tile.East, Tile.South, Tile.West, Tile.North][
              Math.floor(this.state.currentRound / 4)
            ] ?? Tile.East,
          jikaze: { 0: Tile.East, 1: Tile.South, 2: Tile.West, 3: Tile.North }[
            this.state.players.indexOf(player)
          ]!,
          tile_discarded_by_someone: chankan
            ? ((tileTypes[this.state.roundState.tileToRob as keyof typeof tileTypes] + 1) as Tile)
            : this.state.roundState.discards[
                  this.state.players[this.state.roundState.currentMovePlayerIndex]
                ]
              ? ((tileTypes[
                  this.state.roundState.discards[
                    this.state.players[this.state.roundState.currentMovePlayerIndex]
                  ].at(-1) as keyof typeof tileTypes
                ] + 1) as Tile)
              : -1,
          after_kan: !!chankan,
          aka_count: this.state.ruleset.akadora
            ? countAka(this.state.roundState.hands[player], this.state.roundState.melds[player])
            : 0,
          allow_aka: this.state.ruleset.akadora,
          allow_kuitan: this.state.ruleset.kuitan,
          with_kiriage: this.state.ruleset.kiriageMangan,
          allow_kazoe_yakuman: this.state.ruleset.kazoeYakuman,
          allow_double_yakuman: true,
        },
      });
      is_agari = result.is_agari && (!checkForAnkanKokushi || isKokushi(result));
    } catch {
      // no yaku?
    }

    return is_agari && !this.checkFuriten(player);
  }

  /**
   * Check if current player can declare tsumo
   */
  public checkCanDeclareTsumo() {
    const hand = toClosedPartRRS(
      this.state.roundState.hands[this.state.players[this.state.roundState.currentMovePlayerIndex]]
    );
    const melds = toOpenPartRRS(
      this.state.roundState.melds[this.state.players[this.state.roundState.currentMovePlayerIndex]]
    );

    const isRiichi =
      this.state.roundState.riichi[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ] !== undefined;
    const isDaburuRiichi =
      this.state.roundState.doubleRiichi[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ];
    const isIppatsu =
      isRiichi &&
      (
        this.state.roundState.discards[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ] ?? []
      ).length ===
        this.state.roundState.riichi[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ] &&
      !this.state.roundState.ippatsuBroken[
        this.state.players[this.state.roundState.currentMovePlayerIndex]
      ];

    let is_agari = false;
    try {
      const result = calc({
        closed_part: hand,
        open_part: melds,
        options: {
          dora: [],
          first_take:
            Object.values(this.state.roundState.melds).every((sets) => sets.length === 0) &&
            (
              this.state.roundState.discards[
                this.state.players[this.state.roundState.currentMovePlayerIndex]
              ] ?? []
            ).length === 0,
          riichi: isRiichi,
          ippatsu: isIppatsu,
          double_riichi: !!isDaburuRiichi,
          last_tile: this.state.roundState.wall.length === 0,
          bakaze:
            [Tile.East, Tile.South, Tile.West, Tile.North][
              Math.floor(this.state.currentRound / 4)
            ] ?? Tile.East,
          jikaze: { 0: Tile.East, 1: Tile.South, 2: Tile.West, 3: Tile.North }[
            this.state.players.indexOf(
              this.state.players[this.state.roundState.currentMovePlayerIndex]
            )
          ]!,
          tile_discarded_by_someone: -1,
          after_kan: !!this.state.roundState.rinshan,
          aka_count: this.state.ruleset.akadora
            ? countAka(
                this.state.roundState.hands[
                  this.state.players[this.state.roundState.currentMovePlayerIndex]
                ],
                this.state.roundState.melds[
                  this.state.players[this.state.roundState.currentMovePlayerIndex]
                ]
              )
            : 0,
          allow_aka: this.state.ruleset.akadora,
          allow_kuitan: this.state.ruleset.kuitan,
          with_kiriage: this.state.ruleset.kiriageMangan,
          allow_kazoe_yakuman: this.state.ruleset.kazoeYakuman,
          allow_double_yakuman: true,
        },
      });
      is_agari = result.is_agari;
    } catch {
      // no yaku?
    }

    return is_agari;
  }

  private winningWaits(player: number, drawnTile?: number) {
    const concealed = this.state.roundState.hands[player] ?? [];
    if (!concealed.length) return [];
    const tenpai = this.analyzeHand(
      player,
      drawnTile === undefined ? concealed : concealed.filter((tile) => tile !== drawnTile)
    );
    // Hairi waits are zero-based types and include improving tiles before tenpai.
    return tenpai?.now === 0 ? tenpai.wait : [];
  }

  public checkFuriten(player: number, drawnTile?: number) {
    if (this.state.roundState.passedRon?.[player]) return true;
    const waits = this.winningWaits(player, drawnTile);
    if (!waits.length) return false;
    const claimedDiscards = Object.values(this.state.roundState.melds).flatMap((playerMelds) =>
      playerMelds
        .filter((meld) => meld.type !== 'ankan' && meld.takenFrom === player)
        .map((meld) => (meld as Exclude<Meld, MeldAnkan>).takenId)
    );
    return [...(this.state.roundState.discards[player] ?? []), ...claimedDiscards].some((tile) =>
      waits.includes(tileTypes[tile as keyof typeof tileTypes] as Tile)
    );
  }

  /**
   * Get kan status, if it's possible to declare another kan or not
   * Returns 'draw' if four kans declared by different players
   */
  public getKanStatus() {
    if (this.state.roundState.wall.length === 0) return 'forbidden';
    const kanCounts = Object.values(this.state.roundState.melds).map((meldsSet) =>
      meldsSet.reduce(
        (acc, m) =>
          acc + (m.type === 'ankan' || m.type === 'daiminkan' || m.type === 'shominkan' ? 1 : 0),
        0
      )
    );

    const totalCount = kanCounts.reduce((acc, c) => acc + c, 0);
    if (!kanCounts.includes(4) && totalCount === 4) {
      return 'draw';
    }

    if (totalCount < 4) {
      return 'allowed';
    }

    if (kanCounts.includes(4)) {
      return 'forbidden';
    }
  }

  /**
   * Add pao flags if required
   *
   * @param callingPlayer
   * @param claimedTile
   */
  public processPaoIfRequired(callingPlayer: number, claimedTile: number) {
    if (![27, 28, 29, 30, 31, 32, 33].includes(claimedTile)) {
      return;
    }

    if (this.state.ruleset.yakuWithPao.includes(Yaku.DAISUUSHI)) {
      const winds = { 27: 0, 28: 0, 29: 0, 30: 0 };
      for (const meld of this.state.roundState.melds[callingPlayer] ?? []) {
        if (
          meld.type === 'pon' ||
          meld.type === 'ankan' ||
          meld.type === 'daiminkan' ||
          meld.type === 'shominkan'
        ) {
          if ([27, 28, 29, 30].includes(tileTypes[meld.tileIds[0] as keyof typeof tileTypes])) {
            winds[tileTypes[meld.tileIds[0] as keyof typeof tileTypes] as keyof typeof winds]++;
          }
        }
      }
      if (
        Object.values(winds).reduce((acc, count) => acc + count, 0) === 3 &&
        winds[claimedTile as keyof typeof winds] === 0
      ) {
        this.state.roundState.pao[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ] = true;
      }
    }

    if (this.state.ruleset.yakuWithPao.includes(Yaku.DAISANGEN)) {
      const dragons = { 31: 0, 32: 0, 33: 0 };
      for (const meld of this.state.roundState.melds[callingPlayer] ?? []) {
        if (
          meld.type === 'pon' ||
          meld.type === 'ankan' ||
          meld.type === 'daiminkan' ||
          meld.type === 'shominkan'
        ) {
          if ([31, 32, 33].includes(tileTypes[meld.tileIds[0] as keyof typeof tileTypes])) {
            dragons[tileTypes[meld.tileIds[0] as keyof typeof tileTypes] as keyof typeof dragons]++;
          }
        }
      }
      if (
        Object.values(dragons).reduce((acc, count) => acc + count, 0) === 2 &&
        dragons[claimedTile as keyof typeof dragons] === 0
      ) {
        this.state.roundState.pao[
          this.state.players[this.state.roundState.currentMovePlayerIndex]
        ] = true;
      }
    }
  }

  private prepareKan(open: boolean) {
    const round = this.state.roundState;
    round.kanCount++;
    // This declaration opens any earlier pending indicator. The newly declared
    // kan itself never contributes dora or ura while it can still be robbed.
    round.pendingKanDora = 1;
    round.pendingKanDraw = open && this.state.ruleset.delayedKanDora ? 'delayed' : 'immediate';
  }

  public getIndicatorTiles(ura = false) {
    const { deadWall, kanCount, pendingKanDora = 0, pendingKanDraw } = this.state.roundState;
    // The dead wall has not shifted yet while a declared kan can still be robbed.
    const start = 4 - kanCount + (pendingKanDraw ? 1 : 0);
    return Array.from(
      { length: kanCount - pendingKanDora + 1 },
      (_, index) => deadWall[start + index * 2 + (ura ? 1 : 0)]
    );
  }

  public getIndicators(withUra = false) {
    return toDoraTypesRRS(
      toClosedPartRRS([
        ...this.getIndicatorTiles(),
        ...(withUra ? this.getIndicatorTiles(true) : []),
      ])
    );
  }

  private winningYaku(result: ReturnType<typeof calc>, player: number, winningTile?: number) {
    // The scorer accepts a combined bonus list and reports all of it as Dora.
    // Keep its han/fu/payments, but identify the ura portion for clients and replays.
    if (!result.yaku[YakuRRS.Dora] || this.state.roundState.riichi[player] === undefined)
      return result.yaku;
    const bonuses = toDoraTypesRRS(toClosedPartRRS(this.getIndicatorTiles(true)));
    const hand = toClosedPartRRS([
      ...this.state.roundState.hands[player],
      ...(this.state.roundState.melds[player] ?? []).flatMap((meld) => meld.tileIds),
      ...(winningTile === undefined ? [] : [winningTile]),
    ]);
    const ura = bonuses.reduce(
      (total, bonus) => total + hand.filter((tile) => tile === bonus).length,
      0
    );
    if (!ura) return result.yaku;
    const yaku: Record<number, number> = {
      ...result.yaku,
      [YakuRRS.Uradora]: ura,
      [YakuRRS.Dora]: result.yaku[YakuRRS.Dora] - ura,
    };
    if (!yaku[YakuRRS.Dora]) delete yaku[YakuRRS.Dora];
    return yaku;
  }

  public getHand(player: number) {
    return this.state.roundState.hands[player];
  }

  public getDiscards() {
    return this.state.roundState.discards;
  }

  public getMelds() {
    return this.state.roundState.melds;
  }

  public getRiichi() {
    return this.state.roundState.riichi;
  }

  public getCurrentPlayer() {
    return this.state.players[this.state.roundState.currentMovePlayerIndex];
  }

  public getCurrentMove() {
    return this.state.roundState.currentMoveIdx;
  }
}
