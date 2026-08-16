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
  let effectCursor = Number.NEGATIVE_INFINITY;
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

  function runEffectsThrough(
    currentTime: number,
  ): void {
    const previousEffectTime = effectCursor;
    effectCursor = currentTime;

    for (const cue of definition.cues) {
      if (cue.time <= previousEffectTime) {
        continue;
      }

      if (cue.time > currentTime) {
        break;
      }

      if (cue.action.type === "effect") {
        cue.action.run();
      }
    }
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

    const status: TimelineStatus =
      currentTime === definition.duration
        ? "finished"
        : "playing";

    updateSnapshot(
      currentTime,
      status,
    );

    if (status === "playing") {
      scheduleTick();
    }

    runEffectsThrough(currentTime);
  }

  function play(): void {
    if (snapshot.status === "playing") {
      return;
    }

    const isRestarting = snapshot.status === "finished";

    if (isRestarting) {
      effectCursor = Number.NEGATIVE_INFINITY;
    }

    const currentTime = isRestarting
      ? 0
      : snapshot.currentTime;

    if (definition.duration === 0) {
      updateSnapshot(0, "finished");
      runEffectsThrough(0);
      return;
    }

    playbackStartedAt = clock.now() - currentTime;

    updateSnapshot(
      currentTime,
      "playing",
    );

    scheduleTick();
    runEffectsThrough(currentTime);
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

    updateSnapshot(
      currentTime,
      status,
    );

    runEffectsThrough(currentTime);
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

    effectCursor = currentTime;

    updateSnapshot(
      currentTime,
      status,
    );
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
