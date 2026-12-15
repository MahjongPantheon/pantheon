/** Stable, bounded cosmetic IDs shared by the client and the live match owner. */
export const riichiSticks = ['classic', 'fish', 'wand', 'feather', 'drumstick'] as const;

/** Tile backs belong to the viewer; they are not sent as player cosmetics in matches. */
export const tileBackIds = ['cedar', 'obsidian', 'glacier', 'ember', 'porcelain'] as const;
export type PlayerCosmetics = {
  riichiStick: (typeof riichiSticks)[number];
};
export const defaultCosmetics: PlayerCosmetics = {
  riichiStick: 'classic',
};

/** Never accept asset URLs, arbitrary payload fields, or another player's identity. */
export function sanitizeCosmetics(value: unknown): PlayerCosmetics {
  const data = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const allowed = <T extends string>(choices: readonly T[], item: unknown, fallback: T): T =>
    choices.includes(item as T) ? (item as T) : fallback;
  return {
    riichiStick: allowed(riichiSticks, data.riichiStick, 'classic'),
  };
}
