/** Missing flags keep the historic presentation behavior for older events and replays. */
export type GameAssistance = {
  doraHighlights?: boolean;
  waitPopups?: boolean;
};

export function eventAssistance(config: {
  disableDoraHighlights?: boolean;
  disableWaitPopups?: boolean;
}): Required<GameAssistance> {
  return {
    doraHighlights: config.disableDoraHighlights !== true,
    waitPopups: config.disableWaitPopups !== true,
  };
}
