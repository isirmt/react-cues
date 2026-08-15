import { AnimationFrameClock } from "./animationFrameClock";
import type { CancelTick, Clock } from "./clock";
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
  play(): void;
  pause(): void;
}

export interface CreateTimelineOptions {
  readonly clock?: Clock;
}

export function createTimeline<State extends object>(
  definition: TimelineDefinition<State>,
  options: CreateTimelineOptions = {},
): Timeline<State> {
  const clock = options.clock ?? new AnimationFrameClock();

  let snapshot: TimelineSnapshot<State> = {
    currentTime: 0,
    duration: definition.duration,
    status: "idle",
    state: resolveStateAt(definition, 0),
  };

  let playbackStartedAt = 0;
  let cancelTick: CancelTick | undefined;

  function updateSnapshot(
    currentTime: number,
    status: TimelineStatus,
  ): void {
    snapshot = {
      currentTime,
      duration: definition.duration,
      status,
      state: resolveStateAt(definition, currentTime),
    };
  }

  function getPlaybackTime(): number {
    return clampTimelineTime(
      clock.now() - playbackStartedAt,
      definition.duration
    );
  }

  function cancelScheduledTick(): void {
    cancelTick?.();
    cancelTick = undefined;
  }

  function scheduleTick(): void {
    cancelTick = clock.requestTick(handleTick);
  }

  function handleTick(): void {
    cancelTick = undefined;

    if (snapshot.status !== "playing") {
      return;
    }

    const currentTime = getPlaybackTime();

    if (currentTime === definition.duration) {
      updateSnapshot(currentTime, "finished");
      return;
    }

    updateSnapshot(currentTime, "playing");

    scheduleTick();
  }

  function play(): void {
    if (snapshot.status === "playing") {
      return;
    }

    if (definition.duration === 0) {
      updateSnapshot(0, "finished");
      return;
    }

    const currentTime =
      snapshot.status === "finished"
        ? 0
        : snapshot.currentTime;

    playbackStartedAt = clock.now() - currentTime;

    updateSnapshot(currentTime, "playing");

    scheduleTick();
  }

  function pause(): void {
    if (snapshot.status !== "playing") {
      return;
    }

    cancelScheduledTick();

    const currentTime = getPlaybackTime();
    const status: TimelineStatus =
      currentTime === definition.duration
        ? "finished"
        : "paused";

    updateSnapshot(currentTime, status);
  }

  function seek(time: number): void {
    const currentTime = clampTimelineTime(
      time,
      definition.duration
    );

    const wasPlaying = snapshot.status === "playing";

    const status: TimelineStatus =
      currentTime === definition.duration
        ? "finished"
        : wasPlaying
          ? "playing"
          : "paused";

    if (wasPlaying) {
      if (status === "finished") {
        cancelScheduledTick();
      } else {
        playbackStartedAt = clock.now() - currentTime;
      }
    }

    updateSnapshot(currentTime, status);
  }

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
    seek,
    play,
    pause,
  };
}
