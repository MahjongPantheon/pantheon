/** Match-local bots use small negative IDs; browser guests have a disjoint range. */
export const guestIdBoundary = -1_000_000;
export const guestName = 'NoName';
export const guestCharacter = 'female1';
export const isGuestId = (id: number) =>
  Number.isInteger(id) && id <= guestIdBoundary && id >= -2_147_483_648;
