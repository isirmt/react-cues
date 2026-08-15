import type {
  EffectAction,
  StateAction,
} from "./actions";
import type { Cue } from "./cue";

type StateActionFor<State extends object> = {
  [Key in keyof State]: StateAction<Key, State[Key]>;
}[keyof State];

type TimelineActionFor<State extends object> =
  | StateActionFor<State>
  | EffectAction;

type TimelineCue<State extends object> =
  Cue<TimelineActionFor<State>>;

export interface DefineTimelineOptions<State extends object> {
  readonly initialState: State;
  readonly duration?: number;
  readonly cues: readonly TimelineCue<NoInfer<State>>[];
}

export interface TimelineDefinition<State extends object> {
  readonly initialState: Readonly<State>;
  readonly duration: number;
  readonly cues: readonly TimelineCue<State>[];
}

export function defineTimeline<State extends object>(
  options: DefineTimelineOptions<State>,
): TimelineDefinition<State> {
  if (options.duration !== undefined) {
    assertValidTime(options.duration, "duration");
  }

  const indexedCues = options.cues.map((cue, index) => {
    assertValidTime(cue.time, `cues[${index}].time`);

    return {
      cue,
      index,
    };
  });

  indexedCues.sort(
    (a, b) =>
      a.cue.time - b.cue.time ||
      a.index - b.index,
  );

  const cues = indexedCues.map(({ cue }) => cue);
  const lastCueTime = cues.at(-1)?.time ?? 0;
  const duration = options.duration ?? lastCueTime;

  if (lastCueTime > duration) {
    throw new RangeError(
      "duration must be greater than or equal to the last cue time",
    );
  }

  return {
    initialState: { ...options.initialState },
    duration,
    cues,
  }
}

function assertValidTime(
  value: number,
  label: string,
): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(
      `${label} must be a finite, non-negative number`,
    );
  }
}
