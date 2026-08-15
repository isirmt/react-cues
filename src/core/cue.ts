import type { TimelineAction } from "./actions";

export interface Cue<
  Action extends TimelineAction = TimelineAction,
> {
  readonly time: number;
  readonly action: Action;
}

export function at<Action extends TimelineAction>(
  time: number,
  action: Action,
): Cue<Action> {
  return {
    time,
    action,
  };
}
