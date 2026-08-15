import type {
  TimelineDefinition,
} from "./definition";
import {
  clampTimelineTime,
  resolveStateAt,
} from "./state";
import type {
  TimelineSnapshot,
  TimelineStatus,
} from "./timelineTypes";

export interface Timeline<State extends object> {
  readonly currentTime: number;
  readonly duration: number;

  getSnapshot(): TimelineSnapshot<State>;
  seek(time: number): void;
}

export function createTimeline<State extends object>(
  definition: TimelineDefinition<State>,
): Timeline<State> {
  let snapshot: TimelineSnapshot<State> = {
    currentTime: 0,
    duration: definition.duration,
    status: "idle",
    state: resolveStateAt(definition, 0),
  };

  return {
    get currentTime() {
      return snapshot.currentTime;
    },
    get duration() {
      return snapshot.duration;
    },
    getSnapshot() {
      return snapshot;
    },
    seek(time) {
      const currentTime = clampTimelineTime(
        time,
        definition.duration
      );

      const status: TimelineStatus =
        currentTime === definition.duration
          ? "finished"
          : snapshot.status === "playing"
            ? "playing"
            : "paused";

      snapshot = {
        currentTime,
        duration: definition.duration,
        status,
        state: resolveStateAt(
          definition,
          currentTime
        ),
      };
    },
  };
}
