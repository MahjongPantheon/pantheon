import { EventType, PlatformType, TurnDuration } from './tsclients/proto/atoms.pb';

/** Preserve the legacy online presentation when optional event kinds are hidden. */
export function eventTypeForPresentation(type: EventType | null | undefined, enabled: boolean) {
  return !enabled &&
    (type === EventType.EVENT_TYPE_PANTHEON || type === EventType.EVENT_TYPE_ONLINE_TOURNAMENT)
    ? EventType.EVENT_TYPE_ONLINE
    : (type ?? EventType.EVENT_TYPE_UNSPECIFIED);
}

export const turnDurations = {
  [TurnDuration.TURN_DURATION_60_20]: { label: '60+20', reserveMs: 60_000, turnMs: 20_000 },
  [TurnDuration.TURN_DURATION_30_10]: { label: '30+10', reserveMs: 30_000, turnMs: 10_000 },
  [TurnDuration.TURN_DURATION_20_5]: { label: '20+5', reserveMs: 20_000, turnMs: 5000 },
  [TurnDuration.TURN_DURATION_10_3]: { label: '10+3', reserveMs: 10_000, turnMs: 3000 },
};

export function turnDuration(value: TurnDuration) {
  return turnDurations[
    value === TurnDuration.TURN_DURATION_UNSPECIFIED ? TurnDuration.TURN_DURATION_20_5 : value
  ];
}

export function isPantheonEvent(event: {
  type?: EventType | null;
  platformId?: PlatformType | null;
}) {
  return (
    event.type === EventType.EVENT_TYPE_PANTHEON ||
    event.type === EventType.EVENT_TYPE_ONLINE_TOURNAMENT ||
    (event.type === EventType.EVENT_TYPE_ONLINE &&
      event.platformId === PlatformType.PLATFORM_TYPE_PANTHEON)
  );
}
