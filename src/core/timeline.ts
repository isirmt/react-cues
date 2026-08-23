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

  loop: boolean;
  setLoop(nextLoop: boolean): void;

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
  readonly loop?: boolean;
}

export function createTimeline<State extends object>(
  definition: TimelineDefinition<State>,
  options: CreateTimelineOptions = {},
): Timeline<State> {
  if (options.loop !== undefined && typeof options.loop !== "boolean") {
    throw new TypeError("loop must be a boolean");
  }

  const clock = options.clock ?? new AnimationFrameClock();
  const animationController =
    options.animationDriver === undefined
      ? undefined
      : createAnimationController(definition, options.animationDriver);
  let loop = options.loop ?? false;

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

  function runEffectsInRange(
    previousEffectTime: number,
    currentEffectTime: number,
    cycleStart: number,
  ): void {
    for (const cue of definition.cues) {
      const effectTime = cycleStart + cue.time;

      if (effectTime <= previousEffectTime) {
        continue;
      }

      if (effectTime > currentEffectTime) {
        break;
      }

      if (cue.action.type === "effect") {
        cue.action.run();
      }
    }
  }

  function runEffectsThrough(playbackTime: number): void {
    const previousEffectTime = effectCursor;

    effectCursor = playbackTime;

    if (!loop || definition.duration === 0) {
      runEffectsInRange(previousEffectTime, playbackTime, 0);
      return;
    }

    const firstCycle =
      previousEffectTime === Number.NEGATIVE_INFINITY
        ? 0
        : Math.max(0, Math.floor(previousEffectTime / definition.duration));

    const lastCycle = Math.floor(playbackTime / definition.duration);

    for (let cycle = firstCycle; cycle <= lastCycle; cycle++) {
      runEffectsInRange(
        previousEffectTime,
        playbackTime,
        cycle * definition.duration,
      );
    }
  }

  function getPlaybackTime(clockTime = clock.now()): number {
    return Math.max(clockTime - playbackStartedAt, 0);
  }

  function resolveCurrentTime(playbackTime: number): number {
    if (!loop || definition.duration === 0) {
      return clampTimelineTime(playbackTime, definition.duration);
    }

    return playbackTime % definition.duration;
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

    const playbackTime = getPlaybackTime();
    const currentTime = resolveCurrentTime(playbackTime);

    const status: TimelineStatus =
      !loop && currentTime === definition.duration ? "finished" : "playing";

    updateSnapshot(currentTime, status);

    if (status === "playing") {
      scheduleTick();
    }

    runEffectsThrough(loop ? playbackTime : currentTime);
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

    const playbackTime = getPlaybackTime();
    const currentTime = resolveCurrentTime(playbackTime);

    const status: TimelineStatus =
      !loop && currentTime === definition.duration ? "finished" : "paused";

    updateSnapshot(currentTime, status);

    runEffectsThrough(loop ? playbackTime : currentTime);

    effectCursor = currentTime;
  }

  function setLoop(nextLoop: boolean): void {
    if (typeof nextLoop !== "boolean") {
      throw new TypeError("loop must be a boolean");
    }

    if (snapshot.status === "disposed" || loop === nextLoop) {
      return;
    }

    if (snapshot.status === "playing" && loop && !nextLoop) {
      const clockTime = clock.now();
      const playbackTime = getPlaybackTime(clockTime);
      const currentTime = resolveCurrentTime(playbackTime);

      runEffectsThrough(playbackTime);

      playbackStartedAt = clockTime - currentTime;
      effectCursor = currentTime;
    }

    loop = nextLoop;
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
    get loop() {
      return loop;
    },
    set loop(nextLoop: boolean) {
      setLoop(nextLoop);
    },
    setLoop,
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
