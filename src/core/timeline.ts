import { AnimationFrameClock } from "./animationFrameClock";
import type { CancelTick, Clock } from "./clock";
import type { TimelineDefinition } from "./definition";
import { clampTimelineTime, resolveStateAt } from "./state";
import type { TimelineSnapshot, TimelineStatus } from "./timelineTypes";
import {
  createAnimationController,
  type AnimationDriver,
} from "./animationController";

export type TimelineListener = () => void;
export type TimelineUnsubscribe = () => void;

export interface Timeline<State extends object> {
  readonly currentTime: number;
  readonly duration: number;

  subscribe(listener: TimelineListener): TimelineUnsubscribe;

  getSnapshot(): TimelineSnapshot<State>;
  seek(time: number): void;
  play(): void;
  pause(): void;
  dispose(): void;
}

export interface CreateTimelineOptions {
  readonly clock?: Clock;
  readonly animationDriver?: AnimationDriver;
}

export function createTimeline<State extends object>(
  definition: TimelineDefinition<State>,
  options: CreateTimelineOptions = {},
): Timeline<State> {
  const clock = options.clock ?? new AnimationFrameClock();
  const animationController =
    options.animationDriver === undefined
      ? undefined
      : createAnimationController(definition, options.animationDriver);

  let snapshot: TimelineSnapshot<State> = {
    currentTime: 0,
    duration: definition.duration,
    status: "idle",
    state: resolveStateAt(definition, 0),
  };

  let playbackStartedAt = 0;
  let effectCursor = Number.NEGATIVE_INFINITY;
  let cancelTick: CancelTick | undefined;

  const listeners = new Set<TimelineListener>();

  function subscribe(listener: TimelineListener): TimelineUnsubscribe {
    if (snapshot.status === "disposed") {
      return () => {};
    }

    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  function notifyListeners(): void {
    const currentListeners = [...listeners];

    for (const listener of currentListeners) {
      listener();
    }
  }

  function updateSnapshot(currentTime: number, status: TimelineStatus): void {
    snapshot = {
      currentTime,
      duration: definition.duration,
      status,
      state: resolveStateAt(definition, currentTime),
    };

    animationController?.update(currentTime);

    notifyListeners();
  }

  function runEffectsThrough(currentTime: number): void {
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
      definition.duration,
    );
  }

  function cancelScheduledTick(): void {
    cancelTick?.();
    cancelTick = undefined;
  }

  function scheduleTick(): void {
    if (cancelTick !== undefined) {
      return;
    }

    cancelTick = clock.requestTick(handleTick);
  }

  function handleTick(): void {
    cancelTick = undefined;

    if (snapshot.status !== "playing") {
      return;
    }

    const currentTime = getPlaybackTime();

    const status: TimelineStatus =
      currentTime === definition.duration ? "finished" : "playing";

    updateSnapshot(currentTime, status);

    if (status === "playing") {
      scheduleTick();
    }

    runEffectsThrough(currentTime);
  }

  function play(): void {
    if (snapshot.status === "playing" || snapshot.status === "disposed") {
      return;
    }

    const isRestarting = snapshot.status === "finished";

    if (isRestarting) {
      effectCursor = Number.NEGATIVE_INFINITY;
    }

    const currentTime = isRestarting ? 0 : snapshot.currentTime;

    if (definition.duration === 0) {
      updateSnapshot(0, "finished");
      runEffectsThrough(0);
      return;
    }

    playbackStartedAt = clock.now() - currentTime;

    updateSnapshot(currentTime, "playing");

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
      currentTime === definition.duration ? "finished" : "paused";

    updateSnapshot(currentTime, status);

    runEffectsThrough(currentTime);
  }

  function seek(time: number): void {
    if (snapshot.status === "disposed") {
      return;
    }

    const currentTime = clampTimelineTime(time, definition.duration);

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

    updateSnapshot(currentTime, status);
  }

  function dispose(): void {
    if (snapshot.status === "disposed") {
      return;
    }

    cancelScheduledTick();

    try {
      animationController?.dispose();
    } finally {
      try {
        updateSnapshot(snapshot.currentTime, "disposed");
      } finally {
        listeners.clear();
      }
    }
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
    subscribe,
    seek,
    play,
    pause,
    dispose,
  };
}
