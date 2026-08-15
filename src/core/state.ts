import type { TimelineDefinition } from "./definition";

export function resolveStateAt<State extends object>(
  definition: TimelineDefinition<State>,
  time: number
): Readonly<State> {
  const currentTime = clampTime(
    time,
    definition.duration
  );

  let state = {
    ...definition.initialState,
  } as State;

  for (const cue of definition.cues) {
    if (cue.time > currentTime) {
      break;
    }

    const action = cue.action;

    if (action.type === "set") {
      state = {
        ...state,
        [action.key]: action.value,
      } as State;
    }
  }

  return state;
}

function clampTime(
  time: number,
  duration: number,
): number {
  if (!Number.isFinite(time)) {
    throw new RangeError(
      "time must be a finite number",
    );
  }

  return Math.min(
    Math.max(time, 0),
    duration,
  );
}