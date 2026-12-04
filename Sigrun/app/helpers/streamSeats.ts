import type { StreamVisualSettings } from 'tsclients/proto/mimir.pb';

type SeatPlacement = Pick<StreamVisualSettings, 'rotation' | 'mirror'>;

export function getStreamSeatPosition(index: number, seatCount: number, settings: SeatPlacement) {
  const shift = (index + settings.rotation) % seatCount;
  return settings.mirror ? (seatCount - shift) % seatCount : shift;
}

export function getStreamSeatRows(twoCameraLayout: boolean) {
  // The split view displays the two upper seats on opposite sides.
  return twoCameraLayout
    ? [
        [1, 2],
        [3, 0],
      ]
    : [
        [2, 1],
        [3, 0],
      ];
}

export function rotateStreamSeatsCounterclockwise(
  { rotation, mirror }: SeatPlacement,
  seatCount: number
) {
  return { rotation: (rotation + (mirror ? seatCount - 1 : 1)) % seatCount };
}
