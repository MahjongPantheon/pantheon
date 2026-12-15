/** -1 remains the legacy "clear replacement" request value. */
export const BOT_REPLACEMENT_ID = -2;
export const tournamentGraceMs = 3 * 60 * 1000;

export function isOnlineTournament(config: {
  isOnline?: boolean | number;
  syncStart?: boolean | number;
}) {
  return !!config.isOnline && !!config.syncStart;
}

export type TournamentLobby = {
  lobby: number;
  isTournament: boolean;
  seatingId: string;
  phase: 'none' | 'seated' | 'waiting' | 'running' | 'finished';
  deadline: number;
  tableIndex: number;
  ready: boolean;
  players: Array<{ id: number; name: string; ready: boolean; bot: boolean }>;
};
