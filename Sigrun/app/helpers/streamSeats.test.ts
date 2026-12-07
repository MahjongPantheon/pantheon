import { describe, expect, it } from 'vitest';
import {
  getStreamSeatPosition,
  getStreamSeatRows,
  rotateStreamSeatsCounterclockwise,
} from './streamSeats';

describe('stream player seats', () => {
  it.each([3, 4])(
    'moves each player one seat counterclockwise at a %s-player table',
    (seatCount) => {
      for (const mirror of [false, true]) {
        for (const rotation of [0, 1, 2, 3]) {
          const settings = { rotation, mirror };
          const rotated = {
            ...settings,
            ...rotateStreamSeatsCounterclockwise(settings, seatCount),
          };
          expect(rotated.mirror).toBe(mirror);
          for (let player = 0; player < seatCount; player++) {
            expect(getStreamSeatPosition(player, seatCount, rotated)).toBe(
              (getStreamSeatPosition(player, seatCount, settings) + 1) % seatCount
            );
          }
        }
      }
    }
  );

  it('projects the same seat rotation into the angled views from the reference', () => {
    const settings = { rotation: 0, mirror: false };
    const winds = ['東', '南', '西', '北'];
    const playersByRow = (twoCameraLayout: boolean, placement: typeof settings) => {
      const positions = winds.map((_, player) => getStreamSeatPosition(player, 4, placement));
      return getStreamSeatRows(twoCameraLayout).map((row) =>
        row.map((position) => winds[positions.indexOf(position)])
      );
    };
    const rotated = { ...settings, ...rotateStreamSeatsCounterclockwise(settings, 4) };
    expect(playersByRow(false, settings)).toEqual([
      ['西', '南'],
      ['北', '東'],
    ]);
    expect(playersByRow(true, settings)).toEqual([
      ['南', '西'],
      ['北', '東'],
    ]);
    expect(playersByRow(false, rotated)).toEqual([
      ['南', '東'],
      ['西', '北'],
    ]);
    expect(playersByRow(true, rotated)).toEqual([
      ['東', '南'],
      ['西', '北'],
    ]);
  });
});
