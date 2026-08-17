import type { AnimationAction } from "./actions";
import type { TimelineDefinition } from "./definition";
import { clampTimelineTime } from "./state";

export type AnimationClipPosition =
  | {
      readonly phase: "before";
      readonly localTime: null;
    }
  | {
      readonly phase: "active";
      readonly localTime: number;
    }
  | {
      readonly phase: "after";
      readonly localTime: number;
    };

export interface ResolvedAnimationClip {
  readonly cueIndex: number;
  readonly startTime: number;
  readonly action: AnimationAction;
  readonly position: AnimationClipPosition;
}

export function resolveAnimationClipPosition(
  currentTime: number,
  startTime: number,
  duration: number,
): AnimationClipPosition {
  const localTime = currentTime - startTime;

  if (localTime < 0) {
    return {
      phase: "before",
      localTime: null,
    };
  }

  if (localTime > duration) {
    return {
      phase: "after",
      localTime: duration,
    };
  }

  return {
    phase: "active",
    localTime,
  };
}

export function resolveAnimationClipsAt<State extends object>(
  definition: TimelineDefinition<State>,
  time: number,
): readonly ResolvedAnimationClip[] {
  const currentTime = clampTimelineTime(time, definition.duration);

  const clips: ResolvedAnimationClip[] = [];

  definition.cues.forEach((cue, cueIndex) => {
    if (cue.action.type !== "animate") {
      return;
    }

    clips.push({
      cueIndex,
      startTime: cue.time,
      action: cue.action,
      position: resolveAnimationClipPosition(
        currentTime,
        cue.time,
        cue.action.options.duration,
      ),
    });
  });

  return clips;
}
