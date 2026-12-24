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

import { IGameStateManager } from './IGameStateManager';
import { CurrentState } from '../CurrentState';
import { ExpectationKey } from './testFactory';

export class GameStateManagerMock implements IGameStateManager {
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
    protected _expectations: Partial<Record<ExpectationKey, any>>
  ) {}

  onGameEnded(cb: (players: number[], scores: Record<number, number>) => void): void {
    this._expectations.onGameEnded?.(cb);
  }
  nextRound(): void {
    this._expectations.nextRound?.();
  }
  requestPlayerReactionMeldDeclared(action: ActionMeldDeclared): void {
    this._expectations.requestPlayerReactionMeldDeclared?.(action);
  }
  requestPlayerReactionTileTaken(player: number, status: TileTakenStatus): void {
    this._expectations.requestPlayerReactionTileTaken?.(player, status);
  }
  requestPlayersEndOfRoundConfirmation(
    status: Draw | AbortiveDraw | Ron | Tsumo,
    indicators: number[]
  ): void {
    this._expectations.requestPlayersEndOfRoundConfirmation?.(status, indicators);
  }
  requestPlayersReactionAnkanDeclared(
    playersToAsk: number[],
    status: ShominkanOrAnkanDeclaredStatus
  ): void {
    this._expectations.requestPlayersReactionAnkanDeclared?.(playersToAsk, status);
  }
  requestPlayersReactionShominkanDeclared(
    playersToAsk: number[],
    status: ShominkanOrAnkanDeclaredStatus
  ): void {
    this._expectations.requestPlayersReactionShominkanDeclared?.(playersToAsk, status);
  }
  requestPlayersReactionTileDiscarded(byPlayer: number, status: TileDiscardedStatus): void {
    this._expectations.requestPlayersReactionTileDiscarded?.(byPlayer, status);
  }
  onTileTakenReactionReceived(status: TileTakenStatus, reaction: PlayerReaction): void {
    this._expectations.onTileTakenReactionReceived?.(status, reaction);
  }
  onTileDiscardedReactionReceived(status: TileDiscardedStatus, reaction: PlayerReaction): void {
    this._expectations.onTileDiscardedReactionReceived?.(status, reaction);
  }
  onMeldDeclaredReactionReceived(reaction: PlayerReaction): void {
    this._expectations.onMeldDeclaredReactionReceived?.(reaction);
  }
  onShominkanDeclaredReactionReceived(
    status: ShominkanOrAnkanDeclaredStatus,
    reaction: PlayerReaction
  ): void {
    this._expectations.onShominkanDeclaredReactionReceived?.(status, reaction);
  }
  onAnkanDeclaredReactionReceived(
    status: ShominkanOrAnkanDeclaredStatus,
    reaction: PlayerReaction
  ): void {
    this._expectations.onAnkanDeclaredReactionReceived?.(status, reaction);
  }
  onEndRoundConfirm(): void {
    this._expectations.onEndRoundConfirm?.();
  }
  sendDeadWallData(indicators: number[], onlyToPlayer?: number): void {
    this._expectations.sendDeadWallData?.(indicators, onlyToPlayer);
  }
  sendFinalData(scores: Record<number, number>): void {
    this._expectations.sendFinalData?.(scores);
  }
  sendHandData(player: number, hand: number[]): void {
    this._expectations.sendHandData?.(player, hand);
  }
  sendPlayersData(players: number[], onlyToPlayer?: number): void {
    this._expectations.sendPlayersData?.(players, onlyToPlayer);
  }
  sendTableState(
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
  ): void {
    this._expectations.sendTableState?.(
      currentRound,
      honbaCount,
      riichiCount,
      scores,
      discards,
      melds,
      riichi,
      currentPlayer,
      currentMoveIdx,
      onlyToPlayer
    );
  }
  playerReconnected(player: number): void {
    this._expectations.playerReconnected?.(player);
  }
}
