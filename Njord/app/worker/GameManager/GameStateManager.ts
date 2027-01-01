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
import { RoundStateManager } from '../RoundStateManager/RoundStateManager';
import { TestLog } from '../../util/log';
import { CurrentState, makeNewState } from '../CurrentState';
import { IGameStateManager } from './IGameStateManager';

/**
 * Controls game flow.
 * Does not check availability of certain actions, but gives external code all the data to decide on it.
 */
export class GameStateManager implements IGameStateManager {
  public roundState?: RoundStateManager;
  public _onGameEnded?: (players: number[], scores: Record<number, number>) => void;

  protected _log = new TestLog();
  private drawnTile?: { player: number; tile: number };
  private readonly wallGenerator: WallGenerator;

  // for testing only, to stop game cycle prematurely
  public _stopBeforeOccurrence: Partial<Record<Action['type'] | 'nextRound', number>> = {};
  public _actionOccurrences: Partial<Record<Action['type'] | 'nextRound', number>> = {};

  public constructor(
    protected _gameId: string,
    public state: CurrentState,
    protected _pushAction: (
      playerId: number,
      gameId: string,
      action: EgressAction,
      retries?: number,
      cb?: (e: Error | null, success: boolean) => void
    ) => void,
    private readonly options: {
      wallSeed?: string;
      onAction?: (action: Action, state: CurrentState) => void;
    } = {}
  ) {
    this.wallGenerator = new WallGenerator(options.wallSeed);
    this.state.players.forEach((p) => {
      this.state.scores[p] ??= this.state.ruleset.startPoints;
    });
  }

  public onGameEnded(cb: (typeof this)['_onGameEnded']) {
    this._onGameEnded = cb;
  }

  // players by winds according to current round
  public get players() {
    const p = [...this.state.players];
    for (let i = 0; i < this.state.currentRound; i++) {
      p.push(p.shift()!);
    }
    return p;
  }

  // for testing
  protected _needToStop(action: Action['type'] | 'nextRound') {
    if (this._stopBeforeOccurrence[action] === undefined) {
      return false;
    }
    this._actionOccurrences[action] = this._actionOccurrences[action]
      ? this._actionOccurrences[action] + 1
      : 1;
    return this._actionOccurrences[action] >= this._stopBeforeOccurrence[action];
  }

  public nextRound(_injectRoundState?: RoundStateManager) {
    // testing
    if (this._needToStop('nextRound')) {
      return;
    }

    if (this.roundState) {
      // cleanup
      this.roundState.clearListener();
      delete this.roundState;
      this.roundState = undefined;
    }

    if (this.sessionEnded()) {
      this.sendFinalData(this.state.scores);
      this._onGameEnded?.(this.state.players, this.state.scores);
      return;
    }

    if (!_injectRoundState) {
      this.state.roundState = makeNewState(this.state.players, this.state.ruleset).roundState;
    }
    this.roundState = new RoundStateManager(
      { ...this.state, players: this.players },
      this.wallGenerator
    );

    if (_injectRoundState) {
      // for testing, should not enter here in business code
      _injectRoundState.state.currentRound = this.state.currentRound;
      _injectRoundState.state.honbaCount = this.state.honbaCount;
      _injectRoundState.state.players = this.state.players;
      _injectRoundState.state.ruleset = this.state.ruleset;
      this.roundState = _injectRoundState;
    }

    this.roundState.onAction(this._processRoundAction.bind(this));

    if (_injectRoundState) {
      // for testing, should not enter here in business code
      this.roundState.setupWall(true);
      this.roundState.setupHands(true);
    } else {
      this.roundState.setupWall();
      this.roundState.setupHands();
    }
  }

  public _processRoundAction(action: Action) {
    // testing
    if (this._needToStop(action.type)) {
      return;
    }
    if (action.type === 'handsReady') {
      const player = this.players[0];
      this.drawnTile = { player, tile: action.hands[player].at(-1)! };
    } else if (action.type === 'tileTaken' || action.type === 'replacementTileTaken') {
      this.drawnTile = {
        player: action.player,
        tile: action.type === 'tileTaken' ? action.tile : action.replacementTile,
      };
    } else if (action.type === 'meldDeclared') this.drawnTile = undefined;
    this.options.onAction?.(action, this.state);

    const before =
      action.type === 'ronDeclared' ||
      action.type === 'tsumoDeclared' ||
      action.type === 'drawDeclared' ||
      action.type === 'abortDeclared'
        ? { scores: { ...this.state.scores }, riichiPool: this.state.riichiCount * 1000 }
        : undefined;
    switch (action.type) {
      case 'playersReady': {
        this._log.add('Players ready');
        this.sendPlayersData(this.players);
        break;
      }

      case 'wallReady': {
        this._log.add('Wall ready');
        this.sendDeadWallData(this.roundState?.getIndicatorTiles()!);
        break;
      }

      case 'handsReady': {
        this._log.add('Hands ready');
        this.state.players.map((player) =>
          this.sendHandData(player, this.roundState?.getHand(player)!)
        );

        const status: TileTakenStatus = {
          firstTake: true,
          takenTile: action.hands[this.players[0]].at(-1)!,
          canRiichi: this.roundState?.checkCanDeclareRiichi()!,
          canTsumo: !!this.roundState?.checkCanDeclareTsumo(),
          canAnkan: this.roundState?.checkCanDeclareAnkan()!,
          canShominkan: this.roundState?.checkCanDeclareShominkan()!,
          canAbort: !!this.roundState?.checkPlayerCanDeclareKyuushukyuuhai(),
        };
        this.requestPlayerReactionTileTaken(this.players[0], status);

        break;
      }

      case 'tileTaken': {
        const status: TileTakenStatus = {
          firstTake: false,
          takenTile: action.tile,
          canRiichi: this.roundState?.checkCanDeclareRiichi()!,
          canTsumo: this.roundState?.checkCanDeclareTsumo()!,
          canAnkan: this.roundState?.checkCanDeclareAnkan()!,
          canShominkan: this.roundState?.checkCanDeclareShominkan()!,
          canAbort: this.roundState?.checkPlayerCanDeclareKyuushukyuuhai()!,
        };
        this.requestPlayerReactionTileTaken(
          this.players[this.state.roundState.currentMovePlayerIndex],
          status
        );

        break;
      }

      case 'tileDiscarded': {
        const abortiveDraw = !!this.roundState?.checkCanDeclareAbortiveDraw();
        const isTsumogiri =
          this.drawnTile?.player === action.player && this.drawnTile.tile === action.tile;
        this.drawnTile = undefined;
        const canRon = this.players.map(
          (id) => !!this.roundState?.processDiscardForRon(id, action.tile)
        );
        const status: TileDiscardedStatus = {
          isTsumogiri,
          discardedTile: action.tile,
          isRiichi: !!action.riichi,
          isFuriten: this.players.map((id) => !!this.roundState?.checkFuriten(id)),
          canRon,
          canKan: this.players.map(
            (id) => !abortiveDraw && !!this.roundState?.checkCanDeclareDaiminkan(id)
          ),
          canPon: this.players.map((id) =>
            abortiveDraw ? false : this.roundState?.checkCanDeclarePon(id)!
          ),
          canChi: this.players.map((id) =>
            abortiveDraw ? false : this.roundState?.checkCanDeclareChi(id)!
          ),
        };

        this.requestPlayersReactionTileDiscarded(action.player, status);

        break;
      }

      case 'abortDeclared': {
        this.state.honbaCount++;
        this.state.riichiCount += action.outcome.riichi.length;
        for (const id of action.outcome.riichi) {
          this.state.scores[id] -= 1000;
        }
        this.requestPlayersEndOfRoundConfirmation(
          action.outcome,
          this.roundState?.getIndicators(true)!,
          before
        );
        break;
      }

      case 'drawDeclared': {
        this.state.honbaCount++;
        this.state.riichiCount += action.outcome.riichi.length;
        for (const id of action.outcome.riichi) {
          this.state.scores[id] -= 1000;
        }

        if (!action.outcome.tenpaiIds.includes(this.players[0])) {
          this.state.currentRound++;
        }

        for (const payment of action.outcome.points) {
          this.state.scores[payment.from] -= payment.amount;
          this.state.scores[payment.to] += payment.amount;
        }

        this.requestPlayersEndOfRoundConfirmation(
          action.outcome,
          this.roundState?.getIndicators(true)!,
          before
        );
        break;
      }

      case 'replacementTileTaken': {
        const status: TileTakenStatus = {
          firstTake: false,
          takenTile: action.replacementTile,
          canRiichi: this.roundState?.checkCanDeclareRiichi()!,
          canTsumo: !!this.roundState?.checkCanDeclareTsumo(),
          canAnkan: this.roundState?.checkCanDeclareAnkan()!,
          canShominkan: this.roundState?.checkCanDeclareShominkan()!,
          canAbort: false,
        };

        this.requestPlayerReactionTileTaken(action.player, status);

        break;
      }

      case 'meldDeclared': {
        if (['ankan', 'shominkan', 'daiminkan'].includes(action.meld.type)) {
          // Announce the kan before its replacement draw, including when nobody can rob it.
          this.state.players.forEach((player) => this._pushAction(player, this._gameId, action));
        }
        if (action.meld.type === 'shominkan') {
          const { playersToAsk, status } = this._getKanDeclareStatus(action);
          if (playersToAsk.length > 0) {
            this.requestPlayersReactionShominkanDeclared(playersToAsk, status);
          } else {
            this.roundState?.takeReplacementTile();
          }
        } else if (action.meld.type === 'ankan') {
          const { playersToAsk, status } = this._getKanDeclareStatus(action);
          if (playersToAsk.length > 0) {
            this.requestPlayersReactionAnkanDeclared(playersToAsk, status);
          } else {
            this.roundState?.takeReplacementTile();
          }
        } else if (action.meld.type === 'daiminkan') {
          this.roundState?.takeReplacementTile();
        } else {
          this.requestPlayerReactionMeldDeclared(action);
        }
        break;
      }

      case 'ronDeclared': {
        // first player gets riichi sticks
        // TODO: check sequence, are wins counted from the loser?
        this.state.scores[action.outcome.wins[0].winnerId] += this.state.riichiCount * 1000;
        this.state.riichiCount = 0;
        // all winners get honba payments
        for (const win of action.outcome.wins) {
          this.state.scores[win.winnerId] += this.state.honbaCount * 300;
          this.state.scores[action.outcome.loserId] -= this.state.honbaCount * 300;
        }

        let dealerWon = false;
        for (const win of action.outcome.wins) {
          if (win.winnerId === this.players[0]) {
            dealerWon = true;
          }
        }

        if (dealerWon) {
          this.state.honbaCount++;
        } else {
          this.state.honbaCount = 0;
          this.state.currentRound++;
        }

        // TODO: maybe better subtract riichi when it's declared
        const winners = action.outcome.wins.map((w) => w.winnerId);
        for (const id of action.outcome.riichi) {
          if (!winners.includes(id)) {
            this.state.scores[id] -= 1000;
            // first player gets riichi sticks
            this.state.scores[action.outcome.wins[0].winnerId] += 1000;
          }
        }

        for (const win of action.outcome.wins) {
          for (const payment of win.points) {
            this.state.scores[payment.from] -= payment.amount;
            this.state.scores[payment.to] += payment.amount;
          }
        }

        this.requestPlayersEndOfRoundConfirmation(
          action.outcome,
          this.roundState?.getIndicators(true)!,
          before
        );
        break;
      }

      case 'tsumoDeclared': {
        this.state.scores[action.outcome.winnerId] += this.state.riichiCount * 1000;
        this.state.riichiCount = 0;
        this.state.scores[action.outcome.winnerId] += this.state.honbaCount * 300;
        for (const player of this.state.players)
          if (player !== action.outcome.winnerId)
            this.state.scores[player] -= this.state.honbaCount * 100;

        if (action.outcome.winnerId === this.players[0]) {
          this.state.honbaCount++;
        } else {
          this.state.honbaCount = 0;
          this.state.currentRound++;
        }

        // TODO: maybe better subtract riichi when it's declared
        for (const id of action.outcome.riichi) {
          if (action.outcome.winnerId !== id) {
            this.state.scores[id] -= 1000;
            this.state.scores[action.outcome.winnerId] += 1000;
          }
        }

        for (const payment of action.outcome.points) {
          this.state.scores[payment.from] -= payment.amount;
          this.state.scores[payment.to] += payment.amount;
        }

        this.requestPlayersEndOfRoundConfirmation(
          action.outcome,
          this.roundState?.getIndicators(true)!,
          before
        );
        break;
      }
    }
  }

  protected _getKanDeclareStatus(action: ActionMeldDeclared) {
    const playersToAsk: number[] = [];
    const availability = this.state.players.reduce(
      (acc, id) => {
        const isFuriten = !!this.roundState?.checkFuriten(id);
        const canRon =
          !isFuriten &&
          !!this.roundState?.checkCanDeclareRon(id, true, action.meld.type === 'ankan');
        acc.isFuriten.push(isFuriten);
        acc.canRon.push(canRon);

        if (canRon) {
          playersToAsk.push(id);
        }

        return acc;
      },
      { isFuriten: [], canRon: [] } as { isFuriten: boolean[]; canRon: boolean[] }
    );

    const status: ShominkanOrAnkanDeclaredStatus = {
      isFuriten: availability.isFuriten,
      canRon: availability.canRon,
      player: action.player,
      meld: action.meld,
      moveIdx: action.moveIdx,
    };

    return { playersToAsk, status };
  }

  //<editor-fold desc="Request reaction triggers" defaultstate="collapsed">

  // Everyone sees the declaration; only the caller is asked to discard.
  public requestPlayerReactionMeldDeclared(action: ActionMeldDeclared): void {
    this.state.players.forEach((player) => this._pushAction(player, this._gameId, action));
  }

  public requestPlayerReactionTileTaken(player: number, status: TileTakenStatus): void {
    const tilesRemaining = this.state.roundState.wall.length;
    this.state.players.forEach((p) => {
      if (p === player) {
        this._pushAction(player, this._gameId, {
          type: 'egress_tileTaken',
          player,
          status,
          tilesRemaining,
        });
      } else {
        this._pushAction(p, this._gameId, {
          type: 'egress_tileTakenByOther',
          player,
          tilesRemaining,
        });
      }
    });
  }

  public requestPlayersEndOfRoundConfirmation(
    status: Draw | AbortiveDraw | Ron | Tsumo,
    indicators: number[],
    before = { scores: { ...this.state.scores }, riichiPool: this.state.riichiCount * 1000 }
  ): void {
    const dealer = this.state.players[status.roundIndex % 4];
    const dealerRepeats =
      status.type === 'ron'
        ? status.wins.some((win) => win.winnerId === dealer)
        : status.type === 'tsumo'
          ? status.winnerId === dealer
          : status.type === 'draw' && status.tenpaiIds.includes(dealer);
    const lastRound = this.state.ruleset.tonpuusen ? 3 : 7;
    if (
      this.state.ruleset.agariyame &&
      status.roundIndex >= lastRound &&
      dealerRepeats &&
      this.state.players.every(
        (id) => id === dealer || this.state.scores[dealer] > this.state.scores[id]
      ) &&
      (!this.state.ruleset.playAdditionalRounds ||
        this.state.scores[dealer] >= this.state.ruleset.goalPoints)
    ) {
      this.state.sessionFinished = true;
    }
    const winners = status.type === 'ron' ? status.wins : status.type === 'tsumo' ? [status] : [];
    const riichiWin = winners.some((win) => status.riichi.includes(win.winnerId));
    const deadWall = {
      dora: this.roundState?.getIndicatorTiles() ?? [],
      ...(riichiWin ? { ura: this.roundState?.getIndicatorTiles(true) ?? [] } : {}),
    };
    const settlement: RoundScoreSettlement = {
      scores: Object.fromEntries(
        this.state.players.map((id) => [
          id,
          {
            before: before.scores[id],
            change: this.state.scores[id] - before.scores[id],
            after: this.state.scores[id],
          },
        ])
      ),
      riichiPool: { before: before.riichiPool, after: this.state.riichiCount * 1000 },
    };
    this.state.players.forEach((player) =>
      this._pushAction(player, this._gameId, {
        type: 'egress_endOfRoundConfirmation',
        status,
        indicators,
        settlement,
        deadWall,
        sessionEnded: this.sessionEnded(),
      })
    );
  }

  private sessionEnded() {
    const lastRound = this.state.ruleset.tonpuusen ? 3 : 7;
    return (
      !!this.state.sessionFinished ||
      (this.state.ruleset.tobi && Object.values(this.state.scores).some((score) => score < 0)) ||
      (this.state.currentRound > lastRound &&
        (!this.state.ruleset.playAdditionalRounds ||
          Object.values(this.state.scores).some(
            (score) => score >= this.state.ruleset.goalPoints
          ))) ||
      this.state.currentRound > lastRound + 4
    );
  }

  public requestPlayersReactionAnkanDeclared(
    playersToAsk: number[],
    status: ShominkanOrAnkanDeclaredStatus
  ): void {
    playersToAsk.forEach((player) =>
      this._pushAction(player, this._gameId, {
        type: 'egress_ankanDeclared',
        status: {
          isFuriten: status.isFuriten[this.state.players.indexOf(player)],
          canRon: status.canRon[this.state.players.indexOf(player)],
          meld: status.meld,
          moveIdx: status.moveIdx,
          player: status.player,
        },
      })
    );
  }

  public requestPlayersReactionShominkanDeclared(
    playersToAsk: number[],
    status: ShominkanOrAnkanDeclaredStatus
  ): void {
    playersToAsk.forEach((player) =>
      this._pushAction(player, this._gameId, {
        type: 'egress_shominkanDeclared',
        status: {
          isFuriten: status.isFuriten[this.state.players.indexOf(player)],
          canRon: status.canRon[this.state.players.indexOf(player)],
          meld: status.meld,
          moveIdx: status.moveIdx,
          player: status.player,
        },
      })
    );
  }

  public requestPlayersReactionTileDiscarded(byPlayer: number, status: TileDiscardedStatus): void {
    this.players.forEach((player, idx) =>
      this._pushAction(player, this._gameId, {
        type: 'egress_tileDiscarded',
        player: byPlayer,
        status: {
          discardedTile: status.discardedTile,
          ...(status.isTsumogiri === undefined ? {} : { isTsumogiri: status.isTsumogiri }),
          isRiichi: status.isRiichi,
          isFuriten: status.isFuriten[idx],
          canRon: status.canRon[idx],
          canKan: status.canKan[idx],
          canPon: status.canPon[idx],
          canChi: status.canChi[idx],
        },
      })
    );
  }

  //</editor-fold>

  //<editor-fold desc="Reaction handlers" defaultstate="collapsed">

  public onTileTakenReactionReceived(status: TileTakenStatus, reaction: PlayerReaction) {
    // Some checks to avoid doing dumb things
    if (reaction.type === 'declareMeld') {
      if (
        (reaction.meld.type === 'ankan' && !status.canAnkan) ||
        (reaction.meld.type === 'shominkan' && !status.canShominkan)
      ) {
        reaction = {
          type: 'discardTile',
          player: this.players[this.state.roundState.currentMovePlayerIndex],
          tile: this.state.roundState.hands[
            this.players[this.state.roundState.currentMovePlayerIndex]
          ].at(-1)!,
        };
      }
    } else if (
      (reaction.type === 'declareTsumo' && !status.canTsumo) ||
      (reaction.type === 'declareKyushukyuhai' && !status.canAbort)
    ) {
      reaction = {
        type: 'discardTile',
        player: this.players[this.state.roundState.currentMovePlayerIndex],
        tile: this.state.roundState.hands[
          this.players[this.state.roundState.currentMovePlayerIndex]
        ].at(-1)!,
      };
    } else if (reaction.type === 'discardTile' && reaction.riichi && !status.canRiichi) {
      reaction = {
        ...reaction,
        riichi: false,
      };
    }

    switch (reaction.type) {
      case 'confirm':
      case 'declareRon':
      case 'pass':
        break;
      case 'discardTile':
        this._log.addDiscard(
          this.players[this.state.roundState.currentMovePlayerIndex],
          reaction.tile,
          this.state.roundState.hands[this.players[this.state.roundState.currentMovePlayerIndex]]
        );
        this.roundState?.discardTile(reaction.tile, reaction.riichi);
        break;
      case 'declareTsumo':
        this.roundState?.declareTsumo();
        break;
      case 'declareKyushukyuhai':
        this.roundState?.declareAbortiveDraw(reaction.player);
        break;
      case 'declareMeld': {
        switch (reaction.meld.type) {
          case 'chi':
          case 'daiminkan':
          case 'pon':
            break;
          case 'ankan':
            this._log.addAnkan(
              this.players[this.state.roundState.currentMovePlayerIndex],
              reaction.meld.tileIds,
              this.state.roundState.hands[
                this.players[this.state.roundState.currentMovePlayerIndex]
              ]
            );
            this.roundState?.declareAnkan(reaction.meld.tileIds);
            break;
          case 'shominkan':
            this._log.addShominkan(
              this.players[this.state.roundState.currentMovePlayerIndex],
              reaction.meld.upgradeTileId,
              this.state.roundState.hands[
                this.players[this.state.roundState.currentMovePlayerIndex]
              ],
              JSON.stringify(
                this.state.roundState.melds[this.state.roundState.currentMovePlayerIndex]
              )
            );
            this.roundState?.declareShominkan(reaction.meld.upgradeTileId);
            break;
        }
        break;
      }
    }
  }

  public onTileDiscardedReactionReceived(status: TileDiscardedStatus, reaction: PlayerReaction) {
    // Some checks to avoid doing dumb things
    if (reaction.type === 'declareMeld') {
      if (
        (reaction.meld.type === 'pon' && !status.canPon[this.players.indexOf(reaction.player)]) ||
        (reaction.meld.type === 'chi' && !status.canChi[this.players.indexOf(reaction.player)]) ||
        (reaction.meld.type === 'daiminkan' &&
          !status.canKan[this.players.indexOf(reaction.player)])
      ) {
        reaction = { type: 'pass' };
      }
    } else if (
      (reaction.type === 'declareRon' && !status.canRon) ||
      (reaction.type !== 'declareRon' && reaction.type !== 'pass')
    ) {
      reaction = { type: 'pass' };
    }

    switch (reaction.type) {
      case 'pass':
        this._log.add('Players pass');
        // The final discard must reach every client, and Ron takes precedence
        // over an automatic abortive draw (for example, four riichi).
        if (this.roundState?.checkCanDeclareAbortiveDraw()) {
          this.roundState.declareAbortiveDraw();
        } else {
          this.roundState?.takeNextTile();
        }
        break;
      case 'declareRon':
        this.roundState?.declareRon(reaction.players, false);
        break;
      case 'declareMeld': {
        switch (reaction.meld.type) {
          case 'ankan':
          case 'shominkan':
            break;
          case 'pon':
            this._log.addPon(
              reaction.player,
              status.discardedTile,
              this.state.roundState.hands[reaction.player]
            );
            this.roundState?.declarePon(
              reaction.player,
              reaction.meld.tileIds.filter((id) => id !== status.discardedTile)
            );
            break;
          case 'chi':
            this._log.addChi(
              reaction.player,
              status.discardedTile,
              this.state.roundState.hands[reaction.player]
            );
            this.roundState?.declareChi(
              reaction.player,
              reaction.meld.tileIds.filter((id) => id !== status.discardedTile)
            );
            break;
          case 'daiminkan':
            this._log.addDaiminkan(
              reaction.player,
              status.discardedTile,
              this.state.roundState.hands[reaction.player]
            );
            this.roundState?.declareDaiminkan(
              reaction.player,
              reaction.meld.tileIds.filter((id) => id !== status.discardedTile)
            );
            break;
        }
        break;
      }
    }
  }

  public onMeldDeclaredReactionReceived(reaction: PlayerReaction) {
    if (reaction.type === 'discardTile') {
      this._log.addDiscard(
        this.players[this.state.roundState.currentMovePlayerIndex],
        reaction.tile,
        this.state.roundState.hands[this.players[this.state.roundState.currentMovePlayerIndex]]
      );
      this.roundState?.discardTile(reaction.tile, reaction.riichi);
    }
  }

  public onShominkanDeclaredReactionReceived(
    status: ShominkanOrAnkanDeclaredStatus,
    reaction: PlayerReaction
  ) {
    if (reaction.type === 'declareRon') {
      this.roundState?.declareRon(reaction.players, true);
      return;
    }

    // if not returned, and kan is declared, process walls
    if (
      status.meld.type === 'ankan' ||
      status.meld.type === 'shominkan' ||
      status.meld.type === 'daiminkan'
    ) {
      this.roundState?.takeReplacementTile();
      return;
    }

    this.requestPlayerReactionMeldDeclared({
      type: 'meldDeclared',
      player: status.player,
      meld: status.meld,
      moveIdx: status.moveIdx,
    });
  }

  public onAnkanDeclaredReactionReceived(
    status: ShominkanOrAnkanDeclaredStatus,
    reaction: PlayerReaction
  ) {
    if (reaction.type === 'declareRon') {
      try {
        this.roundState?.declareRon(reaction.players, true, true);
        return;
      } catch {
        // Attempted to call ron on ankan with non-kokushi hand, just continue forward
      }
    }

    // if not returned, and kan is declared, process walls
    if (
      status.meld.type === 'ankan' ||
      status.meld.type === 'shominkan' ||
      status.meld.type === 'daiminkan'
    ) {
      this.roundState?.takeReplacementTile();
      return;
    }

    this.requestPlayerReactionMeldDeclared({
      type: 'meldDeclared',
      player: status.player,
      meld: status.meld,
      moveIdx: status.moveIdx,
    });
  }

  public onEndRoundConfirm() {
    this.nextRound();
  }

  //</editor-fold>

  //<editor-fold desc="Generic data providers" defaultstate="collapsed">

  public sendDeadWallData(indicators: number[], onlyToPlayer?: number) {
    if (onlyToPlayer) {
      this._pushAction(onlyToPlayer, this._gameId, {
        type: 'egress_deadWallReady',
        indicators,
      });
    } else {
      this.state.players.forEach((player) =>
        this._pushAction(player, this._gameId, {
          type: 'egress_deadWallReady',
          indicators,
        })
      );
    }
  }

  public sendFinalData(scores: Record<number, number>) {
    this.state.players.forEach((player) =>
      this._pushAction(player, this._gameId, {
        type: 'egress_finalDataReady',
        scores,
      })
    );
  }

  public sendHandData(player: number, hand: number[]) {
    this._pushAction(player, this._gameId, {
      type: 'egress_handReady',
      hand,
    });
  }

  public sendPlayersData(players: number[], onlyToPlayer?: number) {
    if (onlyToPlayer) {
      this._pushAction(onlyToPlayer, this._gameId, {
        type: 'egress_playersReady',
        players,
      });
    } else {
      this.state.players.forEach((player) =>
        this._pushAction(player, this._gameId, {
          type: 'egress_playersReady',
          players,
        })
      );
    }
  }

  public sendTableState(
    currentRound: number,
    honbaCount: number,
    riichiCount: number,
    scores: Record<number, number>,
    discards: Record<number, number[]>,
    melds: Record<number, Meld[]>,
    riichi: Record<number, number>,
    currentPlayer: number,
    currentMoveIdx: number,
    onlyToPlayer?: number
  ) {
    if (onlyToPlayer) {
      this._pushAction(onlyToPlayer, this._gameId, {
        type: 'egress_tableState',
        currentRound,
        honbaCount,
        riichiCount,
        scores,
        discards,
        melds,
        riichi,
        currentPlayer,
        currentMoveIdx,
      });
    } else {
      this.state.players.forEach((player) =>
        this._pushAction(player, this._gameId, {
          type: 'egress_tableState',
          currentRound,
          honbaCount,
          riichiCount,
          scores,
          discards,
          melds,
          riichi,
          currentPlayer,
          currentMoveIdx,
        })
      );
    }
  }

  //</editor-fold>

  /**
   * Reconnect player and send all the data there
   * @param player
   */
  public playerReconnected(player: number) {
    this.sendPlayersData(this.players, player);
    this.sendTableState(
      this.state.currentRound,
      this.state.honbaCount,
      this.state.riichiCount,
      this.state.scores,
      this.roundState?.getDiscards()!,
      this.roundState?.getMelds()!,
      this.roundState?.getRiichi()!,
      this.roundState?.getCurrentPlayer()!,
      this.roundState?.getCurrentMove()!,
      player
    );
    this.sendDeadWallData(this.roundState?.getIndicatorTiles()!, player);
    this.sendHandData(player, this.roundState?.getHand(player)!);

    // if (this.roundState?.getCurrentPlayer() === player) {
    //   // TODO: decide how to replay last expected reaction
    //   await this._actionManager.replayLastExpect(player);
    // }
  }
}
