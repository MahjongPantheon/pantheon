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

export interface IGameStateManager {
  onGameEnded(cb: (players: number[], scores: Record<number, number>) => void): void;
  nextRound(): void;
  requestPlayerReactionMeldDeclared(action: ActionMeldDeclared): void;
  requestPlayerReactionTileTaken(player: number, status: TileTakenStatus): void;
  requestPlayersEndOfRoundConfirmation(
    status: Draw | AbortiveDraw | Ron | Tsumo,
    indicators: number[]
  ): void;
  requestPlayersReactionAnkanDeclared(
    playersToAsk: number[],
    status: ShominkanOrAnkanDeclaredStatus
  ): void;
  requestPlayersReactionShominkanDeclared(
    playersToAsk: number[],
    status: ShominkanOrAnkanDeclaredStatus
  ): void;
  requestPlayersReactionTileDiscarded(byPlayer: number, status: TileDiscardedStatus): void;
  onTileTakenReactionReceived(status: TileTakenStatus, reaction: PlayerReaction): void;
  onTileDiscardedReactionReceived(status: TileDiscardedStatus, reaction: PlayerReaction): void;
  onMeldDeclaredReactionReceived(reaction: PlayerReaction): void;
  onShominkanDeclaredReactionReceived(
    status: ShominkanOrAnkanDeclaredStatus,
    reaction: PlayerReaction
  ): void;
  onAnkanDeclaredReactionReceived(
    status: ShominkanOrAnkanDeclaredStatus,
    reaction: PlayerReaction
  ): void;
  onEndRoundConfirm(): void;
  sendDeadWallData(indicators: number[], onlyToPlayer?: number): void;
  sendFinalData(scores: Record<number, number>): void;
  sendHandData(player: number, hand: number[]): void;
  sendPlayersData(players: number[], onlyToPlayer?: number): void;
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
  ): void;
  playerReconnected(player: number): void;
}
